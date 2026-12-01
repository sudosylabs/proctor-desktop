/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

export interface TestSuite {
	readonly patterns: readonly string[];
	readonly build?: string;
	readonly output?: string;
	/** The TypeScript project a bundled suite compiles with. */
	readonly tsconfig?: string;
	readonly runtime: 'node' | 'electron';
}

export const testSuites = {
	checks: { patterns: ['test/checks/**/*.test.ts'], runtime: 'node' },
	node: {
		patterns: [
			'test/vs/**/*.test.ts',
			'test/main/**/*.test.ts',
			'test/shared/**/*.test.ts',
			'test/windows/**/*.test.ts'
		],
		build: 'build/tests/nodeTests.ts',
		output: '.build/node-tests/**/*.test.js',
		tsconfig: 'test/tsconfig.json',
		runtime: 'node'
	},
	'native-agent': {
		patterns: ['test/native-agent/**/*.test.ts'],
		build: 'build/tests/nativeAgent.ts',
		output: '.build/native-agent-tests/**/*.test.js',
		tsconfig: 'test/tsconfig.node.json',
		runtime: 'node'
	},
	browser: {
		patterns: ['test/electron/browserHarness.real.test.ts'],
		build: 'build/tests/browserHarness.ts',
		runtime: 'electron'
	},
	'window-skeleton': {
		patterns: ['test/electron/windowSkeleton.real.test.ts'],
		build: 'build/tests/windowSkeleton.ts',
		runtime: 'electron'
	},
	'integrated-browser': {
		patterns: ['test/electron/integratedBrowser.real.test.ts'],
		build: 'build/tests/integratedBrowser.ts',
		runtime: 'electron'
	},
	'resource-preview': {
		patterns: ['test/electron/resourcePreview.real.test.ts'],
		build: 'build/tests/resourcePreview.ts',
		runtime: 'electron'
	},
	'editor-worker': {
		patterns: ['test/electron/editorWorker.real.test.ts'],
		build: 'build/tests/editorWorker.ts',
		runtime: 'electron'
	},
	'desktop-identity': {
		patterns: ['test/electron/desktopIdentity.real.test.ts'],
		build: 'build/tests/desktopIdentity.ts',
		runtime: 'electron'
	}
} as const satisfies Record<string, TestSuite>;

export type TestSuiteName = keyof typeof testSuites;

export function selectSuites(name: string): TestSuiteName[] {
	const names = Object.keys(testSuites) as TestSuiteName[];

	if (name === 'unit' || name === 'electron') {
		const runtime = name === 'unit' ? 'node' : 'electron';

		return names.filter((key) => testSuites[key].runtime === runtime);
	}

	if (!Object.hasOwn(testSuites, name)) { throw new Error(`Unknown test suite: ${name}`); }

	return [name as TestSuiteName];
}
