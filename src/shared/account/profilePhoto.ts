/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** A custom picture is a JPEG rendition; a default picture is the SVG the server draws. */
export type ProfilePhotoMediaType = 'image/jpeg' | 'image/svg+xml';

export function profilePhotoDataUrl(mediaType: ProfilePhotoMediaType, base64: string): string {
	return `data:${mediaType};base64,${base64}`;
}

/** Pictures projected to the renderer must be bounded JPEG or SVG data URLs. */
export function isProfilePhotoDataUrl(value: unknown): value is string {
	return (
		typeof value === 'string' &&
		value.length <= 3 * 1024 * 1024 &&
		/^data:image\/(?:jpeg|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/u.test(value)
	);
}
