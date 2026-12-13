/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import type { IpcMainInvokeEvent } from 'electron/main';
import {
	administrationChanges,
	administrationReads,
	validateAdministrationIntent,
	validateAdministrationResponse,
	type AdministrationIntent
} from '../../../src/shared/administration/administrationProtocol.js';
import {
	AdministrationService,
	administrationOperationOf,
	administrationOperations,
	exportFileName,
	guardAdministrationApi,
	requiresIdempotencyKey,
	type AdministrationFileHost,
} from '../../../src/main/administration/administrationService.js';
import type { AdministrationChangeIntent } from '../../../src/shared/administration/administrationProtocol.js';
import { AdministrationIpcBridge } from '../../../src/main/administration/administrationIpc.js';
import { ServerApiError, type ApiOperationId } from '../../../src/shared/serverApi/serverApi.js';
import { operationContract } from '../../../src/main/serverApi/serverContract.js';
import type { EncodedApiRequest } from '../../../src/main/serverApi/requestEncoding.js';
import { SessionApi } from '../../../src/main/serverApi/sessionApi.js';
import type { HttpResponse } from '../../../src/main/serverApi/serverHttpTransport.js';
import { createAdministrationService, fakeAdministrationService, type SessionFake, withServices } from '../mainTestServices.js';
import { IAdministrationMainService } from '../../../src/main/administration/administration.js';

const id = 'y'.repeat(26);
const other = 'b'.repeat(26);
const binding = Object.freeze({ principalId: id, sessionId: other });
const origin = 'https://example.edu';
const at = '2026-01-01T00:00:00Z';

function json(value: unknown, status = 200): HttpResponse {
	return {
		status,
		headers: { 'content-type': 'application/json' },
		bytes: new TextEncoder().encode(JSON.stringify(value))
	};
}

function problem(status: number, code: string, fields?: Record<string, string>): HttpResponse {
	return json(
		{
			type: 'about:blank',
			title: 'Refused',
			status,
			code,
			...(fields ? { fields } : {})
		},
		status
	);
}

function userDto(overrides: Record<string, unknown> = {}) {
	return {
		id,
		username: 'ada',
		display_name: 'Ada\u0007 Lovelace',
		first_name: 'Ada',
		last_name: 'Lovelace',
		email: 'ada@example.edu',
		email_verified: true,
		created_at: at,
		updated_at: at,
		profile_picture_kind: 'custom',
		profile_picture_url: 'https://tracker.example/pixel',
		...overrides
	};
}

const retentionPolicyDto = {
	revision: 3,
	audit_retention_days: 365,
	browser_activity_retention_days: 30,
	deletion_grace_days: 7,
	export_retention_days: 7,
	integrity_retention_days: 365,
	security_operational_retention_days: 90,
	submission_retention_days: 365,
	candidate_notices: true,
	automatic_deletion_enabled: false,
	created_at: at,
	updated_at: at
};

interface Harness {
	readonly service: AdministrationService;
	readonly requests: EncodedApiRequest[];
	readonly dispose: () => void;
}

function harness(
	answer: (request: EncodedApiRequest, index: number) => HttpResponse | Promise<HttpResponse>,
	port: Partial<SessionFake> = {}
): Harness {
	const requests: EncodedApiRequest[] = [];
	const api = new SessionApi({
		binding,
		origin: origin,
		execute: async (request) => {
			requests.push(request);

			return answer(request, requests.length - 1);
		}
	});
	const service = createAdministrationService({
		apiForSession(value) {
			if (value.principalId !== binding.principalId || value.sessionId !== binding.sessionId) { throw new ServerApiError('sessionEnded'); }

			return api;
		},
		institutionId: () => id,
		async reauthenticate() {
			return 'success';
		},
		cancelReauthentication() { },
		...port
	});

	return {
		service,
		requests,
		dispose: () => {
			service.dispose();
			api.dispose();
		}
	};
}

/** A harness the test disposes when it ends. */
function served(
	t: TestContext,
	answer: (request: EncodedApiRequest, index: number) => HttpResponse | Promise<HttpResponse>,
	port: Partial<SessionFake> = {}
): Harness {
	const h = harness(answer, port);
	t.after(h.dispose);

	return h;
}

const path = (request: EncodedApiRequest) => {
	const url = new URL(request.url);

	return `${request.method} ${url.pathname}${url.search}`;
};

void test('administration boundary accepts only exact, bounded intents and freezes them', () => {
	for (const value of [
		{ kind: 'users', limit: 10, url: 'https://attacker.test' },
		{ kind: 'users' },
		{ kind: 'users', limit: 11 },
		{ kind: 'users', limit: 0 },
		{ kind: 'user', id: '../sessions' },
		{ kind: 'searchUsers', limit: 10 },
		{ kind: 'operation', operationId: 'replaceCurrentUserSettings' },
		{ kind: 'jobs', limit: 10, status: ['queued', 'queued', 'unknown'] },
		{ kind: 'disableUser', id, note: 'extra' },
		{ kind: 'createAffiliation', userId: id, affiliation: 'student', startAt: 10, endAt: 10 },
		{
			kind: 'resetUserMfa',
			userId: id,
			identityVerified: false,
			reason: 'Lost phone',
			verificationReference: 'Desk 4'
		},
		{ kind: 'createRootUnit', name: '   ', displayName: 'Science' },
		{ kind: 'createRootUnit', name: 'sci\u0000', displayName: 'Science' },
		{
			kind: 'uploadImport',
			mode: 'institution',
			scopeType: 'institution',
			scopeId: id,
			csv: new Uint8Array(10 * 1024 * 1024 + 1)
		},
		{ kind: 'startMfaRekey', retiringKeyId: 'not-hex' },
		{ kind: 'reauthenticate', binding }
	]) {
		assert.throws(
			() => validateAdministrationIntent(value),
			JSON.stringify(value).slice(0, 80)
		);
	}

	const csv = new Uint8Array([97, 44, 98]);
	const intent = validateAdministrationIntent({
		kind: 'uploadImport',
		mode: 'institution',
		scopeType: 'institution',
		scopeId: id,
		csv
	});
	csv[0] = 0;
	assert.equal((intent as { csv: Uint8Array }).csv[0], 97);
	assert.ok(Object.isFrozen(intent));
	assert.deepEqual(validateAdministrationIntent({ kind: 'users', limit: 10, q: undefined }), {
		kind: 'users',
		limit: 10
	});

	// Read and change kinds never overlap, so every intent is one or the other.
	for (const kind of Object.keys(administrationReads)) { assert.ok(!Object.hasOwn(administrationChanges, kind), kind); }
});

void test('administration replies are closed shapes with at most one page of items', () => {
	const item = { id, kind: 'student', startAt: 1 };
	assert.ok(
		validateAdministrationResponse({
			kind: 'data',
			data: { resource: 'affiliations', value: { items: [item] } }
		})
	);

	for (const value of [
		{ kind: 'data', data: { resource: 'operation', value: {} } },
		{ kind: 'data', data: { resource: 'affiliations', value: { items: [item], count: 1 } } },
		{
			kind: 'data',
			data: { resource: 'affiliations', value: { items: Array(11).fill(item) } }
		},
		{ kind: 'data', data: { resource: 'affiliations', value: { items: [item, item] } } },
		{
			kind: 'data',
			data: { resource: 'affiliations', value: { items: [{ ...item, secret: 'x' }] } }
		},
		{ kind: 'error', reason: 'stack trace' },
		{ kind: 'error', reason: 'invalid', fields: ['email address<script>'] },
		{ kind: 'created', id: 'not-an-id' },
		{ kind: 'success', detail: 'extra' }
	]) { assert.throws(() => validateAdministrationResponse(value)); }
});

void test('only allow-listed operations can be sent, and every route is on the list', async () => {
	let calls = 0;
	const guarded = guardAdministrationApi({
		request: (async () => {
			calls++;
			throw new Error('reached');
		}) as SessionApi['request']
	});

	for (const operation of [
		'replaceCurrentUserSettings',
		'connectWebSocket',
		'createPersonalAccessToken',
		'refreshSession'
	] as ApiOperationId[]) {
		await assert.rejects(
			guarded.request(operation, {} as never),
			(error: unknown) => error instanceof ServerApiError && error.kind === 'invalidRequest'
		);
	}

	assert.equal(calls, 0);

	for (const kind of [
		...Object.keys(administrationReads),
		...Object.keys(administrationChanges)
	]) {
		// These are answered in main: by the Session owner, or by the window's own files.
		if (
			kind === 'reauthenticate' ||
			kind === 'cancelReauthentication' ||
			kind === 'saveAuditExport' ||
			kind === 'saveRetentionRecords' ||
			kind === 'revealSavedFile'
		) { continue; }

		const operation = administrationOperationOf(kind as never);
		assert.ok(administrationOperations.has(operation), `${kind} → ${operation}`);
	}

	for (const operation of administrationOperations) {
		const declared = operationContract(operation);
		// The build of the server that answers is public; Server status reads it with the rest.
		if (operation !== 'getSystemVersion') { assert.notEqual(declared.auth, 'public', operation); }
		assert.ok(!declared.path.startsWith('/api/v1/users/me'), operation);
	}
});

void test('reads are whitelist projections bound to one page and one cached query', async () => {
	const h = harness((request) => {
		assert.equal(
			path(request),
			'GET /api/v1/users?q=ada&include_disabled=true&limit=10&cursor=next'
		);

		return json({
			items: [userDto({ last_login_at: at, archived_at: at })],
			next_cursor: 'after'
		});
	});

	try {
		const intent: AdministrationIntent = {
			kind: 'users',
			q: 'ada',
			includeDisabled: true,
			limit: 10,
			cursor: 'next'
		};
		const response = await h.service.administration(binding, intent);
		assert.deepEqual(response, {
			kind: 'data',
			data: {
				resource: 'users',
				value: {
					items: [
						{
							id,
							username: 'ada',
							displayName: 'Ada  Lovelace',
							firstName: 'Ada',
							lastName: 'Lovelace',
							email: 'ada@example.edu',
							emailVerified: true,
							photoKind: 'custom',
							createdAt: Date.parse(at),
							lastLoginAt: Date.parse(at)
						}
					],
					cursor: 'after',
					institutionWide: false
				}
			}
		});
		assert.ok(!JSON.stringify(response).includes('tracker'));
		assert.deepEqual(await h.service.administration(binding, intent), response);
		assert.equal(h.requests.length, 1);
		assert.deepEqual(
			await h.service.administration({ principalId: other, sessionId: other }, intent),
			{ kind: 'error', reason: 'sessionEnded' }
		);
	} finally {
		h.dispose();
	}
});

const unitId = 'u'.repeat(26);

function directoryAnswer(request: EncodedApiRequest): HttpResponse {
	const route = path(request);

	if (route.startsWith('GET /api/v1/users?')) {
		return json({
			items: [
				userDto({
					summary: {
						affiliations: [
							{
								kind: 'student',
								academic_units: [{ id: unitId, name: 'Computer Science' }],
								academic_units_more: 2
							}
						],
						affiliations_more: 0,
						roles: [
							{
								role_id: unitId,
								display_name: 'Teacher',
								scope_type: 'academic_unit',
								scope_id: unitId,
								scope_name: 'Computer Science'
							}
						],
						roles_more: 1
					}
				})
			],
			total: 10000,
			total_is_lower_bound: true
		});
	}

	if (route === 'GET /api/v1/administration/counts') { return json({ failed_jobs: 2, failed_jobs_is_lower_bound: false }); }

	throw new Error(`Unexpected ${route}`);
}

async function readDirectory(t: TestContext) {
	const h = served(t, directoryAnswer);
	const users = await h.service.administration(binding, {
		kind: 'users',
		affiliation: ['student', 'staff'],
		academicUnitId: unitId,
		limit: 10
	});
	assert.ok(users.kind === 'data' && users.data.resource === 'users');

	return { h, users: users.data.value };
}

void test('the user photo projects the server JPEG rendition at the directory size', async (t) => {
	const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xd9]);
	const etag = '"' + 'a'.repeat(64) + '"';
	const h = harness(() => ({ status: 200, headers: { 'content-type': 'image/jpeg', etag }, bytes }));
	t.after(h.dispose);
	assert.deepEqual(await h.service.administration(binding, { kind: 'userPhoto', userId: id }), {
		kind: 'data',
		data: { resource: 'userPhoto', value: { dataUrl: `data:image/jpeg;base64,${bytes.toString('base64')}`, etag } }
	});
	assert.equal(h.requests[0]?.url, `${origin}/api/v1/users/${id}/profile-picture?size=256`);
});

void test('the directory photo batch projects JPEGs for the requested users', async (t) => {
	const h = harness(() => json({ pictures: { [id]: { media_type: 'image/jpeg', content: '/9j/2Q==' } } }));
	t.after(h.dispose);
	assert.deepEqual(await h.service.administration(binding, { kind: 'userPhotos', userIds: [id, other] }), {
		kind: 'data',
		data: { resource: 'userPhotos', value: { items: [{ userId: id, dataUrl: 'data:image/jpeg;base64,/9j/2Q==' }] } }
	});
	assert.equal(h.requests.length, 1);
	assert.deepEqual(new URL(h.requests[0]!.url).searchParams.getAll('user_id'), [id, other]);
});

void test('the directory photo batch projects default pictures as SVGs', async (t) => {
	const picture = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E3EEF9"/></svg>').toString('base64');
	const h = harness(() => json({ pictures: { [id]: { media_type: 'image/svg+xml', content: picture } } }));
	t.after(h.dispose);
	assert.deepEqual(await h.service.administration(binding, { kind: 'userPhotos', userIds: [id] }), {
		kind: 'data',
		data: { resource: 'userPhotos', value: { items: [{ userId: id, dataUrl: `data:image/svg+xml;base64,${picture}` }] } }
	});
});

void test('the directory photo batch refuses a picture whose bytes do not match its media type', async (t) => {
	const h = harness(() => json({ pictures: { [id]: { media_type: 'image/svg+xml', content: '/9j/2Q==' } } }));
	t.after(h.dispose);
	assert.deepEqual(await h.service.administration(binding, { kind: 'userPhotos', userIds: [id] }), {
		kind: 'error', reason: 'unavailable'
	});
});

void test('the directory photo batch refuses unrequested users', async (t) => {
	const h = harness(() => json({ pictures: { [other]: { media_type: 'image/jpeg', content: '/9j/2Q==' } } }));
	t.after(h.dispose);
	assert.deepEqual(await h.service.administration(binding, { kind: 'userPhotos', userIds: [id] }), {
		kind: 'error', reason: 'unavailable'
	});
});

void test('the directory sends its affiliation and unitId filters in the server names', async (t) => {
	const { h } = await readDirectory(t);

	assert.equal(
		path(h.requests[0]!),
		`GET /api/v1/users?affiliation=student&affiliation=staff&academic_unit_id=${unitId}&limit=10`
	);
});

void test('a directory page is institution-wide only when the server says true', async (t) => {
	const cases = [
		{ header: 'true', wide: true },
		{ header: 'false', wide: false },
		{ header: 'unexpected', wide: false },
		{ header: undefined, wide: false }
	] as const;

	for (const { header, wide } of cases) {
		const response = json({ items: [] });
		const h = served(t, () => ({
			...response,
			headers: { ...response.headers, ...(header === undefined ? {} : { 'proctor-directory-institution-wide': header }) }
		}));
		const result = await h.service.administration(binding, { kind: 'users', limit: 10 });
		assert.ok(result.kind === 'data' && result.data.resource === 'users');
		assert.equal(result.data.value.institutionWide, wide, `header ${header ?? 'missing'}`);
	}
});

void test('the directory carries its total and whether it is only a lower bound', async (t) => {
	const { users } = await readDirectory(t);

	assert.equal(users.total, 10000);
	assert.equal(users.totalAtLeast, true);
});

void test('each person in the directory carries a summary of their affiliations and roles', async (t) => {
	const { users } = await readDirectory(t);

	assert.deepEqual(users.items[0]!.summary, {
		affiliations: [
			{
				kind: 'student',
				units: [{ id: unitId, name: 'Computer Science' }],
				unitsMore: 2
			}
		],
		affiliationsMore: 0,
		roles: [
			{
				roleId: unitId,
				displayName: 'Teacher',
				scopeType: 'academic_unit',
				scopeName: 'Computer Science'
			}
		],
		rolesMore: 1
	});
});

void test('counts say how many jobs failed and whether that is exact', async (t) => {
	const h = served(t, directoryAnswer);

	assert.deepEqual(await h.service.administration(binding, { kind: 'counts' }), {
		kind: 'data',
		data: { resource: 'counts', value: { failedJobs: { count: 2, atLeast: false } } }
	});
});

void test('a disable sends its reason, and academic batches carry a key and per-item results', async () => {
	const h = harness((request) => {
		const route = path(request);
		if (route === `POST /api/v1/users/${id}/disable`) { return json(userDto({ disabled_at: at })); }

		if (route === 'POST /api/v1/academic-administration-batches') {
			return json({
				operation: 'class.enroll',
				succeeded: 1,
				failed: 1,
				no_op: 0,
				items: [
					{ index: 0, status: 'succeeded', resource_id: other },
					{
						index: 1,
						status: 'failed',
						error_code: 'class_member.student_affiliation_required'
					}
				]
			});
		}

		throw new Error(`Unexpected ${route}`);
	});

	try {
		assert.deepEqual(
			await h.service.administration(binding, {
				kind: 'disableUser',
				id,
				reason: 'Left the programme.'
			}),
			{ kind: 'success' }
		);
		assert.deepEqual(JSON.parse(String(h.requests[0]!.body)), {
			reason: 'Left the programme.'
		});
		assert.throws(() =>
			validateAdministrationIntent({ kind: 'disableUser', id, reason: 'x'.repeat(501) })
		);
		const result = await h.service.administration(binding, {
			kind: 'runAcademicBatch',
			operation: 'class.enroll',
			scopeType: 'class',
			scopeId: other,
			items: [
				{ key: 'a', userId: id },
				{ key: 'b', userId: other }
			]
		});
		assert.match(h.requests[1]!.headers?.['Idempotency-Key'] ?? '', /^[A-Za-z0-9_-]{43}$/u);
		assert.deepEqual(result, {
			kind: 'batchResult',
			result: {
				operation: 'class.enroll',
				succeeded: 1,
				failed: 1,
				noOp: 0,
				items: [
					{ index: 0, status: 'succeeded', resourceId: other },
					{
						index: 1,
						status: 'failed',
						errorCode: 'class_member.student_affiliation_required'
					}
				]
			}
		});
	} finally {
		h.dispose();
	}
});

void test('the access policy sends the two-step rule and session lengths, null keeping a default', async () => {
	const h = harness((request) => {
		assert.equal(path(request), 'POST /api/v1/access-policy/preflight');

		return json({
			blockers: [{ code: 'mfa_unavailable' }],
			role_holders_without_mfa_count: 14,
			role_holder_single_factor_session_count: 41
		});
	});

	try {
		const result = await h.service.administration(binding, {
			kind: 'preflightAccessPolicy',
			expectedRevision: 3,
			localLogin: true,
			publicRegistration: false,
			invitationAdmission: true,
			invitationLocalCredential: true,
			desktopAuthorization: true,
			providerAdmissions: [],
			roleHolderMfaRequired: true,
			sessionIdleMinutes: 720,
			revokeExistingSessions: false
		});
		const sent = JSON.parse(String(h.requests[0]!.body)) as Record<string, unknown>;
		assert.equal(sent.role_holder_mfa_required, true);
		assert.equal(sent.session_idle_minutes, 720);
		assert.equal(sent.session_absolute_minutes, null);
		assert.deepEqual(result, {
			kind: 'data',
			data: {
				resource: 'accessPolicyPreflight',
				value: {
					blockers: [{ code: 'mfa_unavailable' }],
					roleHoldersWithoutMfa: 14,
					singleFactorSessions: 41
				}
			}
		});
	} finally {
		h.dispose();
	}
});

void test('changes that the contract deduplicates send a fresh key and reuse it on the retry', async () => {
	let failFirst = true;
	const h = harness((request) => {
		if (request.method === 'PUT') {
			if (failFirst) {
				failFirst = false;

				return problem(503, 'service.unavailable');
			}

			return json(retentionPolicyDto);
		}

		if (path(request) === `POST /api/v1/users/${id}/disable`) { return problem(503, 'down'); }
		throw new Error(`Unexpected ${path(request)}`);
	});

	try {
		assert.ok(requiresIdempotencyKey('replaceRetentionPolicy'));
		assert.ok(!requiresIdempotencyKey('disableUser'));
		const change: AdministrationIntent = {
			kind: 'replaceRetentionPolicy',
			expectedRevision: 3,
			auditDays: 365,
			browserActivityDays: 30,
			deletionGraceDays: 7,
			exportDays: 7,
			integrityDays: 365,
			securityOperationalDays: 90,
			submissionDays: 365,
			candidateNotices: true
		};
		assert.deepEqual(await h.service.administration(binding, change), { kind: 'success' });
		assert.equal(h.requests.length, 2);
		const [first, retry] = h.requests.map((request) => request.headers?.['Idempotency-Key']);
		assert.match(first!, /^[A-Za-z0-9_-]{43}$/u);
		assert.equal(retry, first);
		assert.deepEqual(JSON.parse(String(h.requests[0]!.body)), {
			expected_revision: 3,
			audit_retention_days: 365,
			browser_activity_retention_days: 30,
			deletion_grace_days: 7,
			export_retention_days: 7,
			integrity_retention_days: 365,
			security_operational_retention_days: 90,
			submission_retention_days: 365,
			candidate_notices: true
		});
		failFirst = true;
		await h.service.administration(binding, change);
		assert.notEqual(h.requests[2]!.headers?.['Idempotency-Key'], first);
		// A change the server does not deduplicate is never resent and has no key.
		const before = h.requests.length;
		assert.deepEqual(await h.service.administration(binding, { kind: 'disableUser', id }), {
			kind: 'error',
			reason: 'unconfirmed'
		});
		assert.equal(h.requests.length, before + 1);
		assert.equal(h.requests.at(-1)!.headers?.['Idempotency-Key'], undefined);
	} finally {
		h.dispose();
	}
});

void test('server refusals become closed reasons, and a rejected credential ends the session', async () => {
	const answers = new Map<string, HttpResponse>([
		['GET /api/v1/roles?limit=10', problem(403, 'authorization.denied')],
		['GET /api/v1/jobs?limit=10', problem(404, 'resource.not_found')],
		[`GET /api/v1/users/${id}`, problem(404, 'resource.not_found')],
		[`POST /api/v1/users/${id}/mfa/reset`, problem(403, 'authentication.strong_required')],
		[`PUT /api/v1/users/${id}/email`, problem(403, 'authentication.reauthentication_required')],
		[`POST /api/v1/invitations/${id}/revoke`, problem(409, 'invitation.conflict')],
		[
			`POST /api/v1/academic-units`,
			problem(400, 'request.invalid', { name: 'Taken', 'display name!': 'x' })
		],
		[`POST /api/v1/jobs/${id}/retry`, problem(500, 'internal')],
		['GET /api/v1/institution', problem(500, 'internal')],
		[`POST /api/v1/users/${id}/enable`, problem(401, 'authentication.invalid_token')]
	]);
	const h = harness((request) => {
		const answer = answers.get(path(request));
		if (!answer) { throw new Error(`Unexpected ${path(request)}`); }

		return answer;
	});

	try {
		const expect = async (intent: AdministrationIntent, expected: unknown) =>
			assert.deepEqual(
				await h.service.administration(binding, intent),
				expected,
				intent.kind
			);
		await expect({ kind: 'roles', limit: 10 }, { kind: 'error', reason: 'noAccess' });
		await expect({ kind: 'jobs', limit: 10 }, { kind: 'error', reason: 'noAccess' });
		await expect({ kind: 'user', id }, { kind: 'error', reason: 'notFound' });
		await expect(
			{
				kind: 'resetUserMfa',
				userId: id,
				identityVerified: true,
				reason: 'Lost phone',
				verificationReference: 'Desk 4'
			},
			{ kind: 'error', reason: 'strongRequired' }
		);
		await expect(
			{ kind: 'changeUserEmail', userId: id, email: 'ada@example.edu' },
			{ kind: 'error', reason: 'reauthenticationRequired' }
		);
		await expect(
			{ kind: 'revokeInvitation', id, expectedRevision: 2 },
			{ kind: 'error', reason: 'conflict' }
		);
		await expect(
			{ kind: 'createRootUnit', name: 'sci', displayName: 'Science' },
			{ kind: 'error', reason: 'invalid', fields: ['name'] }
		);
		await expect({ kind: 'retryJob', id }, { kind: 'error', reason: 'unconfirmed' });
		await expect({ kind: 'institution' }, { kind: 'error', reason: 'unavailable' });
		await expect({ kind: 'enableUser', id }, { kind: 'error', reason: 'sessionEnded' });
	} finally {
		h.dispose();
	}
});

void test('changes to the same data queue, others run together, confirmation maps to closed reasons, and disposal ends it', async () => {
	const releases: (() => void)[] = [];
	let cancelled = 0;
	let outcome: 'success' | 'strongAuthenticationRequired' | 'cancelled' = 'success';
	const h = harness(
		async () => {
			await new Promise<void>((resolve) => releases.push(resolve));

			return json({
				id,
				type: 'onboarding_import.execute',
				status: 'queued',
				revision: 1,
				attempt_count: 0,
				maximum_attempts: 3,
				available_at: at,
				created_at: at,
				updated_at: at
			});
		},
		{
			async reauthenticate() {
				return outcome;
			},
			cancelReauthentication() {
				cancelled++;
			}
		}
	);

	try {
		const settle = () => new Promise((resolve) => setImmediate(resolve));
		const first = h.service.administration(binding, { kind: 'cancelJob', id });
		// The same job waits for the first change; another job's change runs beside it.
		const second = h.service.administration(binding, { kind: 'retryJob', id });
		const other = h.service.administration(binding, { kind: 'cancelJob', id: 'k'.repeat(26) });
		assert.deepEqual(
			await h.service.administration(binding, { kind: 'cancelReauthentication' }),
			{ kind: 'success' }
		);
		assert.equal(cancelled, 1);
		while (releases.length < 2) { await settle(); }
		for (let tick = 0; tick < 5; tick++) { await settle(); }
		assert.equal(releases.length, 2, 'the second change to the same job is still waiting');
		releases.shift()!();
		releases.shift()!();
		assert.deepEqual(await first, { kind: 'success' });
		assert.deepEqual(await other, { kind: 'success' });
		while (releases.length < 1) { await settle(); }
		releases.shift()!();
		assert.deepEqual(await second, { kind: 'success' });
		assert.deepEqual(await h.service.administration(binding, { kind: 'reauthenticate' }), {
			kind: 'success'
		});
		outcome = 'strongAuthenticationRequired';
		assert.deepEqual(await h.service.administration(binding, { kind: 'reauthenticate' }), {
			kind: 'error',
			reason: 'strongRequired'
		});
		outcome = 'cancelled';
		assert.deepEqual(await h.service.administration(binding, { kind: 'reauthenticate' }), {
			kind: 'error',
			reason: 'cancelled'
		});
		h.service.dispose();
		assert.deepEqual(await h.service.administration(binding, { kind: 'institution' }), {
			kind: 'error',
			reason: 'sessionEnded'
		});
		assert.throws(() =>
			h.service.observeAdministration(binding, { kind: 'institution' }, () => { })
		);
	} finally {
		h.dispose();
	}
});

void test('administration IPC binds identity, rejects extra arguments, rechecks the sender and fences closed windows', async () => {
	let handler: ((event: IpcMainInvokeEvent, ...args: unknown[]) => unknown) | undefined;
	let authorized = true;
	let calls = 0;
	let finish: ((value: { kind: 'success' }) => void) | undefined;
	const removed: string[] = [];
	const bridge = withServices([IAdministrationMainService, fakeAdministrationService({
		async administration(value, intent) {
			assert.deepEqual(value, { principalId: id, sessionId: other });
			assert.deepEqual(intent, { kind: 'disableUser', id });
			calls++;

			return new Promise((resolve) => {
				finish = resolve;
			});
		},
		observeAdministration() {
			return { dispose() { } };
		}
	})]).createInstance(AdministrationIpcBridge, {
		handle(channel, listener) {
			if (channel === 'prctr:authenticated:administration') { handler = listener; }
		},
		removeHandler(channel) {
			removed.push(channel);
		}
	}, { principalId: id, sessionId: other }, () => {
		if (!authorized) { throw new Error('Unauthorized sender'); }
	}, undefined);
	const event = {} as IpcMainInvokeEvent;
	const invoke = (...args: unknown[]) => Promise.resolve(handler!(event, ...args));
	authorized = false;
	await assert.rejects(invoke({ kind: 'disableUser', id }), /Unauthorized/);
	authorized = true;
	await assert.rejects(invoke({ kind: 'disableUser', id }, 'extra'), /Expected one/);
	await assert.rejects(invoke({ kind: 'disableUser', id, url: 'https://attacker.test' }));
	assert.equal(calls, 0);
	const pending = invoke({ kind: 'disableUser', id });
	await new Promise((resolve) => setImmediate(resolve));
	authorized = false;
	finish?.({ kind: 'success' });
	await assert.rejects(pending, /Unauthorized/);
	authorized = true;
	const late = invoke({ kind: 'disableUser', id });
	await new Promise((resolve) => setImmediate(resolve));
	bridge.dispose();
	finish?.({ kind: 'success' });
	assert.deepEqual(await late, { kind: 'error', reason: 'sessionEnded' });
	assert.deepEqual(removed.sort(), [
		'prctr:authenticated:administration',
		'prctr:authenticated:administration:observe'
	]);
	await assert.rejects(invoke({ kind: 'disableUser', id }), /closed/);
	bridge.dispose();
});

interface ObservedPage {
	readonly subscriptions: { name: string; scope: unknown }[];
	readonly polls: number[];
	readonly refreshed: unknown[];
	readonly listeners: (() => void)[];
}

/** Observes one page over a Session whose reads and events only record what they are asked. */
function observePage(t: TestContext, intent: AdministrationIntent): ObservedPage {
	const page: ObservedPage = { subscriptions: [], polls: [], refreshed: [], listeners: [] };
	const api = {
		reads: {
			observe: (
				_key: unknown,
				_read: unknown,
				_listener: unknown,
				options: { pollIntervalMs: number }
			) => {
				page.polls.push(options.pollIntervalMs);

				return { dispose() { } };
			},
			refresh: (key: unknown) => void page.refreshed.push(key),
			refreshTags: (tags: unknown) => void page.refreshed.push(tags)
		},
		events: {
			on: (name: string, scope: unknown, listener: () => void) => {
				page.subscriptions.push({ name, scope });
				page.listeners.push(listener);

				return { accepted: Promise.resolve(true), dispose() { } };
			}
		}
	};
	const service = createAdministrationService({
		apiForSession: () => api as never,
		institutionId: () => id,
		async reauthenticate() {
			return 'success';
		},
		cancelReauthentication() { }
	});
	t.after(() => service.dispose());
	const observation = service.observeAdministration(binding, intent, () => { });
	t.after(() => observation.dispose());

	return page;
}

const onInstitution = (action: string) => ({ action, resourceType: 'institution', resourceId: id });

for (const [kind, subscriptions, poll] of [
	['jobs', [{ name: 'job.changed', scope: onInstitution('job.view') }], 300_000],
	[
		'onboardingImports',
		[
			{ name: 'onboarding_import.changed', scope: onInstitution('onboarding_batch.view') },
			{ name: 'onboarding_import.changed', scope: undefined }
		],
		300_000
	],
	['invitations', [{ name: 'invitation.changed', scope: onInstitution('invitation.view') }], 300_000],
	['users', [], 60_000]
] as const) {
	void test(`the ${kind} page subscribes to ${subscriptions.length ? subscriptions[0].name : 'no event'} and polls every ${poll / 1000} s`, (t) => {
		const page = observePage(t, { kind, limit: 10 } as AdministrationIntent);

		assert.deepEqual(page.subscriptions, subscriptions, 'subscriptions');
		assert.deepEqual(page.polls, [poll], 'polling');
	});
}

void test('a server event refreshes the tags it names', (t) => {
	const page = observePage(t, { kind: 'jobs', limit: 10 });

	page.listeners[0]!();

	assert.deepEqual(page.refreshed, [['job', 'keys']]);
});

void test('list orders, page sizes and filters are closed sets from the contract', () => {
	for (const value of [
		{ kind: 'users', limit: 20 },
		{ kind: 'users', limit: 100 },
		{ kind: 'users', limit: 10, sort: 'email' },
		{ kind: 'users', limit: 10, dir: 'up' },
		{ kind: 'users', limit: 10, state: 'archived' },
		{ kind: 'users', limit: 10, roleIds: Array(17).fill(id) },
		{ kind: 'users', limit: 10, lastActiveAfter: 20, lastActiveBefore: 10 },
		{ kind: 'classMembers', classId: id, limit: 10, sort: 'since' },
		{ kind: 'unitMembers', unitId: id, limit: 10, sort: 'enrolled' },
		{ kind: 'unitProgrammes', unitId: id, limit: 10, dir: 'asc' },
		{ kind: 'mailDeliveries', limit: 10, sort: 'name' },
		{ kind: 'audits', limit: 10, dir: 'asc' },
		{ kind: 'audits', limit: 10, order: 'newest' },
		{ kind: 'audits', limit: 10, status: 'failed' },
		{ kind: 'audits', limit: 10, actions: Array(33).fill('user.disable') },
		{ kind: 'audits', limit: 10, createdAfter: 10, createdBefore: 10 },
		{ kind: 'jobs', limit: 10, sort: 'created' }
	]) {
		assert.throws(
			() => validateAdministrationIntent(value),
			JSON.stringify(value).slice(0, 90)
		);
	}

	for (const limit of [10, 25, 50]) {
		assert.equal(
			(validateAdministrationIntent({ kind: 'users', limit }) as { limit: number }).limit,
			limit
		);
	}

	assert.deepEqual(
		validateAdministrationIntent({
			kind: 'users',
			limit: 25,
			sort: 'last_active',
			dir: 'desc',
			roleIds: [id, other],
			state: 'active',
			neverSignedIn: true
		}),
		{
			kind: 'users',
			limit: 25,
			roleIds: [id, other],
			state: 'active',
			neverSignedIn: true,
			sort: 'last_active',
			dir: 'desc'
		}
	);
});

const after = Date.parse('2026-01-01T00:00:00Z');
const before = Date.parse('2026-02-01T00:00:00Z');
const iso = (value: number) => encodeURIComponent(new Date(value).toISOString());

const listRequests: readonly (readonly [AdministrationIntent, string])[] = [
	[
		{
			kind: 'users',
			limit: 50,
			roleIds: [id, other],
			state: 'disabled',
			neverSignedIn: true,
			lastActiveAfter: after,
			lastActiveBefore: before,
			sort: 'last_active',
			dir: 'desc'
		},
		`GET /api/v1/users?role_id=${id}&role_id=${other}&state=disabled&never_signed_in=true` +
		`&last_active_after=${iso(after)}&last_active_before=${iso(before)}` +
		'&sort=last_active&dir=desc&limit=50'
	],
	[
		{
			kind: 'audits',
			limit: 25,
			subjectUserId: id,
			actions: ['user.manage', 'user.mfa.reset'],
			status: 'fail',
			createdBefore: before,
			order: 'asc'
		},
		`GET /api/v1/audits?limit=25&subject_user_id=${id}&action=user.manage&action=user.mfa.reset` +
		`&status=fail&created_before=${iso(before)}&order=asc`
	],
	[
		{
			kind: 'mailDeliveries',
			limit: 10,
			recipientUserId: id,
			createdBefore: before,
			sort: 'created',
			dir: 'asc'
		},
		`GET /api/v1/mail/deliveries?limit=10&recipient_user_id=${id}` +
		`&created_before=${iso(before)}&sort=created&dir=asc`
	],
	[
		{ kind: 'classMembers', classId: id, limit: 10, sort: 'name', dir: 'desc' },
		`GET /api/v1/classes/${id}/members?sort=name&dir=desc&limit=10`
	],
	[
		{ kind: 'unitMembers', unitId: id, limit: 10, sort: 'since', dir: 'asc' },
		`GET /api/v1/academic-units/${id}/members?sort=since&dir=asc&limit=10`
	],
	[
		{ kind: 'userMemberships', userId: id, limit: 10 },
		`GET /api/v1/users/${id}/memberships?limit=10`
	],
	[
		{ kind: 'academicPeriods', limit: 10, overlapsFrom: after, overlapsUntil: before },
		`GET /api/v1/academic-periods?overlaps_from=${iso(after)}&overlaps_until=${iso(before)}&limit=10`
	],
	[
		{ kind: 'unitClasses', unitId: id, limit: 10, dir: 'desc' },
		`GET /api/v1/academic-units/${id}/classes?dir=desc&limit=10`
	],
	[
		{ kind: 'levelClasses', levelId: id, limit: 10, dir: 'desc' },
		`GET /api/v1/programme-levels/${id}/classes?dir=desc&limit=10`
	],
	[{ kind: 'audits', limit: 10, auditKind: 'change' }, 'GET /api/v1/audits?limit=10&kind=change'],
	[
		{ kind: 'roleBindings', limit: 10, roleIds: [id, other] },
		`GET /api/v1/role-bindings?role_id=${id}&role_id=${other}&limit=10`
	],
	[{ kind: 'jobs', limit: 10, order: 'asc' }, 'GET /api/v1/jobs?limit=10&order=asc'],
	[
		{ kind: 'onboardingImports', limit: 10, order: 'asc' },
		'GET /api/v1/onboarding-imports?limit=10&order=asc'
	]
];

void test('lists send their order and filters in the server names', async (t) => {
	const h = served(t, () => json({ items: [] }));

	for (const [index, [intent, expected]] of listRequests.entries()) {
		await h.service.administration(binding, intent);
		assert.equal(path(h.requests.at(-1)!), expected, `case ${index}: ${intent.kind}`);
	}
});

const roleDto = {
	id,
	name: 'teacher',
	display_name: 'Teacher',
	description: '',
	built_in: true,
	permissions: ['class.view'],
	grantable_scope_types: ['institution', 'academic_unit', 'class'],
	created_at: at,
	updated_at: at
};

const deliveryDto = {
	id,
	occurrence_id: other,
	state: 'failed',
	masked_recipient: 'a***@example.test',
	template_key: 'identity.verify_email',
	template_digest: 'd'.repeat(64),
	attempt_count: 2,
	message_id: '<m@example.test>',
	message_date: at,
	created_at: at,
	updated_at: at,
	deadline: at
};

function rolesAndMailAnswer(request: EncodedApiRequest): HttpResponse {
	const route = path(request);

	if (route.startsWith('GET /api/v1/permissions')) {
		return json({
			permissions: [
				{
					name: 'audit.view',
					title: 'View audits',
					description: 'See the security record.',
					area: 'records',
					scope_types: ['institution']
				},
				{
					name: 'user.manage.override',
					title: 'Change anyone',
					description: '',
					area: 'people',
					scope_types: ['institution'],
					override_of: 'user.manage'
				}
			],
			areas: [
				{ area: 'records', title: 'Records' },
				{ area: 'people', title: 'People' }
			]
		});
	}

	if (route.startsWith('GET /api/v1/roles')) {
		return json({
			items: [
				{
					...roleDto,
					holders: {
						bindings: 30,
						bindings_is_lower_bound: false,
						users: 23,
						users_is_lower_bound: false,
						scopes: 6,
						scopes_is_lower_bound: false
					}
				},
				{ ...roleDto, id: other, name: 'auditor', display_name: 'Auditor' }
			]
		});
	}

	if (route.startsWith('GET /api/v1/mail/deliveries')) {
		return json({
			items: [
				{ ...deliveryDto, target_user_id: other, recipient_display_name: 'Ada Lovelace' },
				{ ...deliveryDto, id: other, target_invitation_id: id }
			]
		});
	}

	throw new Error(`Unexpected ${route}`);
}

async function readRoles(t: TestContext) {
	const roles = await served(t, rolesAndMailAnswer).service.administration(binding, { kind: 'roles', limit: 10 });
	assert.ok(roles.kind === 'data' && roles.data.resource === 'roles');

	return roles.data.value.items;
}

async function readPermissions(t: TestContext) {
	const catalogue = await served(t, rolesAndMailAnswer).service.administration(binding, { kind: 'permissions' });
	assert.ok(catalogue.kind === 'data' && catalogue.data.resource === 'permissions');

	return catalogue.data.value;
}

void test('a role says how many bindings, people and scopes hold it', async (t) => {
	const [teacher] = await readRoles(t);

	assert.deepEqual(teacher!.holders, {
		bindings: 30,
		bindingsIsLowerBound: false,
		users: 23,
		usersIsLowerBound: false,
		scopes: 6,
		scopesIsLowerBound: false
	});
});

void test('a role whose holders the viewer may not see has no counts, not zero', async (t) => {
	const [, auditor] = await readRoles(t);

	assert.equal(auditor!.holders, undefined);
});

void test('a role keeps the scopes it can be granted on', async (t) => {
	const [teacher] = await readRoles(t);

	assert.deepEqual(teacher!.grantableScopeTypes, ['institution', 'academic_unit', 'class']);
});

void test('the permission catalogue keeps the server’s names and areas', async (t) => {
	const catalogue = await readPermissions(t);

	assert.deepEqual(catalogue.permissions[0], {
		name: 'audit.view',
		title: 'View audits',
		description: 'See the security record.',
		area: 'records',
		scopeTypes: ['institution']
	});
	assert.deepEqual(catalogue.areas.map((area) => area.title), ['Records', 'People']);
});

void test('an override permission says which permission it widens', async (t) => {
	const catalogue = await readPermissions(t);

	assert.equal(catalogue.permissions[1]!.overrideOf, 'user.manage');
});

void test('a mail delivery names its recipient only when the viewer may see them', async (t) => {
	const mail = await served(t, rolesAndMailAnswer).service.administration(binding, {
		kind: 'mailDeliveries',
		limit: 10
	});
	assert.ok(mail.kind === 'data' && mail.data.resource === 'mailDeliveries');

	assert.deepEqual(
		mail.data.value.items.map((item) => [item.recipientName, item.targetUserId, item.recipient]),
		[
			['Ada Lovelace', other, 'a***@example.test'],
			[undefined, undefined, 'a***@example.test']
		]
	);
});

function classDto(n: number) {
	return {
		id: `${String.fromCharCode(97 + n)}`.repeat(26),
		name: `c${n}`,
		display_name: `Class ${n}`,
		description: '',
		revision: 1,
		programme_level_id: unitId,
		academic_period_id: unitId,
		created_at: at,
		updated_at: at
	};
}

function recordsAnswer(request: EncodedApiRequest): HttpResponse {
	const route = path(request);

	if (route.startsWith('GET /api/v1/audits')) {
		return json({
			items: [
				{
					id,
					action: 'user.disable',
					status: 'success',
					summary: 'Ada Lovelace disabled Grace Hopper\u0007.',
					created_at: at,
					updated_at: at,
					resource: { type: 'user', id: other },
					actor_id: id,
					actor: { id, display_name: 'Ada Lovelace' },
					request_id: 'internal'
				}
			]
		});
	}

	if (route.startsWith(`GET /api/v1/academic-units/${unitId}/classes`)) {
		return json({
			items: [
				{ ...classDto(0), student_count: 10000, student_count_is_lower_bound: true },
				{ ...classDto(1), student_count: 3, student_count_is_lower_bound: false },
				classDto(2)
			],
			total: 3,
			total_is_lower_bound: false
		});
	}

	if (route.startsWith(`GET /api/v1/classes/${unitId}/members`)) {
		return json({
			items: Array.from({ length: 11 }, (_, n) => ({
				id: `${String.fromCharCode(97 + n)}`.repeat(26),
				user_id: id,
				class_id: unitId,
				academic_period_id: unitId,
				start_at: at,
				...(n === 0 ? { disabled_at: at } : {}),
				created_at: at,
				updated_at: at,
				user: { id }
			})),
			total: 11
		});
	}

	if (route.startsWith('GET /api/v1/role-bindings')) { return json({ items: [], total: 0, total_is_lower_bound: false }); }

	throw new Error(`Unexpected ${route}`);
}

async function readAudit(t: TestContext) {
	const audits = await served(t, recordsAnswer).service.administration(binding, { kind: 'audits', limit: 10 });
	assert.ok(audits.kind === 'data' && audits.data.resource === 'audits');

	return { audits, audit: audits.data.value.items[0]! };
}

async function readClasses(t: TestContext) {
	const classes = await served(t, recordsAnswer).service.administration(binding, {
		kind: 'unitClasses',
		unitId,
		limit: 10
	});
	assert.ok(classes.kind === 'data' && classes.data.resource === 'unitClasses');

	return classes.data.value;
}

async function readClassMembers(t: TestContext) {
	const members = await served(t, recordsAnswer).service.administration(binding, {
		kind: 'classMembers',
		classId: unitId,
		limit: 25
	});
	assert.ok(members.kind === 'data' && members.data.resource === 'classMembers');

	return members.data.value;
}

void test('an audit carries the server’s summary without control characters', async (t) => {
	const { audit } = await readAudit(t);

	assert.equal(audit.summary, 'Ada Lovelace disabled Grace Hopper .');
});

void test('an audit names who did it as the server names them to every reader', async (t) => {
	const { audit } = await readAudit(t);

	assert.equal(audit.actorName, 'Ada Lovelace');
});

void test('an audit leaves out the server’s request id', async (t) => {
	const { audits } = await readAudit(t);

	assert.ok(!JSON.stringify(audits).includes('internal'));
});

void test('a class carries its student count and whether that is a lower bound', async (t) => {
	const classes = await readClasses(t);

	assert.deepEqual(
		classes.items.map((item) => [item.studentCount, item.studentCountAtLeast]),
		[
			[10000, true],
			[3, false],
			[undefined, undefined]
		]
	);
});

void test('the first page of classes carries its total', async (t) => {
	const classes = await readClasses(t);

	assert.equal(classes.total, 3);
	assert.equal(classes.totalAtLeast, false);
});

void test('a page longer than the one asked for is refused', async (t) => {
	const h = served(t, recordsAnswer);

	assert.deepEqual(
		await h.service.administration(binding, { kind: 'classMembers', classId: unitId, limit: 10 }),
		{ kind: 'error', reason: 'unavailable' }
	);
});

void test('a page that fits the size asked for is read whole with its total', async (t) => {
	const members = await readClassMembers(t);

	assert.equal(members.items.length, 11);
	assert.equal(members.total, 11);
});

void test('a disabled student’s enrollment says when, for a viewer the server shows it to', async (t) => {
	const members = await readClassMembers(t);

	assert.deepEqual(
		members.items.slice(0, 2).map((item) => item.disabledAt),
		[Date.parse(at), undefined]
	);
});

void test('role bindings carry their total', async (t) => {
	const bindings = await served(t, recordsAnswer).service.administration(binding, {
		kind: 'roleBindings',
		limit: 10
	});

	assert.ok(bindings.kind === 'data' && bindings.data.resource === 'roleBindings');
	assert.equal(bindings.data.value.total, 0);
});

const previewId = 'p'.repeat(26);
const previewJob = 'j'.repeat(26);
const previewDigest = 'a'.repeat(64);
const previewRole = 'r'.repeat(26);
const previewDto = {
	id: previewId,
	operation: 'role_binding.create',
	state: 'preview_ready',
	scope_type: 'institution',
	scope_id: id,
	role_id: previewRole,
	filter: { affiliation: ['teacher'], never_signed_in: true, last_active_before: at },
	revision: 2,
	preview_digest: previewDigest,
	total_rows: 3,
	succeeded_rows: 0,
	failed_rows: 0,
	skipped_rows: 1,
	no_op_rows: 1,
	to_process: 1,
	processed_rows: 0,
	summary: {
		will_change: 1,
		no_op: 1,
		skipped: 1,
		skip_reasons: [{ reason: 'academic_administration_preview.self', rows: 1 }],
		failed: 0,
		failure_reasons: []
	},
	preview_job_id: previewJob,
	created_at: at,
	updated_at: at,
	expires_at: at,
	preview_expires_at: at
};

void test('preview intents outside the contract are refused', () => {
	for (const value of [
		{ kind: 'createAcademicPreview', operation: 'class.transfer', scopeType: 'class', scopeId: id, filter: {} },
		{
			kind: 'createAcademicPreview',
			operation: 'user.disable',
			scopeType: 'institution',
			scopeId: id,
			filter: { roleIds: Array(17).fill(id) }
		},
		{
			kind: 'createAcademicPreview',
			operation: 'user.disable',
			scopeType: 'institution',
			scopeId: id,
			filter: { lastActiveAfter: 5, lastActiveBefore: 5 }
		},
		{
			kind: 'academicPreviewRows',
			id: previewId,
			group: 'no_op',
			reason: 'academic_administration_preview.self',
			limit: 10
		},
		{ kind: 'academicPreviewRows', id: previewId, group: 'all', limit: 10 },
		{ kind: 'commitAcademicPreview', id: previewId, expectedRevision: 2 }
	]) { assert.throws(() => validateAdministrationIntent(value), JSON.stringify(value)); }
});

void test('creating a preview sends its operation, scope, filter and role in the server names', async (t) => {
	const h = served(t, () => json(previewDto, 202));

	assert.deepEqual(
		await h.service.administration(binding, {
			kind: 'createAcademicPreview',
			operation: 'role_binding.create',
			scopeType: 'institution',
			scopeId: id,
			roleId: previewRole,
			filter: { affiliation: ['teacher'], neverSignedIn: true, lastActiveBefore: Date.parse(at) }
		}),
		{ kind: 'created', id: previewId }
	);
	assert.equal(path(h.requests[0]!), 'POST /api/v1/academic-administration-previews');
	assert.deepEqual(JSON.parse(String(h.requests[0]!.body)), {
		operation: 'role_binding.create',
		scope_type: 'institution',
		scope_id: id,
		filter: {
			affiliation: ['teacher'],
			never_signed_in: true,
			last_active_before: '2026-01-01T00:00:00.000Z'
		},
		role_id: previewRole
	});
});

void test('a preview is read in the app’s names', async (t) => {
	const h = served(t, () => json(previewDto));

	assert.deepEqual(await h.service.administration(binding, { kind: 'academicPreview', id: previewId }), {
		kind: 'data',
		data: {
			resource: 'academicPreview',
			value: {
				id: previewId,
				operation: 'role_binding.create',
				state: 'preview_ready',
				scopeType: 'institution',
				scopeId: id,
				filter: { affiliation: ['teacher'], neverSignedIn: true, lastActiveBefore: Date.parse(at) },
				roleId: previewRole,
				revision: 2,
				previewDigest,
				totalRows: 3,
				succeededRows: 0,
				failedRows: 0,
				skippedRows: 1,
				noOpRows: 1,
				toProcess: 1,
				processedRows: 0,
				summary: {
					willChange: 1,
					noOp: 1,
					skipped: 1,
					skipReasons: [{ reason: 'academic_administration_preview.self', rows: 1 }],
					failed: 0,
					failureReasons: []
				},
				previewJobId: previewJob,
				createdAt: Date.parse(at),
				updatedAt: Date.parse(at),
				expiresAt: Date.parse(at),
				commitBy: Date.parse(at)
			}
		}
	});
});

void test('preview rows are listed by group and reason', async (t) => {
	const h = served(t, () =>
		json({
			items: [
				{
					row: 3,
					user_id: id,
					username: 'ada',
					display_name: 'Ada Lovelace',
					group: 'skipped',
					status: 'skipped',
					reason: 'academic_administration_preview.self'
				}
			],
			next_cursor: 'more'
		})
	);

	const rows = await h.service.administration(binding, {
		kind: 'academicPreviewRows',
		id: previewId,
		group: 'skipped',
		reason: 'academic_administration_preview.self',
		limit: 25
	});

	assert.equal(
		path(h.requests[0]!),
		`GET /api/v1/academic-administration-previews/${previewId}/rows` +
		'?group=skipped&reason=academic_administration_preview.self&limit=25'
	);
	assert.deepEqual(rows, {
		kind: 'data',
		data: {
			resource: 'academicPreviewRows',
			value: {
				items: [
					{
						row: 3,
						userId: id,
						username: 'ada',
						displayName: 'Ada Lovelace',
						group: 'skipped',
						status: 'skipped',
						reason: 'academic_administration_preview.self'
					}
				],
				cursor: 'more'
			}
		}
	});
});

void test('your running changes are listed with how far each has come', async (t) => {
	const { summary: _summary, ...listed } = previewDto;
	const h = served(t, () =>
		json({
			items: [
				{
					...listed,
					state: 'executing',
					to_process: 1269,
					processed_rows: 512,
					started_at: at
				}
			]
		})
	);

	const page = await h.service.administration(binding, {
		kind: 'academicPreviews',
		state: ['executing'],
		limit: 25
	});

	assert.equal(
		path(h.requests[0]!),
		'GET /api/v1/academic-administration-previews?state=executing&limit=25'
	);
	assert.equal(page.kind, 'data');
	const item = page.kind === 'data' && page.data.resource === 'academicPreviews'
		? page.data.value.items[0]
		: undefined;
	assert.equal(item?.state, 'executing');
	assert.equal(item?.toProcess, 1269);
	assert.equal(item?.processedRows, 512);
	assert.equal(item?.startedAt, Date.parse(at));
	assert.equal(item?.summary, undefined);
});

void test('a finished change counts its failed rows by reason', async (t) => {
	const h = served(t, () =>
		json({
			...previewDto,
			state: 'completed_with_errors',
			to_process: 3,
			processed_rows: 3,
			failed_rows: 2,
			finished_at: at,
			summary: {
				...previewDto.summary,
				failed: 2,
				failure_reasons: [
					{ reason: 'academic_administration_preview.authorization_lost', rows: 2 }
				]
			}
		})
	);

	const read = await h.service.administration(binding, { kind: 'academicPreview', id: previewId });

	const preview = read.kind === 'data' && read.data.resource === 'academicPreview'
		? read.data.value
		: undefined;
	assert.equal(preview?.finishedAt, Date.parse(at));
	assert.deepEqual(preview?.summary?.failureReasons, [
		{ reason: 'academic_administration_preview.authorization_lost', rows: 2 }
	]);
});

void test('committing a preview sends its revision and digest under an idempotency key', async (t) => {
	const h = served(t, () => json({ ...previewDto, state: 'executing' }, 202));

	assert.deepEqual(
		await h.service.administration(binding, {
			kind: 'commitAcademicPreview',
			id: previewId,
			expectedRevision: 2,
			previewDigest
		}),
		{ kind: 'success' }
	);

	const [commit] = h.requests;
	assert.equal(path(commit!), `POST /api/v1/academic-administration-previews/${previewId}/commit`);
	assert.match(commit!.headers?.['Idempotency-Key'] ?? '', /^[A-Za-z0-9_-]{43}$/u);
	assert.deepEqual(JSON.parse(String(commit!.body)), {
		expected_revision: 2,
		preview_digest: previewDigest
	});
});

void test('cancelling a preview posts its cancel', async (t) => {
	const h = served(t, () => json({ ...previewDto, state: 'canceled' }));

	assert.deepEqual(await h.service.administration(binding, { kind: 'cancelAcademicPreview', id: previewId }), {
		kind: 'success'
	});
	assert.equal(path(h.requests[0]!), `POST /api/v1/academic-administration-previews/${previewId}/cancel`);
});

void test('an expired preview and lost access to its filter have reasons of their own', async () => {
	const preview = 'p'.repeat(26);
	const answers: HttpResponse[] = [];
	const h = harness(() => answers.shift()!);

	try {
		const commit: AdministrationIntent = {
			kind: 'commitAcademicPreview',
			id: preview,
			expectedRevision: 2,
			previewDigest: 'a'.repeat(64)
		};
		answers.push(problem(410, 'academic_administration_preview.expired'));
		assert.deepEqual(await h.service.administration(binding, commit), {
			kind: 'error',
			reason: 'expired'
		});
		answers.push(problem(409, 'academic_administration_preview.authorization_lost'));
		assert.deepEqual(await h.service.administration(binding, commit), {
			kind: 'error',
			reason: 'accessChanged'
		});
		answers.push(problem(409, 'academic_administration_preview.authorization_lost'));
		assert.deepEqual(
			await h.service.administration(binding, { kind: 'academicPreview', id: preview }),
			{ kind: 'error', reason: 'accessChanged' }
		);
		answers.push(problem(409, 'academic_administration_preview.revision_mismatch'));
		assert.deepEqual(await h.service.administration(binding, commit), {
			kind: 'error',
			reason: 'conflict'
		});
		answers.push(problem(404, 'resource.not_found'));
		assert.deepEqual(
			await h.service.administration(binding, {
				kind: 'academicPreviewRows',
				id: preview,
				group: 'will_change',
				limit: 10
			}),
			{ kind: 'error', reason: 'notFound' }
		);
		assert.ok(validateAdministrationResponse({ kind: 'error', reason: 'accessChanged' }));
	} finally {
		h.dispose();
	}
});

void test('Administration reads and changes name the server data they hold and write', async () => {
	const { administrationChangeTags, administrationReadTags, administrationValueTags } =
		await import('../../../src/main/administration/administrationData.js');
	assert.deepEqual(administrationReadTags({ kind: 'user', id }), [`user/${id}`]);
	const rows = administrationValueTags({ kind: 'users', limit: 10 });
	assert.deepEqual(
		rows?.({
			kind: 'data',
			data: { resource: 'users', value: { items: [{ id: 'a' }, { id: 'b' }] } }
		}),
		['user/a', 'user/b']
	);
	assert.equal(administrationValueTags({ kind: 'institution' }), undefined);
	const other = 'o'.repeat(26);
	assert.deepEqual(administrationChangeTags({ kind: 'disableUser', id: other }, id), {
		writes: [`user/${other}`, 'counts', 'audit'],
		locks: [`user/${other}`, 'counts'],
		record: `user/${other}`
	});
	assert.deepEqual(
		administrationChangeTags({ kind: 'disableUser', id }, id).writes,
		[`user/${id}`, 'counts', 'audit', 'account'],
		'a change to your own User re-reads the Account pages'
	);
	assert.deepEqual(administrationChangeTags({ kind: 'reauthenticate' }, id), {
		writes: [],
		locks: []
	});
});

void test('a change to one record names it, so that record is read again first', async () => {
	const { administrationChangeTags } = await import('../../../src/main/administration/administrationData.js');
	const cases: readonly { readonly intent: AdministrationChangeIntent; readonly record: string | undefined }[] = [
		{ intent: { kind: 'revokeInvitation', id, expectedRevision: 2 }, record: `invitation/${id}` },
		{ intent: { kind: 'retryJob', id }, record: `job/${id}` },
		{
			intent: {
				kind: 'saveSettings',
				category: 'VFS',
				value: '{}',
				expectedRevisions: [{ category: 'VFS', revision: 3 }],
				applyWhenIdle: true
			},
			record: 'settings/VFS'
		},
		{ intent: { kind: 'sendTestMail' }, record: undefined }
	];

	for (const { intent, record } of cases) {
		assert.equal(administrationChangeTags(intent, 'p'.repeat(26)).record, record, intent.kind);
	}
});

const exportCsv = new TextEncoder().encode('id,action\nx,user.view\n');

function exportDto(overrides: Record<string, unknown> = {}) {
	return {
		id,
		format: 'csv',
		redacted: false,
		state: 'ready',
		job_id: other,
		event_count: 1,
		created_at: at,
		expires_at: '2026-01-08T00:00:00Z',
		ready_at: at,
		sha256: createHash('sha256').update(exportCsv).digest('hex'),
		size_bytes: exportCsv.byteLength,
		...overrides
	};
}

function files(choice: string | undefined) {
	const written: { path: string; bytes: Uint8Array }[] = [];
	const asked: string[] = [];
	const host: AdministrationFileHost = {
		async chooseSavePath(fileName) {
			asked.push(fileName);

			return choice;
		},
		async writeFile(path, bytes) {
			written.push({ path, bytes });
		},
		revealLastSaved: () => written.length > 0
	};

	return { host, written, asked };
}

function exportHarness(ready: Record<string, unknown> = {}, download = exportCsv) {
	return harness((request) => {
		const route = path(request);

		if (route.endsWith('/download')) { return { status: 200, headers: { 'content-type': 'text/csv' }, bytes: download }; }

		if (route.startsWith('GET /api/v1/audits/exports/')) { return json(exportDto(ready)); }
		throw new Error(`Unexpected ${route}`);
	});
}

void test('an export being prepared is read from the server each time it is followed', async () => {
	let state = 'queued';
	const h = harness((request) => {
		assert.equal(path(request), `GET /api/v1/audits/exports/${id}`);

		return json(exportDto({ state }));
	});

	try {
		const read = () => h.service.administration(binding, { kind: 'auditExport', id });
		const queued = await read();
		assert.ok(queued.kind === 'data' && queued.data.resource === 'auditExport');
		assert.equal(queued.data.value.state, 'queued');
		state = 'ready';
		const ready = await read();
		assert.ok(ready.kind === 'data' && ready.data.resource === 'auditExport');
		assert.equal(ready.data.value.state, 'ready');
		assert.equal(h.requests.length, 2);
	} finally {
		h.dispose();
	}
});

void test("an export file name is a plain name with the export's extension", () => {
	assert.equal(
		exportFileName('Northbridge audits 26 Nov', 'csv'),
		'Northbridge audits 26 Nov.csv'
	);
	assert.equal(exportFileName('../../etc/passwd', 'jsonl'), 'etc passwd.jsonl');
	assert.equal(exportFileName('a:b*c?\u0000d', 'csv'), 'a b c d.csv');
	assert.equal(exportFileName('  ...  ', 'csv'), 'Audits.csv');
	assert.equal(exportFileName('report.csv', 'jsonl'), 'report.jsonl');
});

void test('a ready export is saved where the person chose, after its hash is checked', async () => {
	const h = exportHarness();
	const saved = files(join('Downloads', 'Audits 26 Nov.csv'));

	try {
		const result = await h.service.administration(
			binding,
			{ kind: 'saveAuditExport', id, fileName: 'Audits 26 Nov' },
			saved.host
		);
		assert.deepEqual(result, {
			kind: 'saved',
			fileName: 'Audits 26 Nov.csv',
			folder: 'Downloads'
		});
		assert.deepEqual(saved.asked, ['Audits 26 Nov.csv']);
		assert.equal(saved.written.length, 1);
		assert.deepEqual(saved.written[0]!.bytes, exportCsv);
		assert.deepEqual(
			await h.service.administration(binding, { kind: 'revealSavedFile' }, saved.host),
			{ kind: 'success' }
		);
	} finally {
		h.dispose();
	}
});

void test("a saved export is never written when its bytes differ from the server's hash", async () => {
	const h = exportHarness({}, new TextEncoder().encode('id,action\nx,user.edit\n'));
	const saved = files('Audits.csv');

	try {
		const result = await h.service.administration(
			binding,
			{ kind: 'saveAuditExport', id, fileName: 'Audits' },
			saved.host
		);
		assert.deepEqual(result, { kind: 'error', reason: 'unavailable' });
		assert.equal(saved.written.length, 0);
	} finally {
		h.dispose();
	}
});

void test('cancelling the save dialog downloads nothing; an expired export is said so', async () => {
	const h = exportHarness();
	const cancelled = files(undefined);

	try {
		assert.deepEqual(
			await h.service.administration(
				binding,
				{ kind: 'saveAuditExport', id, fileName: 'Audits' },
				cancelled.host
			),
			{ kind: 'error', reason: 'cancelled' }
		);
		assert.ok(h.requests.every((request) => !request.url.endsWith('/download')));
		assert.deepEqual(
			await h.service.administration(binding, { kind: 'revealSavedFile' }, cancelled.host),
			{ kind: 'error', reason: 'notFound' }
		);
		// Without a window's files, nothing can be saved.
		assert.deepEqual(
			await h.service.administration(binding, { kind: 'saveAuditExport', id, fileName: 'A' }),
			{ kind: 'error', reason: 'unavailable' }
		);
	} finally {
		h.dispose();
	}

	const gone = exportHarness({
		state: 'expired',
		sha256: undefined,
		size_bytes: undefined,
		ready_at: undefined
	});

	try {
		assert.deepEqual(
			await gone.service.administration(
				binding,
				{ kind: 'saveAuditExport', id, fileName: 'Audits' },
				files('a.csv').host
			),
			{ kind: 'error', reason: 'expired' }
		);
	} finally {
		gone.dispose();
	}
});

void test("an export over the limit is refused as too many, with the list's filters sent", async () => {
	const h = harness(() => problem(409, 'audit.export.limit'));

	try {
		const result = await h.service.administration(binding, {
			kind: 'createAuditExport',
			format: 'jsonl',
			auditKind: 'change',
			createdAfter: Date.parse(at)
		});
		assert.deepEqual(result, { kind: 'error', reason: 'tooMany' });
		const body = JSON.parse(String(h.requests[0]!.body));
		assert.deepEqual(body, {
			format: 'jsonl',
			order: 'desc',
			kind: 'change',
			created_after: '2026-01-01T00:00:00.000Z'
		});
	} finally {
		h.dispose();
	}
});

void test('the retention records are saved as CSV where the person chose; cancelling downloads nothing', async () => {
	const csv = new TextEncoder().encode('exam_id,category\n');
	const h = harness((request) => {
		assert.equal(path(request), 'GET /api/v1/retention/records/export');

		return { status: 200, headers: { 'content-type': 'text/csv' }, bytes: csv };
	});
	const saved = files(join('Downloads', 'Records by exam.csv'));
	const cancelled = files(undefined);

	try {
		assert.deepEqual(
			await h.service.administration(
				binding,
				{ kind: 'saveRetentionRecords', fileName: 'Records by exam' },
				cancelled.host
			),
			{ kind: 'error', reason: 'cancelled' }
		);
		assert.equal(h.requests.length, 0);
		assert.deepEqual(
			await h.service.administration(
				binding,
				{ kind: 'saveRetentionRecords', fileName: 'Records by exam' },
				saved.host
			),
			{ kind: 'saved', fileName: 'Records by exam.csv', folder: 'Downloads' }
		);
		assert.deepEqual(saved.asked, ['Records by exam.csv']);
		assert.equal(new TextDecoder().decode(saved.written[0]!.bytes), 'exam_id,category\n');
	} finally {
		h.dispose();
	}
});

const retentionCounts = {
	total: 4,
	awaiting_deadline: 1,
	eligible: 1,
	eligible_exams: 1,
	held: 1,
	incomplete: 0,
	retired: 1,
	export_protected: 0,
	supporting_work: 0,
	unconfigured: 0
};

function examServicesAnswer(request: EncodedApiRequest): HttpResponse {
	const route = path(request);

	if (route.startsWith('GET /api/v1/assistant-profiles?')) {
		return json({
			items: [
				{
					id,
					name: 'pair',
					display_name: 'Pair for capstones',
					provider: 'anthropic',
					model: 'claude-opus-5-5',
					max_level: 'pair',
					data_handling: 'zero_retention',
					pseudonymize: true,
					budgets: {
						turns: 40,
						tool_calls: 200,
						commands: 20,
						command_seconds: 600,
						command_timeout_seconds: 60,
						input_tokens: 400000,
						output_tokens: 60000
					},
					created_at: '2026-11-01T10:00:00Z',
					revision: 1
				}
			]
		});
	}

	if (route.startsWith('GET /api/v1/environment-profiles?')) {
		return json({
			items: [
				{
					id,
					name: 'node22',
					image: 'node22-postgres16',
					cpu_millis: 2000,
					memory_bytes: 4 * 1024 ** 3,
					disk_bytes: 10 * 1024 ** 3,
					idle_window_seconds: 900,
					max_terminals: 4,
					network: 'allowlist',
					created_at: '2026-11-01T10:00:00Z',
					retired_at: '2026-11-02T10:00:00Z'
				}
			]
		});
	}

	if (route.startsWith('GET /api/v1/plugins?')) {
		return json({
			items: [
				{
					id: 'oidc',
					name: 'OpenID Connect',
					enabled: true,
					enabled_by_default: false,
					required: false,
					revision: 0,
					settings: '{}',
					settings_schema: '{"type":"object","properties":{"issuer":{"type":"string"}}}',
					state: 'active'
				}
			]
		});
	}

	if (route.startsWith('GET /api/v1/retention/records?')) {
		return json({
			as_of: '2026-11-28T10:00:00Z',
			policy_revision: 3,
			items: [
				{
					exam: { id, display_name: 'Databases midterm' },
					work: retentionCounts,
					integrity: retentionCounts,
					browser_activity: retentionCounts,
					security_operational: retentionCounts
				}
			]
		});
	}

	throw new Error(`Unexpected ${route}`);
}

void test('assistant profiles carry their budgets in the app’s names', async (t) => {
	const profiles = await served(t, examServicesAnswer).service.administration(binding, {
		kind: 'assistantProfiles',
		limit: 10
	});

	assert.ok(profiles.kind === 'data' && profiles.data.resource === 'assistantProfiles');
	assert.equal(profiles.data.value.items[0]!.budgets.toolCalls, 200);
});

void test('assistant profiles ask for retired ones only when told to', async (t) => {
	const h = served(t, examServicesAnswer);

	await h.service.administration(binding, { kind: 'assistantProfiles', limit: 10, includeRetired: true });

	assert.match(path(h.requests[0]!), /include_retired=true/u);
});

void test('environment profiles carry their resources and when they were retired', async (t) => {
	const environments = await served(t, examServicesAnswer).service.administration(binding, {
		kind: 'environmentProfiles',
		limit: 10
	});

	assert.ok(environments.kind === 'data' && environments.data.resource === 'environmentProfiles');
	assert.equal(environments.data.value.items[0]!.cpuMillis, 2000);
	assert.equal(environments.data.value.items[0]!.retiredAt, Date.parse('2026-11-02T10:00:00Z'));
});

void test('plugins carry their settings schema', async (t) => {
	const plugins = await served(t, examServicesAnswer).service.administration(binding, {
		kind: 'plugins',
		limit: 50
	});

	assert.ok(plugins.kind === 'data' && plugins.data.resource === 'plugins');
	assert.equal(plugins.data.value.items[0]!.settingsSchema?.includes('issuer'), true);
});

void test('retention records are read by exam, with its title and counts', async (t) => {
	const h = served(t, examServicesAnswer);

	const exams = await h.service.administration(binding, { kind: 'retentionExams', limit: 10 });

	assert.match(path(h.requests[0]!), /group_by=exam/u);
	assert.ok(exams.kind === 'data' && exams.data.resource === 'retentionExams');
	assert.equal(exams.data.value.items[0]!.title, 'Databases midterm');
	assert.equal(exams.data.value.items[0]!.work.awaitingDeadline, 1);
});

void test('a plugin save sends its revision and settings; a refused setting is named', async () => {
	const h = harness((request) => {
		assert.equal(path(request), 'PUT /api/v1/plugins/oidc/settings');
		assert.ok(request.headers?.['Idempotency-Key']);
		assert.deepEqual(JSON.parse(String(request.body)), {
			enabled: true,
			expected_revision: 0,
			settings: '{"issuer":"x"}'
		});

		return problem(400, 'plugin.invalid', { 'settings.issuer': 'refused' });
	});

	try {
		assert.deepEqual(
			await h.service.administration(binding, {
				kind: 'replacePluginSettings',
				id: 'oidc',
				expectedRevision: 0,
				enabled: true,
				settings: '{"issuer":"x"}'
			}),
			{ kind: 'error', reason: 'invalid', fields: ['settings.issuer'] }
		);
		// A settings document is a JSON object, never anything else.
		assert.throws(() =>
			validateAdministrationIntent({
				kind: 'replacePluginSettings',
				id: 'oidc',
				expectedRevision: 0,
				enabled: true,
				settings: '[1]'
			})
		);
	} finally {
		h.dispose();
	}
});

void test('a person reads with their two-step verification and named memberships', async (t) => {
	const h = served(t, (request) =>
		path(request) === `GET /api/v1/users/${id}`
			? json(
				userDto({
					mfa: { enabled: true, enabled_at: at, method: 'authenticator_app' }
				})
			)
			: json({
				items: [
					{
						id: other,
						kind: 'class',
						start_at: at,
						class: { id, display_name: 'BSc Computing, Year 2' },
						programme: { id, display_name: 'BSc Computing' },
						programme_level: { id, display_name: 'Year 2' },
						academic_period: { id, display_name: '2025–26' }
					},
					{
						id,
						kind: 'academic_unit',
						start_at: at,
						end_at: at,
						academic_unit: { id, display_name: 'Computer Science' }
					}
				]
			})
	);

	const person = await h.service.administration(binding, { kind: 'user', id });
	assert.deepEqual(person.kind === 'data' && person.data.resource === 'user' && person.data.value.mfa, {
		enabled: true,
		enabledAt: Date.parse(at),
		method: 'authenticator_app'
	});

	const memberships = await h.service.administration(binding, {
		kind: 'userMemberships',
		userId: id,
		limit: 10
	});
	assert.deepEqual(memberships, {
		kind: 'data',
		data: {
			resource: 'userMemberships',
			value: {
				items: [
					{
						id: other,
						kind: 'class',
						startAt: Date.parse(at),
						className: 'BSc Computing, Year 2',
						programmeName: 'BSc Computing',
						levelName: 'Year 2',
						periodName: '2025–26'
					},
					{
						id,
						kind: 'academic_unit',
						startAt: Date.parse(at),
						endAt: Date.parse(at),
						unitName: 'Computer Science'
					}
				]
			}
		}
	});
});

void test('a programme reads with its counts, and a unit lists its classes in one period', async (t) => {
	const h = served(t, (request) =>
		path(request).startsWith(`GET /api/v1/academic-units/${id}/programmes`)
			? json({
				items: [
					{
						id: other,
						revision: 1,
						created_at: at,
						updated_at: at,
						academic_unit_id: id,
						kind: 'undergraduate',
						name: 'bsc-computing',
						display_name: 'BSc Computing',
						description: '',
						level_count: 3,
						class_count: 11,
						student_count: 10000,
						student_count_is_lower_bound: true
					}
				]
			})
			: json({ items: [] })
	);

	const programmes = await h.service.administration(binding, {
		kind: 'unitProgrammes',
		unitId: id,
		limit: 10
	});
	const programme =
		programmes.kind === 'data' && programmes.data.resource === 'unitProgrammes'
			? programmes.data.value.items[0]
			: undefined;
	assert.deepEqual(
		{
			levels: programme?.levelCount,
			classes: programme?.classCount,
			classesAtLeast: programme?.classCountAtLeast,
			students: programme?.studentCount,
			studentsAtLeast: programme?.studentCountAtLeast
		},
		{ levels: 3, classes: 11, classesAtLeast: false, students: 10000, studentsAtLeast: true }
	);

	await h.service.administration(binding, {
		kind: 'unitClasses',
		unitId: id,
		academicPeriodId: other,
		limit: 10
	});
	assert.match(path(h.requests.at(-1)!), new RegExp(`[?&]academic_period_id=${other}(&|$)`));
});

const settingsField = {
	path: 'Mail.SMTP.Address',
	type: 'string',
	label_key: 'settings.mail.smtp.address',
	help_key: 'settings.mail.smtp.address.help',
	label: 'Address',
	help: 'The SMTP server, as host:port.',
	limits: { format: 'host:port' },
	secret: false,
	apply: 'live',
	affects_exams: false,
	lockout_risk: false,
	reauthenticate: true,
	enables_feature: false,
	notify_administrators: true,
	visible_when: { path: 'Mail.Enabled', values: ['true'] }
};

function settingsAnswer(request: EncodedApiRequest): HttpResponse {
	const route = path(request);

	if (route === 'GET /api/v1/settings/schema') {
		return json({
			schema_version: 1,
			categories: [
				{
					category: 'Mail',
					label_key: 'settings.mail',
					help_key: 'settings.mail.help',
					label: 'Mail',
					help: 'How Proctor sends email.',
					permission: 'settings.mail.manage',
					editable_in_desktop: true,
					test_available: true,
					fields: [settingsField]
				}
			]
		});
	}

	if (route === 'GET /api/v1/settings') {
		return json({
			categories: [
				{
					category: 'Mail',
					revision: 14,
					value: { SMTP: { Address: 'smtp.example:587', Password: '********' } },
					updated_at: at
				}
			],
			revisions: { Mail: 14, Server: 6 }
		});
	}

	throw new Error(`Unexpected ${route}`);
}

void test('server settings carry the schema’s fields and each category as JSON text', async (t) => {
	const h = served(t, settingsAnswer);

	const schema = await h.service.administration(binding, { kind: 'settingsSchema' });
	const settings = await h.service.administration(binding, { kind: 'settings' });

	assert.ok(schema.kind === 'data' && schema.data.resource === 'settingsSchema');
	const field = schema.data.value.categories[0]!.fields[0]!;
	assert.equal(field.format, 'host:port');
	assert.deepEqual(field.visibleWhen, { path: 'Mail.Enabled', values: ['true'] });
	assert.ok(settings.kind === 'data' && settings.data.resource === 'settings');
	assert.deepEqual(JSON.parse(settings.data.value.categories[0]!.value), {
		SMTP: { Address: 'smtp.example:587', Password: '********' }
	});
});

void test('a setting whose label needs no help reaches the page without one', async (t) => {
	const timeout = {
		...settingsField,
		path: 'Mail.SMTP.Timeout',
		type: 'duration',
		label_key: 'settings.mail.smtp.timeout',
		help_key: '',
		label: 'Timeout',
		help: '',
		limits: {}
	};
	const h = served(t, () =>
		json({
			schema_version: 1,
			categories: [
				{
					category: 'Mail',
					label_key: 'settings.mail',
					help_key: 'settings.mail.help',
					label: 'Mail',
					help: 'How Proctor sends email.',
					permission: 'settings.mail.manage',
					editable_in_desktop: true,
					test_available: true,
					fields: [settingsField, timeout]
				}
			]
		})
	);

	const schema = await h.service.administration(binding, { kind: 'settingsSchema' });

	assert.ok(schema.kind === 'data' && schema.data.resource === 'settingsSchema');
	const [address, timeoutField] = schema.data.value.categories[0]!.fields;
	assert.equal(address!.help, 'The SMTP server, as host:port.');
	assert.equal(timeoutField!.label, 'Timeout');
	assert.ok(!('help' in timeoutField!));
});

void test('a secret names the fields bound to it by their full paths, as the server sends them', async (t) => {
	const token = {
		...settingsField,
		path: 'Execution.Hosts[].Token',
		type: 'string',
		label_key: 'settings.execution.hosts.token',
		help_key: '',
		label: 'Token',
		help: '',
		secret: true,
		destination_fields: ['Execution.Hosts[].Name', 'Execution.Hosts[].Address'],
		limits: {}
	};
	const h = served(t, () =>
		json({
			schema_version: 1,
			categories: [
				{
					category: 'Execution',
					label_key: 'settings.execution',
					help_key: 'settings.execution.help',
					label: 'Execution',
					help: 'The hosts that run candidates’ code during exams.',
					permission: 'settings.execution.manage',
					editable_in_desktop: true,
					test_available: true,
					fields: [token]
				}
			]
		})
	);

	const schema = await h.service.administration(binding, { kind: 'settingsSchema' });

	assert.ok(schema.kind === 'data' && schema.data.resource === 'settingsSchema');
	assert.deepEqual(schema.data.value.categories[0]!.fields[0]!.destinationFields, [
		'Execution.Hosts[].Name',
		'Execution.Hosts[].Address'
	]);
});

void test('a settings save sends the category as an object with every revision it was made from', async () => {
	const h = harness((request) => {
		assert.equal(path(request), 'PUT /api/v1/settings/VFS');
		assert.deepEqual(JSON.parse(String(request.body)), {
			value: { Backend: 'local' },
			expected_revisions: { VFS: 3, Mail: 14 },
			apply_when_idle: true
		});

		return problem(409, 'settings.storage_move_conflict');
	});

	try {
		assert.deepEqual(
			await h.service.administration(binding, {
				kind: 'saveSettings',
				category: 'VFS',
				value: '{"Backend":"local"}',
				expectedRevisions: [
					{ category: 'VFS', revision: 3 },
					{ category: 'Mail', revision: 14 }
				],
				applyWhenIdle: true
			}),
			{ kind: 'error', reason: 'storageInUse' }
		);
	} finally {
		h.dispose();
	}
});

void test('a settings preview names each problem in the server’s words', async () => {
	const h = harness((request) => {
		assert.equal(path(request), 'POST /api/v1/settings/Mail/preview');

		return json({
			changes: [
				{
					path: 'Mail.FromAddress',
					apply: 'live',
					affects_exams: false,
					reauthenticate: false,
					lockout_risk: false,
					notify_administrators: false
				}
			],
			errors: [
				{
					path: 'Mail.FromAddress',
					code: 'email',
					message: 'Enter a plain email address, such as help@example.edu.'
				}
			],
			affects_exams: false,
			lockout_risk: false,
			reauthenticate: false
		});
	});

	try {
		const preview = await h.service.administration(binding, {
			kind: 'previewSettings',
			category: 'Mail',
			value: '{"FromAddress":"Exams <x@example>"}',
			expectedRevisions: [{ category: 'Mail', revision: 14 }]
		});

		assert.ok(preview.kind === 'data' && preview.data.resource === 'settingsPreview');
		assert.deepEqual(preview.data.value.errors[0], {
			path: 'Mail.FromAddress',
			code: 'email',
			message: 'Enter a plain email address, such as help@example.edu.'
		});
	} finally {
		h.dispose();
	}
});

void test('server status names each server’s failed categories, with the revision it kept', async (t) => {
	const node = {
		id: 'node-2',
		hostname: 'app-2',
		advertised_address: '10.0.1.12:8065',
		state: 'online',
		settings_key_id: '7c1e9a04d2b8f63e5a1c0b7d9e3f40a2',
		started_at: '2026-11-09T06:04:00Z',
		last_seen_at: '2026-11-09T12:00:00Z',
		applied_revisions: { Mail: 14 },
		apply_errors: { Mail: 'settings.apply_failed', VFS: 'settings.apply_failed' },
		pending_restarts: ['Execution'],
		fallbacks: [{ category: 'Mail', current_revision: 15, applied_revision: 14 }]
	};
	const h = served(t, (request) => {
		assert.equal(path(request), 'GET /api/v1/settings/status');

		return json({ checklist: [{ key: 'mail', done: true }], nodes: [node], pending: [] });
	});

	const status = await h.service.administration(binding, { kind: 'settingsStatus' });

	assert.ok(status.kind === 'data' && status.data.resource === 'settingsStatus');
	const [server] = status.data.value.nodes;
	assert.equal(server!.address, '10.0.1.12:8065');
	assert.deepEqual(server!.pendingRestarts, ['Execution']);
	assert.deepEqual(server!.failures, [
		{ category: 'Mail', savedRevision: 15, appliedRevision: 14 },
		{ category: 'VFS' }
	]);
});

void test('execution hosts are read in one page of up to 200', async (t) => {
	const resources = { cpu_millis: 4000, memory_bytes: 8 * 2 ** 30, disk_bytes: 0 };
	const h = served(t, (request) => {
		assert.equal(path(request), 'GET /api/v1/execution-hosts?limit=200');

		return json({
			items: [
				{
					name: 'exec-1',
					reachable: true,
					usable: false,
					images: ['python-3.13'],
					networks: ['none'],
					free: resources,
					grant_max: resources
				}
			]
		});
	});

	const hosts = await h.service.administration(binding, { kind: 'executionHosts' });

	assert.ok(hosts.kind === 'data' && hosts.data.resource === 'executionHosts');
	assert.deepEqual(hosts.data.value.items[0]!.grantMax, { cpuMillis: 4000, memoryBytes: 8 * 2 ** 30, diskBytes: 0 });
	assert.equal(hosts.data.value.items[0]!.usable, false);
});

void test('a picker list follows its cursor until the list ends', async (t) => {
	const h = served(t, (request) => {
		switch (path(request)) {
			case 'GET /api/v1/system/timezones?limit=200':
				return json({ items: [{ name: 'Africa/Lagos' }], next_cursor: 'c2' });
			case 'GET /api/v1/system/timezones?limit=200&cursor=c2':
				return json({ items: [{ name: 'UTC' }] });
			default:
				throw new Error(`unexpected ${path(request)}`);
		}
	});

	const zones = await h.service.administration(binding, { kind: 'systemTimezones' });

	assert.ok(zones.kind === 'data' && zones.data.resource === 'systemTimezones');
	assert.deepEqual(zones.data.value.items, ['Africa/Lagos', 'UTC']);
});

void test('a picker list whose cursor never ends is refused', async (t) => {
	const h = served(t, () => json({ items: [{ tag: 'en' }], next_cursor: 'again' }));

	const locales = await h.service.administration(binding, { kind: 'systemLocales' });

	assert.equal(locales.kind, 'error');
});

void test('a provider’s models are read under its name', async (t) => {
	const h = served(t, (request) => {
		assert.equal(path(request), 'GET /api/v1/assistant-providers/anthropic-main/models?limit=200');

		return json({ items: [{ id: 'claude-sonnet-5-5', display_name: 'Claude Sonnet 5.5' }] });
	});

	const models = await h.service.administration(binding, { kind: 'assistantModels', provider: 'anthropic-main' });

	assert.ok(models.kind === 'data' && models.data.resource === 'assistantModels');
	assert.deepEqual(models.data.value.items, [{ id: 'claude-sonnet-5-5', displayName: 'Claude Sonnet 5.5' }]);
});

void test('removing a server that came back online says so', async (t) => {
	const h = served(t, (request) => {
		assert.equal(path(request), 'DELETE /api/v1/settings/nodes/app-3');
		assert.match(request.headers?.['Idempotency-Key'] ?? '', /^[A-Za-z0-9_-]{43}$/u);

		return problem(409, 'settings.node_online');
	});

	assert.deepEqual(await h.service.administration(binding, { kind: 'forgetSettingsNode', hostname: 'app-3' }), {
		kind: 'error',
		reason: 'nodeOnline'
	});
});
