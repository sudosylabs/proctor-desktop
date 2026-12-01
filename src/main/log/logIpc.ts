/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { LOG_CHANNEL, validateLogEntry } from '../../shared/log/logEntry.js';
import { IWindowLogSink } from './windowLogSink.js';

/** One window's log capability: entries from its own main frame, validated, into the sink. */
export class LogIpcBridge {
	private disposed = false;
	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		window: string,
		authorize: (event: IpcMainInvokeEvent) => void,
		@IWindowLogSink sink: IWindowLogSink
	) {
		ipc.handle(LOG_CHANNEL, (event, ...args: unknown[]) => {
			if (this.disposed) { return; }
			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one log entry'); }
			sink.write(window, validateLogEntry(args[0]));
		});
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.ipc.removeHandler(LOG_CHANNEL);
	}
}
