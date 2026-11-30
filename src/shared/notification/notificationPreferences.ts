/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';

export type NotificationPosition = 'bottom-right' | 'bottom-left' | 'top-right';
/** Private compatibility seam for the model's position helper. */
export interface NotificationConfiguration {
	getValue<T>(key: string): T | undefined;
}
export class NotificationPreferences extends Disposable implements NotificationConfiguration {
	private readonly change = this._register(new Emitter<void>());
	readonly onDidChange = this.change.event;
	private _position: NotificationPosition = 'bottom-right';
	constructor(
		private readonly persistence?: {
			read(): unknown;
			write(position: NotificationPosition): void;
		}
	) {
		super();
		const value = persistence?.read();
		if (isPosition(value)) { this._position = value; }
	}

	get position(): NotificationPosition {
		return this._position;
	}

	setPosition(value: NotificationPosition): void {
		if (!isPosition(value)) { throw new Error('Invalid notification position'); }
		if (value === this._position) { return; }
		this._position = value;
		this.persistence?.write(value);
		this.change.fire();
	}

	getValue<T>(key: string): T | undefined {
		return (key === 'workbench.notifications.position' ? this._position : undefined) as
			T | undefined;
	}
}

function isPosition(value: unknown): value is NotificationPosition {
	return value === 'bottom-right' || value === 'bottom-left' || value === 'top-right';
}
