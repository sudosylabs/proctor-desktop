/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readProfilePhoto } from '../../../src/main/serverApi/profilePhoto.ts';

const svg = { 'content-type': 'image/svg+xml' };

// Drawn by the server's DefaultProfilePictureSVG, one for each figure and ground it can draw.
const serverDefaults = [
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#F7E4EC"/><g transform="rotate(90 50 50)"><rect y="58" width="100" height="42" fill="#D9799F" fill-opacity="0.55"/><circle cx="42" cy="44" r="21" fill="#7F1F4F"/><circle cx="72" cy="30" r="6.5" fill="#7F1F4F"/></g></svg>',
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#EEF0E0"/><g transform="rotate(270 50 50)"><path d="M0 0H100V100Z" fill="#A3B26A" fill-opacity="0.55"/><path d="M24 67A22 22 0 0 1 68 67Z" fill="#4A5A1E"/><circle cx="28" cy="30" r="6.5" fill="#4A5A1E"/></g></svg>',
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#ECE9E4"/><g transform="rotate(0 50 50)"><rect x="50" width="50" height="100" fill="#9C958B" fill-opacity="0.55"/><rect x="25" y="27" width="34" height="34" rx="5" fill="#3D3A36"/><circle cx="30" cy="72" r="6.5" fill="#3D3A36"/></g></svg>',
	'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E6EAF6"/><g transform="rotate(90 50 50)"><circle r="62" fill="#8592D1" fill-opacity="0.55"/><path d="M27 77V39A38 38 0 0 1 65 77Z" fill="#2E3A7A"/><circle cx="27" cy="77" r="6" fill="#E6EAF6"/></g></svg>'
];

void test('every default picture the server draws reaches the window as an SVG', () => {
	for (const picture of serverDefaults) {
		const bytes = Buffer.from(picture);

		assert.equal(readProfilePhoto(new Uint8Array(bytes), svg), `data:image/svg+xml;base64,${bytes.toString('base64')}`);
	}
});

void test('an SVG with anything but plain shapes is refused', () => {
	const root = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">';

	for (const picture of [
		`${root}<script>alert(1)</script></svg>`,
		`${root}<rect width="100" onload="alert(1)"/></svg>`,
		`${root}<image href="https://tracker.test/pixel.png"/></svg>`,
		`${root}<rect fill="url(https://tracker.test/pixel)"/></svg>`,
		`${root}<foreignObject><p>text</p></foreignObject></svg>`,
		`${root}<svg></svg></svg>`,
		`${root}</svg><rect/>`,
		`${root}text</svg>`,
		`${root}<g></svg>`,
		'<svg xmlns="http://example.test/other"></svg>',
		'<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>',
		'<rect/>',
		`${root}${'<rect/>'.repeat(4000)}</svg>`
	]) { assert.throws(() => readProfilePhoto(new Uint8Array(Buffer.from(picture)), svg), picture.slice(0, 80)); }
});

void test('a picture is refused when its bytes do not match the media type it names', () => {
	const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

	assert.throws(() => readProfilePhoto(jpeg, svg));
	assert.throws(() => readProfilePhoto(new Uint8Array(Buffer.from(serverDefaults[0]!)), { 'content-type': 'image/jpeg' }));
	assert.throws(() => readProfilePhoto(jpeg, { 'content-type': 'image/png' }));
});
