/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { CapabilityObservationChannel } from '../capabilityObservation/capabilityObservationChannel.js';
import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { IExamActivityMainService } from './examActivity.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { SavedFileHost } from '../../shared/files/savedFiles.js';
import {
	EXAM_ACTIVITY_CHANNEL,
	validateExamActivityIntent,
	validateExamActivityResponse,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../shared/examActivity/examActivityProtocol.js';

export class ExamActivityIpcBridge {
	private disposed = false;
	private readonly observation:
		CapabilityObservationChannel<ExamActivityIntent, ExamActivityResponse>;

	constructor(
		private readonly ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		binding: SessionBinding,
		authorize: (event: IpcMainInvokeEvent) => void,
		/** This window's save dialog and files; without it, nothing can be saved. */
		files: SavedFileHost | undefined,
		@IExamActivityMainService service: IExamActivityMainService
	) {
		const bound = Object.freeze({
			principalId: binding.principalId,
			sessionId: binding.sessionId
		});

		this.observation = new CapabilityObservationChannel(ipc, {
			channel: `${EXAM_ACTIVITY_CHANNEL}:observe`,
			validateIntent: validateExamActivityIntent,
			validateResponse: validateExamActivityResponse,
			authorize,
			observe: (intent, listener) =>
				service.observeExamActivity(bound, intent, listener),
			failure: { kind: 'error', reason: 'unavailable' }
		});

		ipc.handle(EXAM_ACTIVITY_CHANNEL, async (event, ...args: unknown[]) => {
			if (this.disposed) { throw new Error('Exam activity capability is closed'); }
			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one intent'); }
			const result = await service.examActivity(
				bound,
				validateExamActivityIntent(args[0]),
				files
			);
			if (this.disposed) { return { kind: 'error', reason: 'sessionEnded' }; }
			authorize(event);

			return validateExamActivityResponse(result);
		});
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.observation.dispose();
		this.ipc.removeHandler(EXAM_ACTIVITY_CHANNEL);
	}
}
