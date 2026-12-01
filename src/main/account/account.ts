/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { AccountIntent, AccountResponse } from '../../shared/account/accountProtocol.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export const IAccountMainService = createDecorator<IAccountMainService>('accountMainService');

/** The signed-in person's account: reads, changes and the observations a window follows. */
export interface IAccountMainService {
	readonly _serviceBrand: undefined;

	observeAccount(
		binding: SessionBinding,
		intent: AccountIntent,
		listener: (response: AccountResponse) => void
	): IDisposable;
	setApiFocused(binding: SessionBinding, focused: boolean): void;
	account(binding: SessionBinding, intent: AccountIntent): Promise<AccountResponse>;
}
