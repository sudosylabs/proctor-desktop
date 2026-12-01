/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { AbstractLogger, LogLevel, type ILogService } from '../../vs/platform/log/common/log.js';
import type { LogEntryLevel } from '../../shared/log/logEntry.js';
import { IWindowLogSink } from './windowLogSink.js';
import { describeLogValue, logLine } from '../../shared/log/logMessage.js';

/** Main's own `ILogService`: its entries go to the same log file as the windows', as `main`. */
export class MainLogService extends AbstractLogger implements ILogService {
	declare readonly _serviceBrand: undefined;

	constructor(@IWindowLogSink private readonly sink: IWindowLogSink) {
		super();
		this.setLevel(LogLevel.Info);
	}

	trace(message: string, ...args: unknown[]): void {
		if (this.canLog(LogLevel.Trace)) { this.write('trace', message, args); }
	}

	debug(message: string, ...args: unknown[]): void {
		if (this.canLog(LogLevel.Debug)) { this.write('debug', message, args); }
	}

	info(message: string, ...args: unknown[]): void {
		if (this.canLog(LogLevel.Info)) { this.write('info', message, args); }
	}

	warn(message: string, ...args: unknown[]): void {
		if (this.canLog(LogLevel.Warning)) { this.write('warning', message, args); }
	}

	error(message: string | Error, ...args: unknown[]): void {
		if (this.canLog(LogLevel.Error)) { this.write('error', describeLogValue(message), args); }
	}

	flush(): void { }

	private write(level: LogEntryLevel, message: string, args: readonly unknown[]): void {
		const text = logLine(message, args);

		if (text.length > 0) { this.sink.write('main', { level, area: 'main', message: text }); }
	}
}
