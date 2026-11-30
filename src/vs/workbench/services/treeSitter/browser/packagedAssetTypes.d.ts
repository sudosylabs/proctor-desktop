/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

declare module '*.wasm' {
	const bytes: Uint8Array;
	export default bytes;
}
declare module '*.scm' {
	const query: string;
	export default query;
}
