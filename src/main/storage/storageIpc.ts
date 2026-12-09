/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { STORAGE_CHANNEL, validateStorageIntent, type StorageSnapshot } from '../../shared/storage/storageProtocol.js';
import type { AuthenticatedWindowDescriptor, CandidateWindowDescriptor } from '../../shared/windows/windowProtocol.js';
import { IStorageMainService, type StoredPerson } from './storageMain.js';

/**
 * One window's storage capability: reads what its kind may read, for the person it is signed in
 * as, and changes only keys open to its kind. The person comes from the window, never the
 * request.
 */
export class StorageIpcBridge {
	private disposed = false;

	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		descriptor: AuthenticatedWindowDescriptor | CandidateWindowDescriptor,
		authorize: (event: IpcMainInvokeEvent) => void,
		@IStorageMainService storage: IStorageMainService
	) {
		const person: StoredPerson = { institutionOrigin: descriptor.institutionOrigin, principalId: descriptor.principalId };

		ipc.handle(STORAGE_CHANNEL, (event, ...args: unknown[]): StorageSnapshot | undefined => {
			if (this.disposed) { throw new Error('Storage is closed for this window'); }

			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one storage intent'); }

			const intent = validateStorageIntent(args[0], descriptor.kind);
			if (intent.kind === 'read') { return storage.snapshot(descriptor.kind, person); }

			storage.set(intent.key, intent.value ?? undefined, person);

			return undefined;
		});
	}

	dispose(): void {
		if (this.disposed) { return; }

		this.disposed = true;
		this.ipc.removeHandler(STORAGE_CHANNEL);
	}
}
