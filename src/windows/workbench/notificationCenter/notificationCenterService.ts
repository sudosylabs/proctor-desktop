/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IStorageService, StorageScope, StorageTarget } from '../../../vs/platform/storage/common/storage.js';
import { IWorkbenchWindowService } from '../workbenchServices.js';
import { NotificationCenter } from '../../../shared/notificationCenter/notificationCenter.js';

const STATE_KEY = 'notificationCenter.state';

/**
 * The window's notification center, remembering read state on this computer for the signed-in
 * person on their server, so another account on the same computer starts afresh.
 */
export class NotificationCenterService extends NotificationCenter {
	constructor(
		@IWorkbenchWindowService windowService: IWorkbenchWindowService,
		@IStorageService storage: IStorageService
	) {
		super(
			windowService.binding.kind === 'authenticated'
				? {
					getItem: (key) => storage.get(key, StorageScope.PROFILE) ?? null,
					setItem: (key, value) => storage.store(key, value, StorageScope.PROFILE, StorageTarget.MACHINE)
				}
				: undefined,
			STATE_KEY,
			Date.now
		);
	}
}
