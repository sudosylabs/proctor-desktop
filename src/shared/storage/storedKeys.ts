/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ProductWindowKind } from '../windows/windowProtocol.js';

/**
 * Where a stored value belongs: to this computer, or to one person on one server on this
 * computer. Neither leaves the computer.
 */
export type StoredScope = 'device' | 'person';

/**
 * One value Proctor keeps on this computer. Values are strings, as VS Code's storage keeps them:
 * "true", "125", or JSON. Main refuses any key not declared here and any value it doesn't accept,
 * so nothing a window sends can grow the file or store what it shouldn't.
 */
export interface StoredKey {
	readonly id: string;
	readonly scope: StoredScope;
	/** The windows that may read and change it; none means main alone. */
	readonly windows: readonly ProductWindowKind[];
	readonly maxLength: number;
	accepts(value: string): boolean;
}

const WORKBENCH_WINDOWS: readonly ProductWindowKind[] = ['authenticated', 'candidate'];

const oneOf =
	(...values: readonly string[]) =>
		(value: string): boolean =>
			values.includes(value);

const wholeNumber =
	(minimum: number, maximum: number) =>
		(value: string): boolean =>
			/^\d{1,6}$/u.test(value) && Number(value) >= minimum && Number(value) <= maximum;

function jsonListOf(maximum: number, accepts: (entry: unknown) => boolean) {
	return (value: string): boolean => {
		try {
			const list: unknown = JSON.parse(value);

			return Array.isArray(list) && list.length <= maximum && list.every(accepts);
		} catch {
			return false;
		}
	};
}

/** A notification's id, when it arrived, and 0 unread, 1 read or 2 dismissed. */
function rememberedNotification(entry: unknown): boolean {
	return (
		Array.isArray(entry) &&
		entry.length === 3 &&
		typeof entry[0] === 'string' && entry[0].length <= 200 &&
		typeof entry[1] === 'number' && Number.isFinite(entry[1]) &&
		(entry[2] === 0 || entry[2] === 1 || entry[2] === 2)
	);
}

/** A source of toasts someone turned off: its id, its label, and 0 or 1 as VS Code keeps it. */
function sourceFilter(entry: unknown): boolean {
	if (typeof entry !== 'object' || entry === null) { return false; }

	const { id, label, filter } = entry as { readonly id?: unknown; readonly label?: unknown; readonly filter?: unknown };

	return (
		Object.keys(entry).length === 3 &&
		typeof id === 'string' && id.length <= 128 &&
		typeof label === 'string' && label.length <= 256 &&
		(filter === 0 || filter === 1)
	);
}

function httpsOrigin(value: string): boolean {
	try {
		const url = new URL(value);

		return (url.protocol === 'https:' || url.protocol === 'http:') && url.origin === value;
	} catch {
		return false;
	}
}

export const storedKeys: readonly StoredKey[] = Object.freeze([
	// Main's own: the server LaunchWindow offers, the scheme it opens in, and banners.
	{ id: 'launch.serverOrigin', scope: 'device', windows: [], maxLength: 2048, accepts: httpsOrigin },
	{ id: 'window.colorScheme', scope: 'device', windows: [], maxLength: 8, accepts: oneOf('light', 'dark') },
	{ id: 'notifications.system', scope: 'device', windows: [], maxLength: 8, accepts: oneOf('true', 'false') },
	// Toasts in the windows that show them, as VS Code's notification service keeps them.
	{ id: 'notifications.doNotDisturbMode', scope: 'device', windows: WORKBENCH_WINDOWS, maxLength: 8, accepts: oneOf('true', 'false') },
	{ id: 'notifications.perSourceDoNotDisturbMode', scope: 'device', windows: WORKBENCH_WINDOWS, maxLength: 131_072, accepts: jsonListOf(256, sourceFilter) },
	{ id: 'notifications.position', scope: 'device', windows: WORKBENCH_WINDOWS, maxLength: 16, accepts: oneOf('bottom-right', 'bottom-left', 'top-right') },
	// AuthenticatedWindow.
	{ id: 'authenticated.sidebar.visible', scope: 'device', windows: ['authenticated'], maxLength: 8, accepts: oneOf('true', 'false') },
	{ id: 'authenticated.sidebar.closedSections', scope: 'device', windows: ['authenticated'], maxLength: 64, accepts: jsonListOf(3, (entry) => entry === 'activity' || entry === 'management' || entry === 'administration') },
	{ id: 'browser.presentation.zoom', scope: 'device', windows: ['authenticated'], maxLength: 4, accepts: wholeNumber(80, 200) },
	{ id: 'notificationCenter.state', scope: 'person', windows: ['authenticated'], maxLength: 131_072, accepts: jsonListOf(300, rememberedNotification) }
] satisfies readonly StoredKey[]);

const byId = new Map(storedKeys.map((key) => [key.id, key]));

export function storedKey(id: string): StoredKey | undefined {
	return byId.get(id);
}

/** Whether `value` may be kept under `id`. */
export function acceptsStoredValue(key: StoredKey, value: string): boolean {
	return value.length <= key.maxLength && key.accepts(value);
}
