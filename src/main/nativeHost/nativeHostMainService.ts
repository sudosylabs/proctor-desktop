/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { net, powerMonitor, shell } from 'electron';
import { Emitter } from '../../vs/base/common/event.js';
import { Disposable, toDisposable } from '../../vs/base/common/lifecycle.js';
import type { INativeHostMainService } from './nativeHost.js';

export class NativeHostMainService extends Disposable implements INativeHostMainService {
	declare readonly _serviceBrand: undefined;

	private readonly _onDidResume = this._register(new Emitter<void>());
	readonly onDidResume = this._onDidResume.event;

	constructor() {
		super();

		const resume = (): void => this._onDidResume.fire();
		powerMonitor.on('resume', resume);
		this._register(toDisposable(() => powerMonitor.removeListener('resume', resume)));
	}

	openExternal(url: string): Promise<void> {
		return shell.openExternal(url);
	}

	isOnline(): boolean {
		return net.isOnline();
	}
}
