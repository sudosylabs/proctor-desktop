/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

// First, so its stylesheet declares the cascade layer order before any other.
import '../../vs/workbench/browser/documentLayout.js';
import type { AccountClient } from '../../vs/platform/account/common/accountProtocol.js';
import type { AdministrationClient } from '../../vs/platform/administration/common/administrationProtocol.js';
import type { ExamActivityClient } from '../../vs/platform/examActivity/common/examActivityProtocol.js';
import type { SettingsNativeClient } from '../../vs/platform/settings/common/settingsNativeHost.js';
import type { ProductWindowChromeClient } from '../../vs/platform/windows/common/windowChrome.js';
import type { AuthenticatedWindowDescriptor } from '../../vs/platform/windows/common/windowProtocol.js';
import { authenticatedComposition } from '../../vs/workbench/browser/authenticatedManifest.js';
import { bootstrapWorkbench } from '../../vs/workbench/browser/bootstrap.js';
import { accountContribution } from './account/account.contribution.js';
import { administrationContribution } from './administration/administration.contribution.js';
import { authenticatedFrameContribution } from './authenticated.contribution.js';
import { examActivityContribution } from './examActivity/examActivity.contribution.js';
import { settingsContribution } from './settings/settings.contribution.js';
import type { SettingsRendererClient } from '../../vs/workbench/services/settings/common/settingsRendererClient.js';
import { commonWorkbenchContributions } from '../../vs/workbench/workbench.common.main.js';
import { authenticatedWindowServices } from './authenticatedServices.js';
import type { LogForwarder } from '../../vs/platform/log/browser/forwardingLogService.js';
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
	log: LogForwarder;
}
const api = (globalThis as unknown as { readonly proctorAuthenticated?: AuthenticatedPreloadApi })
	.proctorAuthenticated;
if (api === undefined) throw new Error('Authenticated preload API is unavailable');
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
		services: authenticatedWindowServices({
			signOut: () => preload.signOut(),
			account: preload.account,
			administration: preload.administration,
			settings: preload.settings,
			clipboard: preload.settingsNative.clipboard,
			examActivity: preload.examActivity,
			log: preload.log
		})
	}
);
globalThis.addEventListener('pagehide', () => authenticatedWindow.disposables.dispose(), {
	once: true
});
