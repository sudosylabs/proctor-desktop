/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { app } from 'electron';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';

/** Exclusive process ownership of the current Electron userData credential directory. */
export function acquireDesktopInstanceLock(onSecondInstance: () => void): IDisposable | undefined {
	if (!app.requestSingleInstanceLock()) { return undefined; }
	app.on('second-instance', onSecondInstance);
	let disposed = false;

	return {
		dispose() {
			if (disposed) { return; }
			disposed = true;
			app.removeListener('second-instance', onSecondInstance);
			app.releaseSingleInstanceLock();
		}
	};
}
