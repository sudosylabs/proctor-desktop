/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** Preserve CommonJS dependencies' Node built-ins inside a bundled ESM main process. */
export const nodeEsmRuntime = {
	banner: {
		js: "import { createRequire as prctrCreateRequire } from 'node:module'; const require = prctrCreateRequire(import.meta.url);"
	},
	define: { 'process.env.WS_NO_BUFFER_UTIL': '"1"', 'process.env.WS_NO_UTF_8_VALIDATE': '"1"' }
};
