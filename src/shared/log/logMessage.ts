/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { MAX_LOG_MESSAGE } from './logEntry.js';

/** An error by its name and message; anything else as text. */
export function describeLogValue(value: unknown): string {
	return value instanceof Error ? `${value.name}: ${value.message}` : String(value);
}

/**
 * One log line from a message and its arguments, bounded in length. Only arguments that can't
 * carry personal text are kept: errors by name and message, numbers and booleans.
 */
export function logLine(message: string, args: readonly unknown[]): string {
	return [message, ...args.flatMap(safeArgument)].join(' ').slice(0, MAX_LOG_MESSAGE);
}

function safeArgument(value: unknown): string[] {
	if (value instanceof Error) { return [describeLogValue(value)]; }

	if (typeof value === 'number' || typeof value === 'boolean') { return [String(value)]; }

	return [];
}
