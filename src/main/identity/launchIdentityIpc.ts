/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, IpcMainInvokeEvent, WebContents } from 'electron/main';
import { LAUNCH_IDENTITY_CHANNELS } from '../../shared/windows/windowChannels.js';
import { IDesktopIdentityService } from './desktopIdentity.js';

export class LaunchIdentityIpcBridge {
	private readonly handled: string[] = [];
	private subscription: { dispose(): void } | undefined;
	private disposed = false;
	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		private readonly contents: WebContents,
		@IDesktopIdentityService coordinator: IDesktopIdentityService
	) {
		try {
			ipc.handle(LAUNCH_IDENTITY_CHANNELS.projection, (event, ...args: unknown[]) => {
				this.assertSender(event);
				if (args.length !== 0) { throw new TypeError('Projection accepts no arguments'); }

				return coordinator.projection();
			});
			this.handled.push(LAUNCH_IDENTITY_CHANNELS.projection);
			ipc.handle(LAUNCH_IDENTITY_CHANNELS.intent, (event, ...args: unknown[]) => {
				this.assertSender(event);
				if (args.length !== 1) { throw new TypeError('Expected one LaunchWindow intent'); }

				return coordinator.handleIntent(args[0]);
			});
			this.handled.push(LAUNCH_IDENTITY_CHANNELS.intent);
			this.subscription = coordinator.onDidChange((projection) => {
				if (!this.disposed && !contents.isDestroyed()) { contents.send(LAUNCH_IDENTITY_CHANNELS.changed, projection); }
			});
		} catch (error) {
			try {
				this.dispose();
			} catch (cleanup) {
				throw new AggregateError([error, cleanup], 'Launch identity registration failed');
			}

			throw error;
		}
	}

	private assertSender(event: IpcMainInvokeEvent): void {
		if (
			this.disposed ||
			this.contents.isDestroyed() ||
			event.sender.id !== this.contents.id ||
			event.senderFrame !== this.contents.mainFrame
		) {
			throw new Error('Launch identity sender is not the bound main frame');
		}
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		const errors: unknown[] = [];

		try {
			this.subscription?.dispose();
		} catch (error) {
			errors.push(error);
		}

		for (const channel of this.handled.reverse()) {
			try {
				this.ipc.removeHandler(channel);
			} catch (error) {
				errors.push(error);
			}
		}

		if (errors.length) { throw new AggregateError(errors, 'Launch identity disposal failed'); }
	}
}
