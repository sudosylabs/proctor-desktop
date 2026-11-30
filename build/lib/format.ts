/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { readFileSync } from 'node:fs';
import { check, format, getFileInfo, resolveConfig } from 'prettier';
import ts from 'typescript';
import { repositoryPath } from './paths.ts';

/**
 * TypeScript and JavaScript are formatted by TypeScript's own formatter with the settings in
 * tsfmt.json, as VS Code does: it fixes spacing and indentation but never wraps or joins lines,
 * so the author decides where a line breaks. Everything else (CSS, JSON, Markdown, YAML) goes to
 * Prettier. Files that Prettier ignores, such as code copied from VS Code, are left alone.
 */
export async function formatText(path: string, text: string): Promise<string | undefined> {
	const absolute = repositoryPath(path);
	const info = await getFileInfo(absolute, {
		ignorePath: repositoryPath('.prettierignore'),
		resolveConfig: false
	});

	if (info.ignored || info.inferredParser === null) {
		return undefined;
	}

	if (SCRIPT.test(path)) {
		return formatScript(path, text);
	}

	const config = await resolveConfig(absolute);

	if (!config) {
		throw new Error('The repository Prettier configuration is missing.');
	}

	const options = { ...config, filepath: absolute };

	return (await check(text, options)) ? text : await format(text, options);
}

const SCRIPT = /\.(?:[cm]?ts|[cm]?js)$/u;

let settings: ts.FormatCodeSettings | undefined;

function formatSettings(): ts.FormatCodeSettings {
	settings ??= {
		...ts.getDefaultFormatCodeSettings('\n'),
		indentStyle: ts.IndentStyle.Smart,
		...(JSON.parse(readFileSync(repositoryPath('tsfmt.json'), 'utf8')) as ts.FormatCodeSettings)
	};

	return settings;
}

/**
 * Formats until nothing changes: an indentation fix can expose another on the next pass. Trailing
 * whitespace goes first, since the formatter leaves it inside reflowed lines.
 */
function formatScript(path: string, text: string): string {
	let current = text.replace(/[ \t]+$/gmu, '');

	for (let pass = 0; pass < 5; pass++) {
		const next = formatOnce(path, current);

		if (next === current) {
			return current;
		}

		current = next;
	}

	return current;
}

function formatOnce(path: string, text: string): string {
	const snapshot = ts.ScriptSnapshot.fromString(text);
	const host: ts.LanguageServiceHost = {
		getCompilationSettings: () => ({ allowJs: true }),
		getScriptFileNames: () => [path],
		getScriptVersion: () => '0',
		getScriptSnapshot: (name) => (name === path ? snapshot : undefined),
		getCurrentDirectory: () => repositoryPath('.'),
		getDefaultLibFileName: (options) => ts.getDefaultLibFilePath(options),
		fileExists: (name) => name === path,
		readFile: (name) => (name === path ? text : undefined)
	};
	const service = ts.createLanguageService(host);

	try {
		const edits = service.getFormattingEditsForDocument(path, formatSettings());
		let result = text;

		for (const edit of [...edits].sort((a, b) => b.span.start - a.span.start)) {
			result =
				result.slice(0, edit.span.start) +
				edit.newText +
				result.slice(edit.span.start + edit.span.length);
		}

		return result;
	} finally {
		service.dispose();
	}
}
