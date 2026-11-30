/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { setUnexpectedErrorHandler } from '../../vs/base/common/errors.js';
import {
	ForwardingLogService,
	type LogForwarder
} from '../../vs/platform/log/browser/forwardingLogService.js';
import { ILogService } from '../../vs/platform/log/common/log.js';
import {
	IProctorTelemetryService,
	LogOnlyTelemetryService
} from '../../vs/platform/telemetry/browser/proctorTelemetry.js';
import {
	AdministrationListsService,
	IAdministrationListsService
} from '../../vs/workbench/services/administration/common/administrationLists.js';
import type { AccountClient } from '../../vs/platform/account/common/accountProtocol.js';
import type { AdministrationClient } from '../../vs/platform/administration/common/administrationProtocol.js';
import { IClipboardService } from '../../vs/platform/clipboard/common/clipboardService.js';
import type { ExamActivityClient } from '../../vs/platform/examActivity/common/examActivityProtocol.js';
import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import type { ServiceCollection } from '../../vs/platform/instantiation/common/serviceCollection.js';
import type { SettingsClipboardClient } from '../../vs/platform/settings/common/settingsNativeHost.js';
import type { WorkbenchServicesInitializer } from '../../vs/workbench/browser/bootstrap.js';
import { AccountFormatService, IAccountFormatService } from './account/accountFormat.js';
import {
	AdministrationFormatService,
	IAdministrationFormatService
} from './administration/administrationFormat.js';
import { AuthenticatedFrame } from './authenticatedFrame.js';
import { IPageFormatService, PageFormatService } from './pages/pageFormat.js';
import { IAuthenticatedNavigationService } from '../../vs/workbench/services/authenticatedNavigation/common/authenticatedNavigation.js';
import { installAuthenticatedWindowServices } from './authenticatedWindowServices.js';
import {
	IServerDataService,
	ServerDataService
} from '../../vs/workbench/services/serverData/common/serverData.js';
import {
	AuthenticatedHostService,
	IAuthenticatedHostService
} from '../../vs/workbench/services/authenticatedHost/common/authenticatedHost.js';
import { NativeClipboardService } from '../../vs/workbench/services/clipboard/browser/nativeClipboardService.js';
import {
	ExamActivityService,
	IExamActivityService
} from '../../vs/workbench/services/examActivity/common/examActivity.js';
import {
	IUserSettingsService,
	UserSettingsService,
	type SettingsRendererClient
} from '../../vs/workbench/services/settings/common/settingsRendererClient.js';

import { INotificationCenterService } from '../../vs/workbench/services/notificationCenter/common/notificationCenter.js';
import { NotificationCenterService } from '../../vs/workbench/services/notificationCenter/browser/notificationCenterService.js';

/** The AuthenticatedWindow preload's capabilities. */
export interface AuthenticatedPreloadCapabilities {
	signOut(): Promise<void>;
	readonly account: AccountClient;
	readonly administration: AdministrationClient;
	readonly settings: SettingsRendererClient;
	readonly clipboard: SettingsClipboardClient;
	/** Present when the window was given the product pages. */
	readonly examActivity?: ExamActivityClient;
	/** Sends one log entry to main's log. */
	readonly log: LogForwarder;
}

/**
 * AuthenticatedWindow's services: each preload capability as the service that presents
 * it, the frame as the window's navigation, and the shared source controls.
 */
export function authenticatedWindowServices(
	preload: AuthenticatedPreloadCapabilities
): readonly WorkbenchServicesInitializer[] {
	const registerPreloadServices = (services: ServiceCollection): void => {
		services.set(
			IAuthenticatedHostService,
			new AuthenticatedHostService(preload, preload.examActivity !== undefined)
		);
		const log = new ForwardingLogService(preload.log);
		services.set(ILogService, log);
		services.set(IProctorTelemetryService, new SyncDescriptor(LogOnlyTelemetryService));
		// An error nobody caught reaches the log, by its name and message only.
		setUnexpectedErrorHandler((error) =>
			log.error(error instanceof Error ? error : 'Unexpected error')
		);
		services.set(
			IServerDataService,
			new SyncDescriptor(ServerDataService, [
				{ administration: preload.administration, account: preload.account }
			])
		);
		services.set(IPageFormatService, new SyncDescriptor(PageFormatService, [Date.now]));
		services.set(INotificationCenterService, new SyncDescriptor(NotificationCenterService));
		services.set(IAccountFormatService, new SyncDescriptor(AccountFormatService));
		services.set(IAdministrationFormatService, new SyncDescriptor(AdministrationFormatService));
		if (preload.examActivity !== undefined) {
			services.set(IExamActivityService, new ExamActivityService(preload.examActivity));
		}
		services.set(IUserSettingsService, new UserSettingsService(preload.settings));
		services.set(IAdministrationListsService, new SyncDescriptor(AdministrationListsService));
		services.set(IClipboardService, new NativeClipboardService(preload.clipboard));
		services.set(IAuthenticatedNavigationService, new SyncDescriptor(AuthenticatedFrame));
	};
	return [registerPreloadServices, installAuthenticatedWindowServices];
}
