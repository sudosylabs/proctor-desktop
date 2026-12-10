/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadNativeDesktopKeyCustody } from '../../../src/main/identity/nativeDesktopKeyCustody.js';
import { DesktopAuthorizationError } from '../../../src/main/identity/desktopAuthorizationError.js';

const scope = 'a'.repeat(64);

interface FakeKeys {
	publicKey(scope: string): Promise<Uint8Array>;
	signDigest(scope: string, digest: Buffer): Promise<Uint8Array>;
	deleteKey(scope: string): Promise<void>;
}

/** An uncompressed P-256 point, as the key store answers. */
function point(): Uint8Array {
	const jwk = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).publicKey.export({ format: 'jwk' });

	return Buffer.concat([Buffer.of(4), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')]);
}

/** Loads the custody adapter over a stand-in for the native module. */
function custody(t: test.TestContext, keys: FakeKeys) {
	const folder = mkdtempSync(join(tmpdir(), 'prctr-keys-'));
	t.after(() => rmSync(folder, { recursive: true, force: true }));
	const name = `keys${Math.random().toString(36).slice(2)}`;
	(globalThis as Record<string, unknown>)[name] = keys;
	t.after(() => { delete (globalThis as Record<string, unknown>)[name]; });
	const modulePath = join(folder, 'keys.cjs');
	writeFileSync(modulePath, `module.exports = globalThis[${JSON.stringify(name)}];`);

	return loadNativeDesktopKeyCustody(modulePath);
}

void test('a key is deleted only after the signatures already asked of it have finished', async (t) => {
	const signature = Promise.withResolvers<Uint8Array>();
	let deleted = false;
	const keys = custody(t, {
		publicKey: async () => point(),
		signDigest: () => signature.promise,
		deleteKey: async () => { deleted = true; }
	});
	const key = await keys.loadOrCreate(scope);
	const signing = key.sign(new Uint8Array([1]));
	const deleting = keys.delete(scope);
	await new Promise((resolve) => setImmediate(resolve));
	assert.equal(deleted, false, 'the delete waits while a signature is under way');
	signature.resolve(new Uint8Array([2]));
	assert.deepEqual(await signing, new Uint8Array([2]), 'the signature started first still completes');
	await deleting;
	assert.equal(deleted, true, 'the key is deleted once the signature has finished');
});

void test('a key store failure reads as storage being unavailable', async (t) => {
	const refused = async (): Promise<never> => { throw new Error('key store'); };
	const working: FakeKeys = {
		publicKey: async () => point(),
		signDigest: async () => new Uint8Array([1]),
		deleteKey: async () => undefined
	};
	const cases: readonly [string, Partial<FakeKeys>, (keys: ReturnType<typeof custody>) => Promise<unknown>][] = [
		['loading', { publicKey: refused }, (keys) => keys.loadOrCreate(scope)],
		['signing', { signDigest: refused }, async (keys) => (await keys.loadOrCreate(scope)).sign(new Uint8Array([1]))],
		['deleting', { deleteKey: refused }, (keys) => keys.delete(scope)]
	];

	for (const [step, failing, run] of cases) {
		await assert.rejects(
			run(custody(t, { ...working, ...failing })),
			(error) => error instanceof DesktopAuthorizationError && error.reason === 'storageUnavailable',
			step
		);
	}
});
