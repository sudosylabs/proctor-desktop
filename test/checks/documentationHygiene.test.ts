/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hygieneCheck } from '../../build/checks/documentation.ts';
import { VirtualRepository } from '../../build/checks/repository.ts';

const context = (files: Readonly<Record<string, string>>) => ({
	repository: new VirtualRepository(files),
	registeredCheckIds: new Set<string>()
});
const usersRoot = `/${'Users'}/`;
const fileScheme = `file:${'//'}`;

void test('hygiene rejects unowned absolute paths', () => {
	const diagnostics = hygieneCheck.run(
		context({
			'src/shared/example.ts': `export const path = '${usersRoot}example/checkout/file.ts';\n`
		})
	);
	assert.ok(Array.isArray(diagnostics));
	assert.match(diagnostics[0]?.problem ?? '', /machine-specific absolute path/);
});

void test('hygiene permits exact upstream path fixtures only in the admitted base area', () => {
	const diagnostics = hygieneCheck.run(
		context({
			'src/vs/base/common/example.ts': `export const fixture = '${fileScheme}${usersRoot}example/file.ts';\n`
		})
	);
	assert.deepStrictEqual(diagnostics, []);
});

void test('hygiene permits fixtures in copied VS Code code and tests', () => {
	const diagnostics = hygieneCheck.run(
		context({
			'src/vs/platform/contextkey/common/example.ts': `export const scheme = '${fileScheme}';\n`,
			'test/vs/platform/contextkey/common/upstream/example.test.ts': `export const path = '${fileScheme}${usersRoot}fixture/file.ts';\n`
		})
	);
	assert.deepStrictEqual(diagnostics, []);
});

void test('hygiene checks the tests Proctor writes', () => {
	const diagnostics = hygieneCheck.run(
		context({
			'test/shared/contextkey/example.test.ts': `export const path = '${usersRoot}example/checkout/file.ts';\n`
		})
	);
	assert.ok(Array.isArray(diagnostics));
	assert.match(diagnostics[0]?.problem ?? '', /machine-specific absolute path/);
});

void test('copied VS Code JSON keeps its JSONC dialect and whitespace; Proctor JSON does not', () => {
	const source = '{\n // pinned comment\n "value": 1,\n}';
	assert.deepEqual(
		hygieneCheck.run(context({ 'src/vs/editor/common/example.json': source })),
		[]
	);
	assert.notDeepEqual(hygieneCheck.run(context({ 'src/shared/example.json': source })), []);
});

void test('hygiene rejects authored comments that cite repository guidance', () => {
	const cited = (comment: string) => {
		const diagnostics = hygieneCheck.run(
			context({
				'src/shared/example.ts': `${comment}\nexport const value = 1;\n`
			})
		);
		assert.ok(Array.isArray(diagnostics));

		return diagnostics;
	};

	for (const comment of [
		'// See docs/architecture/workbench.md for the lifecycle.',
		'/** Described in .agents/skills/example/SKILL.md */',
		' * Tracked under .scratch/plan.md'
	]) { assert.match(cited(comment)[0]?.problem ?? '', /cites repository guidance/, comment); }

	for (const comment of [
		'// See https://www.electronjs.org/docs/latest/api/accelerator.',
		'// Owns the lifecycle of each window.'
	]) { assert.deepStrictEqual(cited(comment), [], comment); }
});

void test('hygiene leaves comments in copied VS Code code alone', () => {
	assert.deepStrictEqual(
		hygieneCheck.run(
			context({
				'src/vs/platform/common/example.ts': '// See docs/monitoring/guide.md\n'
			})
		),
		[]
	);
});
