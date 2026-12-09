/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

// First, so its stylesheet declares the cascade layer order before any other.
import '../workbench/documentLayout.js';
import type { AccountClient } from '../../shared/account/accountProtocol.js';
import type { AdministrationClient } from '../../shared/administration/administrationProtocol.js';
import type { ExamActivityClient } from '../../shared/examActivity/examActivityProtocol.js';
import type { SettingsNativeClient } from '../../shared/settings/settingsNativeHost.js';
import type { ProductWindowChromeClient } from '../../shared/windows/windowChrome.js';
import type { AuthenticatedWindowDescriptor } from '../../shared/windows/windowProtocol.js';
import { authenticatedComposition } from './authenticatedManifest.js';
import { bootstrapWorkbench } from '../workbench/bootstrap.js';
import { accountContribution } from './account/account.contribution.js';
import { administrationContribution } from './administration/administration.contribution.js';
import { authenticatedFrameContribution } from './authenticated.contribution.js';
import { examActivityContribution } from './examActivity/examActivity.contribution.js';
import { settingsContribution } from './settings/settings.contribution.js';
import type { StorageClient } from '../../shared/storage/storageProtocol.js';
import type { SystemNotificationsClient } from '../../shared/notifications/systemNotifications.js';
import type { SettingsRendererClient } from '../../shared/settings/settingsRendererClient.js';
import { commonWorkbenchContributions } from '../workbench/workbench.common.main.js';
import { authenticatedWindowServices } from './authenticatedServices.js';
import type { LogForwarder } from '../workbench/log/forwardingLogService.js';
import { createDesktopWorkbenchContribution } from '../workbench/workbench.desktop.main.js';

interface AuthenticatedPreloadApi {
	bootstrap(): Promise<AuthenticatedWindowDescriptor>;
	signOut(): Promise<void>;
	close(): Promise<void>;
	readonly windowChrome: ProductWindowChromeClient;
	readonly settings: SettingsRendererClient;
	readonly settingsNative: SettingsNativeClient;
	readonly account: AccountClient;
	readonly administration: AdministrationClient;
	readonly examActivity: ExamActivityClient;
	readonly systemNotifications: SystemNotificationsClient;
	readonly storage: StorageClient;
	log: LogForwarder;
}
const api = (globalThis as unknown as { readonly proctorAuthenticated?: AuthenticatedPreloadApi })
	.proctorAuthenticated;
if (api === undefined) { throw new Error('Authenticated preload API is unavailable'); }
const preload = api;

const authenticatedWindow = await bootstrapWorkbench(
	document,
	authenticatedComposition,
	[
		...commonWorkbenchContributions,
		createDesktopWorkbenchContribution('authenticated', () => preload.bootstrap()),
		authenticatedFrameContribution,
		examActivityContribution,
		accountContribution,
		administrationContribution,
		settingsContribution
	],
	{
		windowChrome: preload.windowChrome,
		storage: preload.storage,
		services: authenticatedWindowServices({
			signOut: () => preload.signOut(),
			account: preload.account,
			administration: preload.administration,
			settings: preload.settings,
			clipboard: preload.settingsNative.clipboard,
			examActivity: preload.examActivity,
			systemNotifications: preload.systemNotifications,
			log: preload.log
		})
	}
);
globalThis.addEventListener('pagehide', () => authenticatedWindow.disposables.dispose(), {
	once: true
});
