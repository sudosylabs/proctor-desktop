/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { app, shell, net, powerMonitor } from 'electron';
import { RotatingFileLog } from './log/rotatingFileLog.js';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DisposableStore } from '../vs/base/common/lifecycle.js';
import { DesktopIdentityCoordinator } from './identity/desktopIdentityCoordinator.js';
import { AccountService } from './account/accountService.js';
import { UserSettingsServer } from './settings/userSettingsServer.js';
import { ExamActivityService } from './examActivity/examActivityService.js';
import { AdministrationService } from './administration/administrationService.js';
import { DesktopAuthorizationService } from './identity/desktopAuthorizationService.js';
import { HttpServerReadinessTransport } from './identity/httpServerReadinessTransport.js';
import { ServerHttpTransport } from './serverApi/serverHttpTransport.js';
import type { ServerOriginStore } from './identity/serverOriginStore.js';
import { OsDesktopCredentialStore } from './identity/osDesktopCredentialStore.js';
import { loadNativeDesktopKeyCustody } from './identity/nativeDesktopKeyCustody.js';
import type { DesktopReleaseTarget } from './identity/serverReadiness.js';
import { ProductWindowCoordinator } from '../shared/windows/windowCoordinator.js';
import {
	ElectronProductWindowFactory,
	type ElectronProductWindowFactoryOptions
} from './windows/electronProductWindowFactory.js';
import { createLocalization } from '../shared/localization.js';

import { callbackPageMessages, createDesktopAuthCallbackPages } from './desktopAuthCallbackPage.js';

export interface DesktopIdentityCompositionOptions {
	readonly target: DesktopReleaseTarget;
	/** The running application's identity: the product's, or its `.dev` form from a checkout. */
	readonly applicationId: string;
	readonly window: Omit<
		ElectronProductWindowFactoryOptions,
		'launchIdentity' | 'account' | 'administration' | 'settings' | 'examActivity'
	>;
	readonly nativeKeyModule: string;
	readonly callbackBrandingDirectory: string;
	readonly stateDirectory: string;
	readonly allowDevelopmentLoopback: boolean;
	/** The Institution origin last verified on this computer. */
	readonly rememberedServer: ServerOriginStore;
	readonly locale: string;
	readonly onExit: () => void;
}

export function createDesktopIdentityComposition(options: DesktopIdentityCompositionOptions): {
	dispose(): void;
	shutdown(): Promise<void>;
} {
	if (options.window.production && options.allowDevelopmentLoopback) { throw new Error('Development HTTP is unavailable in production'); }

	const owned = new DisposableStore();

	try {
		const localization = createLocalization({
			requestedLocale: options.locale,
			messages: Object.values(callbackPageMessages),
			catalogs: []
		});
		let windows: ProductWindowCoordinator;
		const http = new ServerHttpTransport();
		const authorization = owned.add(
			new DesktopAuthorizationService({
				target: options.target,
				applicationId: options.applicationId,
				keys: loadNativeDesktopKeyCustody(options.nativeKeyModule),
				credentials: new OsDesktopCredentialStore(join(options.stateDirectory, 'identity')),
				transport: http,
				openBrowser: async (url) => shell.openExternal(url),
				callbackPages: createDesktopAuthCallbackPages(
					localization,
					options.callbackBrandingDirectory
				),
				confirmationPages: createDesktopAuthCallbackPages(
					localization,
					options.callbackBrandingDirectory,
					'dark',
					'confirm'
				),
				onAuthenticated: async (identity) => {
					windows.completeSignIn({
						kind: 'authenticated',
						windowId: randomUUID(),
						institutionOrigin: identity.institutionOrigin,
						principalId: identity.principalId,
						sessionId: identity.sessionId,
						initialDestination: identity.availableProductAreas.includes(
							'student_activity'
						)
							? 'activity'
							: identity.availableProductAreas.includes('exam_management')
								? 'management'
								: identity.availableProductAreas.includes('administration')
									? 'administration'
									: 'account',
						identity,
						...(identity.institutionOrigin.startsWith('http:')
							? { developmentOrigin: true }
							: {})
					});
				}
			})
		);
		const account = new AccountService(authorization);
		const examActivity = new ExamActivityService(authorization);
		const administration = owned.add(new AdministrationService(authorization));
		const connectivity = () => authorization.setApiOnline(net.isOnline());
		const connectivityTimer = setInterval(connectivity, 5000);
		connectivityTimer.unref();
		powerMonitor.on('resume', connectivity);
		owned.add({
			dispose: () => {
				clearInterval(connectivityTimer);
				powerMonitor.removeListener('resume', connectivity);
			}
		});
		connectivity();
		const identity = owned.add(
			new DesktopIdentityCoordinator({
				target: options.target,
				transport: new HttpServerReadinessTransport(http),
				allowDevelopmentLoopback: options.allowDevelopmentLoopback,
				authorization,
				rememberedServer: options.rememberedServer
			})
		);
		let shutdownPromise: Promise<void> | undefined;
		const shutdown = (): Promise<void> =>
			(shutdownPromise ??= authorization.shutdown().then(() => owned.dispose()));

		const exit = (): void => {
			void shutdown().then(options.onExit);
		};

		windows = new ProductWindowCoordinator(
			new ElectronProductWindowFactory({
				...options.window,
				launchIdentity: identity,
				account,
				administration,
				examActivity,
				settings: new UserSettingsServer(authorization),
				// One bounded log file in the application's logs folder, for every window.
				log: new RotatingFileLog(app.getPath('logs'))
			}),
			{
				accept: (_descriptor, intent) => {
					if (shutdownPromise) { return; }

					if (intent.kind === 'authenticated.signOut') {
						void authorization.signOut();

						return;
					}

					if (intent.kind === 'launch.exit' || intent.kind === 'authenticated.close') {
						exit();

						return;
					}

					throw new Error('Attempt entry requires the secure participation composition');
				}
			}
		);
		owned.add({ dispose: () => windows.shutdown() });
		owned.add(
			authorization.onDidEndSession((outcome) => {
				identity.acceptSessionOutcome(outcome);
				if (windows.current?.kind === 'authenticated') { windows.returnToLaunch(randomUUID()); }
			})
		);
		owned.add(windows.onDidTerminate(exit));
		windows.openInitial({ kind: 'launch', windowId: randomUUID() });

		return { dispose: () => owned.dispose(), shutdown };
	} catch (error) {
		owned.dispose();
		throw error;
	}
}
