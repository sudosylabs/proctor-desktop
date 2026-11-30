/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	AccountIntent,
	AccountResponse
} from '../../../../platform/account/common/accountProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import {
	PageChanges,
	reauthenticationPort,
	type PageChangePort
} from '../../../browser/authenticated/pages/pageChanges.js';
import type { SignInCheckPort } from '../../../browser/authenticated/pages/signInCheck.js';
import { readSignIn } from '../../../browser/authenticated/pages/serverRead.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAccountFormatService } from '../accountFormat.js';
import { accountChangeWording } from './accountConfirmation.js';

/** What Account lends the shared change runner. */
function accountChangePort(
	serverData: IServerDataService,
	format: IAccountFormatService
): PageChangePort<AccountIntent, AccountResponse> {
	return {
		change: (intent) => serverData.change('account', intent),
		requirement: (error) =>
			error.reason === 'reauthenticationRequired'
				? 'recent'
				: error.reason === 'strongAuthenticationRequired'
					? 'twoStep'
					: undefined,
		cancelled: () => ({ kind: 'error', reason: 'cancelled' }),
		reauthenticate: () => serverData.change('account', { kind: 'reauthenticate' }),
		cancelReauthentication: () =>
			void serverData.change('account', { kind: 'cancelReauthentication' }),
		standing: () => readSignIn(serverData),
		openSecurity: async () => {
			await serverData.change('account', { kind: 'openSecurity' });
		},
		wording: accountChangeWording(format)
	};
}

/** Sends Account changes for one page: the shared change runner, bound to Account. */
export class AccountChanges extends PageChanges<AccountIntent, AccountResponse> {
	constructor(
		@IServerDataService serverData: IServerDataService,
		@IAccountFormatService format: IAccountFormatService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super(accountChangePort(serverData, format), instantiationService);
	}
}

/** Account's sign-in checks, for a flow that runs Confirm it's you itself. */
export function accountSignInCheck(
	serverData: IServerDataService,
	format: IAccountFormatService
): SignInCheckPort {
	const port = accountChangePort(serverData, format);
	return {
		...reauthenticationPort(port),
		standing: () => port.standing(),
		openSecurity: () => port.openSecurity()
	};
}
