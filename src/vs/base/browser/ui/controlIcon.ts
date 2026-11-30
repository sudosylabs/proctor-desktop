/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** A decorative icon a control creates in its own document and disposes with itself. */
export interface ControlIcon {
	readonly element: HTMLElement;
	dispose(): void;
}

/**
 * Creates a control's icon. Controls in `base` take icons as factories so the window that
 * composes them chooses the icon set.
 */
export type ControlIconFactory = (document: Document) => ControlIcon;
