/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	AccountData,
	AccountFailure,
	AccountReadSection,
	AccountResponse
} from '../../../../vs/platform/account/common/accountProtocol.js';
import { PageRead } from '../../pages/pageRead.js';
import { serverDataSource } from '../../pages/serverRead.js';
import { IServerDataService } from '../../../../vs/workbench/services/serverData/common/serverData.js';
import { failureWithdrawsData } from '../../../../shared/account/accountPresentation.js';

export type AccountDataOf<S extends AccountReadSection> = Extract<AccountData, { section: S }>;

/** One account section's data as this page last confirmed it. */
export class AccountRead<S extends AccountReadSection> extends PageRead<
	AccountDataOf<S>,
	AccountFailure,
	AccountResponse
> {
	constructor(
		readonly section: S,
		@IServerDataService serverData: IServerDataService
	) {
		super({
			source: serverDataSource(serverData, 'account', { kind: 'read', section }),
			interpret: (response) => {
				if (response.kind === 'data' && response.data.section === section)
					return { kind: 'data', data: response.data as AccountDataOf<S> };
				return {
					kind: 'failure',
					reason: response.kind === 'error' ? response.reason : 'invalid'
				};
			},
			withdraws: failureWithdrawsData,
			timeout: 'unavailable'
		});
	}
}
