/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** Owner tests run in an isolated real Chromium page; real timers preserve the observable contract here. */
export async function runWithFakedTimers<T>(
	_options: { readonly useFakeTimers: boolean },
	body: () => Promise<T>
): Promise<T> {
	return body();
}
