/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

let configuredResourceRoot: string | undefined;

export function configureResourceRoot(resourceRoot: string): void {
	if (resourceRoot.trim() === '') {
		throw new TypeError('Resource root must not be empty');
	}

	if (configuredResourceRoot !== undefined) {
		if (configuredResourceRoot === resourceRoot) { return; }
		throw new Error('Resource root is already configured');
	}

	configuredResourceRoot = resourceRoot;
}

export function getResourceRoot(): string | undefined {
	return configuredResourceRoot;
}
