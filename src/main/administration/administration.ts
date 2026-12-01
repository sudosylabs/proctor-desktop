/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type {
	AdministrationIntent,
	AdministrationResponse
} from '../../shared/administration/administrationProtocol.js';
import type { AdministrationFileHost } from './administrationService.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export const IAdministrationMainService = createDecorator<IAdministrationMainService>('administrationMainService');

/** The Institution's administration: reads, changes and the observations a window follows. */
export interface IAdministrationMainService {
	readonly _serviceBrand: undefined;

	observeAdministration(
		binding: SessionBinding,
		intent: AdministrationIntent,
		listener: (response: AdministrationResponse) => void
	): IDisposable;
	administration(
		binding: SessionBinding,
		intent: AdministrationIntent,
		files?: AdministrationFileHost
	): Promise<AdministrationResponse>;
}
