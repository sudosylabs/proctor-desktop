/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Event } from '../../vs/base/common/event.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export const INativeHostMainService =
	createDecorator<INativeHostMainService>('nativeHostMainService');

/** What main asks of the operating system: the default browser, and whether it is online. */
export interface INativeHostMainService {
	readonly _serviceBrand: undefined;

	/** Fires when the computer wakes from sleep. */
	readonly onDidResume: Event<void>;

	openExternal(url: string): Promise<void>;
	isOnline(): boolean;
}
