/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IStorageMainService } from '../storage/storageMain.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

/**
 * The Institution origin last verified on this computer, so LaunchWindow starts from it instead
 * of an empty address. It is public server identity, never a credential or account data. Its
 * owner normalizes what it reads, as it would a typed address.
 */
export const IServerOriginStore = createDecorator<IServerOriginStore>('serverOriginStore');

export interface IServerOriginStore {
	readonly _serviceBrand: undefined;

	read(): string | undefined;
	write(origin: string): void;
	clear(): void;
}

/** Kept in this computer's storage. */
export class StoredServerOrigin implements IServerOriginStore {
	declare readonly _serviceBrand: undefined;

	constructor(@IStorageMainService private readonly storage: IStorageMainService) { }

	read(): string | undefined {
		return this.storage.get(KEY);
	}

	write(origin: string): void {
		this.storage.set(KEY, origin);
	}

	clear(): void {
		this.storage.set(KEY, undefined);
	}
}

const KEY = 'launch.serverOrigin';
