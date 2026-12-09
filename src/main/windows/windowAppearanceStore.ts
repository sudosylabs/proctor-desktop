/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IStorageMainService } from '../storage/storageMain.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export type WindowScheme = 'system' | 'light' | 'dark';

/**
 * The window scheme last chosen on this computer. LaunchWindow opens before sign-in, so it cannot
 * read the account's settings; it uses this instead. It holds no account data.
 */
export const IWindowAppearanceStore = createDecorator<IWindowAppearanceStore>('windowAppearanceStore');

export interface IWindowAppearanceStore {
	readonly _serviceBrand: undefined;

	read(): WindowScheme;
	write(scheme: WindowScheme): void;
}

/** Kept in this computer's storage; nothing stored means System. */
export class StoredWindowAppearance implements IWindowAppearanceStore {
	declare readonly _serviceBrand: undefined;

	constructor(@IStorageMainService private readonly storage: IStorageMainService) { }

	read(): WindowScheme {
		const scheme = this.storage.get(KEY);

		return scheme === 'light' || scheme === 'dark' ? scheme : 'system';
	}

	write(scheme: WindowScheme): void {
		this.storage.set(KEY, scheme === 'system' ? undefined : scheme);
	}
}

const KEY = 'window.colorScheme';
