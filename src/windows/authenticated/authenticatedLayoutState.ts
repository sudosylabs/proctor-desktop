/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { StorageScope, StorageTarget, type IStorageService } from '../../vs/platform/storage/common/storage.js';
import {
	productDestinations,
	type ProductDestination
} from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';

const EXPANDED_KEY = 'authenticated.sidebar.visible';
const CLOSED_KEY = 'authenticated.sidebar.closedSections';

/**
 * Whether the sidebar is expanded or collapsed to icons, and which sections the person closed,
 * kept on this computer: layout only, never an account setting or an authorization input.
 */
export class AuthenticatedLayoutState {
	constructor(private readonly storage: IStorageService) { }

	get sidebarExpanded(): boolean {
		return this.storage.getBoolean(EXPANDED_KEY, StorageScope.APPLICATION, true);
	}

	set sidebarExpanded(expanded: boolean) {
		this.storage.store(EXPANDED_KEY, expanded, StorageScope.APPLICATION, StorageTarget.MACHINE);
	}

	get closedSections(): ReadonlySet<ProductDestination> {
		const value = this.storage.get(CLOSED_KEY, StorageScope.APPLICATION);
		if (value === undefined) { return new Set(); }

		try {
			const list: unknown = JSON.parse(value);
			if (!Array.isArray(list)) { return new Set(); }

			return new Set(
				productDestinations.filter((destination) => list.includes(destination))
			);
		} catch {
			return new Set();
		}
	}

	set closedSections(closed: ReadonlySet<ProductDestination>) {
		const list = productDestinations.filter((destination) => closed.has(destination));
		this.storage.store(
			CLOSED_KEY,
			JSON.stringify(list),
			StorageScope.APPLICATION,
			StorageTarget.MACHINE
		);
	}
}
