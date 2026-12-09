/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ProductWindowKind } from '../../shared/windows/windowProtocol.js';
import type { StorageSnapshot } from '../../shared/storage/storageProtocol.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

/** One person on one server, whose values on this computer are kept apart from everyone else's. */
export interface StoredPerson {
	readonly institutionOrigin: string;
	readonly principalId: string;
}

/**
 * What Proctor keeps on this computer: one file, with values for the computer and values for each
 * person who signed in on it. Only the keys in `storedKeys` exist; any other key, or a value its
 * key does not accept, is refused.
 */
export const IStorageMainService = createDecorator<IStorageMainService>('storageMainService');

export interface IStorageMainService {
	readonly _serviceBrand: undefined;

	/** A person-scoped key needs `person`; a device key ignores it. */
	get(key: string, person?: StoredPerson): string | undefined;

	/** `undefined` forgets the key. Throws on a key that isn't declared or a value it refuses. */
	set(key: string, value: string | undefined, person?: StoredPerson): void;

	/** What `window` may read, for the person it is signed in as. */
	snapshot(window: ProductWindowKind, person?: StoredPerson): StorageSnapshot;

	/** Resolves once every queued write has reached the disk. */
	flush(): Promise<void>;
}
