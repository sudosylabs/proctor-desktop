/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ColorScheme } from '../../vs/platform/theme/common/theme.js';
export const DEFAULT_THEME = 'GitHub Dark Default';
export const BUNDLED_THEMES = [
	{ name: 'Proctor Light', path: 'proctor/light.json', scheme: ColorScheme.LIGHT },
	{ name: 'Proctor Dark', path: 'proctor/dark.json', scheme: ColorScheme.DARK },
	{
		name: 'Proctor High Contrast Light',
		path: 'proctor/hc-light.json',
		scheme: ColorScheme.HIGH_CONTRAST_LIGHT
	},
	{
		name: 'Proctor High Contrast Dark',
		path: 'proctor/hc-dark.json',
		scheme: ColorScheme.HIGH_CONTRAST_DARK
	},
	{ name: 'GitHub Light Default', path: 'github/light-default.json', scheme: ColorScheme.LIGHT },
	{
		name: 'GitHub Light High Contrast',
		path: 'github/light-high-contrast.json',
		scheme: ColorScheme.HIGH_CONTRAST_LIGHT
	},
	{
		name: 'GitHub Light Colorblind (Beta)',
		path: 'github/light-colorblind.json',
		scheme: ColorScheme.LIGHT
	},
	{ name: 'GitHub Dark Default', path: 'github/dark-default.json', scheme: ColorScheme.DARK },
	{
		name: 'GitHub Dark High Contrast',
		path: 'github/dark-high-contrast.json',
		scheme: ColorScheme.HIGH_CONTRAST_DARK
	},
	{
		name: 'GitHub Dark Colorblind (Beta)',
		path: 'github/dark-colorblind.json',
		scheme: ColorScheme.DARK
	},
	{ name: 'GitHub Dark Dimmed', path: 'github/dark-dimmed.json', scheme: ColorScheme.DARK },
	{ name: 'GitHub Light', path: 'github/light.json', scheme: ColorScheme.LIGHT },
	{ name: 'GitHub Dark', path: 'github/dark.json', scheme: ColorScheme.DARK }
] as const;
export type BundledThemeName = (typeof BUNDLED_THEMES)[number]['name'];
export const SCHEME_THEME_NAMES = {
	dark: DEFAULT_THEME,
	light: 'GitHub Light Default',
	highContrastDark: 'GitHub Dark High Contrast',
	highContrastLight: 'GitHub Light High Contrast',
	hcDark: 'GitHub Dark High Contrast',
	hcLight: 'GitHub Light High Contrast'
} as const;
/** Proctor's own palette, which windows that follow the system scheme use. */
export const PROCTOR_SCHEME_THEME_NAMES = {
	light: 'Proctor Light',
	dark: 'Proctor Dark',
	highContrastLight: 'Proctor High Contrast Light',
	highContrastDark: 'Proctor High Contrast Dark'
} as const;
