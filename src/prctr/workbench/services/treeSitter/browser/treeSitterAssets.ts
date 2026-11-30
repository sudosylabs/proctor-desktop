/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export const ITreeSitterAssets = createDecorator<ITreeSitterAssets>('treeSitterAssets');

/** The parser can acquire only packaged bytes and queries, never a caller-provided location. */
export interface ITreeSitterAssets {
	readonly _serviceBrand: undefined;
	loadRuntime(): Promise<typeof import('@vscode/tree-sitter-wasm')>;
	loadGrammar(languageId: string): Promise<Uint8Array>;
	loadQuery(languageId: string, kind: 'injections' | 'highlights'): Promise<string | undefined>;
}
