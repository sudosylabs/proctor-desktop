/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, WebContents } from 'electron/main';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type {
	IUserSettingsSessionService,
	SettingsSessionBinding
} from '../../shared/settings/userSettingsSession.js';
import { UserSettingsCoordinator } from './userSettingsCoordinator.js';
import { UserSettingsIpcBridge } from './userSettingsIpc.js';
import { onUnexpectedError } from '../../vs/base/common/errors.js';

/** One authenticated window owns its source, drafts and IPC. The next window refetches authority. */
export function bindWindowUserSettings(
	ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
	contents: WebContents,
	binding: SettingsSessionBinding,
	service: IUserSettingsSessionService
): { dispose(): void } {
	let disposed = false;
	let changes: IDisposable | undefined;
	const ready = (async () => {
		// No snapshot means the window starts with settings unavailable, which it shows.
		const snapshot = await service.readSettings(binding).catch(() => undefined);
		const coordinator = await UserSettingsCoordinator.create({
			binding,
			context: { window: 'authenticated' },
			authority: {
				read: (owner) => service.readSettings(owner),
				commit: (owner, request) => service.commitSettings(owner, request)
			},
			// No unprotected disk cache. Acknowledged source lives only in this bound coordinator.
			cache: {
				async load() {
					return undefined;
				},
				async store() { }
			},
			...(snapshot ? { acknowledged: snapshot.acknowledged } : {}),
			writable: snapshot?.writable ?? false
		});

		if (disposed) {
			await coordinator.dispose();

			return coordinator;
		}

		// Settings changed on another computer or in another Session reach this window live.
		changes = service.onDidChangeSettings(binding, (revision) => {
			void coordinator.reconcile(revision).catch(onUnexpectedError);
		});

		return coordinator;
	})();
	let bridge: UserSettingsIpcBridge;

	try {
		bridge = new UserSettingsIpcBridge(ipc, contents, ready);
	} catch (error) {
		disposed = true;
		void ready.then((c) => c.dispose()).catch(onUnexpectedError);
		throw error;
	}

	return {
		dispose() {
			if (disposed) { return; }
			disposed = true;
			changes?.dispose();

			try {
				bridge.dispose();
			} finally {
				void ready.then((c) => c.dispose()).catch(onUnexpectedError);
			}
		}
	};
}
