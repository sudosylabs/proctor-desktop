/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { execFileSync } from 'node:child_process';
import { repositoryRoot } from './paths.ts';

export function runNode(arguments_: readonly string[]): void {
	execFileSync(process.execPath, [...arguments_], { cwd: repositoryRoot, stdio: 'inherit' });
}
