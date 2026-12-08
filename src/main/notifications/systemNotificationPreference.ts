/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

/**
 * Whether this computer shows system notifications. It belongs to the computer, not the account,
 * so it is never saved to the server and holds no account data.
 */
export const ISystemNotificationPreference =
	createDecorator<ISystemNotificationPreference>('systemNotificationPreference');

export interface ISystemNotificationPreference {
	readonly _serviceBrand: undefined;

	isEnabled(): boolean;
	setEnabled(enabled: boolean): void;
}

/**
 * A tiny JSON file under the application's user data directory, read once when the application
 * starts. Missing or unreadable means on. Writes are queued and never block a window.
 */
export class FileSystemNotificationPreference implements ISystemNotificationPreference {
	declare readonly _serviceBrand: undefined;

	private writing: Promise<void> = Promise.resolve();

	private constructor(
		private readonly path: string,
		private enabled: boolean
	) { }

	static async open(path: string): Promise<FileSystemNotificationPreference> {
		let enabled = true;

		try {
			const value: unknown = JSON.parse(await readFile(path, 'utf8'));

			if (typeof value === 'object' && value !== null && 'enabled' in value && value.enabled === false) {
				enabled = false;
			}
		} catch {
			// A missing or damaged file keeps the default.
		}

		return new FileSystemNotificationPreference(path, enabled);
	}

	isEnabled(): boolean {
		return this.enabled;
	}

	setEnabled(enabled: boolean): void {
		if (this.enabled === enabled) { return; }

		this.enabled = enabled;
		this.writing = this.writing.then(() => this.persist(enabled));
	}

	/** Resolves once every queued write has finished. */
	flush(): Promise<void> {
		return this.writing;
	}

	private async persist(enabled: boolean): Promise<void> {
		try {
			await mkdir(dirname(this.path), { recursive: true });
			const temporary = `${this.path}.tmp`;
			await writeFile(temporary, JSON.stringify({ enabled }) + '\n', { mode: 0o600 });
			await rename(temporary, this.path);
		} catch {
			// The choice still holds until Proctor quits; the next change writes it again.
		}
	}
}
