/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import type {
	ProductWindowDescriptor,
	ProductWindowKind
} from '../../vs/platform/windows/common/windowProtocol.js';
import type { WorkbenchContributionRegistration } from '../../vs/workbench/browser/bootstrap.js';
import type { WorkbenchComposition } from '../../vs/workbench/common/composition.js';

/**
 * The desktop binding is established before the shell exists; by the time this
 * contribution is created the window's services already carry it.
 */
class DesktopWorkbenchContribution extends Disposable {}

/** Establishes the privileged window binding and refuses one for another composition. */
export function createDesktopWorkbenchContribution(
	expectedKind: ProductWindowKind,
	bootstrap: () => Promise<ProductWindowDescriptor>
): WorkbenchContributionRegistration {
	return Object.freeze({
		id: 'prctr.workbench.desktop' as const,
		phase: 'starting' as const,
		blocksPhase: true,
		dependencies: Object.freeze(['prctr.workbench.kernel' as const]),
		async prepareBeforeShell(
			composition: WorkbenchComposition
		): Promise<ProductWindowDescriptor> {
			const candidate = await bootstrap();
			if (candidate.kind !== expectedKind || candidate.kind !== composition.windowKind) {
				throw new Error(
					'Privileged window descriptor does not match the packaged workbench composition'
				);
			}
			return candidate;
		},
		descriptor: new SyncDescriptor(DesktopWorkbenchContribution)
	});
}
