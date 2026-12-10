/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createRequire } from 'node:module';
import { createPublicKey, createHash } from 'node:crypto';
import type {
	IDesktopKeyCustody,
	DesktopSigningKey,
	DesktopPublicJwk
} from './desktopSigningKey.js';
import { DesktopAuthorizationError } from './desktopAuthorizationError.js';

interface NativeKeys {
	publicKey(scope: string): Promise<Uint8Array>;
	signDigest(scope: string, digest: Buffer): Promise<Uint8Array>;
	deleteKey(scope: string): Promise<void>;
}

/**
 * Module location comes only from the trusted process composition, never IPC. Every native call
 * runs on a worker, so the main process never waits on the OS key store.
 */
export function loadNativeDesktopKeyCustody(modulePath: string): IDesktopKeyCustody {
	const value: unknown = createRequire(import.meta.url)(modulePath);

	if (
		!value ||
		typeof value !== 'object' ||
		!('publicKey' in value) ||
		typeof value.publicKey !== 'function' ||
		!('signDigest' in value) ||
		typeof value.signDigest !== 'function' ||
		!('deleteKey' in value) ||
		typeof value.deleteKey !== 'function'
	) { throw new DesktopAuthorizationError('storageUnavailable'); }

	const native = value as NativeKeys;
	// A key is deleted only after the signatures already asked of it have finished.
	const signing = new Map<string, Set<Promise<unknown>>>();

	async function sign(scope: string, message: Uint8Array): Promise<Uint8Array> {
		const signature = native.signDigest(scope, createHash('sha256').update(message).digest());
		const inFlight = signing.get(scope) ?? new Set();
		signing.set(scope, inFlight);
		inFlight.add(signature);

		try {
			return await signature;
		} catch {
			throw new DesktopAuthorizationError('storageUnavailable');
		} finally {
			inFlight.delete(signature);
			if (inFlight.size === 0) { signing.delete(scope); }
		}
	}

	return {
		_serviceBrand: undefined,
		async loadOrCreate(scope): Promise<DesktopSigningKey> {
			try {
				const point = Buffer.from(await native.publicKey(scope));
				if (point.length !== 65 || point[0] !== 4) { throw new Error(); }
				const publicJwk: DesktopPublicJwk = Object.freeze({
					kty: 'EC',
					crv: 'P-256',
					x: point.subarray(1, 33).toString('base64url'),
					y: point.subarray(33).toString('base64url')
				});
				createPublicKey({ key: { ...publicJwk }, format: 'jwk' });

				return Object.freeze({
					publicJwk,
					sign: (message: Uint8Array) => sign(scope, message)
				});
			} catch {
				throw new DesktopAuthorizationError('storageUnavailable');
			}
		},
		async delete(scope) {
			await Promise.allSettled(signing.get(scope) ?? []);

			try {
				await native.deleteKey(scope);
			} catch {
				throw new DesktopAuthorizationError('storageUnavailable');
			}
		}
	};
}
