/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Event } from '../../src/vs/base/common/event.js';
import { Disposable, type IDisposable } from '../../src/vs/base/common/lifecycle.js';
import type { IAccountMainService } from '../../src/main/account/account.js';
import type { IAdministrationMainService } from '../../src/main/administration/administration.js';
import type { IExamActivityMainService } from '../../src/main/examActivity/examActivity.js';
import type { IDesktopAuthorizationService } from '../../src/main/identity/desktopAuthorization.js';
import type { IUserSettingsSessionService } from '../../src/shared/settings/userSettingsSession.js';

const observeNothing = (): IDisposable => Disposable.None;

/** A window-facing service fake: what the test gives, and no-ops for the rest. */
export function fakeAccountService(fake: Partial<IAccountMainService>): IAccountMainService {
	return {
		_serviceBrand: undefined,
		account: async () => {
			throw new Error('Unexpected account request');
		},
		observeAccount: observeNothing,
		setApiFocused: () => undefined,
		...fake
	};
}

export function fakeAdministrationService(
	fake: Partial<IAdministrationMainService>
): IAdministrationMainService {
	return {
		_serviceBrand: undefined,
		administration: async () => {
			throw new Error('Unexpected administration request');
		},
		observeAdministration: observeNothing,
		...fake
	};
}

export function fakeExamActivityService(
	fake: Partial<IExamActivityMainService>
): IExamActivityMainService {
	return {
		_serviceBrand: undefined,
		examActivity: async () => {
			throw new Error('Unexpected exam activity request');
		},
		observeExamActivity: observeNothing,
		setApiFocused: () => undefined,
		...fake
	};
}

export function fakeUserSettingsService(
	fake: Omit<IUserSettingsSessionService, '_serviceBrand'>
): IUserSettingsSessionService {
	return { _serviceBrand: undefined, ...fake };
}

/** Authorization that is never used: every call fails, so a test that reaches it says so. */
export function fakeAuthorizationService(
	fake: Partial<IDesktopAuthorizationService> = {}
): IDesktopAuthorizationService {
	const unexpected = (name: string) => (): never => {
		throw new Error(`Unexpected authorization call: ${name}`);
	};

	return {
		_serviceBrand: undefined,
		onDidAuthenticate: Event.None,
		onDidEndSession: Event.None,
		start: unexpected('start'),
		reopenBrowser: async () => undefined,
		setApiOnline: () => undefined,
		setApiFocused: () => undefined,
		institutionId: unexpected('institutionId'),
		currentRegistration: unexpected('currentRegistration'),
		endRevokedDesktop: unexpected('endRevokedDesktop'),
		openBrowser: unexpected('openBrowser'),
		cancelReauthentication: () => undefined,
		signScreenClipDigest: unexpected('signScreenClipDigest'),
		apiForSession: unexpected('apiForSession'),
		reauthenticate: unexpected('reauthenticate'),
		refresh: async () => undefined,
		signOut: async () => undefined,
		shutdown: async () => undefined,
		...fake
	};
}

/** Settings that read nothing and accept no change. */
export function nullUserSettingsService(): IUserSettingsSessionService {
	return fakeUserSettingsService({
		readSettings: async () => undefined,
		commitSettings: async () => ({ kind: 'unavailable' }),
		onDidChangeSettings: () => Disposable.None
	});
}
