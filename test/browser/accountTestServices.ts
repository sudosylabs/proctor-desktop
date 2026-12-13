/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { AccountSettingsEditor, IAccountSettingsEditor } from '../../src/windows/authenticated/account/settings/accountSettingsEditor.js';
import { IStorageService, InMemoryStorageService } from '../../src/vs/platform/storage/common/storage.ts';
import { IServerDataService, ServerDataService } from '../../src/shared/serverData/serverData.ts';
import { SyncDescriptor } from '../../src/vs/platform/instantiation/common/descriptors.ts';
import {
	AdministrationListsService,
	IAdministrationListsService
} from '../../src/shared/administration/administrationLists.ts';
import type { IDisposable } from '../../src/vs/base/common/lifecycle.ts';
import type { LocalizationContext } from '../../src/shared/localization.ts';
import type { AccountClient } from '../../src/shared/account/accountProtocol.ts';
import type { AdministrationClient } from '../../src/shared/administration/administrationProtocol.ts';
import { IClipboardService } from '../../src/vs/platform/clipboard/common/clipboardService.ts';
import type { IInstantiationService } from '../../src/vs/platform/instantiation/common/instantiation.ts';
import { InstantiationService } from '../../src/vs/platform/instantiation/common/instantiationService.ts';
import { ServiceCollection } from '../../src/vs/platform/instantiation/common/serviceCollection.ts';
import type { AuthenticatedWindowDescriptor } from '../../src/shared/windows/windowProtocol.ts';
import { IAuthenticatedHoverService } from '../../src/windows/authenticated/authenticatedHover.ts';
import {
	IPageFormatService,
	PageFormatService
} from '../../src/windows/authenticated/pages/pageFormat.ts';
import { authenticatedComposition } from '../../src/windows/authenticated/authenticatedManifest.ts';
import type { WorkbenchOverlayHost } from '../../src/windows/workbench/overlayHost.ts';
import {
	IWorkbenchOverlayService,
	IWorkbenchWindowService
} from '../../src/windows/workbench/workbenchServices.ts';
import {
	AccountFormatService,
	IAccountFormatService
} from '../../src/windows/authenticated/account/accountFormat.ts';
import {
	IRunningChangesService,
	RunningChangesService
} from '../../src/windows/authenticated/administration/runningChanges.js';
import {
	AdministrationFormatService,
	IAdministrationFormatService
} from '../../src/windows/authenticated/administration/administrationFormat.ts';
import { IAuthenticatedNavigationService } from '../../src/shared/authenticatedNavigation/authenticatedNavigation.ts';
import { NativeClipboardService } from '../../src/windows/workbench/clipboard/nativeClipboardService.ts';
import {
	ILocalizationService,
	localizationService
} from '../../src/shared/localization/localization.ts';
import {
	IUserSettingsService,
	UserSettingsService,
	type SettingsRendererClient
} from '../../src/shared/settings/settingsRendererClient.ts';
import {
	ISystemNotificationsService,
	SystemNotificationsService,
	type SystemNotificationsClient
} from '../../src/shared/notifications/systemNotifications.ts';
import {
	INotificationCenterService,
	NotificationCenter
} from '../../src/shared/notificationCenter/notificationCenter.ts';

export interface AccountTestServicesOptions {
	readonly document: Document;
	readonly overlays: WorkbenchOverlayHost;
	readonly account: AccountClient;
	readonly binding: AuthenticatedWindowDescriptor;
	readonly localization: LocalizationContext;
	readonly now: () => number;
	readonly settings?: SettingsRendererClient;
	readonly signOut?: () => void;
	readonly writeClipboard?: (text: string) => Promise<void>;
	/** Administration's capability, for Administration pages. */
	readonly administration?: AdministrationClient;
	/** Receives Administration navigation, such as opening a user's page. */
	readonly openAdministration?: (page: string, subject?: string) => void;
	/** This computer's system notifications choice, as main would keep it. */
	readonly systemNotifications?: SystemNotificationsClient;
	/** What the window keeps on this computer; in memory unless given. */
	readonly storage?: IStorageService;
}

/** Main's keeping of the system notifications choice, in memory. */
export function memorySystemNotifications(
	enabled = true
): SystemNotificationsClient & { readonly changes: boolean[] } {
	const changes: boolean[] = [];

	return {
		changes,
		isEnabled: async () => enabled,
		setEnabled: async (next) => {
			enabled = next;
			changes.push(next);
		}
	};
}

/** The services an Account or Administration pane and its pages take, over test doubles of the window's. */
export function createAccountTestServices(options: AccountTestServicesOptions): {
	readonly instantiationService: IInstantiationService;
	readonly dispose: () => void;
} {
	const localization = localizationService(options.localization);
	const windowService = Object.freeze({
		_serviceBrand: undefined,
		document: options.document,
		composition: authenticatedComposition,
		binding: options.binding
	});
	// The one data path, over the same test clients the window's preload would give.
	const serverData = new ServerDataService({
		administration: options.administration ?? unavailableAdministration,
		account: options.account
	});
	const pageFormat = new PageFormatService(options.now, localization, windowService);
	const notifications = new NotificationCenter(undefined, 'test', options.now);
	const ownStorage = options.storage === undefined ? new InMemoryStorageService() : undefined;
	const storage = options.storage ?? ownStorage!;
	const services = new ServiceCollection(
		[IWorkbenchWindowService, windowService],
		[IWorkbenchOverlayService, options.overlays],
		[ILocalizationService, localization],
		[IPageFormatService, pageFormat],
		[INotificationCenterService, notifications],
		[IAccountFormatService, new AccountFormatService(localization, pageFormat)],
		[IUserSettingsService, new UserSettingsService(options.settings ?? unavailableSettings)],
		[IAccountSettingsEditor, new SyncDescriptor(AccountSettingsEditor)],
		[
			ISystemNotificationsService,
			new SystemNotificationsService(options.systemNotifications ?? memorySystemNotifications())
		],
		[IClipboardService, new NativeClipboardService(clipboard(options.writeClipboard))],
		[IAuthenticatedHoverService, titleHover],
		[
			IAuthenticatedNavigationService,
			navigation(options.signOut ?? (() => undefined), options.openAdministration)
		],
		[IAdministrationFormatService, new AdministrationFormatService(localization, pageFormat)],
		[IAdministrationListsService, new SyncDescriptor(AdministrationListsService)],
		[IRunningChangesService, new SyncDescriptor(RunningChangesService)],
		[IServerDataService, serverData],
		[IStorageService, storage]
	);
	const instantiationService = new InstantiationService(services, true);

	return {
		instantiationService,
		dispose: () => {
			instantiationService.dispose();
			notifications.dispose();
			ownStorage?.dispose();
			serverData.dispose();
		}
	};
}

const unavailableSettings: SettingsRendererClient = Object.freeze({
	projection: () => new Promise<never>(() => { }),
	async preview() { },
	async cancelPreview() { },
	async commit() {
		return { kind: 'unavailable' as const };
	},
	onDidChange: () => () => { }
});

const unavailableAdministration: AdministrationClient = Object.freeze({
	async request() {
		return { kind: 'error' as const, reason: 'unavailable' as const };
	}
});

/** Shows hovers as native titles, so tests can read what a row would show. */
const titleHover: IAuthenticatedHoverService = Object.freeze({
	_serviceBrand: undefined,
	setupHover(target: HTMLElement, label: string): IDisposable {
		target.title = label;

		return { dispose: () => target.removeAttribute('title') };
	}
});

function clipboard(writeText: ((text: string) => Promise<void>) | undefined) {
	const refuse = async (): Promise<never> => {
		throw new Error('The clipboard is not part of this test');
	};

	return Object.freeze({
		readText: refuse,
		writeText: writeText ?? refuse,
		readFindText: refuse,
		writeFindText: refuse,
		readImage: refuse,
		readResources: refuse,
		writeResources: refuse,
		hasResources: refuse,
		paste: refuse
	});
}

/** Account only signs out through navigation; every other navigation call is unexpected. */
function navigation(
	signOut: () => void,
	openAdministration: ((page: string, subject?: string) => void) | undefined
): IAuthenticatedNavigationService {
	const unexpected = (): never => {
		throw new Error('Account pages do not navigate in this test');
	};

	const none = () => ({ dispose() { } });

	return Object.freeze({
		_serviceBrand: undefined,
		current: 'account' as const,
		activityView: 'home' as const,
		activitySubject: undefined,
		managementView: 'exams' as const,
		managementSubject: undefined,
		onDidChangeManagementView: none,
		selectManagementView: unexpected,
		setManagementCount: unexpected,
		accountPage: 'profile' as const,
		administration: Object.freeze({ page: 'overview' as const, subject: undefined }),
		onDidChange: none,
		onDidChangeActivityView: none,
		onDidChangeAccountPage: none,
		onDidChangeAdministration: none,
		select: unexpected,
		selectActivityView: unexpected,
		selectAccountPage: unexpected,
		selectAdministrationPage: openAdministration ?? unexpected,
		setProductAreas: unexpected,
		setProductStatus: unexpected,
		setAccountCount: unexpected,
		setAdministrationCount: unexpected,
		signOut
	});
}
