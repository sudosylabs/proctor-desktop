/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	AccountClient,
	AccountData,
	AccountIntent,
	AccountResponse
} from '../../../src/shared/account/accountProtocol.ts';
import { BOARD_NOW, HOUR, boardId } from './boardData.ts';

/*
 * The signed-in person as the Account boards draw them: Amara Okafor at Northbridge University,
 * their sessions and devices, access tokens and account history.
 */
const DAY = 24 * HOUR;
/** The server's generated picture for an account without one: the initials, as the boards draw. */
const INITIALS = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#EEE0FF"/><text x="32" y="40" font-family="IBM Plex Sans,sans-serif" font-size="22" font-weight="600" text-anchor="middle" fill="#3E0669">AO</text></svg>')}`;

const at = (month: number, day: number, hour = 12, minute = 0): number =>
	Date.UTC(2026, month - 1, day, hour, minute);

const SCOPES: readonly (readonly [string, string])[] = [
	['exams.read', 'View exams'],
	['submissions.read', 'View submissions'],
	['submissions.export', 'Export submissions'],
	['results.read', 'View results'],
	['results.export', 'Export results'],
	['classes.read', 'View classes'],
	['people.read', 'View people'],
	['sittings.read', 'View sittings'],
	['records.read', 'View records'],
	['activity.read', 'View browser activity'],
	['exams.manage', 'Change exams']
];
const COMPUTER_SCIENCE = boardId(1990);

const SECTIONS: Readonly<Record<string, AccountData>> = {
	profile: {
		section: 'profile',
		profile: {
			username: 'aokafor',
			displayName: 'Amara Okafor',
			firstName: 'Amara',
			lastName: 'Okafor',
			email: 'amara.okafor@northbridge.example',
			emailVerified: true,
			locale: 'en-GB',
			timezone: 'Europe/London',
			createdAt: Date.UTC(2025, 8, 4),
			photoKind: 'default'
		}
	},
	security: {
		section: 'security',
		security: {
			password: true,
			providers: [{ name: 'Northbridge single sign-on', type: 'oidc' }],
			linkable: [],
			mfa: {
				available: true,
				enabled: true,
				pending: false,
				recoveryRequired: false,
				recoveryCodesRemaining: 8,
				recoveryCodesTotal: 10,
				recoveryCodesGeneratedAt: Date.UTC(2026, 2, 2),
				method: 'authenticatorApp',
				enabledAt: Date.UTC(2026, 2, 2),
				passwordChangedAt: Date.UTC(2026, 6, 14)
			}
		}
	},
	// The Sessions board: this Mac, a browser, a lab computer, another browser, the command line
	// and one the server could not identify.
	sessions: {
		section: 'sessions',
		sessions: [
			{ name: "Amara's MacBook Pro", client: 'desktop', platform: 'macos', current: true, created: at(11, 9, 8, 41), active: BOARD_NOW - 60 * 1000, desktop: 1950, method: 'oidc' },
			{ name: 'Firefox on Windows', client: 'web', platform: '', current: false, created: at(11, 8, 17, 20), active: BOARD_NOW - 2 * HOUR, method: 'oidc' },
			{ name: 'Lab PC 14', client: 'desktop', platform: 'windows', current: false, created: at(11, 5, 9, 0), active: at(11, 5, 15, 0), desktop: 1951, method: 'oidc' },
			{ name: 'Safari on macOS', client: 'web', platform: '', current: false, created: at(11, 2, 9, 0), active: at(11, 3, 10, 0), method: 'oidc' },
			{ name: 'Proctor CLI', client: 'cli', platform: 'macos', current: false, created: at(11, 4, 9, 0), active: at(11, 4, 16, 0), method: 'oidc' },
			{ name: 'Unknown device', client: '', platform: '', current: false, created: at(11, 1, 22, 0), active: at(11, 1, 22, 5), method: 'password', single: true }
		].map((entry, index) => ({
			id: boardId(1900 + index),
			current: entry.current,
			name: entry.name,
			client: entry.client,
			platform: entry.platform,
			method: entry.method,
			authenticationStrength: entry.single === true ? 'single_factor' : 'multi_factor',
			...(entry.desktop === undefined ? {} : { desktopRegistrationId: boardId(entry.desktop) }),
			createdAt: entry.created,
			lastActivityAt: entry.active,
			expiresAt: BOARD_NOW + 20 * DAY
		}))
	},
	desktops: {
		section: 'desktops',
		desktops: [
			{ id: 1950, name: "Amara's MacBook Pro", platform: 'macos', current: true, created: at(9, 1), used: BOARD_NOW - 60 * 1000 },
			{ id: 1951, name: 'Lab PC 14', platform: 'windows', current: false, created: at(9, 20), used: at(11, 5, 15, 0) },
			{ id: 1952, name: 'Library PC 2', platform: 'windows', current: false, created: at(10, 1), used: at(10, 20) }
		].map((entry) => ({
			id: boardId(entry.id),
			current: entry.current,
			name: entry.name,
			platform: entry.platform,
			release: '1.6.2',
			createdAt: entry.created,
			lastUsedAt: entry.used,
			revoked: false
		}))
	},
	// The Tokens board: two active, then one disabled, one expired and one revoked.
	tokens: {
		section: 'tokens',
		tokens: [
			{ description: 'Grade export script', scopes: SCOPES.slice(0, 10).map(([name]) => name), unit: true, expires: Date.UTC(2027, 1, 6), used: BOARD_NOW - 2 * DAY },
			{ description: 'Roster sync', scopes: ['classes.read'], expires: at(11, 18) },
			{ description: 'Marking spreadsheet', scopes: ['exams.read'], expires: at(12, 30), disabled: at(10, 10) },
			{ description: 'Old roster import', scopes: ['people.read'], expires: at(9, 1) },
			{ description: 'Lab laptop script', scopes: ['exams.read'], expires: at(12, 1), revoked: at(8, 20) }
		].map((entry, index) => ({
			id: boardId(1960 + index),
			description: entry.description,
			scopes: entry.scopes,
			...(entry.unit === true ? { academicUnitId: COMPUTER_SCIENCE } : {}),
			expiresAt: entry.expires,
			...(entry.used === undefined ? {} : { lastUsedAt: entry.used }),
			...(entry.disabled === undefined ? {} : { disabledAt: entry.disabled }),
			...(entry.revoked === undefined ? {} : { revokedAt: entry.revoked }),
			createdAt: at(8, 1)
		}))
	},
	grantableScopes: {
		section: 'grantableScopes',
		grantable: {
			scopes: SCOPES.map(([name, title]) => ({
				name,
				title,
				description: title,
				institutionWide: true,
				academicUnitIds: [COMPUTER_SCIENCE]
			})),
			academicUnits: [{ id: COMPUTER_SCIENCE, name: 'Computer Science' }],
			moreAcademicUnits: false
		}
	},
	signIn: {
		section: 'signIn',
		signIn: {
			method: 'password',
			multiFactor: true,
			twoStepOffered: true,
			twoStepOn: true,
			canRaise: false,
			recent: true
		}
	},
	// The Profile board's exam records due for deletion.
	notices: {
		section: 'notices',
		notices: [
			{ title: 'Databases midterm', category: 'browser_activity' as const, sitting: at(10, 3, 9, 0), retire: at(11, 21) },
			{ title: 'Algorithms final', category: 'work' as const, sitting: at(10, 12, 9, 0), retire: at(11, 30) }
		].map((entry, index) => ({
			retirementId: boardId(1970 + index),
			examId: boardId(1972 + index),
			examTitle: entry.title,
			examSittingId: boardId(1974 + index),
			sittingStartAt: entry.sitting,
			sittingEndAt: entry.sitting + 2 * HOUR,
			submissionId: boardId(1976 + index),
			category: entry.category,
			state: 'grace' as const,
			createdAt: at(10, 25),
			retireAfter: entry.retire,
			deliveryState: 'accepted' as const
		})),
		more: false
	}
};

// The History board's first page.
const HISTORY: AccountData = {
	section: 'history',
	entries: [
		{ summary: "You signed in on Amara's MacBook Pro", event: 'sign_in.succeeded', when: at(11, 9, 8, 41), client: 'desktop', ip: '81.2.69.160' },
		{ summary: 'You removed your profile photo', event: 'profile_picture.removed', when: at(11, 8, 17, 22), client: 'web' },
		{ summary: 'You signed in on Firefox on Windows', event: 'sign_in.succeeded', when: at(11, 8, 17, 20), client: 'web', ip: '81.2.69.160' },
		{ summary: 'Someone tried to sign in as you', event: 'sign_in.failed', when: at(11, 5, 21, 3), client: 'web', ip: '102.89.33.4', failed: true },
		{ summary: 'An administrator made you a teacher in Mathematics', event: 'role.granted', when: at(11, 4, 10, 15), actor: 'administrator' as const },
		{ summary: 'You ended your session on Lab workstation 3', event: 'session.revoked', when: at(11, 3, 11, 40), client: 'desktop' },
		{ summary: 'You created the access token Grade export script', event: 'personal_access_token.created', when: at(11, 2, 9, 2), client: 'web' },
		{ summary: 'You changed your profile', event: 'profile.changed', when: at(10, 31, 16, 5), client: 'web' },
		{ summary: 'Proctor registered Lab PC 14 for your exams', event: 'desktop.signed_in', when: at(10, 28, 14, 30), actor: 'system' as const }
	].map((entry, index) => ({
		id: boardId(1980 + index),
		createdAt: entry.when,
		event: entry.event,
		failed: entry.failed === true,
		relation: 'subject' as const,
		actor: entry.actor ?? ('self' as const),
		summary: entry.summary,
		...(entry.client === undefined ? {} : { client: entry.client }),
		...(entry.ip === undefined ? {} : { ipAddress: entry.ip })
	})),
	runs: [],
	// The board's first page of 248: the pager offers the next one.
	cursor: 'board-page-2',
	total: 248
};

/** The server inbox the notification boards draw, in the server's own English. */
const NOTIFICATIONS: AccountData = {
	section: 'notifications',
	items: [
		{ kind: 'account.desktop_registered', severity: 'attention' as const, title: 'New Desktop signed in', body: 'Lab PC 14 was registered to your account. If this wasn’t you, end its session.', when: at(11, 9, 10, 52) },
		{ kind: 'mail.delivery_failing', severity: 'failure' as const, title: 'Mail isn’t being delivered', body: 'Recent mail could not be delivered. Check the mail delivery log.', when: at(11, 9, 10, 31) },
		{ kind: 'onboarding_import.completed_with_errors', severity: 'attention' as const, title: 'Import finished with errors', body: 'Your import finished, but 3 rows could not be imported.', when: at(11, 9, 9, 47) },
		{ kind: 'execution_host.unreachable', severity: 'failure' as const, title: 'Execution host unreachable', body: 'exec-02 has not answered for 2 minutes.', when: at(11, 2, 15, 0), read: true, resolved: true },
		{ kind: 'account.role_changed', severity: 'info' as const, title: 'Your access changed', body: 'You were given the Exam manager role.', when: at(11, 2, 11, 0), read: true },
		{ kind: 'account.token_expiring', severity: 'attention' as const, title: 'Token expiring soon', body: 'A personal access token expires within 7 days. Replace it before it stops working.', when: at(10, 4, 9, 0), read: true }
	].map((item, index) => ({
		id: boardId(2000 + index),
		kind: item.kind,
		severity: item.severity,
		title: item.title,
		body: item.body,
		createdAt: item.when,
		updatedAt: item.when,
		read: item.read === true,
		resolved: item.resolved === true
	})),
	unreadCount: 3,
	syncCursor: 1207,
	cursor: 'board-older'
};

/** Account answering every read the boards draw; a change succeeds without doing anything. */
export class BoardAccount implements AccountClient {
	async request(intent: AccountIntent): Promise<AccountResponse> {
		switch (intent.kind) {
			case 'read': {
				const data = SECTIONS[intent.section];

				return data === undefined
					? { kind: 'error', reason: 'unavailable' }
					: { kind: 'data', data };
			}

			case 'readHistory':
				return { kind: 'data', data: HISTORY };
			case 'readNotifications':
				return { kind: 'data', data: NOTIFICATIONS };
			case 'readPhoto':
				return { kind: 'photo', dataUrl: INITIALS, etag: 'board-photo' };
			default:
				return { kind: 'error', reason: 'unavailable' };
		}
	}

	observe(intent: AccountIntent, listener: (response: AccountResponse) => void) {
		void this.request(intent).then(listener);

		return { dispose() { } };
	}
}
