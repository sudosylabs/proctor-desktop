/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { CapabilityObservationChannel } from '../capabilityObservation/capabilityObservationChannel.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { IAccountMainService } from './account.js';
import {
	ACCOUNT_CHANNEL,
	validateAccountIntent,
	validateAccountResponse,
	type AccountIntent,
	type AccountResponse
} from '../../shared/account/accountProtocol.js';


/** One capability owned by one authenticated main frame and immutable Session Binding. */
export class AccountIpcBridge {
	private disposed = false;
	private readonly observation:
		CapabilityObservationChannel<AccountIntent, AccountResponse>;

	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		binding: SessionBinding,
		authorize: (event: IpcMainInvokeEvent) => void,
		@IAccountMainService service: IAccountMainService
	) {
		const bound = Object.freeze({
			principalId: binding.principalId,
			sessionId: binding.sessionId
		});

		this.observation = new CapabilityObservationChannel(ipc, {
			channel: `${ACCOUNT_CHANNEL}:observe`,
			validateIntent: validateAccountIntent,
			validateResponse: validateAccountResponse,
			authorize,
			observe: (intent, listener) => service.observeAccount(bound, intent, listener),
			failure: { kind: 'error', reason: 'unavailable' }
		});

		ipc.handle(ACCOUNT_CHANNEL, async (event, ...args: unknown[]) => {
			if (this.disposed) { throw new Error('Account capability is closed'); }
			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one account intent'); }
			const result = await service.account(bound, validateAccountIntent(args[0]));
			if (this.disposed) { return { kind: 'error', reason: 'sessionEnded' }; }
			authorize(event);

			return validateAccountResponse(result);
		});
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.observation.dispose();
		this.ipc.removeHandler(ACCOUNT_CHANNEL);
	}
}
