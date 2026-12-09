/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ipcRenderer } from 'electron';
import {
	STORAGE_CHANNEL,
	validateStorageIntent,
	validateStorageSnapshot,
	type StorageClient
} from '../shared/storage/storageProtocol.js';
import type { ProductWindowKind } from '../shared/windows/windowProtocol.js';

/** The window's values kept on this computer, checked both ways against what its kind may keep. */
export function createStoragePreloadClient(window: ProductWindowKind): StorageClient {
	return Object.freeze({
		read: async () => validateStorageSnapshot(await ipcRenderer.invoke(STORAGE_CHANNEL, { kind: 'read' }), window),
		write: async (key: string, value: string | undefined): Promise<void> => {
			await ipcRenderer.invoke(STORAGE_CHANNEL, validateStorageIntent({ kind: 'write', key, value: value ?? null }, window));
		}
	});
}
