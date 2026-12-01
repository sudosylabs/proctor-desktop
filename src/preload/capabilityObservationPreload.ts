/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ipcRenderer, type IpcRendererEvent } from 'electron';
import type { IDisposable } from '../vs/base/common/lifecycle.js';

/** Constructed only for literal, capability-specific channels by the owning preload. */
export function createCapabilityObserver<I, R>(
	channel: string,
	validateIntent: (value: unknown) => I,
	validateResponse: (value: unknown) => R,
	failure: R
): (intent: I, listener: (response: R) => void) => IDisposable {
	// Ids only tell this channel's observations apart, so each channel counts its own.
	let sequence = 0;

	return (intent, listener) => {
		const request = validateIntent(intent);
		const id = ++sequence;
		let disposed = false;

		const changed = (_event: IpcRendererEvent, raw: unknown) => {
			if (disposed || !raw || typeof raw !== 'object') { return; }
			const value = raw as Record<string, unknown>;
			if (value.id !== id) { return; }
			let response: R;

			try {
				response = validateResponse(value.response);
			} catch {
				// An answer this window cannot trust still ends the wait, as a failure.
				response = failure;
			}

			listener(response);
		};

		ipcRenderer.on(`${channel}:change`, changed);
		void ipcRenderer.invoke(channel, { kind: 'start', id, intent: request }).catch(() => {
			if (!disposed) { listener(failure); }
		});

		return {
			dispose: () => {
				if (disposed) { return; }
				disposed = true;
				ipcRenderer.removeListener(`${channel}:change`, changed);
				// The window may be closing; main stops the observation with the window then.
				void ipcRenderer.invoke(channel, { kind: 'stop', id }).catch(() => { });
			}
		};
	};
}
