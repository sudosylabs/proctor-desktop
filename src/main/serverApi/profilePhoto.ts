/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { profilePhotoDataUrl, type ProfilePhotoMediaType } from '../../shared/account/profilePhoto.js';
import { ServerApiError } from '../../shared/serverApi/serverApi.js';

/** The server draws a default picture in a few hundred bytes. */
const maxDefaultPictureBytes = 16 * 1024;

const defaultPictureElements = new Set([
	'svg', 'g', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'path'
]);

const defaultPictureAttributes = new Set([
	'viewBox', 'width', 'height', 'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2',
	'points', 'd', 'transform', 'opacity', 'fill', 'fill-opacity', 'fill-rule', 'stroke',
	'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin'
]);

const svgNamespace = 'http://www.w3.org/2000/svg';

/** The media type a picture response names, without its parameters. */
export function profilePhotoMediaType(headers: Readonly<Record<string, string>>): string | undefined {
	return headers['content-type']?.split(';')[0]?.trim().toLowerCase();
}

/** Project a server picture: a JPEG rendition, or a default SVG made only of plain shapes. */
export function readProfilePhoto(value: unknown, headers: Readonly<Record<string, string>>): string {
	if (!(value instanceof Uint8Array)) { throw new ServerApiError('invalidResponse'); }
	const mediaType = profilePhotoMediaType(headers);

	if (mediaType !== 'image/jpeg' && mediaType !== 'image/svg+xml') { throw new ServerApiError('invalidResponse'); }

	return readPictureBytes(mediaType, Buffer.from(value.buffer, value.byteOffset, value.byteLength));
}

/** Project one picture of a directory batch, which arrives base64-encoded beside its media type. */
export function readBatchProfilePhoto(mediaType: ProfilePhotoMediaType, base64: string): string {
	return readPictureBytes(mediaType, Buffer.from(base64, 'base64'));
}

function readPictureBytes(mediaType: ProfilePhotoMediaType, bytes: Buffer): string {
	const valid = mediaType === 'image/jpeg' ? isJpeg(bytes) : isDefaultPicture(bytes);

	if (!valid) { throw new ServerApiError('invalidResponse'); }

	return profilePhotoDataUrl(mediaType, bytes.toString('base64'));
}

function isJpeg(bytes: Buffer): boolean {
	return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/**
 * The renderer shows a picture through an image element, where an SVG can't run script or load
 * anything; this check also keeps it to plain shapes, so markup the server never draws is refused.
 */
export function isDefaultPicture(bytes: Buffer): boolean {
	if (bytes.length === 0 || bytes.length > maxDefaultPictureBytes) { return false; }
	const text = bytes.toString('utf8');
	const tag = /\s*<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z-]+="[^"<>]*")*)\s*(\/?)>\s*/y;
	const open: string[] = [];

	while (tag.lastIndex < text.length) {
		const match = tag.exec(text);
		if (match === null) { return false; }
		const [, closing, name, attributes, selfClosing] = match;
		// One svg element is the root; every other element is a plain shape or group inside it.
		const isRoot = open.length === 0 || (closing === '/' && open.length === 1);
		if ((name === 'svg') !== isRoot || !defaultPictureElements.has(name)) { return false; }

		if (closing === '/') {
			if (attributes.length > 0 || selfClosing === '/' || open.pop() !== name) { return false; }
			if (open.length === 0) { return tag.lastIndex === text.length; }
		} else {
			for (const [, key, value] of attributes.matchAll(/\s+([a-zA-Z-]+)="([^"<>]*)"/g)) {
				if (!isAllowedAttribute(name, key, value)) { return false; }
			}

			if (name === 'svg' && selfClosing === '/') { return false; }
			if (selfClosing !== '/') { open.push(name); }
		}
	}

	return false;
}

function isAllowedAttribute(element: string, key: string, value: string): boolean {
	if (key === 'xmlns') { return element === 'svg' && value === svgNamespace; }

	return defaultPictureAttributes.has(key) && /^[#a-zA-Z0-9 .,()-]*$/u.test(value);
}
