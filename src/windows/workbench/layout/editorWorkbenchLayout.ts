/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import type { ILayoutService } from '../../../vs/platform/layout/browser/layoutService.js';
import type {
	IWorkbenchLayoutService,
	IWorkbenchLayoutGeometry,
	IWorkbenchPartLayoutService
} from '../../../vs/workbench/services/layout/browser/layoutService.js';
import type { Event } from '../../../vs/base/common/event.js';

export const IEditorWorkbenchLayoutService =
	createDecorator<IEditorWorkbenchLayoutService>('editorWorkbenchLayout');
/** Source editor part layout over Proctor's existing shell, without authority to rebuild the shell. */
export interface IEditorWorkbenchLayoutService
	extends
		Omit<ILayoutService, 'getContainer'>,
		IWorkbenchLayoutGeometry,
		IWorkbenchPartLayoutService,
		Pick<
			IWorkbenchLayoutService,
			'getContainer' | 'getMaximumEditorDimensions' | 'isRestored' | 'setPartHidden'
		> {
	readonly onDidChangePresentation: Event<void>;
	useUppercaseViewHeaders(): boolean;
	layout(): void;
}
