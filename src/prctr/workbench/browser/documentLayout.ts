/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import './documentLayout.css';

/** Loads the composition-owned document baseline before any surface is attached. */
export function prepareWorkbenchDocument(document: Document): void {
	document.documentElement.dataset.prctrDocument = 'workbench';
}
