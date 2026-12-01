/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { CancellationToken } from '../../vs/base/common/cancellation.js';
import type { Event } from '../../vs/base/common/event.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { AccountFailure } from '../../shared/account/accountProtocol.js';
import type { AuthenticatedIdentity } from '../../shared/identity/authenticatedIdentity.js';
import type { DesktopSessionOutcome } from '../../shared/identity/desktopSessionOutcome.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { SessionApi } from '../serverApi/sessionApi.js';
import type { VerifiedServerIdentity } from './serverReadiness.js';

export const IDesktopAuthorizationService = createDecorator<IDesktopAuthorizationService>(
	'desktopAuthorizationService'
);

/**
 * Fired when a sign-in has produced a Session. A listener that opens the signed-in window
 * joins its work, so a failure there fails the sign-in.
 */
export interface DesktopAuthenticationEvent {
	readonly identity: AuthenticatedIdentity;
	join(work: Promise<void>): void;
}

/** Owns credentials and exchange effects in main; emitted state never contains credentials. */
export interface IDesktopAuthorizationService {
	readonly _serviceBrand: undefined;

	readonly onDidAuthenticate: Event<DesktopAuthenticationEvent>;
	readonly onDidEndSession: Event<DesktopSessionOutcome>;

	start(identity: VerifiedServerIdentity, cancellation: CancellationToken): Promise<void>;
	/** Opens the pending sign-in page again; does nothing when no sign-in is waiting. */
	reopenBrowser(): Promise<void>;
	setApiOnline(online: boolean): void;
	setApiFocused(binding: SessionBinding, focused: boolean): void;
	institutionId(binding: SessionBinding): string;
	currentRegistration(binding: SessionBinding): string;
	endRevokedDesktop(): Promise<void>;
	openBrowser(url: string): Promise<void>;
	cancelReauthentication(binding: SessionBinding): void;
	signScreenClipDigest(binding: SessionBinding, contentDigestHex: string): Promise<string>;
	apiForSession(binding: SessionBinding): SessionApi;
	reauthenticate(binding: SessionBinding): Promise<'success' | AccountFailure>;
	refresh(): Promise<void>;
	signOut(): Promise<void>;
	shutdown(): Promise<void>;
}
