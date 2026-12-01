/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { nodeEsmRuntime } from '../lib/nodeEsmRuntime.ts';
import { build } from 'esbuild';
import { nodeTarget, repositoryRoot, resetBuildOutput, selectFiles } from '../lib/paths.ts';
import { testSuites } from '../lib/testSuites.ts';

/** Bundles one Node test suite, each test file to its own module under the suite's output. */
export async function buildNodeTests(suite: 'node' | 'native-agent', external: string[] = []): Promise<void> {
	const { patterns, output, tsconfig } = testSuites[suite];

	await build({
		absWorkingDir: repositoryRoot,
		bundle: true,
		external,
		entryNames: '[dir]/[name]',
		entryPoints: selectFiles(patterns),
		format: 'esm',
		...nodeEsmRuntime,
		logLevel: 'info',
		outbase: 'test',
		outdir: resetBuildOutput(output.split('/')[1]!),
		platform: 'node',
		loader: { '.css': 'text' },
		sourcemap: false,
		target: nodeTarget,
		tsconfig
	});
}

if (import.meta.main) { await buildNodeTests('node'); }
