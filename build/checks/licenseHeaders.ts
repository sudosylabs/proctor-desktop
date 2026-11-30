/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * Every source file Proctor writes opens with the AGPL notice. Code copied from VS Code keeps
 * Microsoft's notice: in `src/vs` and `test/vs` the folder says so; anywhere else the file says
 * where it came from (see `transferredFiles`).
 */

import { transferredFiles } from '../lib/formatOwnership.ts';
import { licenseHeaderFor } from '../lib/licenseHeader.ts';
import type { Check, Diagnostic } from './types.ts';
import { diagnostic } from './types.ts';

const roots = /^(?:src|test|build|scripts|native)\//u;

export const licenseHeaderCheck: Check = {
	id: 'source.license-header',
	category: 'source',
	contractRequired: true,
	run({ repository }) {
		const diagnostics: Diagnostic[] = [];
		const copied = transferredFiles(repository);

		for (const path of repository.files()) {
			if (!roots.test(path) && path !== 'eslint.config.mjs') {
				continue;
			}

			const header = licenseHeaderFor(path);

			if (header === undefined) {
				continue;
			}

			if (copied.has(path)) {
				continue;
			}

			const text = repository.read(path);
			const start = text.startsWith('#!/') ? text.indexOf('\n') + 1 : 0;

			if (!text.startsWith(`${header}\n`, start)) {
				diagnostics.push(
					diagnostic(
						'source.license-header',
						path,
						'The file does not open with the AGPL license notice.',
						'Start the file with the notice from build/lib/licenseHeader.ts, then a blank line.'
					)
				);
			}
		}

		return diagnostics;
	}
};
