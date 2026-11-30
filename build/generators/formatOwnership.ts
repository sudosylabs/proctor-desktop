/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { formattingIgnore } from '../lib/formatOwnership.ts';
import type { Generator } from './registry.ts';

export function createFormatOwnershipGenerator(owners: readonly Generator[]): Generator {
	return {
		id: 'tooling.format-ownership',
		inputs: [
			'src',
			'test',
			'resources',
			'build/generators/registry.ts',
			'build/lib/formatOwnership.ts'
		],
		committedOutputs: ['.prettierignore'],
		buildOutputs: [],
		generate(repository, outputRoot) {
			mkdirSync(outputRoot, { recursive: true });
			writeFileSync(
				join(outputRoot, '.prettierignore'),
				formattingIgnore(repository, [
					'.prettierignore',
					...owners.flatMap((owner) => owner.committedOutputs)
				])
			);
		}
	};
}
