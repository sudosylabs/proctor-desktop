/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { randomBytes } from 'node:crypto';
import { rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, dialog, shell, type BrowserWindow } from 'electron';
import type { AdministrationFileHost } from './administrationService.js';

const formatNames: Readonly<Record<'csv' | 'jsonl', string>> = {
	csv: 'CSV',
	jsonl: 'JSON Lines'
};

/**
 * Saves Administration files for one window: its own save dialog, in Downloads by default, and a
 * write that never leaves half a file where the person chose.
 */
export function createElectronAdministrationFileHost(
	window: BrowserWindow
): AdministrationFileHost {
	let lastSaved: string | undefined;
	return {
		async chooseSavePath(fileName, extension) {
			if (window.isDestroyed()) return undefined;
			const result = await dialog.showSaveDialog(window, {
				defaultPath: join(app.getPath('downloads'), fileName),
				filters: [{ name: formatNames[extension], extensions: [extension] }],
				properties: ['createDirectory', 'showOverwriteConfirmation']
			});
			return result.canceled || !result.filePath ? undefined : result.filePath;
		},
		async writeFile(path, bytes) {
			// Written beside the target first, so a failure leaves the chosen file as it was.
			const partial = `${path}.${randomBytes(6).toString('hex')}.partial`;
			try {
				await writeFile(partial, bytes, { mode: 0o600, flag: 'wx' });
				await rename(partial, path);
			} catch (error) {
				await rm(partial, { force: true });
				throw error;
			}
			lastSaved = path;
		},
		revealLastSaved() {
			if (lastSaved === undefined || window.isDestroyed()) return false;
			shell.showItemInFolder(lastSaved);
			return true;
		}
	};
}
