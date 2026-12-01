/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { CapabilityObservationChannel } from '../capabilityObservation/capabilityObservationChannel.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { IAdministrationMainService } from './administration.js';
import type { AdministrationFileHost } from './administrationService.js';
import {
	ADMINISTRATION_CHANNEL,
	validateAdministrationIntent,
	validateAdministrationResponse,
	type AdministrationIntent,
	type AdministrationResponse
} from '../../shared/administration/administrationProtocol.js';


/** One capability owned by one authenticated main frame and immutable Session Binding. */
export class AdministrationIpcBridge {
	private disposed = false;
	private readonly observation:
		CapabilityObservationChannel<AdministrationIntent, AdministrationResponse>;

	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		binding: SessionBinding,
		authorize: (event: IpcMainInvokeEvent) => void,
		/** This window's save dialog and files; without it, nothing can be saved. */
		files: AdministrationFileHost | undefined,
		@IAdministrationMainService service: IAdministrationMainService
	) {
		const bound = Object.freeze({
			principalId: binding.principalId,
			sessionId: binding.sessionId
		});

		this.observation = new CapabilityObservationChannel(ipc, {
			channel: `${ADMINISTRATION_CHANNEL}:observe`,
			validateIntent: validateAdministrationIntent,
			validateResponse: validateAdministrationResponse,
			authorize,
			observe: (intent, listener) =>
				service.observeAdministration(bound, intent, listener),
			failure: { kind: 'error', reason: 'unavailable' }
		});

		ipc.handle(ADMINISTRATION_CHANNEL, async (event, ...args: unknown[]) => {
			if (this.disposed) { throw new Error('Administration capability is closed'); }
			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one administration intent'); }
			const result = await service.administration(
				bound,
				validateAdministrationIntent(args[0]),
				files
			);
			if (this.disposed) { return { kind: 'error', reason: 'sessionEnded' }; }
			authorize(event);

			return validateAdministrationResponse(result);
		});
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.observation.dispose();
		this.ipc.removeHandler(ADMINISTRATION_CHANNEL);
	}
}
