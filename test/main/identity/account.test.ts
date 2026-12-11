/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import {
	validateAccountIntent,
	validateAccountResponse
} from '../../../src/shared/account/accountProtocol.js';
import {
	readAccountProfile,
	readAccountSessions,
	readAccountDesktops,
	readAccountNotices,
	readAccountToken,
	readAccountTokenCreation,
	readAccountTokens,
	readAccountGrantableScopes,
	readAccountHistory,
	readAccountSecurity,
	readRevokedSessionCount,
	accountHistoryQuery
} from '../../../src/main/account/accountWire.js';
import { encodeRequest } from '../../../src/main/serverApi/requestEncoding.js';
import { operationContract } from '../../../src/main/serverApi/serverContract.js';
import { SessionApi } from '../../../src/main/serverApi/sessionApi.js';
import { createAccountService, fakeAccountService, fakeUserSettingsService, withServices } from '../mainTestServices.js';
import { IAccountMainService } from '../../../src/main/account/account.js';
const historyURL = (query: Parameters<typeof accountHistoryQuery>[0]) =>
	encodeRequest('https://example.test', 'listCurrentUserAuditEvents', {
		query: accountHistoryQuery(query)
	}).url;
const id = 'y'.repeat(26);
const id2 = 'z'.repeat(26);
void test('account boundary rejects URLs, foreign resources, excessive data and unexpected actions', () => {
	for (const value of [
		{ kind: 'openSecurity', url: 'https://attacker.test' },
		{ kind: 'revokeDesktop', id: '../sessions' },
		{ kind: 'read', section: 'password' },
		{ kind: 'revokeAll' }
	]) { assert.throws(() => validateAccountIntent(value)); }

	assert.throws(() =>
		encodeRequest('https://example.test', 'revokeDesktopRegistration', {
			path: { desktop_registration_id: '../sessions' }
		})
	);
	assert.equal(operationContract('revokeDesktopRegistration').method, 'DELETE');
	assert.throws(() =>
		readAccountProfile({ id: 'b'.repeat(26) }, { principalId: id, sessionId: id })
	);
	assert.throws(() =>
		validateAccountResponse({
			kind: 'data',
			data: { section: 'sessions', sessions: Array(257).fill({}) }
		})
	);
	assert.throws(() =>
		readAccountSessions([{ user_id: 'b'.repeat(26) }], { principalId: id, sessionId: id })
	);
	assert.throws(() => readAccountDesktops([{ id, current: false, status: 'active' }], id));
});
void test('profile response is a bounded whitelist, never a raw server user or provider credential', () => {
	const data = readAccountProfile(
		{
			id,
			username: 'name',
			display_name: 'Name',
			first_name: '',
			last_name: '',
			email: 'name@example.test',
			email_verified: true,
			created_at: '2025-09-01T08:00:00Z',
			password_hash: 'SECRET',
			profile_picture_url: 'https://untrusted.test/tracker',
			profile_picture_kind: 'custom'
		},
		{ principalId: id, sessionId: id }
	);
	assert.deepEqual(data, {
		section: 'profile',
		profile: {
			username: 'name',
			displayName: 'Name',
			firstName: '',
			lastName: '',
			email: 'name@example.test',
			emailVerified: true,
			createdAt: Date.parse('2025-09-01T08:00:00Z'),
			photoKind: 'custom'
		}
	});
	assert.ok(!JSON.stringify(data).includes('SECRET'));
	assert.ok(!JSON.stringify(data).includes('untrusted'));
});

void test('account IPC binds identity, rejects extra arguments, rechecks the sender and fences closed windows', async () => {
	const { AccountIpcBridge } = await import('../../../src/main/account/accountIpc.js');
	type InvokeEvent = import('electron/main').IpcMainInvokeEvent;
	let handler: ((event: InvokeEvent, ...args: unknown[]) => unknown) | undefined;
	let authorized = true;
	let calls = 0;
	let finish: ((value: { kind: 'success' }) => void) | undefined;
	const removed: string[] = [];
	const bridge = withServices([IAccountMainService, fakeAccountService({
		async account(binding) {
			assert.deepEqual(binding, { principalId: id, sessionId: id });
			calls++;

			return new Promise((resolve) => {
				finish = resolve;
			});
		}
	})]).createInstance(AccountIpcBridge, {
		handle(channel, listener) {
			if (channel === 'prctr:authenticated:account') { handler = listener; }
		},
		removeHandler(channel) {
			removed.push(channel);
		}
	}, { principalId: id, sessionId: id }, () => {
		if (!authorized) { throw new Error('Unauthorized sender'); }
	});
	const event = {} as InvokeEvent;
	const invoke = (...args: unknown[]) => Promise.resolve(handler!(event, ...args));
	authorized = false;
	await assert.rejects(invoke({ kind: 'openSecurity' }), /Unauthorized/);
	assert.equal(calls, 0);
	authorized = true;
	await assert.rejects(invoke({ kind: 'openSecurity' }, 'extra'), /Expected one/);
	assert.equal(calls, 0);
	const pending = invoke({ kind: 'openSecurity' });
	bridge.dispose();
	finish?.({ kind: 'success' });
	assert.deepEqual(await pending, { kind: 'error', reason: 'sessionEnded' });
	assert.deepEqual(removed.sort(), ['prctr:authenticated:account', 'prctr:authenticated:account:observe']);
	await assert.rejects(invoke({ kind: 'openSecurity' }), /closed/);
	bridge.dispose();
});

void test('profile photo intents bound bytes, media types and exact strong revisions', () => {
	const etag = `"${'a'.repeat(64)}"`;
	const bytes = new Uint8Array([1, 2, 3]);
	const intent = validateAccountIntent({
		kind: 'uploadPhoto',
		bytes,
		mediaType: 'image/png',
		etag
	});
	bytes[0] = 9;
	assert.equal(intent.kind, 'uploadPhoto');
	if (intent.kind === 'uploadPhoto') { assert.equal(intent.bytes[0], 1); }

	for (const value of [
		{
			kind: 'uploadPhoto',
			bytes: new Uint8Array(5 * 1024 * 1024 + 1),
			mediaType: 'image/png',
			etag
		},
		{ kind: 'uploadPhoto', bytes, mediaType: 'image/svg+xml', etag },
		{ kind: 'removePhoto', etag: '*' },
		{ kind: 'removePhoto', etag, principalId: 'other' }
	]) { assert.throws(() => validateAccountIntent(value)); }

	assert.throws(() =>
		validateAccountResponse({ kind: 'photo', dataUrl: 'https://attacker.test/tracker', etag })
	);
	assert.throws(() =>
		validateAccountResponse({ kind: 'photo', dataUrl: 'data:image/png;base64,AAA=', etag })
	);
});

void test('profile photo transport binds image bytes and If-Match without following remote image URLs', async () => {
	const { ServerHttpTransport } =
		await import('../../../src/main/serverApi/serverHttpTransport.js');
	const { encodeRequest } = await import('../../../src/main/serverApi/requestEncoding.js');
	const { decodeResponse } = await import('../../../src/main/serverApi/responseDecoding.js');
	const etag = `"${'a'.repeat(64)}"`;
	const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
	let count = 0;
	const transport = new ServerHttpTransport(async (input, init) => {
		count++;
		assert.equal(String(input), `https://example.test/api/v1/users/${id}/profile-picture`);
		assert.equal(init?.redirect, 'manual');

		if (init?.method === 'GET') { return new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', ETag: etag } }); }

		assert.equal(init?.method, 'PUT');
		assert.equal(new Headers(init.headers).get('If-Match'), etag);
		assert.deepEqual(init.body, new Uint8Array([1, 2, 3]));

		return new Response(null, { status: 204 });
	});
	const read = encodeRequest('https://example.test', 'getUserProfilePicture', {
		path: { user_id: id }
	});
	const photo = decodeResponse(read.operation, await transport.send(read));
	assert.deepEqual(Buffer.from(photo.value as Uint8Array), bytes);
	assert.equal(photo.headers.etag, etag);
	const upload = encodeRequest('https://example.test', 'uploadUserProfilePicture', {
		path: { user_id: id },
		header: { 'If-Match': etag },
		mediaType: 'image/png',
		body: new Uint8Array([1, 2, 3])
	});
	await transport.send(upload);
	assert.equal(count, 2);
	assert.throws(() =>
		encodeRequest('https://example.test', 'removeUserProfilePicture', {
			path: { user_id: 'me' }
		})
	);
});

const photoEtag = `"${'a'.repeat(64)}"`;

/** Reads the signed-in person's photo from a server answering with these bytes. */
async function readPhoto(t: TestContext, type: string, bytes: Buffer) {
	const binding = { principalId: id, sessionId: id2 };
	const api = new SessionApi({
		binding,
		origin: 'https://example.test',
		execute: async () => ({ status: 200, headers: { 'content-type': type, etag: photoEtag }, bytes })
	});
	t.after(() => api.dispose());

	return createAccountService({ apiForSession: () => api }).account(binding, { kind: 'readPhoto' });
}

void test('a custom account photo reaches the window as the server JPEG', async (t) => {
	const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);

	assert.deepEqual(await readPhoto(t, 'image/jpeg', jpeg), {
		kind: 'photo',
		dataUrl: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
		etag: photoEtag
	});
});

void test('a default account photo reaches the window as the server SVG', async (t) => {
	const picture = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E3EEF9"/></svg>');

	assert.deepEqual(await readPhoto(t, 'image/svg+xml', picture), {
		kind: 'photo',
		dataUrl: `data:image/svg+xml;base64,${picture.toString('base64')}`,
		etag: photoEtag
	});
});

void test('an account photo labelled JPEG that is not one is refused', async (t) => {
	assert.deepEqual(await readPhoto(t, 'image/jpeg', Buffer.from('<svg/>')), { kind: 'error', reason: 'unavailable' });
});

void test('closing an authenticated window fences settings requests waiting for the initial server read', async () => {
	const { bindWindowUserSettings } =
		await import('../../../src/main/settings/userSettingsWindow.js');
	type InvokeEvent = import('electron/main').IpcMainInvokeEvent;
	type Snapshot =
		import('../../../src/shared/settings/userSettingsSession.js').UserSettingsSnapshot;
	let release!: (snapshot: Snapshot) => void;
	const read = new Promise<Snapshot>((resolve) => {
		release = resolve;
	});
	const handlers = new Map<string, (event: InvokeEvent, ...args: unknown[]) => unknown>();
	const frame = {};
	const contents = {
		id: 32,
		mainFrame: frame,
		isDestroyed: () => false,
		send: () => {
			throw new Error('A closed window received settings');
		}
	} as unknown as import('electron/main').WebContents;
	const event = { sender: contents, senderFrame: frame } as InvokeEvent;
	let commits = 0;
	const binding = bindWindowUserSettings(
		{
			handle: (name, handler) => {
				handlers.set(name, handler);
			},
			removeHandler: (name) => {
				handlers.delete(name);
			}
		},
		contents,
		{ principalId: id, sessionId: id },
		fakeUserSettingsService({
			readSettings: async () => read,
			commitSettings: async () => {
				commits++;

				return { kind: 'success', revision: 'revision' };
			},
			onDidChangeSettings: () => ({ dispose() { } })
		})
	);
	const pending = Promise.resolve(
		handlers.get('prctr:authenticated:settings:commit')!(event, {
			source: '{}',
			expectedRevision: 'before',
			idempotencyKey: 'settings-pending'
		})
	);
	const rejected = assert.rejects(pending, /bound AuthenticatedWindow/);
	binding.dispose();
	release({
		acknowledged: { source: '{}', revision: 'before' },
		writable: true
	});
	await rejected;
	assert.equal(commits, 0);
	assert.equal(handlers.size, 0);
});

void test('settings changed elsewhere reach an open authenticated window until it closes', async () => {
	const { bindWindowUserSettings } =
		await import('../../../src/main/settings/userSettingsWindow.js');
	type Snapshot =
		import('../../../src/shared/settings/userSettingsSession.js').UserSettingsSnapshot;
	let latest: Snapshot = { acknowledged: { source: '{}', revision: 'before' }, writable: true };
	let announce: ((revision: string | undefined) => void) | undefined;
	let subscriptions = 0;
	const sent: { revision: string; source: string }[] = [];
	const contents = {
		id: 33,
		mainFrame: {},
		isDestroyed: () => false,
		send: (_channel: string, projection: { revision: string; source: string }) =>
			sent.push({ revision: projection.revision, source: projection.source })
	} as unknown as import('electron/main').WebContents;
	const binding = bindWindowUserSettings(
		{ handle: () => { }, removeHandler: () => { } },
		contents,
		{ principalId: id, sessionId: id },
		fakeUserSettingsService({
			readSettings: async () => latest,
			commitSettings: async () => ({ kind: 'unavailable' }),
			onDidChangeSettings: (_binding, listener) => {
				subscriptions++;
				announce = listener;

				return {
					dispose() {
						announce = undefined;
					}
				};
			}
		})
	);
	while (!announce) { await new Promise((resolve) => setImmediate(resolve)); }
	assert.equal(subscriptions, 1);
	latest = {
		acknowledged: { source: '{"editor.fontSize":18}', revision: 'after' },
		writable: true
	};
	announce('after');
	while (sent.length === 0) { await new Promise((resolve) => setImmediate(resolve)); }
	assert.deepEqual(sent, [{ revision: 'after', source: '{"editor.fontSize":18}' }]);
	binding.dispose();
	assert.equal(announce, undefined);
});

void test('token, verification and notice intents are exact and bounded', () => {
	const create = {
		kind: 'createToken',
		description: 'Registrar tool',
		scopes: ['exam.view'],
		expiresAt: 1798761600000
	};
	assert.deepEqual(validateAccountIntent(create), create);
	assert.deepEqual(validateAccountIntent({ ...create, academicUnitId: id }), {
		...create,
		academicUnitId: id
	});
	assert.deepEqual(validateAccountIntent({ kind: 'requestEmailVerification' }), {
		kind: 'requestEmailVerification'
	});

	for (const kind of ['disableToken', 'enableToken', 'revokeToken']) { assert.deepEqual(validateAccountIntent({ kind, id }), { kind, id }); }

	for (const section of ['tokens', 'notices']) {
		assert.deepEqual(validateAccountIntent({ kind: 'read', section }), {
			kind: 'read',
			section
		});
	}

	for (const value of [
		{ ...create, credential: 'x' },
		{ ...create, description: '' },
		{ ...create, description: '   ' },
		{ ...create, description: 'a'.repeat(257) },
		{ ...create, description: 'line\nbreak' },
		{ ...create, scopes: [] },
		{ ...create, scopes: ['exam.view', 'exam.view'] },
		{ ...create, scopes: ['Examinations Read'] },
		{ ...create, scopes: Array.from({ length: 65 }, (_, i) => `scope${i}`) },
		{ ...create, expiresAt: '2026-01-01T00:00:00Z' },
		{ ...create, expiresAt: 0 },
		{ ...create, academicUnitId: '../units' },
		{ kind: 'createToken' },
		{ kind: 'revokeToken', id: '../me' },
		{ kind: 'enableToken', id, extra: true },
		{ kind: 'requestEmailVerification', email: 'other@example.test' }
	]) { assert.throws(() => validateAccountIntent(value)); }
});

const tokenBinding = { principalId: id, sessionId: id };
const rawToken = {
	id,
	user_id: id,
	description: 'Tool',
	scopes: ['exam.view'],
	academic_unit_id: id,
	expires_at: '2027-01-01T00:00:00Z',
	last_used_at: '2026-03-01T00:00:00Z',
	revoked_at: '2026-04-01T00:00:00Z',
	created_at: '2026-01-01T00:00:00Z',
	updated_at: '2026-01-01T00:00:00Z',
	credential: 'SECRET'
};
const tokenCredential = `pat_${'x'.repeat(40)}`;

void test('a token is read with only the fields the app shows', () => {
	assert.deepEqual(readAccountTokens({ items: [rawToken] }, tokenBinding), {
		section: 'tokens',
		tokens: [
			{
				id,
				description: 'Tool',
				scopes: ['exam.view'],
				academicUnitId: id,
				expiresAt: Date.parse('2027-01-01T00:00:00Z'),
				lastUsedAt: Date.parse('2026-03-01T00:00:00Z'),
				revokedAt: Date.parse('2026-04-01T00:00:00Z'),
				createdAt: Date.parse('2026-01-01T00:00:00Z')
			}
		]
	});
});

void test('a token read never carries its credential', () => {
	assert.ok(!JSON.stringify(readAccountTokens({ items: [rawToken] }, tokenBinding)).includes('SECRET'));
});

void test('token lists the server could not have sent are refused', () => {
	for (const [what, items] of [
		['another person’s token', [{ ...rawToken, user_id: 'b'.repeat(26) }]],
		['the same token twice', [rawToken, rawToken]],
		['scopes that are not a list', [{ ...rawToken, scopes: 'exam.view' }]],
		['a disabled date that is a number', [{ ...rawToken, disabled_at: 0 }]],
		['a revoked date that is null', [{ ...rawToken, revoked_at: null }]],
		['a creation date that is a number', [{ ...rawToken, created_at: 1 }]]
	] as const) { assert.throws(() => readAccountTokens({ items }, tokenBinding), what); }
});

void test('a token read for another id is refused', () => {
	assert.throws(() => readAccountToken(rawToken, tokenBinding, 'b'.repeat(26)));
});

void test('a token creation is read with its credential', () => {
	assert.equal(readAccountTokenCreation({ token: rawToken, credential: tokenCredential }, tokenBinding).kind, 'tokenCreated');
});

void test('a token creation without a well-formed credential is refused', () => {
	for (const [what, value] of [
		['no credential', { token: rawToken }],
		['a short credential', { token: rawToken, credential: 'short' }],
		['a credential with a trailing space', { token: rawToken, credential: `${tokenCredential} ` }],
		['an extra field', { token: rawToken, credential: tokenCredential, extra: 1 }]
	] as const) { assert.throws(() => readAccountTokenCreation(value, tokenBinding), what); }
});

const rawNotice = {
	retirement_id: id,
	exam_id: id,
	exam_title: 'Algorithms final',
	exam_sitting_id: id,
	sitting_start_at: '2025-12-20T09:00:00Z',
	sitting_end_at: '2025-12-20T12:00:00Z',
	submission_id: id,
	category: 'browser_activity',
	state: 'canceled',
	created_at: '2026-01-01T00:00:00Z',
	retire_after: '2026-01-01T23:00:00Z',
	delivery_state: 'canceled',
	canceled_at: '2026-01-01T12:00:00.5Z',
	delivery_error_code: 'mail.unavailable'
};

void test('a retention notice is read in the app’s names, with when it was cancelled', () => {
	assert.deepEqual(readAccountNotices({ items: [rawNotice] }), {
		section: 'notices',
		notices: [
			{
				retirementId: id,
				examId: id,
				examTitle: 'Algorithms final',
				examSittingId: id,
				sittingStartAt: Date.parse('2025-12-20T09:00:00Z'),
				sittingEndAt: Date.parse('2025-12-20T12:00:00Z'),
				submissionId: id,
				category: 'browser_activity',
				state: 'canceled',
				createdAt: Date.parse('2026-01-01T00:00:00Z'),
				retireAfter: Date.parse('2026-01-01T23:00:00Z'),
				deliveryState: 'canceled',
				canceledAt: Date.parse('2026-01-01T12:00:00.5Z')
			}
		],
		more: false
	});
});

void test('notice pages the server could not have sent are refused', () => {
	for (const [what, value] of [
		['no items', {}],
		['an unknown category', { items: [{ ...rawNotice, category: 'other' }] }],
		['a date in words', { items: [{ ...rawNotice, created_at: 'yesterday' }] }],
		['a date as a number', { items: [{ ...rawNotice, created_at: 1 }] }],
		['an unknown state', { items: [{ ...rawNotice, state: 'cancelled' }] }],
		['a cancelled date that is null', { items: [{ ...rawNotice, canceled_at: null }] }],
		['the same notice twice', { items: [rawNotice, rawNotice] }],
		['more than a page', { items: Array(201).fill(rawNotice) }],
		['an oversized cursor', { items: [], next_cursor: 'x'.repeat(257) }]
	] as const) { assert.throws(() => readAccountNotices(value), what); }
});

void test('a notices answer whose more flag is not a boolean is refused', () => {
	assert.throws(() =>
		validateAccountResponse({ kind: 'data', data: { section: 'notices', notices: [], more: 'yes' } })
	);
});

void test('token and verification operations have exact methods and refuse bodies on reads', () => {
	const method = (operation: Parameters<typeof operationContract>[0]) =>
		operationContract(operation).method;
	assert.equal(method('listPersonalAccessTokens'), 'GET');
	assert.equal(method('createPersonalAccessToken'), 'POST');
	assert.equal(method('revokePersonalAccessToken'), 'DELETE');
	assert.equal(method('disablePersonalAccessToken'), 'POST');
	assert.equal(method('enablePersonalAccessToken'), 'POST');
	assert.equal(method('requestEmailVerification'), 'POST');
	assert.equal(method('listRetentionNotices'), 'GET');
	assert.equal(method('listGrantablePersonalAccessTokenScopes'), 'GET');
	assert.equal(method('revokeOtherCurrentUserSessions'), 'POST');
	assert.throws(() =>
		encodeRequest('https://example.test', 'listPersonalAccessTokens', { body: {} } as never)
	);
	assert.throws(() =>
		encodeRequest('https://example.test', 'revokePersonalAccessToken', {
			path: { personal_access_token_id: '..' }
		})
	);
});

const otherSession = 'b'.repeat(26);
const thisWindow = { principalId: id, sessionId: id };

function rawSession(sid: string, current: boolean) {
	return {
		id: sid,
		user_id: id,
		current,
		client_type: 'web',
		authentication_method: 'password',
		authentication_strength: 'single_factor',
		created_at: '2026-01-01T00:00:00Z',
		last_activity_at: '2026-01-02T00:00:00Z',
		expires_at: '2026-02-01T00:00:00Z'
	};
}

const desktopRegistration = 'r'.repeat(26);
const rawDesktopSession = {
	...rawSession(id, true),
	client_type: 'desktop',
	desktop_platform: 'darwin',
	device_name: 'ignored for a Desktop',
	authentication_strength: 'multi_factor',
	mfa_completed_at: '2026-01-01T00:05:00Z',
	desktop_registration_id: desktopRegistration,
	desktop_registration_display_name: 'Amara’s MacBook Pro',
	device_id: 'secret-device',
	desktop_build_id: 'build'
};

void test('the server’s current mark is kept for this window’s session only', () => {
	const data = readAccountSessions(
		{ items: [rawSession(id, true), rawSession(otherSession, false)] },
		thisWindow
	);

	assert.ok(data.section === 'sessions');
	assert.deepEqual(data.sessions.map((session) => session.current), [true, false]);
});

void test('a current mark on another session is refused', () => {
	assert.throws(() => readAccountSessions({ items: [rawSession(otherSession, true)] }, thisWindow));
});

void test('this window’s session without the current mark is refused', () => {
	assert.throws(() => readAccountSessions({ items: [rawSession(id, false)] }, thisWindow));
});

// A Desktop Session carries the registration that names it and how it was verified.
void test('a Desktop Session is named by its registration and says how it was verified', () => {
	assert.deepEqual(readAccountSessions({ items: [rawDesktopSession] }, thisWindow), {
		section: 'sessions',
		sessions: [
			{
				id,
				current: true,
				name: 'ignored for a Desktop',
				client: 'desktop',
				platform: 'darwin',
				method: 'password',
				authenticationStrength: 'multi_factor',
				mfaCompletedAt: Date.parse('2026-01-01T00:05:00Z'),
				desktopRegistrationId: desktopRegistration,
				desktopRegistrationName: 'Amara’s MacBook Pro',
				createdAt: Date.parse('2026-01-01T00:00:00Z'),
				lastActivityAt: Date.parse('2026-01-02T00:00:00Z'),
				expiresAt: Date.parse('2026-02-01T00:00:00Z')
			}
		]
	});
});

void test('a Desktop Session leaves out its device id', () => {
	assert.ok(
		!JSON.stringify(readAccountSessions({ items: [rawDesktopSession] }, thisWindow)).includes('secret-device')
	);
});

void test('sessions the server could not have sent are refused', () => {
	for (const [what, session] of [
		['a registration id that is a path', { ...rawSession(id, true), desktop_registration_id: '../x' }],
		['no authentication strength', { ...rawSession(id, true), authentication_strength: undefined }]
	] as const) { assert.throws(() => readAccountSessions({ items: [session] }, thisWindow), what); }
});

void test('ending the other sessions reads how many ended', () => {
	assert.deepEqual(readRevokedSessionCount({ revoked_session_count: 2 }), {
		kind: 'sessionsEnded',
		count: 2
	});
});

void test('a count of ended sessions the server could not have sent is refused', () => {
	assert.throws(() => readRevokedSessionCount({ revoked_session_count: -1 }), 'a negative count');
	assert.throws(() => readRevokedSessionCount({ revoked_session_count: 1, extra: true }), 'an extra field');
});

void test('two-step status maps method, dates and the issued recovery-code set', () => {
	const data = readAccountSecurity(
		{ password: true, providers: [] },
		{
			service_enabled: true,
			enabled: true,
			pending: false,
			mfa_recovery_required: false,
			recovery_codes_remaining: 7,
			recovery_codes_total: 10,
			recovery_codes_generated_at: '2026-01-01T00:00:00Z',
			method: 'authenticator_app',
			enabled_at: '2025-12-01T00:00:00Z',
			password_changed_at: '2025-11-01T00:00:00Z',
			authentication_method: 'password'
		}
	);
	assert.deepEqual(data.section === 'security' && data.security.mfa, {
		available: true,
		enabled: true,
		pending: false,
		recoveryRequired: false,
		recoveryCodesRemaining: 7,
		recoveryCodesTotal: 10,
		recoveryCodesGeneratedAt: Date.parse('2026-01-01T00:00:00Z'),
		enabledAt: Date.parse('2025-12-01T00:00:00Z'),
		passwordChangedAt: Date.parse('2025-11-01T00:00:00Z'),
		method: 'authenticatorApp'
	});
	assert.throws(() =>
		readAccountSecurity(
			{ password: true, providers: [] },
			{
				service_enabled: true,
				enabled: true,
				pending: false,
				mfa_recovery_required: false,
				recovery_codes_remaining: 7,
				recovery_codes_total: 10,
				method: 'sms'
			}
		)
	);
});

void test('grantable scopes are bounded and refer only to listed Academic Units', () => {
	const unit = 'u'.repeat(26);
	const raw = {
		scopes: [
			{
				name: 'exam.view',
				title: 'View exams',
				description: 'See exams.',
				resource_types: ['exam'],
				institution_wide: false,
				academic_unit_ids: [unit]
			}
		],
		academic_units: [{ id: unit, display_name: 'Computer Science' }],
		academic_units_has_more: true
	};
	assert.deepEqual(readAccountGrantableScopes(raw), {
		section: 'grantableScopes',
		grantable: {
			scopes: [
				{
					name: 'exam.view',
					title: 'View exams',
					description: 'See exams.',
					institutionWide: false,
					academicUnitIds: [unit]
				}
			],
			academicUnits: [{ id: unit, name: 'Computer Science' }],
			moreAcademicUnits: true
		}
	});
	assert.throws(() =>
		readAccountGrantableScopes({
			...raw,
			scopes: [{ ...raw.scopes[0], academic_unit_ids: ['v'.repeat(26)] }]
		})
	);
	assert.throws(() =>
		readAccountGrantableScopes({ ...raw, scopes: [raw.scopes[0], raw.scopes[0]] })
	);
	assert.throws(() =>
		readAccountGrantableScopes({ ...raw, scopes: [{ ...raw.scopes[0], name: 'Exam View' }] })
	);
});

void test('history with no filter asks for the first ten entries', () => {
	assert.equal(historyURL({}), 'https://example.test/api/v1/users/me/audits?limit=10');
});

void test('history sends its filters in the server names', () => {
	assert.equal(
		historyURL({
			createdAfter: Date.parse('2026-01-01T00:00:00Z'),
			createdBefore: Date.parse('2026-02-01T00:00:00Z'),
			events: ['sign_in.failed', 'sign_out'],
			status: 'fail',
			relation: 'subject',
			cursor: 'opaque/+='
		}),
		'https://example.test/api/v1/users/me/audits?limit=10&cursor=opaque%2F%2B%3D&created_after=2026-01-01T00%3A00%3A00.000Z&created_before=2026-02-01T00%3A00%3A00.000Z&event=sign_in.failed&event=sign_out&status=fail&relation=subject'
	);
});

void test('the last page of history is read oldest first with exactly what is left', () => {
	assert.equal(
		historyURL({ order: 'asc', limit: 4 }),
		'https://example.test/api/v1/users/me/audits?limit=4&order=asc'
	);
});

void test('history intents outside the contract are refused', () => {
	for (const intent of [
		{ kind: 'readHistory', events: ['made.up'] },
		{ kind: 'readHistory', events: [] },
		{ kind: 'readHistory', status: 'maybe' },
		{ kind: 'readHistory', createdAfter: 10, createdBefore: 10 },
		{ kind: 'readHistory', cursor: 'has space' },
		{ kind: 'readHistory', order: 'sideways' },
		{ kind: 'readHistory', limit: 0 },
		{ kind: 'readHistory', limit: 51 },
		{ kind: 'readHistory', limit: 2.5 },
		{ kind: 'readHistory', url: 'https://attacker.test' }
	]) { assert.throws(() => validateAccountIntent(intent), JSON.stringify(intent)); }
});

const historyEntry = {
	id,
	created_at: '2026-01-01T00:00:00Z',
	event: 'sign_in.failed',
	status: 'fail',
	relation: 'subject',
	actor: { kind: 'self' },
	resource: { type: 'user', id },
	error_code: 'authentication.invalid_credentials',
	summary: 'Sign-in failed: wrong password.',
	client_type: 'web',
	ip_address: '81.2.69.160'
};

const shownEntry = {
	id,
	createdAt: Date.parse('2026-01-01T00:00:00Z'),
	event: 'sign_in.failed',
	failed: true,
	relation: 'subject',
	actor: 'self',
	summary: 'Sign-in failed: wrong password.',
	client: 'web',
	ipAddress: '81.2.69.160'
};

const historyRun = { start: 0, length: 2, summary: 'You failed to sign in 2 times' };

void test('a history page is read with only what the app shows, and its cursor', () => {
	assert.deepEqual(readAccountHistory({ items: [historyEntry], next_cursor: 'next' }), {
		section: 'history',
		entries: [shownEntry],
		runs: [],
		cursor: 'next'
	});
});

void test('a history page carries its total and whether it is a lower bound', () => {
	assert.deepEqual(readAccountHistory({ items: [historyEntry], total: 10000, total_is_lower_bound: true }), {
		section: 'history',
		entries: [shownEntry],
		runs: [],
		total: 10000,
		totalIsLowerBound: true
	});
});

void test('a run of repeated entries keeps its summary', () => {
	const page = readAccountHistory({
		items: [historyEntry, { ...historyEntry, id: id2 }],
		runs: [historyRun]
	});

	assert.ok(page.section === 'history');
	assert.equal(page.runs[0]?.summary, historyRun.summary);
});

// A run must cover two or more entries on the page and never overlap another.
void test('runs that cover one entry, run past the page or overlap are refused', () => {
	for (const [what, runs] of [
		['one entry', [{ ...historyRun, length: 1 }]],
		['past the page', [{ ...historyRun, length: 3 }]],
		['overlapping', [historyRun, historyRun]]
	] as const) {
		assert.throws(
			() => readAccountHistory({ items: [historyEntry, { ...historyEntry, id: id2 }], runs }),
			what
		);
	}
});

void test('an event the app does not know yet is kept', () => {
	const page = readAccountHistory({ items: [{ ...historyEntry, event: 'passkey.added' }] });

	assert.ok(page.section === 'history');
	assert.equal(page.entries[0]!.event, 'passkey.added');
});

void test('history pages the server could not have sent are refused', () => {
	for (const [what, value] of [
		['a negative total', { items: [historyEntry], total: -1 }],
		['an unknown status', { items: [{ ...historyEntry, status: 'partial' }] }],
		['an unknown actor', { items: [{ ...historyEntry, actor: { kind: 'person' } }] }],
		['the same entry twice', { items: [historyEntry, historyEntry] }],
		['no summary', { items: [{ ...historyEntry, summary: undefined }] }],
		['an oversized summary', { items: [{ ...historyEntry, summary: 'x'.repeat(2049) }] }]
	] as const) { assert.throws(() => readAccountHistory(value), what); }
});

void test('Confirm it’s you intents are kept as sent', () => {
	for (const intent of [{ kind: 'reauthenticate' }, { kind: 'cancelReauthentication' }]) { assert.deepEqual(validateAccountIntent(intent), intent, intent.kind); }
});

void test('a Confirm it’s you intent that names a page is refused', () => {
	assert.throws(() => validateAccountIntent({ kind: 'reauthenticate', url: 'https://x.test' }));
});

void test('rename intents outside the contract are refused', () => {
	for (const value of [
		{ kind: 'renameSession', id: otherSession },
		{ kind: 'renameSession', id: otherSession, name: '' },
		{ kind: 'renameSession', id: otherSession, name: '   ' },
		{ kind: 'renameSession', id: otherSession, name: 'x'.repeat(129) },
		{ kind: 'renameSession', id: otherSession, name: 'Lab\u0007PC' },
		{ kind: 'renameDesktop', id: '../sessions', name: 'Lab PC' },
		{ kind: 'renameDesktop', id: desktopRegistration, name: 'Lab PC', url: 'https://x.test' }
	]) { assert.throws(() => validateAccountIntent(value), JSON.stringify(value)); }
});

void test('a desktop rename intent is kept as sent', () => {
	assert.deepEqual(validateAccountIntent({ kind: 'renameDesktop', id, name: 'Lab PC' }), {
		kind: 'renameDesktop',
		id,
		name: 'Lab PC'
	});
});

const renameAt = '2026-01-01T00:00:00Z';

function renameJson(value: unknown, status = 200) {
	return {
		status,
		headers: { 'content-type': 'application/json' },
		bytes: new TextEncoder().encode(JSON.stringify(value))
	};
}

function renameRefused(code: string, fields?: Record<string, string>) {
	return renameJson({ type: 'about:blank', title: 'Refused', status: 409, code, fields }, 409);
}

const renamedSession = renameJson({
	id: otherSession,
	user_id: id,
	current: false,
	client_type: 'web',
	authentication_method: 'password',
	authentication_strength: 'single_factor',
	mfa_recovery_required: false,
	mfa_enrollment_required: false,
	device_name: 'Lab PC',
	authenticated_at: renameAt,
	created_at: renameAt,
	updated_at: renameAt,
	last_activity_at: renameAt,
	idle_expires_at: renameAt,
	expires_at: renameAt
});

const renamedDesktop = renameJson({
	id: desktopRegistration,
	display_name: 'Lab PC',
	desktop_release: '1.0.0',
	desktop_build_id: 'build',
	platform: 'darwin',
	architecture: 'arm64',
	realtime_protocol: 1,
	created_at: renameAt,
	last_used_at: renameAt,
	status: 'active',
	current: true
});

interface Renaming {
	readonly requests: { method: string; url: string; body: unknown }[];
	rename(intent: Parameters<ReturnType<typeof createAccountService>['account']>[1]): Promise<unknown>;
}

/** An Account service on this window's Session, whose server answers every request with `answer`. */
function renaming(t: TestContext, answer: ReturnType<typeof renameJson>): Renaming {
	const requests: Renaming['requests'] = [];
	const api = new SessionApi({
		binding: thisWindow,
		origin: 'https://example.edu',
		execute: async (request) => {
			requests.push({
				method: request.method,
				url: new URL(request.url).pathname,
				body: JSON.parse(String(request.body))
			});

			return answer;
		}
	});
	t.after(() => api.dispose());
	const service = createAccountService({
		apiForSession: () => api,
		currentRegistration: () => desktopRegistration
	} as never);

	return { requests, rename: (intent) => service.account(thisWindow, intent) };
}

void test('renaming a Session patches its device name', async (t) => {
	const server = renaming(t, renamedSession);

	assert.deepEqual(await server.rename({ kind: 'renameSession', id: otherSession, name: 'Lab PC' }), {
		kind: 'success'
	});
	assert.deepEqual(server.requests, [
		{ method: 'PATCH', url: `/api/v1/users/me/sessions/${otherSession}`, body: { device_name: 'Lab PC' } }
	]);
});

void test('renaming a Session its desktop names says which desktop to rename', async (t) => {
	const server = renaming(
		t,
		renameRefused('session.desktop_named_by_registration', { desktop_registration_id: desktopRegistration })
	);

	assert.deepEqual(await server.rename({ kind: 'renameSession', id, name: 'Lab PC' }), {
		kind: 'namedByDesktop',
		desktopRegistrationId: desktopRegistration
	});
});

void test('a desktop-named refusal that names no desktop is a conflict', async (t) => {
	const server = renaming(t, renameRefused('session.desktop_named_by_registration', {}));

	assert.deepEqual(await server.rename({ kind: 'renameSession', id, name: 'Lab PC' }), {
		kind: 'error',
		reason: 'conflict'
	});
});

void test('renaming a desktop patches its display name', async (t) => {
	const server = renaming(t, renamedDesktop);

	assert.deepEqual(
		await server.rename({ kind: 'renameDesktop', id: desktopRegistration, name: 'Lab PC' }),
		{ kind: 'success' }
	);
	assert.deepEqual(server.requests, [
		{
			method: 'PATCH',
			url: `/api/v1/users/me/desktop-registrations/${desktopRegistration}`,
			body: { display_name: 'Lab PC' }
		}
	]);
});

void test('renaming a revoked desktop is a conflict', async (t) => {
	const server = renaming(t, renameRefused('desktop_registration.revoked'));

	assert.deepEqual(
		await server.rename({ kind: 'renameDesktop', id: desktopRegistration, name: 'Lab PC' }),
		{ kind: 'error', reason: 'conflict' }
	);
});

void test('Sessions and registered desktops refresh on the server event that covers both', async () => {
	const subscriptions: string[] = [];
	const polls: number[] = [];
	const refreshed: unknown[] = [];
	const api = {
		reads: {
			observe: (
				_k: unknown,
				_r: unknown,
				_l: unknown,
				options: { pollIntervalMs: number }
			) => {
				polls.push(options.pollIntervalMs);

				return { dispose() { } };
			},
			refresh: (key: unknown) => void refreshed.push(key),
			refreshTags: (tags: unknown) => void refreshed.push(tags)
		},
		events: {
			on: (name: string, _scope: undefined, listener: () => void) => {
				subscriptions.push(name);
				listener();

				return { accepted: Promise.resolve(true), dispose() { } };
			}
		}
	};
	const service = createAccountService({
		apiForSession: () => api as never,
		currentRegistration: () => id,
		signOut: async () => { },
		endRevokedDesktop: async () => { },
		reauthenticate: async () => 'success',
		cancelReauthentication: () => { }
	} as never);
	const binding = { principalId: id, sessionId: id };

	for (const section of ['sessions', 'desktops', 'profile', 'security'] as const) { service.observeAccount(binding, { kind: 'read', section }, () => { }).dispose(); }

	assert.deepEqual(subscriptions, [
		'current_user.sessions.changed',
		'current_user.sessions.changed',
		'user_profile_picture_changed'
	]);
	assert.deepEqual(polls, [300_000, 300_000, 300_000, 60_000]);
	assert.deepEqual(refreshed, [
		['account/sessions', 'account/desktops'],
		['account/sessions', 'account/desktops'],
		['account/profile']
	]);
});

void test('another sign-in is offered only when it is not linked, and linking opens only its page', async () => {
	const security = readAccountSecurity(
		{
			password: true,
			providers: [{ id, provider_id: 'microsoft', display_name: 'Microsoft', type: 'oidc' }]
		},
		undefined,
		{
			items: [
				{ id: 'microsoft', display_name: 'Microsoft', type: 'oidc' },
				{ id: 'campus-cas', display_name: 'Campus sign-in (CAS)', type: 'cas' }
			]
		}
	);
	assert.deepEqual(security.section === 'security' && security.security.linkable, [
		{ id: 'campus-cas', name: 'Campus sign-in (CAS)', type: 'cas' }
	]);

	for (const value of [
		{ kind: 'linkProvider' },
		{ kind: 'linkProvider', providerId: '../users' },
		{ kind: 'linkProvider', providerId: 'cas', returnTo: 'https://x.test' }
	]) { assert.throws(() => validateAccountIntent(value), JSON.stringify(value)); }

	const binding = { principalId: id, sessionId: id2 };
	const opened: string[] = [];
	let redirect = 'https://sso.example.edu/cas/login?service=x';
	const api = new SessionApi({
		binding,
		origin: 'https://example.edu',
		execute: async (request) => {
			assert.equal(request.method, 'POST');
			assert.equal(
				new URL(request.url).pathname,
				'/api/v1/authentication-methods/providers/campus-cas/connect'
			);
			assert.deepEqual(JSON.parse(String(request.body)), { return_to: '/account/security' });

			return {
				status: 201,
				headers: { 'content-type': 'application/json' },
				bytes: new TextEncoder().encode(
					JSON.stringify({ redirect_url: redirect, expires_at: '2026-01-01T00:10:00Z' })
				)
			};
		}
	});
	const service = createAccountService({
		apiForSession: () => api,
		currentRegistration: () => id,
		openBrowser: async (url: string) => void opened.push(url)
	} as never);

	try {
		assert.deepEqual(
			await service.account(binding, { kind: 'linkProvider', providerId: 'campus-cas' }),
			{ kind: 'success' }
		);
		assert.deepEqual(opened, [redirect]);
		// A plain-HTTP page elsewhere is never handed to the browser.
		redirect = 'http://attacker.test/login';
		const refused = await service.account(binding, {
			kind: 'linkProvider',
			providerId: 'campus-cas'
		});
		assert.equal(refused.kind, 'error');
		assert.equal(opened.length, 1);
	} finally {
		api.dispose();
	}
});

void test('the security page reads linked and offered sign-ins with two-step status', async () => {
	const binding = { principalId: id, sessionId: id2 };
	const json = (value: unknown) => ({
		status: 200,
		headers: { 'content-type': 'application/json' },
		bytes: new TextEncoder().encode(JSON.stringify(value))
	});
	const api = new SessionApi({
		binding,
		origin: 'https://example.edu',
		execute: async (request) => {
			const path = new URL(request.url).pathname;
			if (path === '/api/v1/auth/providers') { return json({ items: [] }); }

			if (path === '/api/v1/authentication-methods') { return json({ password: true, providers: [] }); }

			return json({
				service_enabled: true,
				enabled: false,
				pending: false,
				mfa_recovery_required: false,
				recovery_codes_remaining: 0,
				recovery_codes_total: 0
			});
		}
	});
	const service = createAccountService({
		apiForSession: () => api,
		currentRegistration: () => id
	} as never);

	try {
		const result = await service.account(binding, { kind: 'read', section: 'security' });
		assert.equal(result.kind, 'data', JSON.stringify(result));
	} finally {
		api.dispose();
	}
});
