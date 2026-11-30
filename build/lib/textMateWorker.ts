/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { build } from 'esbuild';
import { packagedEditorDependencies } from './packagedEditorDependencies.ts';
import { chromiumTarget, repositoryRoot } from './paths.ts';

export async function buildTextMateWorker(outdir: string): Promise<void> {
	await build({
		absWorkingDir: repositoryRoot,
		bundle: true,
		entryPoints: {
			textMateWorker:
				'src/prctr/workbench/services/textMate/browser/backgroundTokenization/worker/textMateTokenizationWorker.workerMain.ts'
		},
		format: 'esm',
		outdir,
		platform: 'browser',
		plugins: [packagedEditorDependencies()],
		target: chromiumTarget,
		tsconfig: 'build/tsconfig.editor-worker.json'
	});
}
