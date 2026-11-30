/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** The kinds of file a window saves for the person: exports and registers. */
export type SavedFileKind = 'csv' | 'jsonl' | 'zip';

/**
 * What one window lends a capability to save a file: its own save dialog and the file system.
 * The renderer never sees a path; the host keeps the last file it saved so it can show it.
 */
export interface SavedFileHost {
	/** Asks where to save, suggesting `fileName`; nothing when the person cancels. */
	chooseSavePath(fileName: string, extension: SavedFileKind): Promise<string | undefined>;
	/** Writes the whole file, replacing what the person chose to replace. */
	writeFile(path: string, bytes: Uint8Array): Promise<void>;
	/** Shows the last saved file in the system's file browser; false when there is none. */
	revealLastSaved(): boolean;
}

/**
 * A file name the person can keep: the suggestion without path separators or control
 * characters, never empty, with its own extension.
 */
export function savedFileName(
	suggested: string,
	extension: SavedFileKind,
	fallback: string
): string {
	const stem = suggested
		.replace(/\.(?:csv|jsonl|zip)$/iu, '')
		.replace(/[\p{Cc}\p{Cf}/\\:*?"<>|]+/gu, ' ')
		.replace(/^[\s.]+|[\s.]+$/gu, '')
		.slice(0, 120);

	return `${stem || fallback}.${extension}`;
}
