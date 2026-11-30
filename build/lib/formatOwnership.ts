/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Repository } from '../checks/types.ts';

/**
 * Code copied from VS Code: every file in `src/vs` or `test/vs` that does not carry Proctor's own
 * AGPL notice, and any file elsewhere whose header says it was adapted or copied from VS Code.
 * Their headers are the record, so nothing else lists them.
 */
export function transferredFiles(repository: Repository): Set<string> {
	const paths = new Set<string>();

	for (const path of repository.files()) {
		if (!COPYABLE.test(path) || repository.kind(path) !== 'file') {
			continue;
		}

		const head = repository.read(path).slice(0, 800);

		if (path.startsWith('src/vs/') || path.startsWith('test/vs/')) {
			if (!head.includes(PROCTOR_LICENSE)) {
				paths.add(path);
			}
		} else if (/^(?:src|test|resources)\//u.test(path) && COPIED_FROM_VSCODE.test(head)) {
			paths.add(path);
		}
	}

	return paths;
}

const COPYABLE = /\.(?:ts|js|mjs|css|json|html)$/u;
const PROCTOR_LICENSE = 'SPDX-License-Identifier: AGPL-3.0-only';
const COPIED_FROM_VSCODE = /(?:Adapted|Copied) from microsoft\/vscode /u;

export function formattingIgnore(
	repository: Repository,
	generatedPaths: readonly string[]
): string {
	// Exact source ownership, not a blanket src/ or test/ exemption.
	const paths = [...new Set([...transferredFiles(repository), ...generatedPaths])].sort();

	return [
		`# ${'@generated'} by tooling.format-ownership; run npm run generate`,
		'node_modules/',
		'.build/',
		'out/',
		'native/target/',
		'coverage/',
		'artifacts/',
		'.generated-check/',
		'.scratch/',
		'.agents/',
		'.github/skills/',
		'.claude/skills/',
		'.github/copilot-instructions.md',
		'package-lock.json',
		'native/Cargo.lock',
		// Preserve the imported contract byte-for-byte against its source digest.
		'resources/server-api/openapi.json',
		'resources/server-api/asyncapi.json',
		// Written byte-for-byte by prctr-xtask; the protocol digest hashes these bytes.
		'/native/crates/prctr-protocol/schema/',
		'/native/crates/prctr-core/conformance/',
		'/native/crates/prctr-capabilities/registry/',
		...paths.map((path) => `/${path}`),
		''
	].join('\n');
}
