/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * The licence notice every file Proctor writes opens with. The three forms say the same
 * thing in the comment syntax of their files: a block for TypeScript, JavaScript, CSS and C,
 * line comments for Rust, and an HTML comment for HTML.
 */

import { writeFileSync } from 'node:fs';

const lines = [
	'Copyright (c) 2026 Sudosy Labs. All rights reserved.',
	'Licensed under the GNU Affero General Public License, version 3 only.',
	'See LICENSE in the project root for license information.',
	'SPDX-License-Identifier: AGPL-3.0-only'
];

// The same frame as VS Code's and the server's headers.
const rule = '-'.repeat(92);

export const blockLicenseHeader = [
	`/*-${rule}`,
	...lines.map((line) => ` *  ${line}`),
	` *${rule}*/`
].join('\n');

export const lineLicenseHeader = [
	`// -${rule}`,
	...lines.map((line) => `// ${line}`),
	`// -${rule}`
].join('\n');

export const htmlLicenseHeader = [`<!--`, ...lines.map((line) => `  ${line}`), `-->`].join('\n');

/**
 * Writes a generated file, opening with the notice its extension takes and a blank line.
 * Files that take no notice, such as JSON, are written unchanged.
 */
export function writeGeneratedFile(path: string, content: string): void {
	const header = licenseHeaderFor(path);
	writeFileSync(path, header === undefined ? content : `${header}\n\n${content}`, 'utf8');
}

/** The notice for a file, by its extension; undefined when the file takes no notice. */
export function licenseHeaderFor(path: string): string | undefined {
	if (/\.(?:[cm]?[jt]s|css|c)$/u.test(path)) {
		return blockLicenseHeader;
	}

	if (path.endsWith('.rs')) {
		return lineLicenseHeader;
	}

	if (path.endsWith('.html')) {
		return htmlLicenseHeader;
	}

	return undefined;
}
