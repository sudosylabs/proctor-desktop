/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../platform/instantiation/common/instantiation.js';

/** Build mode only; editor features cannot inspect native paths or extension-host configuration. */
export const IEditorRuntimeEnvironment = createDecorator<IEditorRuntimeEnvironment>(
	'editorRuntimeEnvironment'
);
export interface IEditorRuntimeEnvironment {
	readonly _serviceBrand: undefined;
	readonly isDevelopment: boolean;
}
