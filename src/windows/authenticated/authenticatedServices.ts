/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { AccountSettingsEditor, IAccountSettingsEditor } from './account/settings/accountSettingsEditor.js';
import { setUnexpectedErrorHandler } from '../../vs/base/common/errors.js';
import { ForwardingLogService, type LogForwarder } from '../workbench/log/forwardingLogService.js';
import { ILogService } from '../../vs/platform/log/common/log.js';
import {
	IProctorTelemetryService,
	LogOnlyTelemetryService
} from '../workbench/telemetry/proctorTelemetry.js';
import {
	AdministrationListsService,
	IAdministrationListsService
} from '../../shared/administration/administrationLists.js';
import type { AccountClient } from '../../shared/account/accountProtocol.js';
import type { AdministrationClient } from '../../shared/administration/administrationProtocol.js';
import { IClipboardService } from '../../vs/platform/clipboard/common/clipboardService.js';
import type { ExamActivityClient } from '../../shared/examActivity/examActivityProtocol.js';
import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import type { ServiceCollection } from '../../vs/platform/instantiation/common/serviceCollection.js';
import type { SettingsClipboardClient } from '../../shared/settings/settingsNativeHost.js';
import type { WorkbenchServicesInitializer } from '../workbench/bootstrap.js';
import { AccountFormatService, IAccountFormatService } from './account/accountFormat.js';
import {
	AdministrationFormatService,
	IAdministrationFormatService
} from './administration/administrationFormat.js';
import { AuthenticatedFrame } from './authenticatedFrame.js';
import {
	IRunningChangesService,
	RunningChangesService
} from './administration/runningChanges.js';
import { IPageFormatService, PageFormatService } from './pages/pageFormat.js';
import { IAuthenticatedNavigationService } from '../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { installAuthenticatedWindowServices } from './authenticatedWindowServices.js';
import { IServerDataService, ServerDataService } from '../../shared/serverData/serverData.js';
import {
	AuthenticatedHostService,
	IAuthenticatedHostService
} from '../../shared/authenticatedHost/authenticatedHost.js';
import { NativeClipboardService } from '../workbench/clipboard/nativeClipboardService.js';
import {
	ExamActivityService,
	IExamActivityService
} from '../../shared/examActivity/examActivity.js';
import {
	IUserSettingsService,
	UserSettingsService,
	type SettingsRendererClient
} from '../../shared/settings/settingsRendererClient.js';
import {
	ISystemNotificationsService,
	SystemNotificationsService,
	type SystemNotificationsClient
} from '../../shared/notifications/systemNotifications.js';
import { INotificationCenterService } from '../../shared/notificationCenter/notificationCenter.js';
import { INotificationInboxService, NotificationInbox } from './notificationInbox.js';
import { NotificationCenterService } from '../workbench/notificationCenter/notificationCenterService.js';

/** The AuthenticatedWindow preload's capabilities. */
export interface AuthenticatedPreloadCapabilities {
	signOut(): Promise<void>;
	readonly account: AccountClient;
	readonly administration: AdministrationClient;
	readonly settings: SettingsRendererClient;
	readonly clipboard: SettingsClipboardClient;
	/** This computer's choice of system notifications, which main keeps. */
	readonly systemNotifications: SystemNotificationsClient;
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
		services.set(INotificationInboxService, new SyncDescriptor(NotificationInbox));
		services.set(IAccountFormatService, new SyncDescriptor(AccountFormatService));
		services.set(IAdministrationFormatService, new SyncDescriptor(AdministrationFormatService));
		services.set(IRunningChangesService, new SyncDescriptor(RunningChangesService));

		if (preload.examActivity !== undefined) {
			services.set(IExamActivityService, new ExamActivityService(preload.examActivity));
		}

		services.set(IUserSettingsService, new UserSettingsService(preload.settings));
		services.set(IAccountSettingsEditor, new SyncDescriptor(AccountSettingsEditor));
		services.set(
			ISystemNotificationsService,
			new SystemNotificationsService(preload.systemNotifications)
		);
		services.set(IAdministrationListsService, new SyncDescriptor(AdministrationListsService));
		services.set(IClipboardService, new NativeClipboardService(preload.clipboard));
		services.set(IAuthenticatedNavigationService, new SyncDescriptor(AuthenticatedFrame));
	};

	return [registerPreloadServices, installAuthenticatedWindowServices];
}
