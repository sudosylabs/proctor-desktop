/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../src/vs/base/common/event.js';
import type { AuthenticatedIdentity } from '../../src/shared/identity/authenticatedIdentity.js';
import type { SessionBinding } from '../../src/shared/serverApi/projection.js';
import { AccountService } from '../../src/main/account/accountService.js';
import { AdministrationService } from '../../src/main/administration/administrationService.js';
import { IEnvironmentMainService } from '../../src/main/environment/environmentMainService.js';
import { ExamActivityService } from '../../src/main/examActivity/examActivityService.js';
import { IDesktopAuthCallbackPages } from '../../src/main/identity/desktopAuthCallbackPages.js';
import { IDesktopAuthorizationService } from '../../src/main/identity/desktopAuthorization.js';
import { DesktopAuthorizationService } from '../../src/main/identity/desktopAuthorizationService.js';
import {
	IDesktopCredentialStore,
	type StoredDesktopSession
} from '../../src/main/identity/desktopCredentialStore.js';
import { DesktopIdentityCoordinator } from '../../src/main/identity/desktopIdentityCoordinator.js';
import { IDesktopKeyCustody, type DesktopSigningKey } from '../../src/main/identity/desktopSigningKey.js';
import {
	HttpServerReadinessTransport,
	READINESS_TIMEOUT_MS
} from '../../src/main/identity/httpServerReadinessTransport.js';
import type { LoopbackCallbackPages } from '../../src/main/identity/loopbackAuthServer.js';
import { IServerOriginStore } from '../../src/main/identity/serverOriginStore.js';
import {
	IServerReadinessTransport,
	type DesktopReleaseTarget
} from '../../src/main/identity/serverReadiness.js';
import { INativeHostMainService } from '../../src/main/nativeHost/nativeHost.js';
import { IServerHttpTransport, ServerHttpTransport } from '../../src/main/serverApi/serverHttpTransport.js';
import { UserSettingsServer } from '../../src/main/settings/userSettingsServer.js';
import type { ServiceIdentifier } from '../../src/vs/platform/instantiation/common/instantiation.js';
import { TestInstantiationService } from '../vs/platform/instantiation/common/upstream/instantiationServiceMock.js';

type Fake<T> = Omit<T, '_serviceBrand'>;

/** The parts of the environment a test may set; the rest have fixed test values. */
export interface TestEnvironment {
	readonly target: DesktopReleaseTarget;
	readonly applicationId?: string;
	readonly allowDevelopmentLoopback?: boolean;
}

function environment(values: TestEnvironment): Partial<IEnvironmentMainService> {
	return {
		target: values.target,
		applicationId: values.applicationId ?? 'fr.sudosy.proctor.test',
		production: false,
		allowDevelopmentLoopback: values.allowDevelopmentLoopback ?? false,
		locale: 'en',
		appRoot: '.',
		stateDirectory: '.',
		logsDirectory: '.'
	};
}

export interface TestAuthorizationOptions extends TestEnvironment {
	readonly keys: Fake<IDesktopKeyCustody> & {
		loadOrCreate(scope: string): Promise<DesktopSigningKey>;
	};
	readonly credentials: Fake<IDesktopCredentialStore> & {
		read(scope: string): Promise<StoredDesktopSession | undefined>;
	};
	readonly transport: Fake<IServerHttpTransport>;
	readonly callbackPages: LoopbackCallbackPages;
	readonly confirmationPages: LoopbackCallbackPages;
	readonly openBrowser: (url: string) => Promise<void>;
	readonly onAuthenticated: (identity: AuthenticatedIdentity) => Promise<void>;
}

/** The authorization service on fakes of everything it reaches outside main. */
export function createAuthorizationService(options: TestAuthorizationOptions): DesktopAuthorizationService {
	const instantiation = new TestInstantiationService();
	instantiation.stub(IEnvironmentMainService, environment(options));
	instantiation.stub(IDesktopKeyCustody, options.keys);
	instantiation.stub(IDesktopCredentialStore, options.credentials);
	instantiation.stub(IServerHttpTransport, options.transport);
	instantiation.stub(INativeHostMainService, {
		onDidResume: Event.None,
		openExternal: options.openBrowser,
		isOnline: () => true
	});
	instantiation.stub(IDesktopAuthCallbackPages, {
		signIn: options.callbackPages,
		confirmation: options.confirmationPages
	});

	const service = instantiation.createInstance(DesktopAuthorizationService);
	service.onDidAuthenticate((event) => event.join(options.onAuthenticated(event.identity)));

	return service;
}

/** A fake Session: any of the authorization service's members, in whatever shape a test needs. */
export type SessionFake = Partial<Omit<IDesktopAuthorizationService, 'apiForSession'>> & {
	apiForSession?(binding: SessionBinding): unknown;
};

/** A service that reaches the server only through a Session, on a fake of that Session. */
function withSession<T>(ctor: new (session: IDesktopAuthorizationService) => T, session: SessionFake): T {
	const instantiation = new TestInstantiationService();
	instantiation.stub(IDesktopAuthorizationService, session as Partial<IDesktopAuthorizationService>);

	return instantiation.createInstance(ctor as never) as T;
}

export function createAccountService(session: SessionFake): AccountService {
	return withSession(AccountService, session);
}

export function createAdministrationService(
	session: SessionFake
): AdministrationService {
	return withSession(AdministrationService, session);
}

export function createExamActivityService(
	session: SessionFake
): ExamActivityService {
	return withSession(ExamActivityService, session);
}

export function createUserSettingsServer(
	session: SessionFake
): UserSettingsServer {
	return withSession(UserSettingsServer, session);
}

/** The readiness transport over a fake `fetch`, or the real one when none is given. */
export function createReadinessTransport(
	request: typeof fetch = fetch,
	timeoutMs: number = READINESS_TIMEOUT_MS
): HttpServerReadinessTransport {
	const instantiation = new TestInstantiationService();
	instantiation.set(IServerHttpTransport, new ServerHttpTransport(request));

	return instantiation.createInstance(HttpServerReadinessTransport, timeoutMs);
}

export interface TestIdentityOptions extends TestEnvironment {
	readonly transport: Fake<IServerReadinessTransport>;
	readonly authorization?: Partial<IDesktopAuthorizationService>;
	readonly now?: () => number;
	readonly rememberedServer?: Fake<IServerOriginStore>;
}

const noRememberedServer: Fake<IServerOriginStore> = {
	read: () => undefined,
	write: () => undefined,
	clear: () => undefined
};

/** LaunchWindow's identity coordinator on fakes; it remembers no server unless given one. */
export function createIdentityCoordinator(options: TestIdentityOptions): DesktopIdentityCoordinator {
	const instantiation = new TestInstantiationService();
	instantiation.stub(IEnvironmentMainService, environment(options));
	instantiation.stub(IServerReadinessTransport, options.transport);
	instantiation.stub(IDesktopAuthorizationService, options.authorization ?? {});
	instantiation.stub(IServerOriginStore, options.rememberedServer ?? noRememberedServer);

	return instantiation.createInstance(DesktopIdentityCoordinator, options.now ?? Date.now);
}

export {
	fakeAccountService,
	fakeAdministrationService,
	fakeExamActivityService,
	fakeUserSettingsService
} from './mainServiceFakes.js';

/** An instantiation service holding exactly these services, for creating one class under test. */
export function withServices(
	...entries: readonly (readonly [ServiceIdentifier<unknown>, unknown])[]
): TestInstantiationService {
	const instantiation = new TestInstantiationService();

	for (const [id, service] of entries) { instantiation.set(id, service); }

	return instantiation;
}
