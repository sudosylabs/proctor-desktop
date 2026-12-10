/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { combinedDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import { ServerApiError } from '../../shared/serverApi/serverApi.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { SessionApi } from '../serverApi/sessionApi.js';
import { readCustomProfilePhoto } from '../serverApi/profilePhoto.js';
import {
	changeTags,
	type ServerChangeTags,
	type ServerDataTag
} from '../../shared/serverApi/serverDataTags.js';
import { TagChangeQueue } from '../../shared/serverApi/tagChangeQueue.js';
import {
	ACCOUNT_NOTIFICATION_PAGE,
	validateAccountIntent,
	validateAccountResponse,
	type AccountFailure,
	type AccountIntent,
	type AccountResponse
} from '../../shared/account/accountProtocol.js';
import {
	accountHistoryQuery,
	readAccountDesktops,
	readAccountGrantableScopes,
	readAccountHistory,
	readAccountNotices,
	readAccountProfile,
	readAccountSecurity,
	readAccountSignIn,
	readAccountSessions,
	readAccountToken,
	readAccountTokenCreation,
	readAccountNotifications,
	readAccountTokens,
	readRevokedSessionCount
} from './accountWire.js';
import { IDesktopAuthorizationService } from '../identity/desktopAuthorization.js';
import type { IAccountMainService } from './account.js';

type AccountRead = Extract<
	AccountIntent,
	{ kind: 'read' | 'readPhoto' | 'readHistory' | 'readNotifications' }
>;
type AccountChange = Exclude<AccountIntent, AccountRead>;

/** What each Account read holds, as server data tags under the signed-in person's `account`. */
function accountReadTags(intent: AccountRead): readonly ServerDataTag[] {
	switch (intent.kind) {
		case 'read':
			return [`account/${intent.section}`];
		case 'readPhoto':
			return ['account/profile'];
		case 'readHistory':
			return ['account/history'];
		case 'readNotifications':
			return ['account/notifications'];
	}
}

/** What each Account change writes. Sessions and desktops share one list, so both re-read. */
const accountChanges: {
	readonly [K in AccountChange['kind']]: readonly ServerDataTag[];
} = {
	openSecurity: [],
	uploadPhoto: ['account/profile'],
	removePhoto: ['account/profile'],
	revokeSession: ['account/sessions', 'account/desktops'],
	revokeOtherSessions: ['account/sessions', 'account/desktops'],
	revokeDesktop: ['account/sessions', 'account/desktops'],
	renameSession: ['account/sessions', 'account/desktops'],
	renameDesktop: ['account/sessions', 'account/desktops'],
	createToken: ['account/tokens'],
	disableToken: ['account/tokens'],
	enableToken: ['account/tokens'],
	revokeToken: ['account/tokens'],
	requestEmailVerification: ['account/profile'],
	linkProvider: ['account/security'],
	reauthenticate: [],
	cancelReauthentication: [],
	markNotificationRead: ['account/notifications'],
	markNotificationsRead: ['account/notifications'],
	dismissNotification: ['account/notifications']
};
/** Reading or dismissing a notification is not recorded in the person's history. */
const unrecordedChanges: ReadonlySet<AccountChange['kind']> = new Set([
	'markNotificationRead',
	'markNotificationsRead',
	'dismissNotification'
]);

/**
 * The tags an Account change writes and locks. A change that writes anything is recorded in the
 * person's history and may show on their own User in Administration, so it writes both.
 */
export function accountChangeTags(intent: AccountChange, principalId: string): ServerChangeTags {
	const tags = accountChanges[intent.kind];
	if (!tags.length) { return changeTags(); }

	if (unrecordedChanges.has(intent.kind)) { return { writes: tags, locks: tags }; }

	return {
		writes: [...tags, 'account/history', `user/${principalId}`, 'audit'],
		locks: tags
	};
}

export type AccountApi = Pick<SessionApi, 'origin' | 'request' | 'reads' | 'events' | 'setFocused'>;


const sections = {
	profile: 'getCurrentUserProfile',
	security: 'listAuthenticationMethods',
	sessions: 'listCurrentUserSessions',
	desktops: 'listDesktopRegistrations',
	tokens: 'listPersonalAccessTokens',
	grantableScopes: 'listGrantablePersonalAccessTokenScopes',
	notices: 'listRetentionNotices'
} as const;
const MAX_NOTICES = 200;
const POLL_MS = 60_000;
/** Events are best-effort after commit, so a live read is still re-read now and then. */
const SAFETY_POLL_MS = 300_000;

/**
 * The privileged Account capability: each intent becomes one operation on the bound Session's
 * typed client, replies are whitelist projections, failures are closed reasons, and one change
 * runs at a time. Credentials, URLs and arbitrary requests never cross IPC.
 */
export class AccountService implements IAccountMainService {
	declare readonly _serviceBrand: undefined;

	/** One queue per Session, so a change never waits on another Session's. */
	private readonly queues = new WeakMap<AccountApi, TagChangeQueue>();
	constructor(
		@IDesktopAuthorizationService private readonly session: IDesktopAuthorizationService
	) { }

	async account(binding: SessionBinding, raw: AccountIntent): Promise<AccountResponse> {
		const intent = validateAccountIntent(raw);
		if (!isRead(intent)) { return this.change(binding, intent); }

		try {
			return await this.session
				.apiForSession(binding)
				.reads.read(['account', intent], (signal) => this.read(binding, intent, signal), {
					tags: accountReadTags(intent)
				});
		} catch (error) {
			return failure(error, false);
		}
	}

	observeAccount(
		binding: SessionBinding,
		raw: AccountIntent,
		listener: (response: AccountResponse) => void
	): IDisposable {
		const intent = validateAccountIntent(raw);

		if (
			intent.kind !== 'read' &&
			intent.kind !== 'readPhoto' &&
			intent.kind !== 'readNotifications'
		) { throw new ServerApiError('invalidRequest'); }

		const api = this.session.apiForSession(binding);
		const key = ['account', intent] as const;
		// The profile picture, Sessions and registered desktops change live; the rest is polled.
		// A Session renamed or ended and a desktop renamed or removed share one event, so both
		// sections refresh on it. The profile has no event for its other fields.
		const event =
			intent.kind === 'readNotifications'
				? 'current_user.notifications.changed'
				: intent.kind === 'readPhoto' ||
					(intent.kind === 'read' && intent.section === 'profile')
					? 'user_profile_picture_changed'
					: intent.kind === 'read' &&
						(intent.section === 'sessions' || intent.section === 'desktops')
						? 'current_user.sessions.changed'
						: undefined;
		const observation = api.reads.observe(
			key,
			(signal) => this.read(binding, intent, signal),
			(state) => {
				if (state.error) { listener(failure(state.error, false)); }
				else if (state.value) { listener(state.value); }
			},
			{ pollIntervalMs: event ? SAFETY_POLL_MS : POLL_MS, tags: accountReadTags(intent) }
		);
		if (!event) { return observation; }
		const changes = api.events.on(event, undefined, () =>
			api.reads.refreshTags(
				event === 'current_user.notifications.changed'
					? ['account/notifications']
					: event === 'user_profile_picture_changed'
						? ['account/profile']
						: ['account/sessions', 'account/desktops']
			)
		);

		return combinedDisposable(observation, changes);
	}

	setApiFocused(binding: SessionBinding, focused: boolean): void {
		this.session.apiForSession(binding).setFocused(focused);
	}

	private async read(
		binding: SessionBinding,
		intent: AccountRead,
		signal: AbortSignal
	): Promise<AccountResponse> {
		const api = this.session.apiForSession(binding);

		if (intent.kind === 'readPhoto') {
			const result = await api.request(
				'getUserProfilePicture',
				{ path: { user_id: binding.principalId } },
				{ signal }
			);

			return readPhoto(result.value, result.headers);
		}

		if (intent.kind === 'readNotifications') {
			const result = await api.request(
				'listCurrentUserNotifications',
				{
					query: {
						limit: ACCOUNT_NOTIFICATION_PAGE,
						...(intent.cursor === undefined ? {} : { cursor: intent.cursor })
					}
				},
				{ signal }
			);

			return { kind: 'data', data: readAccountNotifications(result.value) };
		}

		if (intent.kind === 'readHistory') {
			const { kind: _kind, ...query } = intent;
			const result = await api.request(
				'listCurrentUserAuditEvents',
				{ query: accountHistoryQuery(query) },
				{ signal }
			);

			return { kind: 'data', data: readAccountHistory(result.value) };
		}

		const section = intent.section;

		if (section === 'signIn') {
			const mfa = await api.request('getMFAStatus', {}, { signal });

			return { kind: 'data', data: readAccountSignIn(mfa.value) };
		}

		if (section === 'security') {
			const [methods, offered, mfa] = await Promise.all([
				api.request('listAuthenticationMethods', {}, { signal }),
				// The sign-ins the server offers; without them nothing more can be linked.
				api
					.request('listAuthenticationProviders', { query: { limit: 50 } }, { signal })
					.then(
						(result) => result.value,
						() => ({ items: [] })
					),
				api.request('getMFAStatus', {}, { signal }).catch((error: unknown) => {
					// Two-step status is optional to the page; only an ended Session is fatal.
					if (error instanceof ServerApiError && error.kind === 'sessionEnded') { throw error; }

					return undefined;
				})
			]);

			return {
				kind: 'data',
				data: readAccountSecurity(methods.value, mfa?.value, offered)
			};
		}

		const result = await api.request(
			sections[section],
			section === 'notices' ? { query: { limit: MAX_NOTICES } } : {},
			{ signal }
		);
		const value = result.value;

		switch (section) {
			case 'profile':
				return { kind: 'data', data: readAccountProfile(value, binding) };
			case 'sessions':
				return { kind: 'data', data: readAccountSessions(value, binding) };
			case 'desktops':
				return {
					kind: 'data',
					data: readAccountDesktops(value, this.session.currentRegistration(binding))
				};
			case 'tokens':
				return { kind: 'data', data: readAccountTokens(value, binding) };
			case 'grantableScopes':
				return { kind: 'data', data: readAccountGrantableScopes(value) };
			case 'notices':
				return { kind: 'data', data: readAccountNotices(value) };
		}
	}

	private async change(
		binding: SessionBinding,
		intent: Exclude<AccountIntent, AccountRead>
	): Promise<AccountResponse> {
		// Stopping a confirmation is never blocked by the confirmation it stops.
		if (intent.kind === 'cancelReauthentication') {
			try {
				this.session.apiForSession(binding);
				this.session.cancelReauthentication(binding);

				return { kind: 'success' };
			} catch (error) {
				return failure(error, true);
			}
		}

		let session: AccountApi;

		try {
			session = this.session.apiForSession(binding);
		} catch (error) {
			return failure(error, true);
		}

		let queue = this.queues.get(session);
		if (!queue) { this.queues.set(session, (queue = new TagChangeQueue())); }
		const tags = accountChangeTags(intent, binding.principalId);
		const result = await queue.run(tags.locks, async () => {
			try {
				return await this.apply(binding, intent, tags.writes);
			} catch (error) {
				return failure(error, true);
			}
		});

		return result === 'busy' ? { kind: 'error', reason: 'busy' } : result;
	}

	private async apply(
		binding: SessionBinding,
		intent: Exclude<AccountIntent, AccountRead | { kind: 'cancelReauthentication' }>,
		writes: readonly ServerDataTag[]
	): Promise<AccountResponse> {
		const session = this.session.apiForSession(binding);
		// Every request of the change fences only what it writes.
		const api: AccountApi = {
			origin: session.origin,
			reads: session.reads,
			events: session.events,
			setFocused: (focused) => session.setFocused(focused),
			request: (operation, input, options) =>
				session.request(operation, input, { ...options, fence: writes })
		};

		switch (intent.kind) {
			case 'openSecurity':
				await this.session.openBrowser(new URL('/account/security', api.origin).href);

				return { kind: 'success' };

			case 'reauthenticate': {
				const outcome = await this.session.reauthenticate(binding);

				return outcome === 'success'
					? { kind: 'success' }
					: { kind: 'error', reason: outcome };
			}

			case 'uploadPhoto':
				await api.request('uploadUserProfilePicture', {
					path: { user_id: binding.principalId },
					header: { 'If-Match': intent.etag },
					mediaType: intent.mediaType,
					body: intent.bytes
				});

				return { kind: 'success' };
			case 'removePhoto':
				await api.request('removeUserProfilePicture', {
					path: { user_id: binding.principalId },
					header: { 'If-Match': intent.etag }
				});

				return { kind: 'success' };
			case 'revokeSession':
				if (intent.id === binding.sessionId) {
					await this.session.signOut();

					return { kind: 'success' };
				}

				await api.request('revokeCurrentUserSession', { body: { session_id: intent.id } });

				return { kind: 'success' };

			case 'revokeOtherSessions': {
				const result = await api.request('revokeOtherCurrentUserSessions', {});

				return readRevokedSessionCount(result.value);
			}

			case 'revokeDesktop':
				await api.request('revokeDesktopRegistration', {
					path: { desktop_registration_id: intent.id }
				});

				if (intent.id === this.session.currentRegistration(binding)) { await this.session.endRevokedDesktop(); }

				return { kind: 'success' };
			case 'renameSession':
				try {
					await api.request('renameCurrentUserSession', {
						path: { session_id: intent.id },
						body: { device_name: intent.name }
					});
				} catch (error) {
					const registration = namingRegistration(error);
					if (registration === undefined) { throw error; }

					return validateAccountResponse({
						kind: 'namedByDesktop',
						desktopRegistrationId: registration
					});
				}

				return { kind: 'success' };
			case 'renameDesktop':
				await api.request('renameDesktopRegistration', {
					path: { desktop_registration_id: intent.id },
					body: { display_name: intent.name }
				});

				return { kind: 'success' };

			case 'createToken': {
				const result = await api.request('createPersonalAccessToken', {
					body: {
						description: intent.description,
						scopes: [...intent.scopes],
						...(intent.academicUnitId === undefined
							? {}
							: { academic_unit_id: intent.academicUnitId }),
						expires_at: new Date(intent.expiresAt).toISOString()
					}
				} as never);

				// The one-time credential is returned to the caller only; it is never cached.
				return readAccountTokenCreation(result.value, binding);
			}

			case 'disableToken':

			case 'enableToken': {
				const result = await api.request(
					intent.kind === 'disableToken'
						? 'disablePersonalAccessToken'
						: 'enablePersonalAccessToken',
					{ path: { personal_access_token_id: intent.id } }
				);
				readAccountToken(result.value, binding, intent.id);

				return { kind: 'success' };
			}

			case 'revokeToken':
				await api.request('revokePersonalAccessToken', {
					path: { personal_access_token_id: intent.id }
				});

				return { kind: 'success' };

			case 'linkProvider': {
				const started = await api.request('beginProviderConnection', {
					path: { provider_id: intent.providerId },
					body: { return_to: '/account/security' }
				});
				// Only a secure address is handed to the system browser.
				const target = new URL((started.value as { redirect_url: string }).redirect_url);

				if (target.protocol !== 'https:' && target.origin !== new URL(api.origin).origin) { throw new ServerApiError('invalidResponse'); }

				await this.session.openBrowser(target.href);

				return { kind: 'success' };
			}

			case 'requestEmailVerification':
				await api.request('requestEmailVerification', {});

				return { kind: 'success' };

			case 'markNotificationRead':
				await api.request('markCurrentUserNotificationRead', {
					path: { notification_id: intent.id }
				});

				return { kind: 'success' };

			case 'markNotificationsRead':
				await api.request('markCurrentUserNotificationsRead', {
					body: { up_to: intent.upTo }
				});

				return { kind: 'success' };

			case 'dismissNotification':
				await api.request('dismissCurrentUserNotification', {
					path: { notification_id: intent.id }
				});

				return { kind: 'success' };
		}
	}
}

function isRead(intent: AccountIntent): intent is AccountRead {
	return (
		intent.kind === 'read' ||
		intent.kind === 'readPhoto' ||
		intent.kind === 'readHistory' ||
		intent.kind === 'readNotifications'
	);
}

/** The default picture keeps the local initials; only custom JPEG bytes reach the renderer. */
function readPhoto(value: unknown, headers: Readonly<Record<string, string>>): AccountResponse {
	if (!(value instanceof Uint8Array) || value.length === 0) { throw new ServerApiError('invalidResponse'); }
	const etag = headers.etag;
	const mediaType = headers['content-type']?.split(';')[0]?.trim().toLowerCase();
	if (mediaType === 'image/svg+xml') { return validateAccountResponse({ kind: 'photo', etag }); }

	return validateAccountResponse({
		kind: 'photo',
		dataUrl: readCustomProfilePhoto(value, mediaType),
		etag
	});
}

/** The registration that names a Desktop Session, when a Session rename was refused for it. */
function namingRegistration(error: unknown): string | undefined {
	if (
		!(error instanceof ServerApiError) ||
		error.kind !== 'server' ||
		error.status !== 409 ||
		error.code !== 'session.desktop_named_by_registration'
	) { return undefined; }

	return error.problem?.fields?.desktop_registration_id;
}

/** The closed Account reason for a failure. The Session signer already ended a refused Session. */
export function accountFailure(error: unknown, change: boolean): AccountFailure {
	if (!(error instanceof ServerApiError)) { return change ? 'unconfirmed' : 'unavailable'; }
	if (error.kind === 'sessionEnded') { return 'sessionEnded'; }
	if (error.kind !== 'server') { return change ? 'unconfirmed' : 'unavailable'; }
	const status = error.status ?? 0;
	const code = error.code;
	if (status === 409) { return 'conflict'; }
	if (status === 400) { return 'invalid'; }
	if (status === 401) { return 'sessionEnded'; }
	if (code === 'authentication.reauthentication_required') { return 'reauthenticationRequired'; }
	if (code === 'authentication.desktop_reauthentication.denied') { return 'denied'; }
	if (code === 'authentication.desktop_reauthentication.invalid') { return 'invalid'; }
	if (code === 'authentication.strong_required') { return 'strongAuthenticationRequired'; }
	if (status === 403) { return 'denied'; }
	if (status === 404) { return 'notFound'; }

	return change && status >= 500 ? 'unconfirmed' : 'unavailable';
}

function failure(error: unknown, change: boolean): AccountResponse {
	return { kind: 'error', reason: accountFailure(error, change) };
}
