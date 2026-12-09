/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { join } from 'node:path';
import { InstantiationService } from '../../src/vs/platform/instantiation/common/instantiationService.js';
import type { ServiceIdentifier } from '../../src/vs/platform/instantiation/common/instantiation.js';
import { ServiceCollection } from '../../src/vs/platform/instantiation/common/serviceCollection.js';
import type { ProductWindowKind } from '../../src/shared/windows/windowProtocol.js';
import { IUserSettingsSessionService } from '../../src/shared/settings/userSettingsSession.js';
import { IAccountMainService } from '../../src/main/account/account.js';
import { IAdministrationMainService } from '../../src/main/administration/administration.js';
import {
	EnvironmentMainService,
	IEnvironmentMainService
} from '../../src/main/environment/environmentMainService.js';
import { IExamActivityMainService } from '../../src/main/examActivity/examActivity.js';
import { IDesktopAuthorizationService } from '../../src/main/identity/desktopAuthorization.js';
import { IServerOriginStore } from '../../src/main/identity/serverOriginStore.js';
import type { DesktopReleaseTarget } from '../../src/main/identity/serverReadiness.js';
import { IWindowLogSink } from '../../src/main/log/windowLogSink.js';
import { IStorageMainService } from '../../src/main/storage/storageMain.js';
import { IWindowAppearanceStore } from '../../src/main/windows/windowAppearanceStore.js';
import { ISystemNotificationPreference } from '../../src/main/notifications/systemNotificationPreference.js';
import {
	fakeAccountService,
	fakeAdministrationService,
	fakeAuthorizationService,
	fakeExamActivityService,
	nullUserSettingsService
} from '../main/mainServiceFakes.js';

export const testReleaseTarget: DesktopReleaseTarget = {
	release: '1.0.0',
	buildId: 'test',
	platform: process.platform,
	architecture: process.arch,
	realtimeProtocol: 1,
	authorizationProtocol: 1
};

export interface MainTestCompositionOptions {
	/** The built test application's folder. */
	readonly root: string;
	readonly production?: boolean;
	readonly allowDevelopmentLoopback?: boolean;
	readonly target?: DesktopReleaseTarget;
	readonly rendererByKind?: Readonly<Record<ProductWindowKind, string>>;
	readonly preloadByKind?: Readonly<Record<ProductWindowKind, string>>;
	/** The services the test provides; each replaces the default that does nothing. */
	readonly services?: readonly (readonly [ServiceIdentifier<unknown>, unknown])[];
}

/**
 * Main's services as the application registers them, with the parts a window test doesn't
 * exercise replaced by fakes that keep nothing and fail when called unexpectedly.
 */
export function createMainTestServices(options: MainTestCompositionOptions): InstantiationService {
	const { root } = options;
	const services = new ServiceCollection();

	services.set(
		IEnvironmentMainService,
		new EnvironmentMainService({
			target: options.target ?? testReleaseTarget,
			applicationId: 'fr.sudosy.proctor.test',
			production: options.production ?? false,
			allowDevelopmentLoopback: options.allowDevelopmentLoopback ?? false,
			locale: 'en',
			appRoot: root,
			stateDirectory: root,
			logsDirectory: root,
			rendererByKind: options.rendererByKind ?? {
				launch: join(root, 'launch.html'),
				authenticated: join(root, 'authenticated.html'),
				candidate: join(root, 'unavailable.html')
			},
			preloadByKind: options.preloadByKind ?? {
				launch: join(root, 'launchPreload.cjs'),
				authenticated: join(root, 'authenticatedPreload.cjs'),
				candidate: join(root, 'candidatePreload.cjs')
			}
		})
	);
	services.set(IWindowLogSink, { _serviceBrand: undefined, write: () => undefined });
	const stored = new Map<string, string>();
	services.set(IStorageMainService, {
		_serviceBrand: undefined,
		get: (key, person) => stored.get(JSON.stringify([key, person])),
		set: (key, value, person) => {
			if (value === undefined) { stored.delete(JSON.stringify([key, person])); }
			else { stored.set(JSON.stringify([key, person]), value); }
		},
		snapshot: () => ({ device: {}, person: {} }),
		flush: async () => undefined
	});
	services.set(IWindowAppearanceStore, {
		_serviceBrand: undefined,
		read: () => 'system',
		write: () => undefined
	});
	let systemNotifications = true;
	services.set(ISystemNotificationPreference, {
		_serviceBrand: undefined,
		isEnabled: () => systemNotifications,
		setEnabled: (enabled) => {
			systemNotifications = enabled;
		}
	});
	services.set(IServerOriginStore, {
		_serviceBrand: undefined,
		read: () => undefined,
		write: () => undefined,
		clear: () => undefined
	});
	services.set(IDesktopAuthorizationService, fakeAuthorizationService());
	services.set(IAccountMainService, fakeAccountService({}));
	services.set(IAdministrationMainService, fakeAdministrationService({}));
	services.set(IExamActivityMainService, fakeExamActivityService({}));
	services.set(IUserSettingsSessionService, nullUserSettingsService());

	for (const [id, instance] of options.services ?? []) { services.set(id, instance); }

	return new InstantiationService(services, true);
}
