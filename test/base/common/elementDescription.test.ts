/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseElementDescription } from '../../../src/prctr/base/common/elementDescription.ts';

void test('descriptions default to a div and keep id and classes', () => {
	assert.deepEqual(parseElementDescription('.a.b'), { tag: 'div', classes: ['a', 'b'] });
	assert.deepEqual(parseElementDescription('button#save.primary'), {
		tag: 'button',
		id: 'save',
		classes: ['primary']
	});
	assert.deepEqual(parseElementDescription('span'), { tag: 'span', classes: [] });
});

void test('malformed descriptions are rejected', () => {
	assert.throws(() => parseElementDescription('div foo'), /Malformed element description/);
	assert.throws(() => parseElementDescription('div.'), /Malformed element description/);
});
