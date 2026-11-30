/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { contextBridge, ipcRenderer } from 'electron';
import { WINDOW_CHANNELS, LAUNCH_IDENTITY_CHANNELS } from '../shared/windows/windowChannels.js';
import {
	validateWindowDescriptor,
	type LaunchWindowDescriptor
} from '../shared/windows/windowProtocol.js';
import {
	validateLaunchIdentityIntent,
	validateLaunchIdentityProjection,
	type LaunchIdentityClient
} from '../shared/identity/launchIdentity.js';
import { LOG_CHANNEL, validateLogEntry } from '../shared/log/logEntry.js';
import { createWindowChromePreloadClient } from './windowChromePreload.js';

const identity: LaunchIdentityClient = Object.freeze({
	projection: async () =>
		validateLaunchIdentityProjection(
			await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.projection)
		),
	onDidChange: (listener: Parameters<LaunchIdentityClient['onDidChange']>[0]) => {
		const receive = (_event: unknown, value: unknown): void =>
			listener(validateLaunchIdentityProjection(value));
		ipcRenderer.on(LAUNCH_IDENTITY_CHANNELS.changed, receive);

		return Object.freeze({
			dispose: () => {
				ipcRenderer.removeListener(LAUNCH_IDENTITY_CHANNELS.changed, receive);
			}
		});
	},
	selectServer: async (address: string) => {
		await ipcRenderer.invoke(
			LAUNCH_IDENTITY_CHANNELS.intent,
			validateLaunchIdentityIntent({ kind: 'selectServer', address })
		);
	},
	retry: async () => {
		await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.intent, { kind: 'retry' });
	},
	changeServer: async () => {
		await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.intent, { kind: 'changeServer' });
	},
	signIn: async () => {
		await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.intent, { kind: 'signIn' });
	},
	cancel: async () => {
		await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.intent, { kind: 'cancel' });
	},
	reopenBrowser: async () => {
		await ipcRenderer.invoke(LAUNCH_IDENTITY_CHANNELS.intent, { kind: 'reopenBrowser' });
	}
});

contextBridge.exposeInMainWorld(
	'proctorLaunch',
	Object.freeze({
		bootstrap: async (): Promise<LaunchWindowDescriptor> => {
			const descriptor = validateWindowDescriptor(
				await ipcRenderer.invoke(WINDOW_CHANNELS.launch.bootstrap)
			);

			if (descriptor.kind !== 'launch') { throw new TypeError('Launch bootstrap returned the wrong window kind'); }

			return descriptor;
		},
		windowChrome: createWindowChromePreloadClient('launch'),
		identity,
		// Fire and forget: a log entry never waits, and a refused one is dropped.
		log: (level: unknown, area: unknown, message: unknown) => {
			void ipcRenderer
				.invoke(LOG_CHANNEL, validateLogEntry({ level, area, message }))
				.catch(() => undefined);
		},
		exit: (): Promise<void> =>
			ipcRenderer.invoke(WINDOW_CHANNELS.launch.intent, { kind: 'launch.exit' })
	})
);
