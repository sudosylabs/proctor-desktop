/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { StorageScope, StorageTarget, type IStorageService } from '../../vs/platform/storage/common/storage.js';

export const SIDEBAR_DEFAULT_WIDTH = 236;
export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 320;

const VISIBLE_KEY = 'authenticated.sidebar.visible';
const WIDTH_KEY = 'authenticated.sidebar.width';

export function clampSidebarWidth(width: number): number {
	if (!Number.isFinite(width)) { return SIDEBAR_DEFAULT_WIDTH; }

	return Math.round(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)));
}

/**
 * The sidebar's visibility and width, kept on this computer: layout only, never an account
 * setting or an authorization input.
 */
export class AuthenticatedLayoutState {
	constructor(private readonly storage: IStorageService) { }

	get sidebarVisible(): boolean {
		return this.storage.getBoolean(VISIBLE_KEY, StorageScope.APPLICATION, true);
	}

	set sidebarVisible(visible: boolean) {
		this.storage.store(VISIBLE_KEY, visible, StorageScope.APPLICATION, StorageTarget.MACHINE);
	}

	get sidebarWidth(): number {
		return clampSidebarWidth(this.storage.getNumber(WIDTH_KEY, StorageScope.APPLICATION, SIDEBAR_DEFAULT_WIDTH));
	}

	set sidebarWidth(width: number) {
		this.storage.store(WIDTH_KEY, clampSidebarWidth(width), StorageScope.APPLICATION, StorageTarget.MACHINE);
	}
}
