/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	parseNativeTestArguments,
	planNativeTestCommands,
	validateNativeTestSelection
} from '../../build/tests/native.ts';

void test('native test command accepts exact package and target selectors', () => {
	assert.deepEqual(
		parseNativeTestArguments([
			'--package',
			'display-topology',
			'--target',
			'x86_64-pc-windows-msvc'
		]),
		{
			package: 'display-topology',
			target: 'x86_64-pc-windows-msvc',
			help: false
		}
	);
});

void test('native test command rejects ambiguous or unsafe selectors', () => {
	assert.throws(() => parseNativeTestArguments(['display-topology']), /Unknown/);
	assert.throws(() => parseNativeTestArguments(['--package', '../outside']), /exact selector/);
	assert.throws(() => parseNativeTestArguments(['--target', 'windows']), /target triple/);
	assert.throws(
		() => parseNativeTestArguments(['--package', 'one', '--package', 'two']),
		/only once/
	);
});

void test('native test command admits only workspace packages and built-in Rust targets', () => {
	const packages = new Set(['display-topology']);
	const targets = new Set(['x86_64-pc-windows-msvc']);
	assert.doesNotThrow(() =>
		validateNativeTestSelection(
			{
				package: 'display-topology',
				target: 'x86_64-pc-windows-msvc',
				help: false
			},
			packages,
			targets
		)
	);
	assert.throws(
		() => validateNativeTestSelection({ package: 'other', help: false }, packages, targets),
		/Unknown native workspace package/
	);
	assert.throws(
		() =>
			validateNativeTestSelection(
				{
					target: 'x86_64-custom-target.json',
					help: false
				},
				packages,
				targets
			),
		/Unknown built-in Rust target/
	);
});

void test('native test command keeps package and target scope on the promised phases', () => {
	assert.deepEqual(
		planNativeTestCommands({
			package: 'display-topology',
			target: 'x86_64-pc-windows-msvc',
			help: false
		}),
		[
			{
				phase: 'format',
				arguments: [
					'fmt',
					'--manifest-path',
					'native/Cargo.toml',
					'--package',
					'display-topology',
					'--',
					'--check'
				]
			},
			{
				phase: 'lint',
				arguments: [
					'clippy',
					'--locked',
					'--manifest-path',
					'native/Cargo.toml',
					'--package',
					'display-topology',
					'--all-targets',
					'--target',
					'x86_64-pc-windows-msvc',
					'--',
					'-D',
					'warnings'
				]
			},
			{
				phase: 'test',
				arguments: [
					'test',
					'--locked',
					'--manifest-path',
					'native/Cargo.toml',
					'--package',
					'display-topology',
					'--target',
					'x86_64-pc-windows-msvc'
				]
			}
		]
	);
});

void test('native test command scopes every phase to the workspace by default', () => {
	assert.deepEqual(planNativeTestCommands({ help: false }), [
		{
			phase: 'format',
			arguments: ['fmt', '--manifest-path', 'native/Cargo.toml', '--all', '--', '--check']
		},
		{
			phase: 'lint',
			arguments: [
				'clippy',
				'--locked',
				'--manifest-path',
				'native/Cargo.toml',
				'--workspace',
				'--all-targets',
				'--',
				'-D',
				'warnings'
			]
		},
		{
			phase: 'test',
			arguments: ['test', '--locked', '--manifest-path', 'native/Cargo.toml', '--workspace']
		}
	]);
});
