/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Event } from '../../vs/base/common/event.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { LaunchIdentityProjection } from '../../shared/identity/launchIdentity.js';
import type { DesktopSessionOutcome } from '../../shared/identity/desktopSessionOutcome.js';

export const IDesktopIdentityService = createDecorator<IDesktopIdentityService>('desktopIdentityService');

/**
 * LaunchWindow's privileged side: which server is chosen, whether it is ready, and sign-in.
 * Renderers cannot assert readiness or choose build metadata.
 */
export interface IDesktopIdentityService {
	readonly _serviceBrand: undefined;

	readonly onDidChange: Event<LaunchIdentityProjection>;

	projection(): LaunchIdentityProjection;
	acceptSessionOutcome(value: DesktopSessionOutcome): void;
	/** Validates and carries out an intent from LaunchWindow. */
	handleIntent(value: unknown): Promise<void>;
}
