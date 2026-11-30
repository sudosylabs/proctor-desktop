/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { WorkbenchCompositionFragment } from '../../shared/workbench/composition.js';

export const commonWorkbenchManifest: WorkbenchCompositionFragment = Object.freeze({
	id: 'prctr.workbench.common',
	contributions: Object.freeze([
		Object.freeze({ id: 'prctr.workbench.kernel', phase: 'starting', blocksPhase: true }),
		Object.freeze({
			id: 'prctr.workbench.restoration',
			phase: 'restored',
			dependencies: Object.freeze(['prctr.workbench.kernel' as const])
		})
	]),
	itemTypes: Object.freeze([]),
	destinations: Object.freeze([])
});

export const electronDesktopManifest: WorkbenchCompositionFragment = Object.freeze({
	id: 'prctr.workbench.electronDesktop',
	contributions: Object.freeze([
		Object.freeze({
			id: 'prctr.workbench.desktop',
			phase: 'starting',
			blocksPhase: true,
			dependencies: Object.freeze(['prctr.workbench.kernel' as const])
		})
	]),
	itemTypes: Object.freeze([]),
	destinations: Object.freeze([])
});

export const commonParts = Object.freeze([
	'titlebar',
	'banner',
	'navigation',
	'sidebar',
	'content',
	'status'
] as const);
