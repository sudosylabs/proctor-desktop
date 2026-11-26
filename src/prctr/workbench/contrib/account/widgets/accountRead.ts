/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import type {
	AccountData,
	AccountFailure,
	AccountReadSection,
	AccountResponse
} from '../../../../platform/account/common/accountProtocol.js';
import { PageRead } from '../../../browser/authenticated/pages/pageRead.js';
import { serverDataSource } from '../../../browser/authenticated/pages/serverRead.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { failureWithdrawsData } from '../common/accountPresentation.js';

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
