/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * The backdrop a window draws behind its page: `vibrancy` is the macOS
 * material, `mica` the Windows 11 one, and `none` an opaque window in the
 * theme's own color.
 */
export type WindowBackgroundMaterial = 'none' | 'vibrancy' | 'mica';

export function isWindowBackgroundMaterial(value: unknown): value is WindowBackgroundMaterial {
	return value === 'none' || value === 'vibrancy' || value === 'mica';
}

/** The system settings that turn a material off. */
export interface WindowMaterialPreferences {
	readonly reducedTransparency: boolean;
	readonly highContrast: boolean;
}

/** Darwin 18 is macOS 10.14, the first release with the `sidebar` vibrancy. */
const FIRST_VIBRANCY_DARWIN = 18;
/** Windows 11 22H2, the first build where Electron's Mica applies. */
const FIRST_MICA_BUILD = 22621;

/**
 * The best material this system supports. Reduce Transparency and Increase
 * Contrast always win: the window is then opaque, as the person asked.
 */
export function resolveWindowMaterial(
	platform: string,
	osRelease: string,
	preferences: WindowMaterialPreferences
): WindowBackgroundMaterial {
	if (preferences.reducedTransparency || preferences.highContrast) {
		return 'none';
	}

	return supportedWindowMaterial(platform, osRelease);
}

/** The material the system could show, ignoring the person's current settings. */
export function supportedWindowMaterial(
	platform: string,
	osRelease: string
): WindowBackgroundMaterial {
	const version = /^(\d+)\.(\d+)\.(\d+)/.exec(osRelease);

	if (version === null) {
		return 'none';
	}

	const major = Number(version[1]);
	const build = Number(version[3]);

	if (platform === 'darwin' && major >= FIRST_VIBRANCY_DARWIN) {
		return 'vibrancy';
	}

	if (platform === 'win32' && major >= 10 && build >= FIRST_MICA_BUILD) {
		return 'mica';
	}

	return 'none';
}
