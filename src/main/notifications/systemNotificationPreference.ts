/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IStorageMainService } from '../storage/storageMain.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

/**
 * Whether this computer shows system notifications. It belongs to the computer, not the account,
 * so it is never saved to the server and holds no account data.
 */
export const ISystemNotificationPreference =
	createDecorator<ISystemNotificationPreference>('systemNotificationPreference');

export interface ISystemNotificationPreference {
	readonly _serviceBrand: undefined;

	isEnabled(): boolean;
	setEnabled(enabled: boolean): void;
}

/** Kept in this computer's storage; nothing stored means on. */
export class StoredSystemNotificationPreference implements ISystemNotificationPreference {
	declare readonly _serviceBrand: undefined;

	constructor(@IStorageMainService private readonly storage: IStorageMainService) { }

	isEnabled(): boolean {
		return this.storage.get(KEY) !== 'false';
	}

	setEnabled(enabled: boolean): void {
		this.storage.set(KEY, enabled ? undefined : 'false');
	}
}

const KEY = 'notifications.system';
