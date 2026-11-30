/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { PresentationCategoryRegistry } from '../../shared/workbench/restoration.js';
import type { WorkbenchContributionRegistration } from './bootstrap.js';
import { WorkbenchKernelContribution } from './workbenchKernel.js';
import { IWorkbenchWindowService } from './workbenchServices.js';

/** Registers the composition's presentation category for later restoration. */
class WorkbenchRestorationContribution extends Disposable {
	readonly categories = new PresentationCategoryRegistry();

	constructor(@IWorkbenchWindowService window: IWorkbenchWindowService) {
		super();
		const composition = window.composition;
		this.categories.register({
			id: composition.id.replaceAll(':', '.').toLowerCase(),
			scope: composition.restoration.scope,
			sensitivity: 'nonSensitive',
			cleanupOwner: 'prctr.workbench'
		});
	}
}

export const commonWorkbenchContributions: readonly WorkbenchContributionRegistration[] =
	Object.freeze([
		Object.freeze({
			id: 'prctr.workbench.kernel' as const,
			phase: 'starting' as const,
			blocksPhase: true,
			descriptor: new SyncDescriptor(WorkbenchKernelContribution)
		}),
		Object.freeze({
			id: 'prctr.workbench.restoration' as const,
			phase: 'restored' as const,
			dependencies: Object.freeze(['prctr.workbench.kernel' as const]),
			descriptor: new SyncDescriptor(WorkbenchRestorationContribution)
		})
	]);
