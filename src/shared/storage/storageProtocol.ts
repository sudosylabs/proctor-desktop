/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ProductWindowKind } from '../windows/windowProtocol.js';
import { acceptsStoredValue, storedKey } from './storedKeys.js';

/** A window's one channel to what main keeps for it on this computer. */
export const STORAGE_CHANNEL = 'prctr:window:storage';

export type StorageIntent =
	| { readonly kind: 'read' }
	/** `value` null forgets the key. */
	| { readonly kind: 'write'; readonly key: string; readonly value: string | null };

/** What a window may read, by scope, as main answers when the window starts. */
export interface StorageSnapshot {
	readonly device: Readonly<Record<string, string>>;
	readonly person: Readonly<Record<string, string>>;
}

export interface StorageClient {
	read(): Promise<StorageSnapshot>;
	write(key: string, value: string | undefined): Promise<void>;
}

const EMPTY: StorageSnapshot = Object.freeze({ device: Object.freeze({}), person: Object.freeze({}) });

export function emptyStorageSnapshot(): StorageSnapshot {
	return EMPTY;
}

/** The intent as one of the shapes above, for a key `window` may change, or a TypeError. */
export function validateStorageIntent(value: unknown, window: ProductWindowKind): StorageIntent {
	if (typeof value !== 'object' || value === null) { throw new TypeError('Invalid storage intent'); }

	const intent = value as { readonly kind?: unknown; readonly key?: unknown; readonly value?: unknown };
	const keys = Object.keys(value);

	if (intent.kind === 'read' && keys.length === 1) { return { kind: 'read' }; }

	if (intent.kind !== 'write' || keys.length !== 3 || typeof intent.key !== 'string') { throw new TypeError('Invalid storage intent'); }

	const declared = storedKey(intent.key);
	if (declared === undefined || !declared.windows.includes(window)) { throw new TypeError('Storage key is not open to this window'); }

	if (intent.value === null) { return { kind: 'write', key: intent.key, value: null }; }

	if (typeof intent.value !== 'string' || !acceptsStoredValue(declared, intent.value)) { throw new TypeError('Invalid stored value'); }

	return { kind: 'write', key: intent.key, value: intent.value };
}

/** Main's answer to a read, kept to the keys `window` may read. */
export function validateStorageSnapshot(value: unknown, window: ProductWindowKind): StorageSnapshot {
	if (typeof value !== 'object' || value === null) { throw new TypeError('Invalid storage snapshot'); }

	const snapshot = value as { readonly device?: unknown; readonly person?: unknown };
	if (Object.keys(value).length !== 2) { throw new TypeError('Invalid storage snapshot'); }

	return Object.freeze({
		device: scopeOf(snapshot.device, 'device', window),
		person: scopeOf(snapshot.person, 'person', window)
	});
}

function scopeOf(
	value: unknown,
	scope: 'device' | 'person',
	window: ProductWindowKind
): Readonly<Record<string, string>> {
	if (typeof value !== 'object' || value === null || Array.isArray(value)) { throw new TypeError('Invalid storage snapshot'); }

	const result: Record<string, string> = {};

	for (const [key, stored] of Object.entries(value)) {
		const declared = storedKey(key);

		if (
			declared === undefined ||
			declared.scope !== scope ||
			!declared.windows.includes(window) ||
			typeof stored !== 'string' ||
			!acceptsStoredValue(declared, stored)
		) { throw new TypeError('Invalid storage snapshot'); }

		result[key] = stored;
	}

	return Object.freeze(result);
}
