/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createCapabilityObserver } from './capabilityObservationPreload.js';
import {
	EXAM_ACTIVITY_CHANNEL,
	validateExamActivityIntent,
	validateExamActivityResponse
} from '../shared/examActivity/examActivityProtocol.js';
import {
	ACCOUNT_CHANNEL,
	validateAccountIntent,
	validateAccountResponse
} from '../shared/account/accountProtocol.js';
import {
	ADMINISTRATION_CHANNEL,
	validateAdministrationIntent,
	validateAdministrationResponse
} from '../shared/administration/administrationProtocol.js';
import { contextBridge, ipcRenderer } from 'electron';
import { createStoragePreloadClient } from './storagePreload.js';
import { LOG_CHANNEL, validateLogEntry } from '../shared/log/logEntry.js';
import {
	AUTHENTICATED_SETTINGS_CHANNELS,
	WINDOW_CHANNELS
} from '../shared/windows/windowChannels.js';
import {
	validateWindowDescriptor,
	type AuthenticatedWindowDescriptor
} from '../shared/windows/windowProtocol.js';
import {
	validateUserSettingsCommitIntent,
	validateUserSettingsCommitResponse,
	validateUserSettingsPreviewIntent,
	validateUserSettingsProjection
} from '../shared/settings/settingsRendererProtocol.js';
import {
	SYSTEM_NOTIFICATIONS_CHANNEL,
	validateSystemNotificationsEnabled,
	validateSystemNotificationsIntent
} from '../shared/notifications/systemNotifications.js';
import { createWindowChromePreloadClient } from './windowChromePreload.js';
import { createSettingsNativePreloadClient } from './settingsNativePreload.js';

contextBridge.exposeInMainWorld(
	'proctorAuthenticated',
	Object.freeze({
		settingsNative: createSettingsNativePreloadClient(),
		bootstrap: async (): Promise<AuthenticatedWindowDescriptor> => {
			const descriptor = validateWindowDescriptor(
				await ipcRenderer.invoke(WINDOW_CHANNELS.authenticated.bootstrap)
			);

			if (descriptor.kind !== 'authenticated') { throw new TypeError('Authenticated bootstrap returned the wrong window kind'); }

			return descriptor;
		},
		windowChrome: createWindowChromePreloadClient('authenticated'),
		signOut: (): Promise<void> =>
			ipcRenderer.invoke(WINDOW_CHANNELS.authenticated.intent, {
				kind: 'authenticated.signOut'
			}),
		joinAttempt: (attemptId: string): Promise<void> =>
			ipcRenderer.invoke(WINDOW_CHANNELS.authenticated.intent, {
				kind: 'authenticated.joinAttempt',
				attemptId
			}),
		close: (): Promise<void> =>
			ipcRenderer.invoke(WINDOW_CHANNELS.authenticated.intent, {
				kind: 'authenticated.close'
			}),
		examActivity: Object.freeze({
			observe: createCapabilityObserver(
				`${EXAM_ACTIVITY_CHANNEL}:observe`,
				validateExamActivityIntent,
				validateExamActivityResponse,
				{ kind: 'error', reason: 'unavailable' }
			),
			request: async (intent: unknown) =>
				validateExamActivityResponse(
					await ipcRenderer.invoke(
						EXAM_ACTIVITY_CHANNEL,
						validateExamActivityIntent(intent)
					)
				)
		}),
		account: Object.freeze({
			observe: createCapabilityObserver(
				`${ACCOUNT_CHANNEL}:observe`,
				validateAccountIntent,
				validateAccountResponse,
				{ kind: 'error', reason: 'unavailable' }
			),
			request: async (intent: unknown) =>
				validateAccountResponse(
					await ipcRenderer.invoke(ACCOUNT_CHANNEL, validateAccountIntent(intent))
				)
		}),
		administration: Object.freeze({
			observe: createCapabilityObserver(
				`${ADMINISTRATION_CHANNEL}:observe`,
				validateAdministrationIntent,
				validateAdministrationResponse,
				{ kind: 'error', reason: 'unavailable' }
			),
			request: async (intent: unknown) =>
				validateAdministrationResponse(
					await ipcRenderer.invoke(
						ADMINISTRATION_CHANNEL,
						validateAdministrationIntent(intent)
					)
				)
		}),
		storage: createStoragePreloadClient('authenticated'),
		systemNotifications: Object.freeze({
			isEnabled: async () =>
				validateSystemNotificationsEnabled(
					await ipcRenderer.invoke(
						SYSTEM_NOTIFICATIONS_CHANNEL,
						validateSystemNotificationsIntent({ kind: 'read' })
					)
				),
			setEnabled: async (enabled: unknown) => {
				const result: unknown = await ipcRenderer.invoke(
					SYSTEM_NOTIFICATIONS_CHANNEL,
					validateSystemNotificationsIntent({ kind: 'set', enabled })
				);

				if (result !== undefined) { throw new TypeError('Unexpected system notifications response'); }
			}
		}),
		// Fire and forget: a log entry never waits, and a refused one is dropped.
		log: (level: unknown, area: unknown, message: unknown) => {
			void ipcRenderer
				.invoke(LOG_CHANNEL, validateLogEntry({ level, area, message }))
				.catch(() => undefined);
		},
		settings: Object.freeze({
			projection: async () =>
				validateUserSettingsProjection(
					await ipcRenderer.invoke(AUTHENTICATED_SETTINGS_CHANNELS.projection)
				),
			preview: async (intent: unknown) => {
				await ipcRenderer.invoke(
					AUTHENTICATED_SETTINGS_CHANNELS.preview,
					validateUserSettingsPreviewIntent(intent)
				);
			},
			cancelPreview: async () => {
				await ipcRenderer.invoke(AUTHENTICATED_SETTINGS_CHANNELS.cancelPreview);
			},
			commit: async (intent: unknown) =>
				validateUserSettingsCommitResponse(
					await ipcRenderer.invoke(
						AUTHENTICATED_SETTINGS_CHANNELS.commit,
						validateUserSettingsCommitIntent(intent)
					)
				),
			onDidChange: (
				listener: (projection: ReturnType<typeof validateUserSettingsProjection>) => void
			): (() => void) => {
				const receive = (_event: unknown, value: unknown): void =>
					listener(validateUserSettingsProjection(value));
				ipcRenderer.on(AUTHENTICATED_SETTINGS_CHANNELS.changed, receive);

				return () =>
					ipcRenderer.removeListener(AUTHENTICATED_SETTINGS_CHANNELS.changed, receive);
			}
		})
	})
);
