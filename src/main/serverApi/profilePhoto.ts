/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { profilePhotoDataUrlPrefix } from '../../shared/account/profilePhoto.js';
import { ServerApiError } from '../../shared/serverApi/serverApi.js';

/** The media type a picture response names, without its parameters. */
export function profilePhotoMediaType(headers: Readonly<Record<string, string>>): string | undefined {
	return headers['content-type']?.split(';')[0]?.trim().toLowerCase();
}

/** Project only server JPEG renditions with the matching raster signature. */
export function readCustomProfilePhoto(value: unknown, headers: Readonly<Record<string, string>>): string {
	const mediaType = profilePhotoMediaType(headers);

	if (
		mediaType !== 'image/jpeg' ||
		!(value instanceof Uint8Array) ||
		value[0] !== 0xff || value[1] !== 0xd8 || value[2] !== 0xff
	) { throw new ServerApiError('invalidResponse'); }

	return profilePhotoDataUrlPrefix + Buffer.from(value.buffer, value.byteOffset, value.byteLength).toString('base64');
}
