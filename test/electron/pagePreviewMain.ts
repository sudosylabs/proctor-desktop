/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { app, BrowserWindow } from 'electron';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/*
 * Renders AuthenticatedWindow pages offscreen, at the size the design boards draw the window,
 * and saves each as a PNG. Arguments: an output folder, then shots as `name=page,theme`.
 */
const [outputFolder = '.', ...shots] = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
app.setName('Proctor page preview');
void app
	.whenReady()
	.then(async () => {
		for (const shot of shots) {
			const [name, spec = ''] = shot.split('=');
			const window = new BrowserWindow({
				// A narrower window shows how the sidebar behaves below its docking width.
				width: Number(process.env.PROCTOR_PREVIEW_WIDTH) || 1392,
				// A taller window shows what lies below the fold, for checking a whole page.
				height: Number(process.env.PROCTOR_PREVIEW_HEIGHT) || 852,
				show: false,
				webPreferences: {
					offscreen: true,
					sandbox: true,
					contextIsolation: true,
					nodeIntegration: false
				}
			});
			window.webContents.setFrameRate(30);
			window.webContents.on('console-message', (event) => {
				if (event.level === 'error') { console.error(`[${name}] ${event.message}`); }
			});
			await window.loadFile(join(import.meta.dirname, 'index.html'), {
				query: { shot: spec }
			});

			// The page reports when its data has arrived and it has settled.
			for (let i = 0; i < 100; i++) {
				const ready = await window.webContents.executeJavaScript(
					'document.documentElement.dataset.previewReady === "true"'
				);
				if (ready) { break; }
				await new Promise((resolve) => setTimeout(resolve, 100));
			}

			await new Promise((resolve) => setTimeout(resolve, 600));
			const image = await window.webContents.capturePage();
			writeFileSync(join(outputFolder, `${name}.png`), image.toPNG());
			window.destroy();
		}

		app.quit();
	})
	.catch((error) => {
		console.error(error);
		app.exit(1);
	});
