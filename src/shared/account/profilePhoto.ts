/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

export const profilePhotoDataUrlPrefix = 'data:image/jpeg;base64,';

/** Custom renditions projected to the renderer must be bounded JPEG data URLs. */
export function isProfilePhotoDataUrl(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		value.length <= 3 * 1024 * 1024 &&
		/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/u.test(value)
	);
}
