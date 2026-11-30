/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { CapabilityObservationChannel } from '../capabilityObservation/capabilityObservationChannel.js';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import type { AdministrationFileHost } from './administrationService.js';
import {
	ADMINISTRATION_CHANNEL,
	validateAdministrationIntent,
	validateAdministrationResponse,
	type AdministrationIntent,
	type AdministrationResponse
} from '../../shared/administration/administrationProtocol.js';

export interface AdministrationIpcService {
	observeAdministration?(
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

/** One capability owned by one authenticated main frame and immutable Session Binding. */
export class AdministrationIpcBridge {
	private disposed = false;
	private readonly observation:
		CapabilityObservationChannel<AdministrationIntent, AdministrationResponse> | undefined;

	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		binding: SessionBinding,
		service: AdministrationIpcService,
		authorize: (event: IpcMainInvokeEvent) => void,
		/** This window's save dialog and files; without it, nothing can be saved. */
		files?: AdministrationFileHost
	) {
		const bound = Object.freeze({
			principalId: binding.principalId,
			sessionId: binding.sessionId
		});

		if (service.observeAdministration) {
			this.observation = new CapabilityObservationChannel(ipc, {
				channel: `${ADMINISTRATION_CHANNEL}:observe`,
				validateIntent: validateAdministrationIntent,
				validateResponse: validateAdministrationResponse,
				authorize,
				observe: (intent, listener) =>
					service.observeAdministration!(bound, intent, listener),
				failure: { kind: 'error', reason: 'unavailable' }
			});
		}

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
		this.observation?.dispose();
		this.ipc.removeHandler(ADMINISTRATION_CHANNEL);
	}
}
