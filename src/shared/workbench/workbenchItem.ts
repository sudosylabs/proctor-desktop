/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Event } from '../../vs/base/common/event.js';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';

export interface WorkbenchItemPresentation {
	readonly title: string;
	readonly accessibleLabel: string;
	readonly description?: string;
}

export interface WorkbenchItem {
	readonly typeId: string;
	readonly logicalIdentity: string;
	readonly presentation: WorkbenchItemPresentation;
	readonly closable: boolean;
	readonly restorable: boolean;
	readonly onDidChangePresentation: Event<void>;
	matches(other: WorkbenchItem): boolean;
}

export interface ResolvedWorkbenchItem extends IDisposable {
	readonly item: WorkbenchItem;
}
