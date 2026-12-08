/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { AppFontFamily, EditorFontFamily } from '../settings/settingsManifest.js';

const systemSans = '-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
const systemMono = 'ui-monospace, "SFMono-Regular", Consolas, "Liberation Mono", monospace';

/** The CSS stack of each app font; every named face is bundled with Proctor. */
export const appFontStacks: Readonly<Record<AppFontFamily, string>> = Object.freeze({
	'ibm-plex-sans': `"IBM Plex Sans", ${systemSans}`,
	'atkinson-hyperlegible': `"Atkinson Hyperlegible", ${systemSans}`,
	lexend: `"Lexend", ${systemSans}`,
	opendyslexic: `"OpenDyslexic", ${systemSans}`,
	system: systemSans
});

/** The CSS stack of each editor font; every named face is bundled with Proctor. */
export const editorFontStacks: Readonly<Record<EditorFontFamily, string>> = Object.freeze({
	'ibm-plex-mono': `"IBM Plex Mono", ${systemMono}`,
	'jetbrains-mono': `"JetBrains Mono", ${systemMono}`,
	'fira-code': `"Fira Code", ${systemMono}`,
	'cascadia-code': `"Cascadia Code", ${systemMono}`,
	'source-code-pro': `"Source Code Pro", ${systemMono}`,
	'atkinson-hyperlegible-mono': `"Atkinson Hyperlegible Mono", ${systemMono}`,
	'comic-mono': `"Comic Mono", ${systemMono}`
});
