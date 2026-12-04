/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isWindowBackgroundMaterial, type WindowBackgroundMaterial } from './windowMaterial.js';
import type { ProductWindowKind } from './windowProtocol.js';

export const DEFAULT_PRODUCT_TITLEBAR_HEIGHT = 35;
export const MACOS_PRODUCT_TITLEBAR_HEIGHT = 28;
export const MACOS_TAHOE_PRODUCT_TITLEBAR_HEIGHT = 32;
/** LaunchWindow's title bar on macOS, from the accepted LaunchWindow design. */
export const LAUNCH_MACOS_TITLEBAR_HEIGHT = 36;
/** LaunchWindow's title bar on Windows and Linux, from the accepted LaunchWindow design. */
export const LAUNCH_TITLEBAR_HEIGHT = 32;
/**
 * AuthenticatedWindow's top region on macOS: the area rail's top holds the traffic
 * lights, centred across it and a little above its middle, and the content top bar is the same height.
 */
export const AUTHENTICATED_MACOS_TITLEBAR_HEIGHT = 52;
/** AuthenticatedWindow's title bar strip above the frame on Windows and Linux. */
export const AUTHENTICATED_TITLEBAR_HEIGHT = 32;
export const MACOS_TRAFFIC_LIGHT_INSET = 70;
export const PRODUCT_WINDOW_TITLE = 'Proctor';

export type ProductWindowChromeMode = 'nativeOverlay' | 'nativeTrafficLights';
export type ProductWindowChromePlatform = 'darwin' | 'linux' | 'win32';
export type ProductWindowControlsLocation = 'left' | 'right';
export type ProductWindowChromeTheme = 'light' | 'dark' | 'highContrastLight' | 'highContrastDark';

export interface ProductWindowChromeConfiguration {
	readonly platform: ProductWindowChromePlatform;
	readonly mode: ProductWindowChromeMode;
	readonly controlsLocation: ProductWindowControlsLocation;
	readonly titlebarHeight: number;
	readonly fullscreen: boolean;
	/** The backdrop behind the page; the page is transparent wherever it should show through. */
	readonly material: WindowBackgroundMaterial;
}

export interface ProductWindowChromeColors {
	readonly background: string;
	readonly foreground: string;
}

export interface ProductWindowChromeUpdate {
	readonly colors?: ProductWindowChromeColors;
	readonly theme: ProductWindowChromeTheme;
	readonly titlebarHeight: number;
	readonly dimmed: boolean;
}

export interface ProductWindowChromeClient {
	configuration(): Promise<ProductWindowChromeConfiguration>;
	onDidChangeFullscreen(listener: (fullscreen: boolean) => unknown): { dispose(): void };
	onDidChangeMaterial(listener: (material: WindowBackgroundMaterial) => unknown): {
		dispose(): void;
	};
	zoomFactor(): number;
	update(value: ProductWindowChromeUpdate): Promise<void>;
	/**
	 * Sets the window's native scheme and answers with the scheme it now shows. Only once nothing
	 * pins the scheme can the answer be the system's own.
	 */
	setColorScheme(scheme: ProductWindowColorScheme): Promise<ProductWindowResolvedColorScheme>;
}

export type ChromeCapableProductWindowKind = Exclude<ProductWindowKind, 'candidate'>;

export function validateProductWindowChromeConfiguration(
	value: unknown
): ProductWindowChromeConfiguration {
	if (
		!isRecord(value) ||
		!isProductWindowChromePlatform(value.platform) ||
		!isProductWindowChromeMode(value.mode) ||
		!isControlsLocation(value.controlsLocation) ||
		!isConfigurationTitlebarHeight(value.titlebarHeight) ||
		typeof value.fullscreen !== 'boolean' ||
		!isWindowBackgroundMaterial(value.material) ||
		Object.keys(value).length !== 6
	) { throw new TypeError('Invalid product window chrome configuration'); }

	return Object.freeze({
		platform: value.platform,
		mode: value.mode,
		controlsLocation: value.controlsLocation,
		titlebarHeight: value.titlebarHeight,
		fullscreen: value.fullscreen,
		material: value.material
	});
}

export function validateProductWindowChromeUpdate(value: unknown): ProductWindowChromeUpdate {
	if (
		!isRecord(value) ||
		!isThemeId(value.theme) ||
		!isPhysicalTitlebarHeight(value.titlebarHeight) ||
		typeof value.dimmed !== 'boolean' ||
		Object.keys(value).length !== (value.colors === undefined ? 3 : 4) ||
		(value.colors !== undefined && !validChromeColors(value.colors))
	) { throw new TypeError('Invalid product window chrome update'); }

	return Object.freeze({
		theme: value.theme,
		...(value.colors === undefined
			? {}
			: { colors: Object.freeze({ ...(value.colors as ProductWindowChromeColors) }) }),
		titlebarHeight: value.titlebarHeight,
		dimmed: value.dimmed
	});
}

/** The scheme a window asks for: one it pins, or the system's. */
export type ProductWindowColorScheme = 'light' | 'dark' | 'system';
/** The scheme a window shows once its request is applied. */
export type ProductWindowResolvedColorScheme = 'light' | 'dark';

export function validateProductWindowColorScheme(value: unknown): ProductWindowColorScheme {
	if (value !== 'light' && value !== 'dark' && value !== 'system') { throw new TypeError('Invalid product window color scheme'); }

	return value;
}

export function validateProductWindowResolvedColorScheme(
	value: unknown
): ProductWindowResolvedColorScheme {
	if (value !== 'light' && value !== 'dark') { throw new TypeError('Invalid resolved product window color scheme'); }

	return value;
}

export function validateProductWindowChromeZoomFactor(value: unknown): number {
	if (typeof value !== 'number' || !Number.isFinite(value) || value < 0.25 || value > 5) { throw new RangeError('Invalid product window chrome zoom factor'); }

	return value;
}

function isProductWindowChromePlatform(value: unknown): value is ProductWindowChromePlatform {
	return value === 'darwin' || value === 'linux' || value === 'win32';
}

function isProductWindowChromeMode(value: unknown): value is ProductWindowChromeMode {
	return value === 'nativeOverlay' || value === 'nativeTrafficLights';
}

function isControlsLocation(value: unknown): value is ProductWindowControlsLocation {
	return value === 'left' || value === 'right';
}

function isConfigurationTitlebarHeight(value: unknown): value is number {
	return Number.isSafeInteger(value) && Number(value) >= 24 && Number(value) <= 256;
}

function isPhysicalTitlebarHeight(value: unknown): value is number {
	return Number.isSafeInteger(value) && Number(value) >= 16 && Number(value) <= 512;
}

function isThemeId(value: unknown): value is ProductWindowChromeTheme {
	return (
		value === 'light' ||
		value === 'dark' ||
		value === 'highContrastLight' ||
		value === 'highContrastDark'
	);
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validChromeColors(value: unknown): value is ProductWindowChromeColors {
	return (
		isRecord(value) &&
		Object.keys(value).length === 2 &&
		[value.background, value.foreground].every(
			(color) => typeof color === 'string' && /^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(color)
		)
	);
}
