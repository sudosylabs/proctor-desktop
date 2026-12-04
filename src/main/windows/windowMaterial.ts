/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter } from '../../vs/base/common/event.js';
import { Disposable, toDisposable } from '../../vs/base/common/lifecycle.js';
import {
	resolveWindowMaterial,
	supportedWindowMaterial,
	type WindowBackgroundMaterial,
	type WindowMaterialPreferences
} from '../../shared/windows/windowMaterial.js';

/** The part of Electron's `BrowserWindow` a material changes. */
export interface MaterialWindow {
	isDestroyed(): boolean;
	setVibrancy(type: 'sidebar' | null): void;
	setBackgroundMaterial(material: 'mica' | 'none'): void;
	setBackgroundColor(color: string): void;
}

/** The theme and accessibility settings a material follows: Electron's `nativeTheme`. */
export interface MaterialTheme {
	readonly shouldUseDarkColors: boolean;
	readonly prefersReducedTransparency: boolean;
	readonly shouldUseHighContrastColors: boolean;
	on(event: 'updated', listener: () => void): unknown;
	off(event: 'updated', listener: () => void): unknown;
}

export interface WindowMaterialOptions {
	readonly platform: string;
	readonly osRelease: string;
	readonly theme: MaterialTheme;
	/** The opaque window color for each scheme, used whenever no material shows. */
	readonly background: (dark: boolean) => string;
}

/** The window options a material needs at creation, before the owner can change it. */
export function windowMaterialCreationOptions(
	platform: string,
	osRelease: string,
	preferences: WindowMaterialPreferences,
	background: string
): {
	readonly backgroundColor: string;
	readonly vibrancy?: 'sidebar';
	readonly backgroundMaterial?: 'mica';
} {
	const material = resolveWindowMaterial(platform, osRelease, preferences);

	return {
		backgroundColor: material === 'none' ? background : '#00000000',
		...(material === 'vibrancy' ? { vibrancy: 'sidebar' as const } : {}),
		...(material === 'mica' ? { backgroundMaterial: 'mica' as const } : {})
	};
}

/**
 * Owns one window's native backdrop. On macOS that is the system's vibrancy;
 * on Windows 11 it is Mica; otherwise, or with Reduce Transparency or
 * Increase Contrast on, the window is opaque. It follows those settings while
 * the window lives.
 */
export class WindowMaterial extends Disposable {
	private readonly changeEmitter = this._register(new Emitter<WindowBackgroundMaterial>());
	readonly onDidChange = this.changeEmitter.event;

	private current: WindowBackgroundMaterial = 'none';
	/** What was last set on the window, so a scheme change alone doesn't rebuild the backdrop. */
	private applied: { readonly material: WindowBackgroundMaterial; readonly background: string } | undefined;

	constructor(
		private readonly window: MaterialWindow,
		private readonly options: WindowMaterialOptions
	) {
		super();
		this.update();

		const onUpdated = (): void => {
			this.update();
		};

		options.theme.on('updated', onUpdated);
		this._register(toDisposable(() => options.theme.off('updated', onUpdated)));
	}

	get material(): WindowBackgroundMaterial {
		return this.current;
	}

	private update(): void {
		if (this.window.isDestroyed()) {
			return;
		}

		const { platform, osRelease, theme } = this.options;
		const dark = theme.shouldUseDarkColors;
		let material = resolveWindowMaterial(platform, osRelease, {
			reducedTransparency: theme.prefersReducedTransparency,
			highContrast: theme.shouldUseHighContrastColors
		});

		const background = material === 'none' ? this.options.background(dark) : '#00000000';

		try {
			if (this.applied?.material !== material) {
				if (platform === 'darwin') {
					this.window.setVibrancy(material === 'vibrancy' ? 'sidebar' : null);
				} else if (supportedWindowMaterial(platform, osRelease) === 'mica') {
					this.window.setBackgroundMaterial(material === 'mica' ? 'mica' : 'none');
				}
			}

			if (this.applied?.background !== background) { this.window.setBackgroundColor(background); }
			this.applied = { material, background };
		} catch {
			// A supported system can still refuse composition; the window stays opaque.
			material = 'none';
			this.window.setBackgroundColor(this.options.background(dark));
			this.applied = undefined;
		}

		if (material !== this.current) {
			this.current = material;
			this.changeEmitter.fire(material);
		}
	}
}
