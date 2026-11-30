/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** A tag name optionally followed by `#id` and `.class` parts, for example `button#save.primary`. */
export interface ElementDescription {
	readonly tag: string;
	readonly id?: string;
	readonly classes: readonly string[];
}

const DESCRIPTION = /^([\w-]+)?(?:#([\w-]+))?((?:\.[\w-]+)*)$/;

export function parseElementDescription(description: string): ElementDescription {
	const match = DESCRIPTION.exec(description);
	if (!match) { throw new Error(`Malformed element description: ${description}`); }
	const [, tag, id, classes] = match;

	return {
		tag: tag || 'div',
		...(id ? { id } : {}),
		classes: classes ? classes.slice(1).split('.') : []
	};
}
