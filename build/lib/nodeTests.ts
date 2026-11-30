/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { nodeEsmRuntime } from './nodeEsmRuntime.ts';
import { build } from 'esbuild';
import { nodeTarget, repositoryRoot, resetBuildOutput, selectFiles } from './paths.ts';
import { testSuites } from './testSuites.ts';

export async function buildNodeTests(
	suite: 'base' | 'platform' | 'editor' | 'native-agent',
	outputName: string,
	tsconfig: string,
	external: string[] = []
): Promise<void> {
	await build({
		absWorkingDir: repositoryRoot,
		bundle: true,
		external,
		entryNames: '[dir]/[name]',
		entryPoints: selectFiles(testSuites[suite].patterns),
		format: 'esm',
		...nodeEsmRuntime,
		logLevel: 'info',
		outbase: 'test',
		outdir: resetBuildOutput(outputName),
		platform: 'node',
		loader: { '.css': 'text' },
		sourcemap: false,
		target: nodeTarget,
		tsconfig
	});
}
