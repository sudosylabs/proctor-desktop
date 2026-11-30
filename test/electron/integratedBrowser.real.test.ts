/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import { electronExecutable } from '../../build/lib/electron.ts';
import { repositoryRoot } from '../../build/lib/paths.ts';

void test('native integrated browser isolates documents and destroys the runtime on pause', () => {
	const result = JSON.parse(
		execFileSync(electronExecutable(), ['.build/integrated-browser-tests'], {
			cwd: repositoryRoot,
			encoding: 'utf8',
			timeout: 30_000
		}).trim()
	);
	assert.deepEqual(result, {
		passed: true,
		sandboxed: true,
		networkDenied: true,
		popupDenied: true,
		pauseDestroyed: true,
		ephemeralResume: true
	});
});
