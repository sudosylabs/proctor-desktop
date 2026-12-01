/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import tseslint from 'typescript-eslint';
import { readFileSync } from 'node:fs';
import { rules } from './build/lint/rules.ts';
import { FileSystemRepository } from './build/checks/repository.ts';
import { transferredFiles } from './build/lib/formatOwnership.ts';
import { upstreamDirectives } from './build/lint/upstreamDirectives.ts';

const solution = JSON.parse(readFileSync(new URL('./tsconfig.json', import.meta.url), 'utf8'));
const legacyElementCreation = JSON.parse(
	readFileSync(new URL('./build/lint/legacyElementCreation.json', import.meta.url), 'utf8')
);
const transferred = [...transferredFiles(new FileSystemRepository(import.meta.dirname))];

export default [
	{
		ignores: [
			'node_modules/**',
			'.build/**',
			'out/**',
			'native/**',
			'.scratch/**',
			'.generated-check/**',
			'coverage/**',
			'artifacts/**',
			'.agents/**',
			'.github/skills/**',
			'.claude/**'
		]
	},
	{
		files: ['**/*.{ts,mjs}'],
		languageOptions: { parser: tseslint.parser },
		plugins: {
			'@typescript-eslint': tseslint.plugin,
			proctor: { rules, processors: { upstream: upstreamDirectives } }
		},
		linterOptions: { reportUnusedDisableDirectives: 'error' },
		rules: {
			'constructor-super': 'error',
			'no-async-promise-executor': 'error',
			'no-debugger': 'error',
			'no-dupe-else-if': 'error',
			'no-duplicate-case': 'error',
			'no-eval': 'error',
			'no-loss-of-precision': 'error',
			'no-unsafe-finally': 'error',
			'proctor/disposable-ownership': 'error'
		}
	},
	{
		files: transferred.filter((path) => path.endsWith('.ts')),
		processor: 'proctor/upstream',
		linterOptions: { reportUnusedDisableDirectives: 'off' }
	},
	{
		files: ['**/*.ts'],
		ignores: transferred,
		languageOptions: {
			parserOptions: {
				project: solution.references.map((reference) => reference.path),
				tsconfigRootDir: import.meta.dirname
			}
		},
		rules: {
			'@typescript-eslint/no-floating-promises': [
				'error',
				{
					ignoreVoid: true,
					ignoreIIFE: false,
					allowForKnownSafeCalls: [
						{
							from: 'package',
							package: 'node',
							name: ['test', 'it', 'describe', 'suite']
						}
					]
				}
			],
			'@typescript-eslint/no-misused-promises': 'error'
		}
	},
	{
		files: ['src/**/*.ts'],
		ignores: transferred,
		rules: {
			'proctor/no-unsafe-double-assertion': 'error',
			'no-constant-binary-expression': 'error'
		}
	},
	{
		files: ['src/**/*.ts'],
		ignores: transferred,
		rules: { 'proctor/no-sync-fs': 'error' }
	},
	{
		files: [
			'src/vs/**/browser/**/*.ts',
			'src/windows/workbench/**/*.ts',
			'src/windows/**/*.ts'
		],
		ignores: transferred,
		rules: { 'proctor/prefer-dom-helpers': 'error' }
	},
	{
		// Ratchet: files listed in legacyElementCreation.json predate the factory and leave the list as they are touched.
		files: [
			'src/vs/**/browser/**/*.ts',
			'src/windows/workbench/**/*.ts',
			'src/windows/**/*.ts'
		],
		ignores: [
			...transferred,
			...legacyElementCreation,
			'src/windows/workbench/documentElements.ts'
		],
		rules: { 'proctor/prefer-element-factory': 'error' }
	},
	{
		// A standalone bundle for the isolated PDF page; it stays free of the workbench DOM module.
		files: ['src/windows/workbench/resourcePreview/pdfPreviewEntry.ts'],
		rules: { 'proctor/prefer-dom-helpers': 'off' }
	},
	{
		// Reads two small branding files once, before the loopback callback listener starts.
		files: ['src/main/identity/desktopAuthCallbackPages.ts'],
		rules: { 'proctor/no-sync-fs': 'off' }
	},
	{
		// Proctor services and the classes that take them are created through the window's
		// instantiation service; ported clusters keep their upstream construction.
		files: [
			'src/windows/workbench/**/*.ts',
			'src/vs/code/**/*.ts',
			'src/main/**/*.ts',
			'src/preload/**/*.ts',
			'src/windows/**/*.ts',
			'src/shared/**/*.ts'
		],
		ignores: transferred,
		rules: {
			'proctor/no-new-injectable': 'error',
			'proctor/declare-service-brand': 'error'
		}
	},
	{
		// Proctor code logs through ILogService and reports unexpected errors with onUnexpectedError.
		files: ['src/**/*.ts'],
		ignores: transferred,
		rules: { 'no-console': 'error' }
	},
	{
		// Startup refusals print to the terminal before any log service exists.
		files: ['src/main/desktopDevelopmentMain.ts'],
		rules: { 'no-console': 'off' }
	},
	{
		// Pages read and change server data only through IServerDataService, never through a
		// capability client or a service of its own.
		files: [
			'src/vs/workbench/contrib/**/*.ts',
			'src/vs/workbench/browser/**/*.ts',
			'src/windows/**/*.ts'
		],
		ignores: [...transferred],
		rules: {
			'no-restricted-imports': [
				'error',
				{
					patterns: [
						{
							regex: 'services/(administration/common/administration|account/common/account)\\.js$',
							message: 'Read and change server data through IServerDataService.'
						}
					]
				}
			]
		}
	},
	{
		// Proctor code reads like VS Code's: braces on every if, a blank line between class
		// members, before a closing return and around multi-line statements, and private members
		// written with the private keyword. Code copied from VS Code keeps its own style.
		files: ['**/*.{ts,mjs}'],
		ignores: transferred,
		rules: {
			curly: ['error', 'all'],
			'lines-between-class-members': ['error', 'always', { exceptAfterSingleLine: true }],
			'padding-line-between-statements': [
				'error',
				{ blankLine: 'always', prev: '*', next: 'return' },
				{ blankLine: 'always', prev: '*', next: 'multiline-block-like' },
				{ blankLine: 'always', prev: 'multiline-block-like', next: '*' }
			],
			'no-restricted-syntax': [
				'error',
				{
					selector: ':matches(PropertyDefinition, MethodDefinition, AccessorProperty) > PrivateIdentifier.key',
					message: 'Write private members with the private keyword, not #.'
				}
			]
		}
	},
	{ files: ['test/**/*.ts'], rules: { 'proctor/no-focused-tests': 'error' } },
	{
		// Chromium-harness and real-Electron suites run outside the Node runner; checks test build tooling.
		files: ['test/**/*.test.ts'],
		ignores: ['test/checks/**', 'test/browser/**', 'test/electron/**'],
		rules: { 'proctor/require-leak-checked-tests': 'error' }
	}
];
