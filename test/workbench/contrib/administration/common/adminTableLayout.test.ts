/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from 'node:test';
import {
	foldColumns,
	type AdminColumnLayout
} from '../../../../../src/prctr/workbench/contrib/administration/common/adminTableLayout.ts';

// The Users board: Person, Affiliation, Roles (3), Last active (2), Status, ⋯.
const users: readonly AdminColumnLayout[] = [
	{ label: 'Person', width: '34%' },
	{ label: 'Affiliation', width: '22%' },
	{ label: 'Roles', width: '18%', priority: 3 },
	{ label: 'Last active', width: '13%', align: 'end', priority: 2 },
	{ label: 'Status' }
];
const kinds = ['person', 'text', 'text', 'mono', 'status'];

void test('a wide table keeps every column and its share widths', () => {
	const plan = foldColumns(users, kinds, 1104, { more: true });
	assert.deepEqual(plan.hidden, []);
	assert.deepEqual(plan.widths, ['34%', '22%', '18%', '13%', undefined]);
	// The person column may narrow to 200; the row menu's column is 40.
	assert.equal(plan.minimum, 200 + 140 + 140 + 120 + 120 + 40);
});

void test('lesser columns fold first, and the shown ones keep their widths', () => {
	const medium = foldColumns(users, kinds, 760, { more: true });
	assert.deepEqual(medium.hidden, [2]);
	assert.deepEqual(medium.widths, ['34%', '22%', '18%', '13%', undefined]);
	assert.equal(medium.foldInto, 0);
	const narrow = foldColumns(users, kinds, 660, { more: true });
	assert.deepEqual(narrow.hidden, [2, 3]);
	assert.equal(narrow.minimum, 200 + 140 + 120 + 40);
});

void test('a table that still cannot fit pins its first column at its minimum and scrolls', () => {
	const roles: readonly AdminColumnLayout[] = [
		{ label: 'Area', min: 200 },
		...['View', 'Create', 'Change', 'Archive', 'Publish', 'Export'].map((label) => ({
			label,
			width: '84px',
			align: 'center' as const
		}))
	];
	const plan = foldColumns(roles, ['text', ...Array(6).fill('check')], 600);
	assert.deepEqual(plan.hidden, []);
	// A fixed width is the content's; each cell adds 16 pixels of padding.
	assert.equal(plan.minimum, 200 + 6 * (84 + 16));
	assert.equal(plan.widths[0], '200px');
	assert.equal(plan.widths[1], '84px');
});
