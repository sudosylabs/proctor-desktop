/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	createDesktopAuthCallbackPages,
	callbackPageMessages
} from '../../../src/main/identity/desktopAuthCallbackPages.js';
import { createLocalization } from '../../../src/shared/localization.js';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import {
	generateKeyPairSync,
	randomBytes,
	sign,
	createHash,
	createPublicKey,
	verify
} from 'node:crypto';
import { request as httpRequest } from 'node:http';
import {
	CancellationTokenSource,
	CancellationToken
} from '../../../src/vs/base/common/cancellation.js';
import { LoopbackAuthServer } from '../../../src/main/identity/loopbackAuthServer.js';
import { AccountService } from '../../../src/main/account/accountService.js';
import { ServerHttpTransport } from '../../../src/main/serverApi/serverHttpTransport.js';
import { encodeRequest } from '../../../src/main/serverApi/requestEncoding.js';
import { decodeResponse } from '../../../src/main/serverApi/responseDecoding.js';
import { ServerApiError } from '../../../src/shared/serverApi/serverApi.js';
import { sendWithDPoP } from '../../../src/main/identity/dpopExchange.js';
import { DesktopAuthorizationService } from '../../../src/main/identity/desktopAuthorizationService.js';
import {
	createDPoPProof,
	installationKeyScope,
	type DesktopSigningKey
} from '../../../src/main/identity/desktopSigningKey.js';
import { DesktopAuthorizationError } from '../../../src/main/identity/desktopAuthorizationError.js';
import type { StoredDesktopSession } from '../../../src/main/identity/desktopCredentialStore.js';
import type { DesktopSessionOutcome } from '../../../src/shared/identity/desktopSessionOutcome.js';
import type { AdministrationService } from '../../../src/main/administration/administrationService.js';
import {
	createAccountService,
	createAdministrationService,
	createAuthorizationService,
	createUserSettingsServer
} from '../mainTestServices.js';
import { drain, settle } from '../../shared/settle.js';

const accounts = new WeakMap<DesktopAuthorizationService, AccountService>();

/** The Account capability lent the Session of `service`, one per service as in composition. */
function accountOf(service: DesktopAuthorizationService): AccountService {
	let account = accounts.get(service);

	if (!account) {
		accounts.set(service, (account = createAccountService(service)));
	}

	return account;
}

const callbackPages = createDesktopAuthCallbackPages(
	createLocalization({ requestedLocale: 'en', messages: Object.values(callbackPageMessages) }),
	resolve('resources/branding/source/lockup')
);

const random = (): string => randomBytes(32).toString('base64url');

function softwareTestKey(): DesktopSigningKey {
	const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
	const jwk = publicKey.export({ format: 'jwk' });

	return {
		publicJwk: { kty: 'EC', crv: 'P-256', x: jwk.x!, y: jwk.y! },
		async sign(message) {
			return sign('sha256', message, { key: privateKey, dsaEncoding: 'ieee-p1363' });
		}
	};
}

void test('callback uses an exact random loopback route, rejects duplicates, and accepts one state-bound code', async () => {
	const state = random();
	const listener = await LoopbackAuthServer.start(state, callbackPages, CancellationToken.None);

	try {
		const url = new URL(listener.callbackURL);
		assert.equal(url.hostname, '127.0.0.1');
		assert.match(url.pathname, /^\/[A-Za-z0-9_-]{43}$/);
		assert.equal((await fetch(`${url.origin}/other`)).status, 404);
		const code = random();
		url.searchParams.set('state', state);
		url.searchParams.set('code', code);
		const response = await fetch(url);
		assert.equal(response.status, 200);
		assert.equal(await response.text(), callbackPages.received);
		assert.match(response.headers.get('content-type')!, /text\/html/);
		assert.ok(
			response.headers
				.get('content-security-policy')!
				.includes(`'sha256-${callbackPages.styleHash}'`)
		);
		assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
		assert.ok(!callbackPages.received.includes(code));
		assert.ok(!callbackPages.received.includes(state));
		assert.equal(await listener.waitForCode(), code);
		const reused = await fetch(url);
		assert.equal(reused.status, 410);
		assert.equal(await reused.text(), callbackPages.expired);
	} finally {
		await listener.stop();
		await listener.stop();
	}
});
void test('callback rejects wrong Host without consuming the transaction and rejects duplicate state terminally', async () => {
	const state = random();
	const listener = await LoopbackAuthServer.start(state, callbackPages, CancellationToken.None);

	try {
		assert.equal(
			await new Promise<number>((resolve, reject) => {
				const req = httpRequest(
					listener.callbackURL,
					{ headers: { Host: 'attacker.example' } },
					(res) => {
						res.resume();
						resolve(res.statusCode!);
					}
				);
				req.on('error', reject);
				req.end();
			}),
			400
		);
		const url = new URL(listener.callbackURL);
		url.searchParams.append('state', state);
		url.searchParams.append('state', state);
		url.searchParams.set('code', random());
		const invalid = await fetch(url);
		assert.equal(invalid.status, 400);
		assert.equal(await invalid.text(), callbackPages.invalid);
		await assert.rejects(listener.waitForCode(), /callbackInvalid/);
	} finally {
		await listener.stop();
	}
});
void test('cancellation closes the listener and settles its result', async () => {
	const token = new CancellationTokenSource();
	const listener = await LoopbackAuthServer.start(random(), callbackPages, token.token);
	token.cancel();
	await assert.rejects(listener.waitForCode(), /cancelled/);
	await listener.stop();
	token.dispose();
	await assert.rejects(fetch(listener.callbackURL));
});
void test('callback deadline closes unanswered transactions', async () => {
	const listener = await LoopbackAuthServer.start(
		random(),
		callbackPages,
		CancellationToken.None,
		25
	);
	await assert.rejects(listener.waitForCode(), /timedOut/);
	await listener.stop();
});
void test('a development build and an installed release never share an installation key', () => {
	const origin = 'https://exams.example.edu';
	const release = installationKeyScope('fr.sudosy.proctor', origin, 'institution');
	assert.match(release, /^[0-9a-f]{64}$/);
	assert.notEqual(installationKeyScope('fr.sudosy.proctor.dev', origin, 'institution'), release);
	assert.equal(installationKeyScope('fr.sudosy.proctor', origin, 'institution'), release);
});

void test('DPoP proofs bind method, canonical URI, nonce and access token with a fresh signature and ID', async () => {
	const key = softwareTestKey();
	const nonce = random();
	const secret = random();
	const proof = await createDPoPProof(
		key,
		'GET',
		'https://example.edu/api/v1/users/me/context?ignored=true',
		nonce,
		secret
	);
	const [header, payload, signature] = proof.split('.');
	const claims = JSON.parse(Buffer.from(payload!, 'base64url').toString());
	assert.equal(claims.htm, 'GET');
	assert.equal(claims.htu, 'https://example.edu/api/v1/users/me/context');
	assert.equal(claims.nonce, nonce);
	assert.equal(claims.ath, createHash('sha256').update(secret).digest('base64url'));
	assert.ok(
		verify(
			'sha256',
			Buffer.from(`${header}.${payload}`),
			{
				key: createPublicKey({ format: 'jwk', key: { ...key.publicJwk } }),
				dsaEncoding: 'ieee-p1363'
			},
			Buffer.from(signature!, 'base64url')
		)
	);
	assert.notEqual(
		proof,
		await createDPoPProof(
			key,
			'GET',
			'https://example.edu/api/v1/users/me/context',
			nonce,
			secret
		)
	);
	const refresh = await createDPoPProof(
		key,
		'POST',
		'https://example.edu/api/v1/auth/refresh',
		nonce
	);
	assert.equal(
		JSON.parse(Buffer.from(refresh.split('.')[1]!, 'base64url').toString()).ath,
		undefined
	);
});

const id = 'a'.repeat(26);
const sessionId = 'b'.repeat(26);
const registration = 'c'.repeat(26);
const target = {
	release: '1.0.0',
	buildId: 'test',
	platform: 'darwin',
	architecture: 'arm64',
	realtimeProtocol: 1,
	authorizationProtocol: 1
};
const identity = {
	origin: 'https://example.edu',
	institutionId: id,
	installationId: 'installation',
	institutionName: 'Example University',
	developmentOrigin: false
};
const binding = { principalId: id, sessionId };

function tokens() {
	return {
		session: {
			id: sessionId,
			user_id: id,
			desktop_registration_id: registration,
			client_type: 'desktop',
			mfa_recovery_required: false,
			mfa_enrollment_required: false,
			authentication_method: 'password',
			authentication_strength: 'single_factor',
			created_at: new Date().toISOString(),
			updated_at: new Date().toISOString(),
			authenticated_at: new Date().toISOString(),
			last_activity_at: new Date().toISOString(),
			idle_expires_at: new Date(Date.now() + 3600000).toISOString(),
			expires_at: new Date(Date.now() + 3600000).toISOString()
		},
		tokens: {
			token_type: 'DPoP',
			access_token: random(),
			refresh_token: random(),
			access_expires_at: new Date(Date.now() + 300000).toISOString(),
			refresh_expires_at: new Date(Date.now() + 3600000).toISOString()
		}
	};
}

function response(value: unknown, status = 200, nonce = random(), type = 'application/json') {
	return new Response(JSON.stringify(value), {
		status,
		headers: { 'Content-Type': type, 'DPoP-Nonce': nonce }
	});
}

function problem(status: number, code: string, title = 'Problem'): Response {
	return response({ type: 'about:blank', title, status, code }, status);
}

function nonceChallenge(nonce = random()): Response {
	return response(
		{ code: 'authentication.dpop.use_nonce' },
		401,
		nonce,
		'application/problem+json'
	);
}

function context() {
	return {
		user: {
			id,
			username: 'candidate',
			display_name: 'Candidate',
			profile_picture_reference: '',
			profile_picture_kind: 'default'
		},
		current_desktop_registration_id: registration,
		available_product_areas: ['account', 'settings'],
		no_current_affiliation: true,
		no_assigned_access: true,
		management_scopes: [],
		management_scopes_has_more: false,
		session_management_available: true,
		unresolved_attempt: null
	};
}

/** The claims of the DPoP proof a request carries; fails when it carries none. */
function proofOf(init: RequestInit | undefined): Record<string, unknown> {
	const proof = new Headers(init?.headers).get('DPoP');
	assert.ok(proof, 'the request is sender-constrained');

	return JSON.parse(Buffer.from(proof.split('.')[1]!, 'base64url').toString());
}

/** Answers one request before the signed-in server does; `undefined` lets it answer. */
type Route = (
	path: string,
	init: RequestInit | undefined,
	url: URL
) => Response | undefined | Promise<Response | undefined>;

interface HarnessOptions {
	readonly route?: Route;
	readonly authorizationUrl?: string;
	/** A session saved by an earlier run, made for the installation key. */
	readonly stored?: (key: DesktopSigningKey) => StoredDesktopSession;
	/** Runs before each credential write; throwing fails the write. */
	readonly beforeWrite?: (value: StoredDesktopSession) => void | Promise<void>;
	/** Runs before the credentials are deleted; throwing fails the delete. */
	readonly beforeDelete?: () => void;
	/** Opens a page; by default the server answers the pending sign-in at once. */
	readonly openBrowser?: (url: string, harness: Harness) => Promise<void>;
	readonly onAuthenticated?: (identity: unknown) => Promise<void>;
}

interface Harness {
	readonly service: DesktopAuthorizationService;
	readonly key: DesktopSigningKey;
	readonly stored: StoredDesktopSession | undefined;
	/** The body of the last authorization or confirmation started. */
	readonly started: Record<string, unknown>;
	readonly opened: readonly string[];
	readonly outcomes: readonly DesktopSessionOutcome[];
	/** Answers the pending page with a fresh code, as the server's redirect does. */
	callback(): Promise<Response>;
}

/**
 * A real authorization service over a fake server that signs in, rotates and signs out, with
 * credential custody in memory. `route` answers first, so a test changes only what it is about.
 */
function harness(t: TestContext, options: HarnessOptions = {}): Harness {
	const key = softwareTestKey();
	let started: Record<string, unknown> = {};
	let stored = options.stored?.(key);
	const opened: string[] = [];
	const outcomes: DesktopSessionOutcome[] = [];
	const transport = new ServerHttpTransport(async (input, init) => {
		const url = new URL(String(input));
		const path = url.pathname;

		if (/\/(authorizations|reauthentications)$/u.test(path)) {
			started = JSON.parse(String(init?.body));
		}

		const answer = await options.route?.(path, init, url);

		if (answer) {
			return answer;
		}

		if (path.endsWith('/authorizations')) {
			return response(
				{
					authorization_url:
						options.authorizationUrl ??
						'https://example.edu/desktop/authorize?handle=safe',
					expires_at: new Date(Date.now() + 60000).toISOString()
				},
				201
			);
		}

		if (path.endsWith('/token') || path.endsWith('/refresh')) {
			return response(tokens());
		}

		if (path.endsWith('/context')) {
			return response(context());
		}

		if (path.endsWith('/logout')) {
			return new Response(null, { status: 204 });
		}

		throw new Error(`Unexpected route ${path}`);
	});

	const callback = (): Promise<Response> => {
		const url = new URL(String(started.callback_url));
		url.searchParams.set('state', String(started.state));
		url.searchParams.set('code', random());

		return fetch(url);
	};

	let service!: DesktopAuthorizationService;
	const result: Harness = {
		get service() {
			return service;
		},
		key,
		get stored() {
			return stored;
		},
		get started() {
			return started;
		},
		opened,
		outcomes,
		callback
	};
	service = createAuthorizationService({
		applicationId: 'fr.sudosy.proctor.test',
		target,
		keys: {
			async loadOrCreate() {
				return key;
			},
			async delete() { }
		},
		credentials: {
			async read() {
				return stored;
			},
			async write(_scope, value) {
				await options.beforeWrite?.(value);
				stored = value;
			},
			async delete() {
				options.beforeDelete?.();
				stored = undefined;
			}
		},
		transport,
		callbackPages,
		confirmationPages: callbackPages,
		async openBrowser(url) {
			opened.push(url);

			if (options.openBrowser) {
				await options.openBrowser(url, result);

				return;
			}

			await callback();
		},
		onAuthenticated: options.onAuthenticated ?? (async () => { })
	});
	const subscription = service.onDidEndSession((outcome) => outcomes.push(outcome));
	t.after(() => {
		subscription.dispose();
		service.dispose();
	});

	return result;
}

async function signedIn(t: TestContext, options: HarnessOptions = {}): Promise<Harness> {
	const signed = harness(t, options);
	await signed.service.start(identity, CancellationToken.None);

	return signed;
}

void test('sign-in starts one authorization and exchanges its code once', async (t) => {
	const calls: string[] = [];
	await signedIn(t, {
		route: (path) => {
			calls.push(path.split('/').at(-1)!);

			return undefined;
		}
	});

	assert.deepEqual(
		calls.filter((call) => call === 'authorizations' || call === 'token'),
		['authorizations', 'token']
	);
});

void test('the code exchange proves the challenge and state sign-in started with', async (t) => {
	let exchange: Record<string, unknown> = {};
	const signed = await signedIn(t, {
		route: (path, init) => {
			if (path.endsWith('/token')) {
				exchange = JSON.parse(String(init?.body));
			}

			return undefined;
		}
	});

	assert.equal(exchange.state, signed.started.state, 'the state');
	assert.equal(
		createHash('sha256').update(String(exchange.code_verifier)).digest('base64url'),
		signed.started.code_challenge,
		'the verifier'
	);
	assert.deepEqual(exchange.public_jwk, signed.key.publicJwk, 'the installation key');
});

void test('identity requests omit cookies and refuse redirects', async (t) => {
	const requests: RequestInit[] = [];
	await signedIn(t, {
		route: (_path, init) => {
			requests.push(init ?? {});

			return undefined;
		}
	});

	assert.ok(requests.length > 0);
	assert.ok(requests.every((init) => init.credentials === 'omit' && init.redirect === 'manual'));
});

void test('sign-in keeps only the refresh credential', async (t) => {
	const signed = await signedIn(t);

	assert.equal(signed.stored?.phase, 'usable');
	assert.ok(!('accessToken' in signed.stored!));
});

void test('the identity handed off after sign-in carries no credential', async (t) => {
	let authenticated: unknown;
	const signed = await signedIn(t, {
		async onAuthenticated(value) {
			authenticated = value;
		}
	});

	assert.equal((authenticated as { principalId: string }).principalId, id);
	assert.ok(!JSON.stringify(authenticated).includes(signed.stored!.refreshToken));
});

void test('two refreshes at once rotate the credential once, after marking the rotation', async (t) => {
	const phases: (string | undefined)[] = [];
	let signed: Harness | undefined;
	signed = await signedIn(t, {
		route: (path) => {
			if (path.endsWith('/refresh')) {
				phases.push(signed?.stored?.phase);
			}

			return undefined;
		}
	});

	await Promise.all([signed.service.refresh(), signed.service.refresh()]);

	assert.deepEqual(phases, ['rotationPending']);
});

void test('sign-out forgets the stored session', async (t) => {
	const signed = await signedIn(t);

	await signed.service.signOut();

	assert.equal(signed.stored, undefined);
});

/** Closes the first sign-in page and asks for it again, as a candidate does. */
const reopenOnce: HarnessOptions = {
	authorizationUrl:
		'https://example.edu/authorize/desktop?request=one-use&state=resume-me#proof=spent-on-open',
	async openBrowser(_url, signed) {
		if (signed.opened.length === 1) {
			await signed.service.reopenBrowser();

			return;
		}

		assert.equal((await signed.callback()).status, 200);
	}
};

void test('nothing is reopened before sign-in starts', async (t) => {
	const signed = harness(t, reopenOnce);

	await signed.service.reopenBrowser();

	assert.deepEqual(signed.opened, []);
});

void test('a sign-in page opened again resumes where the server left it, without the spent handle and proof', async (t) => {
	const signed = await signedIn(t, reopenOnce);

	assert.deepEqual(signed.opened, [
		'https://example.edu/authorize/desktop?request=one-use&state=resume-me#proof=spent-on-open',
		'https://example.edu/authorize/desktop?state=resume-me'
	]);
});

void test('a finished sign-in has no page to open again', async (t) => {
	const signed = await signedIn(t, reopenOnce);

	await signed.service.reopenBrowser();

	assert.equal(signed.opened.length, 2);
});

/** The Institution refuses the code exchange until two-step verification is set up. */
const twoStepRequired: HarnessOptions = {
	route: (path) =>
		path.endsWith('/token')
			? problem(
				403,
				'authentication.mfa.enrollment_required',
				'Two-step verification required'
			)
			: undefined,
	async openBrowser(_url, signed) {
		if (signed.opened.length > 1) {
			return;
		}

		assert.equal((await signed.callback()).status, 200);
	},
	async onAuthenticated() {
		assert.fail('No session is issued');
	}
};

async function refusedForTwoStep(t: TestContext): Promise<Harness> {
	const signed = harness(t, twoStepRequired);
	await signed.service.start(identity, CancellationToken.None).catch(() => { });

	return signed;
}

void test('a sign-in refused until two-step is set up fails saying so', async (t) => {
	const signed = harness(t, twoStepRequired);

	await assert.rejects(
		signed.service.start(identity, CancellationToken.None),
		(error: unknown) =>
			error instanceof DesktopAuthorizationError && error.reason === 'twoStepSetupRequired'
	);
});

void test('a sign-in refused until two-step is set up opens the account security page', async (t) => {
	const signed = await refusedForTwoStep(t);

	assert.deepEqual(signed.opened, [
		'https://example.edu/desktop/authorize?handle=safe',
		'https://example.edu/account/security'
	]);
});

void test('a sign-in refused until two-step is set up keeps no refresh credential', async (t) => {
	const signed = await refusedForTwoStep(t);

	assert.equal(signed.stored?.refreshToken, undefined);
});

void test('a nonce challenge on the code exchange is answered once with a fresh proof', async (t) => {
	const proofs: string[] = [];
	await signedIn(t, {
		route: (path, init) => {
			if (!path.endsWith('/token')) {
				return undefined;
			}

			proofs.push(new Headers(init?.headers).get('DPoP')!);

			return proofs.length === 1 ? nonceChallenge() : undefined;
		}
	});

	assert.equal(proofs.length, 2);
	assert.notEqual(proofs[0], proofs[1]);
});

for (const [failure, reason, readiness] of [
	['its answer is lost', /verificationRequired/, 'locked'],
	['its new credential cannot be stored', /storageUnavailable/, 'unavailable']
] as const) {
	void test(`a refresh whose ${failure} stays fenced: pending, ended ${readiness}, never revoked`, async (t) => {
		let rotating = false;
		let revoked = false;
		const signed = await signedIn(t, {
			route: (path) => {
				if (path.endsWith('/logout')) {
					revoked = true;
				}

				if (path.endsWith('/refresh') && failure === 'its answer is lost') {
					throw new Error('Response lost after server rotation');
				}

				return undefined;
			},
			beforeWrite: (value) => {
				if (rotating && failure !== 'its answer is lost' && value.phase === 'usable') {
					throw new DesktopAuthorizationError('storageUnavailable');
				}
			}
		});
		rotating = true;

		await assert.rejects(signed.service.refresh(), reason);

		assert.equal(signed.stored?.phase, 'rotationPending', 'the rotation stays pending');
		assert.deepEqual(
			signed.outcomes.map((outcome) => outcome.credentialReadiness),
			[readiness],
			'the session ends once'
		);
		assert.equal(revoked, false, 'nothing is revoked');
	});
}

/** A session saved by an earlier run, whose first rotation is challenged for a nonce. */
function resuming(challenge: string, seenNonces: unknown[]): HarnessOptions {
	let refreshes = 0;

	return {
		stored: (key) => {
			const { crv, kty, x, y } = key.publicJwk;

			return {
				phase: 'usable',
				origin: identity.origin,
				institutionId: identity.institutionId,
				installationId: identity.installationId,
				principalId: id,
				sessionId,
				registrationId: registration,
				keyThumbprint: createHash('sha256')
					.update(JSON.stringify({ crv, kty, x, y }))
					.digest('base64url'),
				refreshToken: 'saved-refresh',
				refreshExpiresAt: Date.now() + 3600000
			};
		},
		route: (path, init) => {
			if (path.endsWith('/refresh')) {
				if (++refreshes === 1) {
					return nonceChallenge(challenge);
				}

				// The contract promises no DPoP-Nonce header on a successful rotation.
				return new Response(JSON.stringify(tokens()), {
					status: 200,
					headers: { 'Content-Type': 'application/json' }
				});
			}

			if (path.endsWith('/context')) {
				seenNonces.push(proofOf(init).nonce);
			}

			return undefined;
		}
	};
}

void test('a saved session resumes without opening the browser', async (t) => {
	const signed = await signedIn(t, resuming(random(), []));

	assert.deepEqual(signed.opened, []);
	assert.equal(signed.stored?.phase, 'usable');
});

void test('a resumed session rotates its saved refresh credential', async (t) => {
	const signed = await signedIn(t, resuming(random(), []));

	assert.notEqual(signed.stored?.refreshToken, 'saved-refresh');
});

void test('a rotation that brings no nonce keeps the challenged one for the next proof', async (t) => {
	const challenge = random();
	const nonces: unknown[] = [];

	await signedIn(t, resuming(challenge, nonces));

	assert.deepEqual(nonces, [challenge]);
});

interface ShuttingDown {
	readonly signed: Harness;
	readonly refresh: Promise<void>;
	readonly signedOut: Promise<void>;
	readonly shutdown: Promise<void>;
	/** Lets the held rotation write finish and waits for everything to settle. */
	finish(): Promise<void>;
}

/**
 * Signs in, starts a rotation whose credential write is held, then signs out and shuts down
 * while it waits. The server cannot be reached for the sign-out.
 */
async function shuttingDown(t: TestContext): Promise<ShuttingDown> {
	let rotating = false;
	let release!: () => void;
	let reached!: () => void;
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	const writing = new Promise<void>((resolve) => {
		reached = resolve;
	});
	const signed = await signedIn(t, {
		route: (path) => {
			if (path.endsWith('/logout')) {
				throw new Error('Server unavailable');
			}

			return undefined;
		},
		beforeWrite: async (value) => {
			if (rotating && value.phase === 'usable') {
				reached();
				await held;
			}
		}
	});
	t.after(release);
	rotating = true;
	const refresh = signed.service.refresh();
	// The refresh's own rejection is the subject of one test; the others only wait for it.
	refresh.catch(() => { });
	await writing;
	const signedOut = signed.service.signOut();
	const shutdown = signed.service.shutdown();

	return {
		signed,
		refresh,
		signedOut,
		shutdown,
		async finish() {
			release();
			await Promise.allSettled([refresh, signedOut, shutdown]);
		}
	};
}

void test('shutdown waits for a held rotation write before it settles', async (t) => {
	const ending = await shuttingDown(t);
	let drained = false;
	void ending.shutdown.then(() => {
		drained = true;
	});

	await drain();
	assert.equal(drained, false, 'not while the write is held');
	await ending.finish();
	assert.equal(drained, true, 'once the write finishes');
});

void test('shutdown asked twice returns the same promise', async (t) => {
	const ending = await shuttingDown(t);

	assert.equal(ending.signed.service.shutdown(), ending.shutdown);
	await ending.finish();
});

void test('sign-in is refused once shutdown begins', async (t) => {
	const ending = await shuttingDown(t);

	await assert.rejects(ending.signed.service.start(identity, CancellationToken.None), /rejected/);
	await ending.finish();
});

void test('a rotation interrupted by shutdown is cancelled', async (t) => {
	const ending = await shuttingDown(t);

	await ending.finish();

	await assert.rejects(ending.refresh, /cancelled/);
});

void test('the session reads as ending while shutdown drains', async (t) => {
	const ending = await shuttingDown(t);

	await drain();
	assert.equal(ending.signed.outcomes.at(-1)?.authentication, 'ending');
	await ending.finish();
});

void test('shutdown never restores the credentials a pending rotation was writing', async (t) => {
	const ending = await shuttingDown(t);

	await ending.finish();

	assert.equal(ending.signed.stored, undefined, 'nothing is stored');
	assert.equal(ending.signed.outcomes.at(-1)?.localCleanup, 'cleared', 'local cleanup');
	assert.equal(
		ending.signed.outcomes.at(-1)?.remoteRevocation,
		'unconfirmed',
		'the unreachable server'
	);
});

void test('server expiry shortens the callback deadline', async () => {
	const listener = await LoopbackAuthServer.start(
		random(),
		callbackPages,
		CancellationToken.None
	);
	listener.expireAt(Date.now() + 20);
	await assert.rejects(listener.waitForCode(), /timedOut/);
	await listener.stop();
});

void test('identity HTTP rejects redirects, oversized JSON, and malformed nonce headers without exposing bodies', async () => {
	for (const result of [
		new Response(null, { status: 302, headers: { Location: 'https://other.example' } }),
		response({ privateServerDetail: 'x'.repeat(65536) }),
		new Response('{}', {
			headers: { 'Content-Type': 'application/json', 'DPoP-Nonce': 'invalid' }
		})
	]) {
		const transport = new ServerHttpTransport(async () => result);
		const request = encodeRequest(identity.origin, 'getCurrentUserContext', {});
		await assert.rejects(
			async () => {
				const { response } = await sendWithDPoP(transport, request, undefined, undefined);
				decodeResponse(request.operation, response);
			},
			(error) =>
				error instanceof ServerApiError &&
				(error.kind === 'redirectBlocked' || error.kind === 'invalidResponse') &&
				!error.message.includes('privateServerDetail')
		);
	}
});

void test('native custody failure stops sign-in before authorization or browser launch', async () => {
	let crossedBoundary = false;
	const service = createAuthorizationService({
		applicationId: 'fr.sudosy.proctor.test',
		target,
		keys: {
			async loadOrCreate() {
				throw new Error('Native key unavailable');
			},
			async delete() { }
		},
		credentials: {
			async read() {
				crossedBoundary = true;
				throw Error('Unexpected storage access');
			},
			async write() { },
			async delete() { }
		},
		transport: new ServerHttpTransport(async () => {
			crossedBoundary = true;
			throw Error('Unexpected request');
		}),
		callbackPages,
		confirmationPages: callbackPages,
		async openBrowser() {
			assert.fail('Unexpected browser');
		},
		async onAuthenticated() {
			assert.fail('Unexpected handoff');
		}
	});

	try {
		await assert.rejects(
			service.start(identity, CancellationToken.None),
			/Desktop authorization unavailable/
		);
		assert.equal(crossedBoundary, false);
	} finally {
		service.dispose();
	}
});

interface SignOutCase {
	readonly when: string;
	/** How the server answers the logout. */
	readonly logout: 'revokes' | 'lost' | 'staleAccess';
	readonly failDelete?: boolean;
	/** The barrier written before cleanup fails. */
	readonly failBarrier?: boolean;
	readonly localCleanup: 'cleared' | 'failed';
	readonly revoked: boolean;
}

const signOutCases: readonly SignOutCase[] = [
	{ when: 'the server revokes it', logout: 'revokes', localCleanup: 'cleared', revoked: true },
	// The server invalidates the old access token during refresh; that does not revoke the Session.
	{
		when: 'the access token is stale',
		logout: 'staleAccess',
		localCleanup: 'cleared',
		revoked: false
	},
	{ when: 'the answer is lost', logout: 'lost', localCleanup: 'cleared', revoked: false },
	{
		when: 'the local delete fails',
		logout: 'revokes',
		failDelete: true,
		localCleanup: 'failed',
		revoked: true
	},
	{
		when: 'the access token is stale and the local delete fails',
		logout: 'staleAccess',
		failDelete: true,
		localCleanup: 'failed',
		revoked: false
	},
	{
		when: 'only the cleanup barrier fails',
		logout: 'revokes',
		failBarrier: true,
		localCleanup: 'cleared',
		revoked: true
	}
];

async function signedInFor(
	t: TestContext,
	scenario: SignOutCase
): Promise<Harness & { endSession(): void }> {
	let ending = false;
	const signed = await signedIn(t, {
		route: (path) => {
			if (!path.endsWith('/logout')) {
				return undefined;
			}

			if (scenario.logout === 'lost') {
				throw new Error('Lost response');
			}

			return scenario.logout === 'staleAccess'
				? response(
					{ code: 'authentication.credentials.invalid' },
					401,
					random(),
					'application/problem+json'
				)
				: undefined;
		},
		beforeWrite: () => {
			if (ending && scenario.failBarrier) {
				throw new Error('Barrier failure');
			}
		},
		beforeDelete: () => {
			if (scenario.failDelete) {
				throw new Error('Delete failure');
			}
		}
	});

	return Object.assign(signed, {
		endSession() {
			ending = true;
		}
	});
}

for (const scenario of signOutCases) {
	void test(`sign-out when ${scenario.when} reports local cleanup ${scenario.localCleanup} and revocation ${scenario.revoked ? 'confirmed' : 'unconfirmed'}`, async (t) => {
		const signed = await signedInFor(t, scenario);
		signed.endSession();

		await signed.service.signOut();

		const final = signed.outcomes.at(-1)!;
		assert.equal(final.authentication, 'signedOut', 'signed out');
		assert.equal(final.origin, identity.origin, 'the origin');
		assert.equal(final.localCleanup, scenario.localCleanup, 'local cleanup');
		assert.equal(
			final.remoteRevocation,
			scenario.revoked ? 'confirmed' : 'unconfirmed',
			'revocation'
		);
		assert.equal(
			final.sessionValidity,
			scenario.revoked ? 'revoked' : 'verificationRequired',
			'validity'
		);
	});
}

void test('sign-out says the session is ending before it settles', async (t) => {
	const signed = await signedInFor(t, signOutCases[0]!);

	const ending = signed.service.signOut();

	assert.deepEqual(
		signed.outcomes.map((outcome) => outcome.authentication),
		['ending']
	);
	await ending;
});

void test('a refresh during sign-out is rejected', async (t) => {
	const signed = await signedInFor(t, signOutCases[0]!);
	const ending = signed.service.signOut();

	await assert.rejects(signed.service.refresh(), /rejected/);
	await ending;
});

void test('session outcomes never carry the installation key', async (t) => {
	const signed = await signedInFor(t, signOutCases[0]!);

	await signed.service.signOut();

	assert.ok(!JSON.stringify(signed.outcomes).includes(signed.key.publicJwk.x));
});

void test('callback presentation embeds approved branding, escapes translations and supports every theme', () => {
	for (const theme of ['dark', 'light', 'highContrastDark', 'highContrastLight'] as const) {
		const localization = createLocalization({
			requestedLocale: 'en',
			messages: Object.values(callbackPageMessages),
			catalogs: [
				{
					locale: 'en',
					direction: 'rtl',
					messages: {
						'identity.callback.received.title':
							'<script>alert("secret")</script> & Continue'
					}
				}
			]
		});
		const pages = createDesktopAuthCallbackPages(
			localization,
			resolve('resources/branding/source/lockup'),
			theme
		);

		for (const html of [pages.received, pages.invalid, pages.expired]) {
			assert.match(html, /<main /);
			assert.match(html, /<h1 /);
			assert.match(html, /<img src="data:image\/svg\+xml;base64,/);
			assert.match(html, /width="768" height="576" alt="" aria-hidden="true"/);
			assert.ok(html.includes(`data-prctr-theme="${theme}"`));
			assert.ok(html.includes('dir="rtl"'));
			assert.doesNotMatch(html, /<script|<link|<iframe|<form|https?:/);
			const css = html.match(/<style>([\s\S]*?)<\/style>/)![1]!;
			assert.equal(createHash('sha256').update(css).digest('base64'), pages.styleHash);
			assert.ok(Buffer.byteLength(html) < 131072);
		}

		assert.ok(
			pages.received.includes(
				'&lt;script&gt;alert(&quot;secret&quot;)&lt;/script&gt; &amp; Continue'
			)
		);
	}
});

/**
 * Answers requests on the bound Session after checking each proof is bound to its method, URI
 * and access token, and records them as `METHOD /path?query`.
 */
function onSession(seen: string[], answer: Route): Route {
	return (path, init, url) => {
		if (/\/(authorizations|token|refresh|context|logout)$/u.test(path)) {
			return undefined;
		}

		const proof = proofOf(init);
		assert.equal(proof.htm, init?.method);
		assert.equal(proof.htu, `https://example.edu${path}`);
		assert.equal(typeof proof.ath, 'string');
		seen.push(`${String(init?.method)} ${path}${url.search}`);

		return answer(path, init, url);
	};
}

const profile = {
	id,
	username: 'candidate',
	display_name: 'Candidate',
	first_name: '',
	last_name: '',
	created_at: '1970-01-01T00:00:00Z',
	updated_at: '1970-01-01T00:00:00Z',
	profile_picture_url: '',
	profile_picture_kind: 'default',
	password_hash: 'never project'
};

const readProfile = { kind: 'read', section: 'profile' } as const;

/** A signed-in server whose `/users/me` answers with `answer`, counting the reads. */
async function profileServer(
	t: TestContext,
	answer: (read: number) => Response
): Promise<{ readonly signed: Harness; readonly seen: string[]; reads(): number }> {
	const seen: string[] = [];
	let reads = 0;
	const signed = await signedIn(t, {
		route: onSession(seen, (path) =>
			path === '/api/v1/users/me' ? answer(++reads) : undefined
		)
	});

	return { signed, seen, reads: () => reads };
}

void test('an account read for another Session ends without a request', async (t) => {
	const { signed, seen } = await profileServer(t, () => response(profile));

	assert.deepEqual(
		await accountOf(signed.service).account({ ...binding, sessionId: 'foreign' }, readProfile),
		{ kind: 'error', reason: 'sessionEnded' }
	);
	assert.deepEqual(seen, []);
});

void test('an account read leaves out what the profile must not show', async (t) => {
	const { signed } = await profileServer(t, () => response(profile));

	const read = await accountOf(signed.service).account(binding, readProfile);

	assert.equal(read.kind, 'data');
	assert.ok(!JSON.stringify(read).includes('never project'));
});

void test('an account read challenged for a nonce is sent again once with a fresh proof', async (t) => {
	const proofs: Record<string, unknown>[] = [];
	const signed = await signedIn(t, {
		route: (path, init) => {
			if (path !== '/api/v1/users/me') {
				return undefined;
			}

			proofs.push(proofOf(init));

			return proofs.length === 1 ? nonceChallenge() : response(profile);
		}
	});

	assert.equal((await accountOf(signed.service).account(binding, readProfile)).kind, 'data');
	assert.equal(proofs.length, 2);
	assert.notEqual(proofs[0]!.jti, proofs[1]!.jti);
});

void test('a malformed profile is unavailable and not read again', async (t) => {
	const { signed, reads } = await profileServer(t, () => response({}));

	assert.deepEqual(await accountOf(signed.service).account(binding, readProfile), {
		kind: 'error',
		reason: 'unavailable'
	});
	assert.equal(reads(), 1);
});

void test('a profile behind a failing gateway is read again after its Retry-After', async (t) => {
	const { signed, reads } = await profileServer(t, (read) =>
		read === 1
			? new Response('<html>proxy</html>', {
				status: 503,
				headers: { 'Content-Type': 'text/html', 'Retry-After': '1' }
			})
			: response(profile)
	);
	t.mock.timers.enable({ apis: ['setTimeout'] });

	try {
		const retrying = accountOf(signed.service).account(binding, readProfile);
		await settle(() => reads() === 1, 'the first read');
		await drain();
		assert.equal(reads(), 1, 'nothing before the Retry-After');
		t.mock.timers.tick(1000);

		assert.equal((await retrying).kind, 'data', 'the read after it');
		assert.equal(reads(), 2);
	} finally {
		// Cleanup clears the Session's real timers, which a faked clearTimeout cannot reach.
		t.mock.timers.reset();
	}
});

const settingsSource = '{\n  "workbench.colorTheme": "GitHub Dark Dimmed"\n}';
const settingsWrite = {
	source: settingsSource,
	expectedRevision: 'r'.repeat(26),
	idempotencyKey: 'settings:proof-test'
};

/** A signed-in server holding settings at revision `r…`, whose commits `commit` answers. */
async function settingsServer(
	t: TestContext,
	commit: (init: RequestInit | undefined) => Response = () =>
		response({
			revision: 't'.repeat(26),
			format_version: 1,
			updated_at: '2026-01-01T00:00:00Z',
			changed: true
		})
): Promise<{ readonly signed: Harness; readonly seen: string[] }> {
	const seen: string[] = [];
	const signed = await signedIn(t, {
		route: onSession(seen, (path, init) => {
			if (path !== '/api/v1/users/me/settings') {
				return undefined;
			}

			return init?.method === 'GET'
				? response({
					source: settingsSource,
					revision: 'r'.repeat(26),
					format_version: 1,
					updated_at: '2026-01-01T00:00:00Z',
					writable: true
				})
				: commit(init);
		})
	});

	return { signed, seen };
}

void test('settings for another Session are not read', async (t) => {
	const { signed, seen } = await settingsServer(t);

	assert.equal(
		await createUserSettingsServer(signed.service).readSettings({
			...binding,
			sessionId: 'foreign'
		}),
		undefined
	);
	assert.deepEqual(seen, []);
});

void test('settings are read on the bound Session', async (t) => {
	const { signed } = await settingsServer(t);

	const settings = await createUserSettingsServer(signed.service).readSettings(binding);

	assert.equal(settings?.acknowledged.source, settingsSource);
});

void test('a settings commit sends its source and revision under a hashed idempotency key', async (t) => {
	let sent: RequestInit | undefined;
	const { signed } = await settingsServer(t, (init) => {
		sent = init;

		return response({
			revision: 't'.repeat(26),
			format_version: 1,
			updated_at: '2026-01-01T00:00:00Z',
			changed: true
		});
	});

	assert.deepEqual(
		await createUserSettingsServer(signed.service).commitSettings(binding, settingsWrite),
		{ kind: 'success', revision: 't'.repeat(26) }
	);
	assert.equal(
		new Headers(sent?.headers).get('Idempotency-Key'),
		createHash('sha256').update('settings:proof-test').digest('hex')
	);
	assert.deepEqual(JSON.parse(String(sent?.body)), {
		source: settingsSource,
		format_version: 1,
		expected_revision: 'r'.repeat(26)
	});
});

void test('a settings commit refused for its revision returns the latest settings', async (t) => {
	const { signed } = await settingsServer(t, () =>
		problem(409, 'user_settings.revision_conflict', 'Conflict')
	);
	const settings = createUserSettingsServer(signed.service);
	const latest = await settings.readSettings(binding);

	assert.deepEqual(await settings.commitSettings(binding, settingsWrite), {
		kind: 'conflict',
		latest: latest!.acknowledged
	});
});

void test('a settings commit whose answer is lost is ambiguous', async (t) => {
	const { signed } = await settingsServer(t, () => {
		throw new Error('lost settings acknowledgement');
	});

	assert.deepEqual(
		await createUserSettingsServer(signed.service).commitSettings(binding, settingsWrite),
		{ kind: 'ambiguous' }
	);
});

void test('opening security opens the account security page', async (t) => {
	const signed = await signedIn(t);

	await accountOf(signed.service).account(binding, { kind: 'openSecurity' });

	assert.equal(signed.opened.at(-1), 'https://example.edu/account/security');
});

const revokeOther = { kind: 'revokeSession', id: 'y'.repeat(26) } as const;

void test('revoking a Session that needs a stronger sign-in says so', async (t) => {
	const signed = await signedIn(t, {
		route: onSession([], (path) =>
			path === '/api/v1/users/me/sessions/revoke'
				? problem(403, 'authentication.strong_required')
				: undefined
		)
	});

	assert.deepEqual(await accountOf(signed.service).account(binding, revokeOther), {
		kind: 'error',
		reason: 'strongAuthenticationRequired'
	});
});

void test('revoking a Session whose answer is lost is unconfirmed', async (t) => {
	const signed = await signedIn(t, {
		route: onSession([], (path) => {
			if (path === '/api/v1/users/me/sessions/revoke') {
				throw new Error('Lost response');
			}

			return undefined;
		})
	});

	assert.deepEqual(await accountOf(signed.service).account(binding, revokeOther), {
		kind: 'error',
		reason: 'unconfirmed'
	});
});

/** Signs in, then revokes this desktop's own registration. */
async function revokedThisDesktop(
	t: TestContext
): Promise<{ readonly signed: Harness; readonly seen: string[] }> {
	const seen: string[] = [];
	const signed = await signedIn(t, {
		route: onSession(seen, (path) =>
			path === `/api/v1/users/me/desktop-registrations/${registration}`
				? new Response(null, { status: 204 })
				: undefined
		)
	});
	assert.deepEqual(
		await accountOf(signed.service).account(binding, {
			kind: 'revokeDesktop',
			id: registration
		}),
		{ kind: 'success' }
	);

	return { signed, seen };
}

void test('revoking this desktop signs it out with the revocation confirmed', async (t) => {
	const { signed } = await revokedThisDesktop(t);

	assert.deepEqual(
		signed.outcomes.map((outcome) => `${outcome.authentication}:${outcome.remoteRevocation}`),
		['ending:pending', 'signedOut:confirmed']
	);
	assert.equal(signed.stored, undefined);
});

void test('once this desktop is revoked, account and settings send nothing', async (t) => {
	const { signed, seen } = await revokedThisDesktop(t);
	const count = seen.length;
	const settings = createUserSettingsServer(signed.service);

	assert.equal(await settings.readSettings(binding), undefined, 'settings read');
	assert.deepEqual(
		await settings.commitSettings(binding, settingsWrite),
		{ kind: 'unavailable' },
		'settings commit'
	);
	assert.deepEqual(
		await accountOf(signed.service).account(binding, readProfile),
		{ kind: 'error', reason: 'sessionEnded' },
		'account read'
	);
	assert.equal(seen.length, count, 'no request');
});

interface ConfirmingOptions {
	readonly strength?: 'single_factor' | 'multi_factor';
	readonly pageOrigin?: string;
	/** The candidate leaves the confirmation page open without answering it. */
	readonly wait?: boolean;
}

interface Confirming {
	readonly signed: Harness;
	readonly completions: Record<string, unknown>[];
	exchanges(): number;
	refreshes(): number;
	confirm(): Promise<unknown>;
}

/** A signed-in desktop whose server confirms the person in the browser. */
async function confirming(t: TestContext, options: ConfirmingOptions = {}): Promise<Confirming> {
	const completions: Record<string, unknown>[] = [];
	let exchanges = 0;
	let refreshes = 0;
	const signed = await signedIn(t, {
		route: (path, init) => {
			if (path.endsWith('/token')) {
				exchanges++;
			}

			if (path.endsWith('/refresh')) {
				refreshes++;
			}

			if (!path.startsWith('/api/v1/auth/desktop/reauthentications')) {
				return undefined;
			}

			proofOf(init);

			if (path.endsWith('/complete')) {
				completions.push(JSON.parse(String(init?.body)));

				return response({
					recently_authenticated_until: '2026-01-01T00:15:00Z',
					authentication_strength: options.strength ?? 'single_factor'
				});
			}

			return response(
				{
					authorization_url: `${options.pageOrigin ?? 'https://example.edu'}/reauthenticate/desktop?handle=safe`,
					expires_at: new Date(Date.now() + 60000).toISOString()
				},
				201
			);
		},
		async openBrowser(url, harness) {
			if (options.wait && url.includes('/reauthenticate/')) {
				return;
			}

			await harness.callback();
		}
	});

	return {
		signed,
		completions,
		exchanges: () => exchanges,
		refreshes: () => refreshes,
		confirm: () => accountOf(signed.service).account(binding, { kind: 'reauthenticate' })
	};
}

void test('Confirm it’s you starts with only a loopback callback, a challenge and a state', async (t) => {
	const confirmation = await confirming(t);

	assert.deepEqual(await confirmation.confirm(), { kind: 'success' });

	assert.equal(
		Object.keys(confirmation.signed.started).sort().join(),
		'callback_url,code_challenge,state'
	);
	assert.match(
		String(confirmation.signed.started.callback_url),
		/^http:\/\/127\.0\.0\.1:\d+\/[A-Za-z0-9_-]+$/u
	);
});

void test('Confirm it’s you completes with the verifier for its challenge and its state', async (t) => {
	const confirmation = await confirming(t);

	await confirmation.confirm();

	const [completion] = confirmation.completions;
	assert.equal(completion?.state, confirmation.signed.started.state, 'the state');
	assert.equal(
		createHash('sha256').update(String(completion?.code_verifier)).digest('base64url'),
		confirmation.signed.started.code_challenge,
		'the verifier'
	);
});

void test('Confirm it’s you opens the server’s confirmation page', async (t) => {
	const confirmation = await confirming(t);

	await confirmation.confirm();

	assert.ok(
		confirmation.signed.opened.at(-1)!.startsWith('https://example.edu/reauthenticate/desktop')
	);
});

void test('Confirm it’s you never issues a new session', async (t) => {
	const confirmation = await confirming(t, { strength: 'multi_factor' });

	await confirmation.confirm();

	assert.equal(confirmation.exchanges(), 1);
});

void test('a single-factor confirmation keeps the session’s tokens', async (t) => {
	const confirmation = await confirming(t);

	await confirmation.confirm();

	assert.equal(confirmation.refreshes(), 0);
});

// With the authenticator code the Session becomes two-step and its old access tokens are
// revoked, so the confirmation rotates them before it reports success.
void test('a confirmation that raises the session to two-step refreshes it before succeeding', async (t) => {
	const confirmation = await confirming(t, { strength: 'multi_factor' });

	assert.deepEqual(await confirmation.confirm(), { kind: 'success' });

	assert.equal(confirmation.refreshes(), 1);
});

void test('a waiting confirmation that is cancelled ends cancelled and is never completed', async (t) => {
	const confirmation = await confirming(t, { wait: true });
	const waiting = confirmation.confirm();
	await drain();

	assert.deepEqual(
		await accountOf(confirmation.signed.service).account(binding, {
			kind: 'cancelReauthentication'
		}),
		{ kind: 'success' }
	);

	assert.deepEqual(await waiting, { kind: 'error', reason: 'cancelled' });
	assert.deepEqual(confirmation.completions, []);
});

void test('a confirmation page on another origin is refused without opening it', async (t) => {
	const confirmation = await confirming(t, { pageOrigin: 'https://elsewhere.example' });
	const opened = confirmation.signed.opened.length;

	assert.deepEqual(await confirmation.confirm(), { kind: 'error', reason: 'invalid' });
	assert.equal(confirmation.signed.opened.length, opened);
});

const tokenId = 'e'.repeat(26);
const tokenCredential = `pat_${'x'.repeat(40)}`;

function accessToken(overrides: Record<string, unknown> = {}) {
	return {
		id: tokenId,
		user_id: id,
		description: 'Registrar\u0007 tool',
		scopes: ['exam.view'],
		expires_at: '2027-01-01T00:00:00Z',
		created_at: '2026-01-01T00:00:00Z',
		updated_at: '2026-01-01T00:00:00Z',
		...overrides
	};
}

const createToken = {
	kind: 'createToken',
	description: 'CI',
	scopes: ['exam.view'],
	academicUnitId: registration,
	expiresAt: Date.parse('2027-01-01T00:00:00Z')
} as const;

interface TokenServer {
	readonly signed: Harness;
	readonly seen: string[];
	listReads(): number;
	account(
		action: Parameters<AccountService['account']>[1]
	): ReturnType<AccountService['account']>;
}

/**
 * A signed-in server for access tokens, email verification and retention notices. `created`
 * answers a token creation, after checking what it was sent.
 */
async function tokenServer(
	t: TestContext,
	created: () => Response | Promise<Response> = () =>
		response({ token: accessToken(), credential: tokenCredential }, 201)
): Promise<TokenServer> {
	const seen: string[] = [];
	let listReads = 0;
	const signed = await signedIn(t, {
		route: onSession(seen, async (path, init) => {
			if (path === '/api/v1/users/me/tokens' && init?.method === 'GET') {
				listReads++;

				return response({ items: [accessToken()], next_cursor: 'later' });
			}

			if (path === '/api/v1/users/me/tokens') {
				assert.deepEqual(JSON.parse(String(init?.body)), {
					description: 'CI',
					scopes: ['exam.view'],
					academic_unit_id: registration,
					expires_at: '2027-01-01T00:00:00.000Z'
				});

				return created();
			}

			if (path === `/api/v1/users/me/tokens/${tokenId}/enable`) {
				return problem(403, 'authentication.reauthentication_required');
			}

			if (path === `/api/v1/users/me/tokens/${tokenId}/disable`) {
				return response(accessToken({ disabled_at: '2026-03-01T00:00:00Z' }));
			}

			if (path === `/api/v1/users/me/tokens/${tokenId}`) {
				return new Response(null, { status: 204 });
			}

			if (path === '/api/v1/auth/email-verification/request') {
				return new Response(null, { status: 202 });
			}

			if (path === '/api/v1/users/me/retention-notices') {
				return response({
					items: [
						{
							retirement_id: tokenId,
							exam_id: registration,
							exam_title: 'Algorithms final',
							exam_sitting_id: registration,
							sitting_start_at: '2025-12-20T09:00:00Z',
							sitting_end_at: '2025-12-20T12:00:00Z',
							submission_id: registration,
							category: 'work',
							state: 'grace',
							created_at: '2026-01-01T00:00:00Z',
							retire_after: '2026-02-01T00:00:00.000Z',
							delivery_state: 'accepted'
						}
					],
					next_cursor: 'more'
				});
			}

			return undefined;
		})
	});

	return {
		signed,
		seen,
		listReads: () => listReads,
		account: (action) => accountOf(signed.service).account(binding, action)
	};
}

void test('the token list shows each token without control characters', async (t) => {
	const server = await tokenServer(t);

	assert.deepEqual(await server.account({ kind: 'read', section: 'tokens' }), {
		kind: 'data',
		data: {
			section: 'tokens',
			tokens: [
				{
					id: tokenId,
					description: 'Registrar  tool',
					scopes: ['exam.view'],
					expiresAt: Date.parse('2027-01-01T00:00:00Z'),
					createdAt: Date.parse('2026-01-01T00:00:00Z')
				}
			]
		}
	});
});

void test('token reads share the account cache', async (t) => {
	const server = await tokenServer(t);

	await server.account({ kind: 'read', section: 'tokens' });
	await server.account({ kind: 'read', section: 'tokens' });

	assert.equal(server.listReads(), 1);
});

void test('a second token change waits for the first instead of running beside it', async (t) => {
	let release!: () => void;
	const server = await tokenServer(t, async () => {
		await new Promise<void>((resolve) => {
			release = resolve;
		});

		return response({ token: accessToken(), credential: tokenCredential }, 201);
	});
	t.after(() => release?.());
	const creating = server.account(createToken);
	await drain();

	const revoking = server.account({ kind: 'revokeToken', id: tokenId });
	await drain();
	assert.ok(
		!server.seen.includes(`DELETE /api/v1/users/me/tokens/${tokenId}`),
		'not while the creation runs'
	);
	release();

	assert.equal((await creating).kind, 'tokenCreated', 'the creation');
	assert.deepEqual(await revoking, { kind: 'success' }, 'the revoke after it');
});

void test('a created token returns its credential once', async (t) => {
	const server = await tokenServer(t);

	const created = await server.account(createToken);

	assert.equal(created.kind, 'tokenCreated');

	if (created.kind === 'tokenCreated') {
		assert.equal(created.credential, tokenCredential);
		assert.equal(created.token.id, tokenId);
	}
});

void test('a created token makes the token list read again', async (t) => {
	const server = await tokenServer(t);
	await server.account({ kind: 'read', section: 'tokens' });

	await server.account(createToken);
	await server.account({ kind: 'read', section: 'tokens' });

	assert.equal(server.listReads(), 2);
});

void test('a created token’s credential is never cached or stored', async (t) => {
	const server = await tokenServer(t);

	await server.account(createToken);
	const list = await server.account({ kind: 'read', section: 'tokens' });

	assert.ok(!JSON.stringify(list).includes(tokenCredential), 'cached');
	assert.ok(!JSON.stringify(server.signed.stored).includes(tokenCredential), 'stored');
});

for (const [answer, created] of [
	['without its credential', () => response({ token: accessToken() }, 201)],
	[
		'with another user’s token',
		() =>
			response(
				{ token: accessToken({ user_id: sessionId }), credential: tokenCredential },
				201
			)
	]
] as const) {
	void test(`a token creation answered ${answer} is unconfirmed`, async (t) => {
		const server = await tokenServer(t, created);

		assert.deepEqual(await server.account(createToken), {
			kind: 'error',
			reason: 'unconfirmed'
		});
	});
}

void test('enabling a token that needs a fresh sign-in says so', async (t) => {
	const server = await tokenServer(t);

	assert.deepEqual(await server.account({ kind: 'enableToken', id: tokenId }), {
		kind: 'error',
		reason: 'reauthenticationRequired'
	});
});

for (const [change, action, request] of [
	[
		'disabling a token',
		{ kind: 'disableToken', id: tokenId },
		`POST /api/v1/users/me/tokens/${tokenId}/disable`
	],
	[
		'revoking a token',
		{ kind: 'revokeToken', id: tokenId },
		`DELETE /api/v1/users/me/tokens/${tokenId}`
	],
	[
		'asking for email verification',
		{ kind: 'requestEmailVerification' },
		'POST /api/v1/auth/email-verification/request'
	]
] as const) {
	void test(`${change} sends ${request}`, async (t) => {
		const server = await tokenServer(t);

		assert.deepEqual(await server.account(action), { kind: 'success' });
		assert.ok(server.seen.includes(request));
	});
}

void test('retention notices are read 200 at a time and shown with their dates', async (t) => {
	const server = await tokenServer(t);

	assert.deepEqual(await server.account({ kind: 'read', section: 'notices' }), {
		kind: 'data',
		data: {
			section: 'notices',
			notices: [
				{
					retirementId: tokenId,
					examId: registration,
					examTitle: 'Algorithms final',
					examSittingId: registration,
					sittingStartAt: Date.parse('2025-12-20T09:00:00Z'),
					sittingEndAt: Date.parse('2025-12-20T12:00:00Z'),
					submissionId: registration,
					category: 'work',
					state: 'grace',
					createdAt: Date.parse('2026-01-01T00:00:00Z'),
					retireAfter: Date.parse('2026-02-01T00:00:00Z'),
					deliveryState: 'accepted'
				}
			],
			more: true
		}
	});
	assert.ok(server.seen.includes('GET /api/v1/users/me/retention-notices?limit=200'));
});

interface AdministrationServer {
	readonly signed: Harness;
	readonly seen: string[];
	readonly administration: AdministrationService;
	institutionReads(): number;
	/** From now on the server rejects the Session's credential. */
	revoke(): void;
}

async function administrationServer(t: TestContext): Promise<AdministrationServer> {
	const seen: string[] = [];
	let institutionReads = 0;
	let revoked = false;
	const signed = await signedIn(t, {
		route: onSession(seen, (path, init) => {
			assert.match(new Headers(init?.headers).get('Authorization') ?? '', /^DPoP /u);

			if (revoked) {
				return problem(401, 'authentication.revoked', 'Gone');
			}

			if (path === '/api/v1/institution') {
				institutionReads++;

				return response({
					id: registration,
					name: 'example',
					display_name: 'Example University',
					description: '',
					exam_capacity: {
						resource_maximum_bytes: 1,
						resource_maximum_count: 1,
						workspace_maximum_entries: 1,
						workspace_maximum_file_bytes: 1,
						workspace_maximum_total_bytes: 1
					},
					created_at: '2026-01-01T00:00:00Z',
					updated_at: '2026-01-01T00:00:00Z'
				});
			}

			if (path === '/api/v1/roles') {
				return problem(403, 'authorization.denied', 'Denied');
			}

			if (path === '/api/v1/desktop-compatibility-policy') {
				assert.equal(init?.method, 'PUT');
				assert.match(
					new Headers(init?.headers).get('Idempotency-Key') ?? '',
					/^[A-Za-z0-9_-]{43}$/u
				);

				return response({
					administrator_message: '',
					availability: 'ready',
					minimum_desktop_release: '1.0.0',
					revoked_desktop_builds: [],
					revision: 2,
					created_at: '2026-01-01T00:00:00Z',
					updated_at: '2026-01-01T00:00:00Z'
				});
			}

			return undefined;
		})
	});
	const administration = createAdministrationService(signed.service);
	t.after(() => administration.dispose());

	return {
		signed,
		seen,
		administration,
		institutionReads: () => institutionReads,
		revoke() {
			revoked = true;
		}
	};
}

const replaceCompatibility = {
	kind: 'replaceDesktopCompatibility',
	expectedRevision: 1,
	availability: 'ready',
	minimumRelease: '1.0.0',
	message: '',
	revokedBuilds: []
} as const;

void test('the Institution is read on the bound Session and shown in the app’s names', async (t) => {
	const server = await administrationServer(t);

	assert.deepEqual(await server.administration.administration(binding, { kind: 'institution' }), {
		kind: 'data',
		data: {
			resource: 'institution',
			value: {
				id: registration,
				name: 'example',
				displayName: 'Example University',
				description: '',
				examCapacity: {
					resourceMaximumBytes: 1,
					resourceMaximumCount: 1,
					workspaceMaximumEntries: 1,
					workspaceMaximumFileBytes: 1,
					workspaceMaximumTotalBytes: 1
				}
			}
		}
	});
});

void test('administration reads share the Session cache', async (t) => {
	const server = await administrationServer(t);

	await server.administration.administration(binding, { kind: 'institution' });
	await server.administration.administration(binding, { kind: 'institution' });

	assert.equal(server.institutionReads(), 1);
});

void test('administration for another principal ends without a request', async (t) => {
	const server = await administrationServer(t);

	assert.deepEqual(
		await server.administration.administration(
			{ principalId: sessionId, sessionId },
			{ kind: 'institution' }
		),
		{ kind: 'error', reason: 'sessionEnded' }
	);
	assert.deepEqual(server.seen, []);
});

void test('an administration read the server denies is no access', async (t) => {
	const server = await administrationServer(t);

	assert.deepEqual(
		await server.administration.administration(binding, { kind: 'roles', limit: 10 }),
		{
			kind: 'error',
			reason: 'noAccess'
		}
	);
});

void test('a compatibility change is sent once as a PUT', async (t) => {
	const server = await administrationServer(t);

	assert.deepEqual(await server.administration.administration(binding, replaceCompatibility), {
		kind: 'success'
	});
	assert.deepEqual(
		server.seen.filter((request) => request.endsWith('/desktop-compatibility-policy')),
		['PUT /api/v1/desktop-compatibility-policy']
	);
});

void test('a change reads again only what it writes', async (t) => {
	const server = await administrationServer(t);
	await server.administration.administration(binding, { kind: 'institution' });

	await server.administration.administration(binding, replaceCompatibility);
	await server.administration.administration(binding, { kind: 'institution' });

	assert.equal(server.institutionReads(), 1);
});

void test('a credential the server rejects ends the Session and signs it out', async (t) => {
	const server = await administrationServer(t);
	server.revoke();

	assert.deepEqual(
		await server.administration.administration(binding, {
			kind: 'disableUser',
			id: registration
		}),
		{ kind: 'error', reason: 'sessionEnded' }
	);
	assert.ok(
		server.seen.includes(`POST /api/v1/users/${registration}/disable`),
		'the change was sent'
	);
	assert.equal(server.signed.stored, undefined, 'signed out');
});

void test('after a rejected credential, administration ends without a request', async (t) => {
	const server = await administrationServer(t);
	server.revoke();
	await server.administration.administration(binding, { kind: 'disableUser', id: registration });
	const count = server.seen.length;

	assert.deepEqual(await server.administration.administration(binding, { kind: 'institution' }), {
		kind: 'error',
		reason: 'sessionEnded'
	});
	assert.equal(server.seen.length, count);
});
