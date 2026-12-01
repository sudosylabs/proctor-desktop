/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export interface StoredDesktopSession {
	readonly phase: 'usable' | 'rotationPending';
	readonly origin: string;
	readonly institutionId: string;
	readonly installationId: string;
	readonly principalId: string;
	readonly sessionId: string;
	readonly registrationId: string;
	readonly keyThumbprint: string;
	readonly refreshToken: string;
	readonly refreshExpiresAt: number;
}
/** OS-encrypted credentials; access tokens are intentionally not accepted. */
export const IDesktopCredentialStore = createDecorator<IDesktopCredentialStore>('desktopCredentialStore');

export interface IDesktopCredentialStore {
	readonly _serviceBrand: undefined;

	read(scope: string): Promise<StoredDesktopSession | undefined>;
	write(scope: string, value: StoredDesktopSession): Promise<void>;
	delete(scope: string): Promise<void>;
}
