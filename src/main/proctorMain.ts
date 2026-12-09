/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { join } from 'node:path';
import { setUnexpectedErrorHandler } from '../vs/base/common/errors.js';
import { SyncDescriptor } from '../vs/platform/instantiation/common/descriptors.js';
import { InstantiationService } from '../vs/platform/instantiation/common/instantiationService.js';
import { ServiceCollection } from '../vs/platform/instantiation/common/serviceCollection.js';
import { ILogService } from '../vs/platform/log/common/log.js';
import { IWindowLogSink } from './log/windowLogSink.js';
import {
	EnvironmentMainService,
	IEnvironmentMainService,
	type EnvironmentMainValues
} from './environment/environmentMainService.js';
import { IServerOriginStore, StoredServerOrigin } from './identity/serverOriginStore.js';
import { MainLogService } from './log/mainLogService.js';
import { RotatingFileLog } from './log/rotatingFileLog.js';
import { INativeHostMainService } from './nativeHost/nativeHost.js';
import { NativeHostMainService } from './nativeHost/nativeHostMainService.js';
import { ProctorApplication } from './proctorApplication.js';
import { FileStorageMainService } from './storage/fileStorageMainService.js';
import { IStorageMainService } from './storage/storageMain.js';
import {
	ISystemNotificationPreference,
	StoredSystemNotificationPreference
} from './notifications/systemNotificationPreference.js';
import {
	IWindowAppearanceStore,
	StoredWindowAppearance
} from './windows/windowAppearanceStore.js';

/**
 * Builds the services every part of main needs before anything else (environment, log, what
 * this computer keeps, the operating system) and starts the application on them.
 */
export class ProctorMain {
	async startup(values: EnvironmentMainValues, onExit: () => void): Promise<{ shutdown(): Promise<void> }> {
		const services = new ServiceCollection();
		const environment = new EnvironmentMainService(values);
		services.set(IEnvironmentMainService, environment);
		services.set(IWindowLogSink, new SyncDescriptor(RotatingFileLog));
		services.set(ILogService, new SyncDescriptor(MainLogService));
		services.set(INativeHostMainService, new SyncDescriptor(NativeHostMainService));

		const storage = await FileStorageMainService.open(join(environment.stateDirectory, 'storage.json'));
		services.set(IStorageMainService, storage);
		services.set(IWindowAppearanceStore, new SyncDescriptor(StoredWindowAppearance));
		services.set(IServerOriginStore, new SyncDescriptor(StoredServerOrigin));
		services.set(ISystemNotificationPreference, new SyncDescriptor(StoredSystemNotificationPreference));

		const instantiationService = new InstantiationService(services, true);
		const logService = instantiationService.invokeFunction((accessor) => accessor.get(ILogService));
		// An error nobody caught reaches the log by its name and code only: in main an error's
		// message can carry a file path, and a path can carry the person's account name.
		setUnexpectedErrorHandler((error) => logService.error(`Unexpected error: ${errorKind(error)}`));
		const application = instantiationService.createInstance(ProctorApplication, onExit);
		application.startup();

		return {
			shutdown: () =>
				application
					.shutdown()
					.then(() => storage.flush())
					.then(() => instantiationService.dispose())
		};
	}
}

function errorKind(error: unknown): string {
	if (!(error instanceof Error)) {
		return 'non-error value';
	}

	const code = (error as { readonly code?: unknown }).code;

	return typeof code === 'string' ? `${error.name} ${code}` : error.name;
}
