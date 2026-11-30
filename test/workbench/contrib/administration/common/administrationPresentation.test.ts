/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from 'node:test';

import {
	administrationFailureNeedsRead,
	administrationFailureWithdraws,
	parseEmails,
	codeName,
	permissionGroups,
	readableCode
} from '../../../../../src/prctr/workbench/contrib/administration/common/administrationPresentation.ts';

void test('addresses split on lines, commas and semicolons, once each, keeping the rest as invalid', () => {
	const parsed = parseEmails(
		'a@northfield.example, B@northfield.example\nb@northfield.example; not-an-email\n\n'
	);
	assert.deepStrictEqual(parsed.valid, ['a@northfield.example', 'B@northfield.example']);
	assert.deepStrictEqual(parsed.invalid, ['not-an-email']);
	assert.deepStrictEqual(parseEmails('   ').valid, []);
});

void test('a refusal withdraws data and an unconfirmed change reads again', () => {
	assert.ok(administrationFailureWithdraws('noAccess'));
	assert.ok(!administrationFailureWithdraws('unavailable'));
	assert.ok(administrationFailureNeedsRead('unconfirmed'));
	assert.ok(!administrationFailureNeedsRead('invalid'));
});

void test('server codes read as words until the catalogue names them', () => {
	assert.strictEqual(readableCode('user.disable'), 'User disable');
	assert.strictEqual(readableCode('role_binding'), 'Role binding');
	assert.strictEqual(readableCode(''), '');
});

void test("permissions group by the server's areas, and what it doesn't list still shows", () => {
	const groups = permissionGroups(
		[
			{ area: 'exams', title: 'Exams' },
			{ area: 'people', title: 'People' },
			{ area: 'access', title: 'Access' }
		],
		[
			{ name: 'exam.create', title: 'Create exams', area: 'exams' },
			{
				name: 'exam.create.override',
				title: 'Create exams as administrator',
				area: 'exams',
				overrideOf: 'exam.create'
			},
			{ name: 'exam.attempt.view', title: 'View attempts', area: 'exams' },
			{ name: 'exam.view', title: 'View exams', area: 'exams' },
			{ name: 'user.view', title: 'View people', area: 'people' }
		],
		['exam.view', 'legacy.thing'],
		'Other'
	);
	assert.deepStrictEqual(
		groups.map((group) => [group.title, group.items.map((item) => [item.title, item.held])]),
		[
			[
				'Exams',
				[
					['Create exams', false],
					['Create exams as administrator', false],
					['View attempts', false],
					['View exams', true]
				]
			],
			['People', [['View people', false]]],
			['Other', [['Legacy thing', true]]]
		]
	);
});

void test('a name becomes the identifier the server accepts', () => {
	assert.strictEqual(codeName('Teaching assistant', 'role'), 'teaching_assistant');
	assert.strictEqual(codeName('  Équipe — Exams (2026) ', 'role'), 'equipe_exams_2026');
	assert.strictEqual(codeName('教师', 'role'), 'role');
	assert.strictEqual(codeName('a'.repeat(80), 'role').length, 64);
});
