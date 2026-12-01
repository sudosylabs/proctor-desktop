/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { Disposable, toDisposable } from '../vs/base/common/lifecycle.js';
import { SyncDescriptor } from '../vs/platform/instantiation/common/descriptors.js';
import { IInstantiationService } from '../vs/platform/instantiation/common/instantiation.js';
import { ServiceCollection } from '../vs/platform/instantiation/common/serviceCollection.js';
import { ILogService } from '../vs/platform/log/common/log.js';
import type { AuthenticatedIdentity } from '../shared/identity/authenticatedIdentity.js';
import { IUserSettingsSessionService } from '../shared/settings/userSettingsSession.js';
import { ProductWindowCoordinator } from '../shared/windows/windowCoordinator.js';
import type { ProductWindowDescriptor } from '../shared/windows/windowProtocol.js';
import { IAccountMainService } from './account/account.js';
import { AccountService } from './account/accountService.js';
import { IAdministrationMainService } from './administration/administration.js';
import { AdministrationService } from './administration/administrationService.js';
import { IEnvironmentMainService } from './environment/environmentMainService.js';
import { IExamActivityMainService } from './examActivity/examActivity.js';
import { ExamActivityService } from './examActivity/examActivityService.js';
import {
	DesktopAuthCallbackPages,
	IDesktopAuthCallbackPages
} from './identity/desktopAuthCallbackPages.js';
import { IDesktopAuthorizationService } from './identity/desktopAuthorization.js';
import { DesktopAuthorizationService } from './identity/desktopAuthorizationService.js';
import { IDesktopCredentialStore } from './identity/desktopCredentialStore.js';
import { IDesktopIdentityService } from './identity/desktopIdentity.js';
import { DesktopIdentityCoordinator } from './identity/desktopIdentityCoordinator.js';
import { IDesktopKeyCustody } from './identity/desktopSigningKey.js';
import {
	HttpServerReadinessTransport,
	READINESS_TIMEOUT_MS
} from './identity/httpServerReadinessTransport.js';
import { loadNativeDesktopKeyCustody } from './identity/nativeDesktopKeyCustody.js';
import { OsDesktopCredentialStore } from './identity/osDesktopCredentialStore.js';
import { IServerReadinessTransport } from './identity/serverReadiness.js';
import { INativeHostMainService } from './nativeHost/nativeHost.js';
import { IServerHttpTransport, ServerHttpTransport } from './serverApi/serverHttpTransport.js';
import { UserSettingsServer } from './settings/userSettingsServer.js';
import { ElectronProductWindowFactory } from './windows/electronProductWindowFactory.js';

/** How often main asks the operating system whether it is online. */
const CONNECTIVITY_INTERVAL_MS = 5_000;

/**
 * Proctor's main process once its core services exist: registers the features, opens
 * LaunchWindow, and moves between LaunchWindow and AuthenticatedWindow as Sessions start and
 * end.
 */
export class ProctorApplication extends Disposable {
	private instantiationService: IInstantiationService | undefined;
	private authorization: IDesktopAuthorizationService | undefined;
	private windows: ProductWindowCoordinator | undefined;
	private shutdownPromise: Promise<void> | undefined;

	constructor(
		private readonly onExit: () => void,
		@IInstantiationService private readonly mainInstantiationService: IInstantiationService,
		@IEnvironmentMainService private readonly environment: IEnvironmentMainService,
		@INativeHostMainService private readonly nativeHost: INativeHostMainService,
		@ILogService private readonly logService: ILogService
	) {
		super();
	}

	startup(): void {
		const instantiationService = this.mainInstantiationService.createChild(this.createServices());
		this.instantiationService = instantiationService;

		instantiationService.invokeFunction((accessor) => {
			const authorization = accessor.get(IDesktopAuthorizationService);
			const identity = accessor.get(IDesktopIdentityService);
			this.authorization = authorization;

			this.windows = new ProductWindowCoordinator(
				instantiationService.createInstance(ElectronProductWindowFactory, {}),
				{
					accept: (_descriptor, intent) => {
						if (this.shutdownPromise) { return; }

						if (intent.kind === 'authenticated.signOut') {
							void authorization.signOut();

							return;
						}

						if (intent.kind === 'launch.exit' || intent.kind === 'authenticated.close') {
							this.exit();

							return;
						}

						throw new Error('Attempt entry requires the secure participation composition');
					}
				}
			);
			const windows = this.windows;
			this._register(toDisposable(() => windows.shutdown()));

			this._register(
				authorization.onDidAuthenticate((event) => {
					event.join(Promise.resolve().then(() => this.openAuthenticated(event.identity)));
				})
			);
			this._register(
				authorization.onDidEndSession((outcome) => {
					identity.acceptSessionOutcome(outcome);

					if (windows.current?.kind === 'authenticated') { windows.returnToLaunch(randomUUID()); }
				})
			);
			this._register(windows.onDidTerminate(() => this.exit()));
			this.watchConnectivity(authorization);

			windows.openInitial({ kind: 'launch', windowId: randomUUID() });
			this.logService.info('LaunchWindow opened');
		});
	}

	/** Ends the Session's background work, then releases every window and service. */
	shutdown(): Promise<void> {
		this.shutdownPromise ??= (this.authorization?.shutdown() ?? Promise.resolve()).then(() =>
			this.dispose()
		);

		return this.shutdownPromise;
	}

	override dispose(): void {
		// Windows close before the services they use are disposed with their instantiation service.
		super.dispose();
		this.instantiationService?.dispose();
	}

	private createServices(): ServiceCollection {
		const services = new ServiceCollection();
		const { appRoot, stateDirectory } = this.environment;

		services.set(IServerHttpTransport, new SyncDescriptor(ServerHttpTransport));
		services.set(
			IDesktopKeyCustody,
			loadNativeDesktopKeyCustody(join(appRoot, 'desktop_key_custody.node'))
		);
		services.set(
			IDesktopCredentialStore,
			new SyncDescriptor(OsDesktopCredentialStore, [join(stateDirectory, 'identity')])
		);
		services.set(IDesktopAuthCallbackPages, new SyncDescriptor(DesktopAuthCallbackPages));
		services.set(IDesktopAuthorizationService, new SyncDescriptor(DesktopAuthorizationService));
		services.set(IAccountMainService, new SyncDescriptor(AccountService));
		services.set(IAdministrationMainService, new SyncDescriptor(AdministrationService));
		services.set(IExamActivityMainService, new SyncDescriptor(ExamActivityService));
		services.set(IUserSettingsSessionService, new SyncDescriptor(UserSettingsServer));
		services.set(
			IServerReadinessTransport,
			new SyncDescriptor(HttpServerReadinessTransport, [READINESS_TIMEOUT_MS])
		);
		services.set(IDesktopIdentityService, new SyncDescriptor(DesktopIdentityCoordinator, [Date.now]));

		return services;
	}

	private openAuthenticated(identity: AuthenticatedIdentity): void {
		const descriptor: ProductWindowDescriptor = {
			kind: 'authenticated',
			windowId: randomUUID(),
			institutionOrigin: identity.institutionOrigin,
			principalId: identity.principalId,
			sessionId: identity.sessionId,
			initialDestination: initialDestination(identity),
			identity,
			...(identity.institutionOrigin.startsWith('http:') ? { developmentOrigin: true } : {})
		};

		this.windows?.completeSignIn(descriptor);
	}

	private watchConnectivity(authorization: IDesktopAuthorizationService): void {
		const check = (): void => authorization.setApiOnline(this.nativeHost.isOnline());
		const timer = setInterval(check, CONNECTIVITY_INTERVAL_MS);
		timer.unref();
		this._register(toDisposable(() => clearInterval(timer)));
		this._register(this.nativeHost.onDidResume(check));
		check();
	}

	private exit(): void {
		void this.shutdown().then(this.onExit);
	}
}

/** The area a signed-in person starts in: the first of their areas in this order. */
function initialDestination(identity: AuthenticatedIdentity): 'activity' | 'management' | 'administration' | 'account' {
	const areas = identity.availableProductAreas;

	if (areas.includes('student_activity')) { return 'activity'; }

	if (areas.includes('exam_management')) { return 'management'; }

	if (areas.includes('administration')) { return 'administration'; }

	return 'account';
}
