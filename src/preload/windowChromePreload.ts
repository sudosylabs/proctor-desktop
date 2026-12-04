/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ipcRenderer, webFrame } from 'electron';
import {
	type ChromeCapableProductWindowKind,
	type ProductWindowChromeClient,
	type ProductWindowChromeUpdate,
	type ProductWindowColorScheme,
	validateProductWindowChromeConfiguration,
	validateProductWindowChromeUpdate,
	validateProductWindowColorScheme,
	validateProductWindowResolvedColorScheme,
	validateProductWindowChromeZoomFactor
} from '../shared/windows/windowChrome.js';
import { WINDOW_CHROME_CHANNELS } from '../shared/windows/windowChannels.js';
import { isWindowBackgroundMaterial } from '../shared/windows/windowMaterial.js';

export function createWindowChromePreloadClient(
	kind: ChromeCapableProductWindowKind
): ProductWindowChromeClient {
	const channels = WINDOW_CHROME_CHANNELS[kind];

	return Object.freeze({
		configuration: async () =>
			validateProductWindowChromeConfiguration(
				await ipcRenderer.invoke(channels.configuration)
			),
		onDidChangeFullscreen: (
			listener: Parameters<ProductWindowChromeClient['onDidChangeFullscreen']>[0]
		) => {
			const receive = (_event: unknown, value: unknown): void => {
				if (typeof value !== 'boolean') { return; }
				listener(value);
			};

			ipcRenderer.on(channels.fullscreenChanged, receive);

			return Object.freeze({
				dispose: () => ipcRenderer.removeListener(channels.fullscreenChanged, receive)
			});
		},
		onDidChangeMaterial: (
			listener: Parameters<ProductWindowChromeClient['onDidChangeMaterial']>[0]
		) => {
			const receive = (_event: unknown, value: unknown): void => {
				if (!isWindowBackgroundMaterial(value)) { return; }
				listener(value);
			};

			ipcRenderer.on(channels.materialChanged, receive);

			return Object.freeze({
				dispose: () => ipcRenderer.removeListener(channels.materialChanged, receive)
			});
		},
		zoomFactor: () => validateProductWindowChromeZoomFactor(webFrame.getZoomFactor()),
		setColorScheme: async (scheme: ProductWindowColorScheme) =>
			validateProductWindowResolvedColorScheme(
				await ipcRenderer.invoke(
					channels.colorScheme,
					validateProductWindowColorScheme(scheme)
				)
			),
		update: async (value: ProductWindowChromeUpdate) => {
			const update = validateProductWindowChromeUpdate(value);
			await ipcRenderer.invoke(
				channels.update,
				validateProductWindowChromeUpdate({
					...update,
					titlebarHeight: Math.round(update.titlebarHeight * webFrame.getZoomFactor())
				})
			);
		}
	});
}
