/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { LogEntry } from '../../shared/log/logEntry.js';

export const IWindowLogSink = createDecorator<IWindowLogSink>('windowLogSink');

/** Where log entries are written: each window's, and main's own as the window `main`. */
export interface IWindowLogSink {
	readonly _serviceBrand: undefined;

	write(window: string, entry: LogEntry): void;
}
