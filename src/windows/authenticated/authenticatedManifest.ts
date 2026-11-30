/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { composeWorkbench } from '../../shared/workbench/composition.js';
import {
	commonParts,
	commonWorkbenchManifest,
	electronDesktopManifest
} from '../workbench/commonManifest.js';

const authenticatedWorkbenchManifest = Object.freeze({
	id: 'prctr.workbench.authenticated',
	contributions: Object.freeze([
		Object.freeze({
			id: 'prctr.authenticated.account' as const,
			phase: 'ready' as const,
			dependencies: Object.freeze(['prctr.authenticated.navigation' as const])
		}),
		Object.freeze({
			id: 'prctr.authenticated.administration' as const,
			phase: 'ready' as const,
			dependencies: Object.freeze(['prctr.authenticated.navigation' as const])
		}),
		Object.freeze({
			id: 'prctr.authenticated.exams' as const,
			phase: 'ready' as const,
			dependencies: Object.freeze(['prctr.authenticated.navigation' as const])
		}),
		Object.freeze({
			id: 'prctr.authenticated.navigation' as const,
			phase: 'ready' as const,
			dependencies: Object.freeze(['prctr.workbench.desktop' as const])
		}),
		Object.freeze({
			id: 'prctr.authenticated.settings' as const,
			phase: 'ready' as const,
			dependencies: Object.freeze(['prctr.authenticated.navigation' as const])
		})
	]),
	itemTypes: Object.freeze([
		'prctr.authenticated.page',
		'prctr.authenticated.account',
		'prctr.authenticated.administration',
		'prctr.authenticated.exams'
	]),
	destinations: Object.freeze(['activity', 'management', 'administration', 'account', 'settings'])
});

export const authenticatedComposition = composeWorkbench(
	'prctr.authenticatedWindow',
	'authenticated',
	[commonWorkbenchManifest, electronDesktopManifest, authenticatedWorkbenchManifest],
	{
		parts: Object.freeze(commonParts.filter((part) => part !== 'status')),
		maxContentGroups: 1,
		allowHorizontalSplit: false,
		allowVerticalSplit: false,
		sidebarInitiallyVisible: true,
		allowRegionResize: false,
		panelInitiallyVisible: false
	},
	{ entrypointRestorable: true, scope: 'principalComposition', restoreItems: true }
);
