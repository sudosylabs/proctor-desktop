/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { suite, test } from '../../vs/base/common/upstream/testAdapter.ts';
import type {
	SettingsCommitRequest,
	SettingsCommitResult
} from '../../../src/shared/settings/userSettingsService.ts';
import { SETTINGS_DOCUMENT_LIMITS } from '../../../src/shared/settings/settingsDocument.ts';
import {
	validateUserSettingsCommitIntent,
	validateUserSettingsProjection
} from '../../../src/shared/settings/settingsRendererProtocol.ts';
import {
	UserSettingsCoordinator,
	type ProtectedUserSettingsCachePort,
	type UserSettingsAuthorityPort,
	type UserSettingsBinding
} from '../../../src/main/settings/userSettingsCoordinator.ts';
import type { UserSettingsSnapshot } from '../../../src/shared/settings/userSettingsSession.ts';

const binding: UserSettingsBinding = Object.freeze({
	principalId: 'principal:one',
	sessionId: 'session:one'
});
const defaultPresentation = Object.freeze({
	windowTheme: 'system',
	highContrast: false,
	colorCustomizations: {},
	zoomPercent: 100,
	reducedMotion: false,
	appFont: 'ibm-plex-sans'
});
class Cache implements ProtectedUserSettingsCachePort {
	stored: unknown[] = [];
	failLoad = false;
	storeBarrier: Promise<void> | undefined;
	onStore: (() => void) | undefined;
	async load(requested: UserSettingsBinding) {
		assert.strictEqual(requested.principalId, binding.principalId);
		if (this.failLoad) { throw new Error('cache unavailable'); }

		return undefined;
	}

	async store(requested: UserSettingsBinding, value: unknown) {
		assert.strictEqual(requested.principalId, binding.principalId);
		this.onStore?.();
		await this.storeBarrier;
		this.stored.push(value);
	}
}
class Authority implements UserSettingsAuthorityPort {
	reads = 0;
	latest: UserSettingsSnapshot | undefined;
	async read(requested: UserSettingsBinding) {
		assert.strictEqual(requested.principalId, binding.principalId);
		this.reads++;

		return this.latest;
	}

	readonly requests: SettingsCommitRequest[] = [];
	readonly bindings: UserSettingsBinding[] = [];
	results: SettingsCommitResult[] = [];
	fail = false;
	barrier: Promise<void> | undefined;
	onRequest: (() => void) | undefined;
	async commit(requestedBinding: UserSettingsBinding, request: SettingsCommitRequest) {
		this.bindings.push(requestedBinding);
		this.requests.push(request);
		this.onRequest?.();
		await this.barrier;
		if (this.fail) { throw new Error('authority failed'); }

		return this.results.shift() ?? { kind: 'unavailable' };
	}
}

async function create(writable = true) {
	const authority = new Authority();
	const cache = new Cache();
	const coordinator = await UserSettingsCoordinator.create({
		binding,
		context: { window: 'authenticated' },
		authority,
		cache,
		acknowledged: { source: '{}', revision: 'r1' },
		writable
	});

	return { authority, cache, coordinator };
}

void suite('UserSettingsCoordinator', () => {
	test('renderer projections expose only exact bounded effective presentation values', () => {
		const projection = {
			source: '{}',
			revision: 'r1',
			availability: 'available',
			writable: true,
			presentation: defaultPresentation
		};
		assert.deepStrictEqual(validateUserSettingsProjection(projection), projection);

		for (const invalid of [
			{ ...projection, presentation: { ...defaultPresentation, zoomPercent: 201 } },
			{
				...projection,
				presentation: { ...defaultPresentation, windowTheme: 'extension-theme' }
			},
			{
				...projection,
				presentation: { ...defaultPresentation, windowTheme: new String('dark') }
			},
			{ ...projection, presentation: { ...defaultPresentation, constraintReason: 'secret' } },
			{ ...projection, deviceSettings: { font: 'secret' } },
			{ ...projection, source: 'x'.repeat(SETTINGS_DOCUMENT_LIMITS.maxBytes + 1) }
		]) { assert.throws(() => validateUserSettingsProjection(invalid), /projection/u); }

		assert.throws(
			() =>
				validateUserSettingsCommitIntent({
					source: '{}',
					expectedRevision: 'r1',
					idempotencyKey: new String('save-key-0001')
				}),
			/intent/u
		);
		assert.throws(
			() =>
				validateUserSettingsCommitIntent({
					source: 'x'.repeat(SETTINGS_DOCUMENT_LIMITS.maxBytes + 1),
					expectedRevision: 'r1',
					idempotencyKey: 'save-key-oversized'
				}),
			/intent/u
		);
	});
	test('persists the first authoritative snapshot for protected offline recovery', async () => {
		const { cache, coordinator } = await create();
		assert.deepStrictEqual(cache.stored, [{ source: '{}', revision: 'r1' }]);
		await coordinator.dispose();
	});
	test('rejects non-exact or coerced acknowledged state from options, cache, and authority', async () => {
		for (const acknowledged of [
			{ source: '{}', revision: 1234567890123456 },
			{ source: '{}', revision: 'r1', extra: true }
		]) {
			await assert.rejects(
				UserSettingsCoordinator.create({
					binding,
					context: { window: 'authenticated' },
					authority: new Authority(),
					cache: new Cache(),
					acknowledged: acknowledged as never,
					writable: true
				}),
				/invalid/u
			);
		}

		const cache = new Cache();
		cache.load = async () => ({ source: '{}', revision: 1234567890123456 }) as never;
		await assert.rejects(
			UserSettingsCoordinator.create({
				binding,
				context: { window: 'authenticated' },
				authority: new Authority(),
				cache,
				writable: true
			}),
			/invalid/u
		);
		const current = await create();
		current.authority.results.push({ kind: 'success', revision: 1234567890123456 as never });
		await assert.rejects(
			current.coordinator.commit({
				source: '{}',
				expectedRevision: 'r1',
				idempotencyKey: 'save-key-invalid-authority'
			}),
			/invalid/u
		);
		assert.strictEqual(current.coordinator.projection().revision, 'r1');
		await current.coordinator.dispose();
	});
	test('concurrent creation rejects an owner superseded during initial cache persistence', async () => {
		const cache = new Cache();
		let release = () => { };
		cache.storeBarrier = new Promise<void>((resolve) => {
			release = resolve;
		});
		const storing = new Promise<void>((resolve) => {
			cache.onStore = resolve;
		});
		const first = UserSettingsCoordinator.create({
			binding,
			context: { window: 'authenticated' },
			authority: new Authority(),
			cache,
			acknowledged: { source: '{}', revision: 'r1' },
			writable: true
		});
		await storing;
		const second = UserSettingsCoordinator.create({
			binding: { ...binding, sessionId: 'session:two' },
			context: { window: 'authenticated' },
			authority: new Authority(),
			cache,
			acknowledged: { source: '{"editor.fontSize":18}', revision: 'r2' },
			writable: true
		});
		release();
		await assert.rejects(first, /superseded/u);
		const replacement = await second;
		assert.equal(replacement.projection().revision, 'r2');
		assert.deepStrictEqual(
			cache.stored.map((value) => (value as { revision: string }).revision),
			['r1', 'r2']
		);
		await replacement.dispose();
	});
	test('previews valid drafts only in the current effective service and reverts on cancel or authority failure', async () => {
		const { coordinator } = await create();
		let changes = 0;
		const presentations: unknown[] = [];
		coordinator.effective.onDidChangeEffectiveSettings(() => {
			changes++;
		});
		coordinator.onDidChange((value) => presentations.push(value.presentation));
		coordinator.preview({
			source: '{"editor.fontSize":19,"window.theme":"light","window.zoomLevel":125,"accessibility.reducedMotion":true,"workbench.fontFamily":"lexend"}'
		});
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 19);
		assert.strictEqual(coordinator.projection().source, '{}');
		assert.deepStrictEqual(coordinator.projection().presentation, {
			windowTheme: 'light',
			highContrast: false,
			colorCustomizations: {},
			zoomPercent: 125,
			reducedMotion: true,
			appFont: 'lexend'
		});
		coordinator.cancelPreview();
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 14);
		coordinator.preview({ source: '{"editor.fontSize":18}' });
		coordinator.setWritable(false);
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 14);
		assert.strictEqual(changes, 4);
		assert.deepStrictEqual(presentations, [
			{
				windowTheme: 'light',
				highContrast: false,
				colorCustomizations: {},
				zoomPercent: 125,
				reducedMotion: true,
				appFont: 'lexend'
			},
			defaultPresentation,
			defaultPresentation,
			defaultPresentation
		]);
		assert.throws(
			() => coordinator.preview({ source: '{"editor.fontSize":17}' }),
			/read-only/u
		);
		await coordinator.dispose();
	});
	test('a save that lands while a newer change is previewed keeps showing the newer change', async () => {
		const { authority, coordinator } = await create();
		let release!: () => void;
		authority.barrier = new Promise((resolve) => (release = resolve));
		authority.results.push({ kind: 'success', revision: 'r2' });
		const light = '{"window.theme":"light"}';
		coordinator.preview({ source: light });
		const saving = coordinator.commit({
			source: light,
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-light'
		});
		coordinator.preview({ source: '{"window.theme":"dark"}' });
		release();
		await saving;
		assert.strictEqual(coordinator.projection().revision, 'r2');
		assert.strictEqual(coordinator.projection().presentation.windowTheme, 'dark');
		await coordinator.dispose();
	});
	test('a rejected authority call reverts the active preview before surfacing failure', async () => {
		const { authority, coordinator } = await create();
		coordinator.preview({ source: '{"editor.fontSize":18}' });
		authority.fail = true;
		await assert.rejects(
			coordinator.commit({
				source: '{"editor.fontSize":18}',
				expectedRevision: 'r1',
				idempotencyKey: 'save-key-failure'
			}),
			/authority failed/u
		);
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 14);
		await coordinator.dispose();
	});
	test('is read-only when server authority is unavailable and queues nothing', async () => {
		const { authority, coordinator } = await create(false);
		assert.deepStrictEqual(coordinator.projection(), {
			source: '{}',
			revision: 'r1',
			availability: 'unavailable',
			writable: false,
			presentation: defaultPresentation
		});
		assert.deepStrictEqual(
			await coordinator.commit({
				source: '{"editor.fontSize":16}',
				expectedRevision: 'r1',
				idempotencyKey: 'save-key-0001'
			}),
			{ kind: 'unavailable' }
		);
		assert.strictEqual(authority.requests.length, 0);
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 14);
		await coordinator.dispose();
	});
	test('cache failure and a missing acknowledged document remain unavailable and read-only', async () => {
		const authority = new Authority();
		const cache = new Cache();
		cache.failLoad = true;
		const coordinator = await UserSettingsCoordinator.create({
			binding,
			context: { window: 'authenticated' },
			authority,
			cache,
			writable: true
		});
		assert.deepStrictEqual(coordinator.projection(), {
			source: '{}',
			revision: 'unavailable',
			availability: 'unavailable',
			writable: false,
			presentation: defaultPresentation
		});
		coordinator.setWritable(true);
		assert.strictEqual(coordinator.projection().writable, false);
		assert.deepStrictEqual(
			await coordinator.commit({
				source: '{}',
				expectedRevision: 'unavailable',
				idempotencyKey: 'save-key-unavailable'
			}),
			{ kind: 'unavailable' }
		);
		assert.strictEqual(authority.requests.length, 0);
		await coordinator.dispose();
	});
	test('reuses one idempotency key after ambiguous completion and caches only acknowledged state', async () => {
		const { authority, cache, coordinator } = await create();
		authority.results.push({ kind: 'ambiguous' }, { kind: 'success', revision: 'r2' });
		let changes = 0;
		coordinator.onDidChange(() => {
			changes++;
		});
		assert.strictEqual(
			(
				await coordinator.commit({
					source: '{"editor.fontSize":16}',
					expectedRevision: 'r1',
					idempotencyKey: 'save-key-0002'
				})
			).kind,
			'success'
		);
		assert.strictEqual(authority.requests.length, 2);
		assert.strictEqual(authority.requests[0], authority.requests[1]);
		assert.deepStrictEqual(authority.bindings, [binding, binding]);
		assert.deepStrictEqual(
			cache.stored.map((value) => (value as { revision: string }).revision),
			['r1', 'r2']
		);
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 16);
		assert.strictEqual(changes, 1);
		await coordinator.dispose();
	});
	test('retains an unresolved ambiguous request and rejects a replacement identity', async () => {
		const { authority, coordinator } = await create();
		const request = {
			source: '{"editor.fontSize":17}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-ambiguous'
		};
		authority.results.push({ kind: 'ambiguous' }, { kind: 'ambiguous' });
		assert.deepStrictEqual(await coordinator.commit(request), { kind: 'ambiguous' });
		authority.results.push({ kind: 'success', revision: 'r2' });
		await assert.rejects(
			() => coordinator.commit({ ...request, idempotencyKey: 'save-key-replacement' }),
			/same request/u
		);
		assert.strictEqual((await coordinator.commit(request)).kind, 'success');
		assert.strictEqual(authority.requests.length, 3);
		await coordinator.dispose();
	});
	test('refuses invalid source before authority and surfaces revision conflicts', async () => {
		const { authority, coordinator } = await create();
		await assert.rejects(() =>
			coordinator.commit({
				source: '{',
				expectedRevision: 'r1',
				idempotencyKey: 'save-key-0003'
			})
		);
		assert.strictEqual(authority.requests.length, 0);
		assert.strictEqual(
			(
				await coordinator.commit({
					source: '{}',
					expectedRevision: 'old',
					idempotencyKey: 'save-key-0004'
				})
			).kind,
			'conflict'
		);
		await coordinator.dispose();
	});
	test('serializes concurrent commits and rechecks revision before the next authority call', async () => {
		const { authority, coordinator } = await create();
		let release = () => { };
		authority.barrier = new Promise<void>((resolve) => {
			release = resolve;
		});
		const observed = new Promise<void>((resolve) => {
			authority.onRequest = resolve;
		});
		authority.results.push({ kind: 'success', revision: 'r2' });
		const first = coordinator.commit({
			source: '{"editor.fontSize":16}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-concurrent-1'
		});
		await observed;
		const second = coordinator.commit({
			source: '{"editor.fontSize":17}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-concurrent-2'
		});
		assert.strictEqual(authority.requests.length, 1);
		release();
		assert.strictEqual((await first).kind, 'success');
		assert.strictEqual((await second).kind, 'conflict');
		assert.strictEqual(authority.requests.length, 1);
		assert.strictEqual(coordinator.projection().revision, 'r2');
		await coordinator.dispose();
	});
	test('disposal fences in-flight and queued commits and cannot regress a replacement cache owner', async () => {
		const authority = new Authority();
		const cache = new Cache();
		const coordinator = await UserSettingsCoordinator.create({
			binding,
			context: { window: 'authenticated' },
			authority,
			cache,
			acknowledged: { source: '{}', revision: 'r1' },
			writable: true
		});
		cache.stored.length = 0;
		let release = () => { };
		authority.barrier = new Promise<void>((resolve) => {
			release = resolve;
		});
		const requested = new Promise<void>((resolve) => {
			authority.onRequest = resolve;
		});
		authority.results.push({ kind: 'success', revision: 'r2' });
		const inFlight = coordinator.commit({
			source: '{"editor.fontSize":16}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-retired-1'
		});
		await requested;
		const queued = coordinator.commit({
			source: '{"editor.fontSize":17}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-retired-2'
		});
		const disposing = coordinator.dispose();
		const replacement = await UserSettingsCoordinator.create({
			binding: { ...binding, sessionId: 'session:two' },
			context: { window: 'authenticated' },
			authority: new Authority(),
			cache,
			acknowledged: { source: '{"editor.fontSize":18}', revision: 'r3' },
			writable: true
		});
		release();
		await assert.rejects(inFlight, /disposed|no longer owns/u);
		await assert.rejects(queued, /disposed|no longer owns/u);
		await disposing;
		assert.strictEqual(authority.requests.length, 1);
		assert.deepStrictEqual(cache.stored, [
			{ source: '{"editor.fontSize":18}', revision: 'r3' }
		]);
		assert.strictEqual(replacement.projection().revision, 'r3');
		await replacement.dispose();
	});
	test('a change made elsewhere replaces the acknowledged settings', async () => {
		const { authority, coordinator } = await create();
		authority.latest = {
			acknowledged: { source: '{"editor.fontSize":18}', revision: 'r2' },
			writable: true
		};
		const seen: string[] = [];
		coordinator.onDidChange((projection) => seen.push(projection.revision));
		await coordinator.reconcile('r2');
		assert.strictEqual(coordinator.projection().revision, 'r2');
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 18);
		assert.deepStrictEqual(seen, ['r2']);
		await coordinator.dispose();
	});
	test('an announced revision already acknowledged is not read again', async () => {
		const { authority, coordinator } = await create();
		await coordinator.reconcile('r1');
		assert.strictEqual(authority.reads, 0);
		await coordinator.dispose();
	});
	test('missed events re-read the server and follow its writability', async () => {
		const { authority, coordinator } = await create();
		authority.latest = { acknowledged: { source: '{}', revision: 'r1' }, writable: false };
		await coordinator.reconcile(undefined);
		assert.strictEqual(authority.reads, 1);
		assert.strictEqual(coordinator.projection().writable, false);
		await coordinator.dispose();
	});
	test("a window's own commit is not read back as someone else's change", async () => {
		const { authority, coordinator } = await create();
		authority.results.push({ kind: 'success', revision: 'r2' });
		const committed = coordinator.commit({
			source: '{"editor.fontSize":16}',
			expectedRevision: 'r1',
			idempotencyKey: 'save-key-own-change'
		});
		const reconciled = coordinator.reconcile('r2');
		await Promise.all([committed, reconciled]);
		assert.strictEqual(authority.reads, 0);
		assert.strictEqual(coordinator.effective.get('editor.fontSize'), 16);
		await coordinator.dispose();
	});
	test('an unreadable server leaves the acknowledged settings as they are', async () => {
		const { authority, coordinator } = await create();
		await coordinator.reconcile('r9');
		assert.strictEqual(authority.reads, 1);
		assert.strictEqual(coordinator.projection().revision, 'r1');
		assert.strictEqual(coordinator.projection().writable, true);
		await coordinator.dispose();
	});
});
