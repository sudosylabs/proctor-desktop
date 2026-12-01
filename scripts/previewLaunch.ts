/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { spawn } from 'node:child_process';
import { runNode } from '../build/lib/process.ts';
import { developmentLaunch } from '../build/lib/electron.ts';
import { repositoryRoot } from '../build/lib/paths.ts';

if (process.argv.length > 2) { throw new Error('Usage: npm run preview:launch'); }
runNode(['build/tests/windowSkeleton.ts']);
const launch = developmentLaunch(['.build/window-skeleton/preview.js']);
const child = spawn(launch.command, launch.args, {
	cwd: repositoryRoot,
	stdio: 'inherit'
});
child.once('error', (error) => {
	console.error(error);
	process.exitCode = 1;
});
child.once('exit', (code, signal) => {
	process.exitCode = code ?? (signal === 'SIGTERM' ? 0 : 1);
});
