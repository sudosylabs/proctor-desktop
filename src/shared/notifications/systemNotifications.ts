/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

/**
 * Whether this computer shows the inbox's urgent items as system notifications. Main keeps the
 * choice and shows them; a window only reads and changes it.
 */
export const SYSTEM_NOTIFICATIONS_CHANNEL = 'prctr:system-notifications';

export type SystemNotificationsIntent =
	| { readonly kind: 'read' }
	| { readonly kind: 'set'; readonly enabled: boolean };

export interface SystemNotificationsClient {
	isEnabled(): Promise<boolean>;
	setEnabled(enabled: boolean): Promise<void>;
}

export function validateSystemNotificationsIntent(value: unknown): SystemNotificationsIntent {
	if (typeof value !== 'object' || value === null) { throw new TypeError('Invalid system notifications intent'); }

	const intent = value as { readonly kind?: unknown; readonly enabled?: unknown };
	const keys = Object.keys(value);

	if (intent.kind === 'read' && keys.length === 1) { return { kind: 'read' }; }

	if (intent.kind === 'set' && keys.length === 2 && typeof intent.enabled === 'boolean') {
		return { kind: 'set', enabled: intent.enabled };
	}

	throw new TypeError('Invalid system notifications intent');
}

export function validateSystemNotificationsEnabled(value: unknown): boolean {
	if (typeof value !== 'boolean') { throw new TypeError('Invalid system notifications state'); }

	return value;
}

export const ISystemNotificationsService =
	createDecorator<ISystemNotificationsService>('systemNotificationsService');

export interface ISystemNotificationsService extends SystemNotificationsClient {
	readonly _serviceBrand: undefined;
}

export class SystemNotificationsService implements ISystemNotificationsService {
	declare readonly _serviceBrand: undefined;

	constructor(private readonly client: SystemNotificationsClient) { }

	isEnabled(): Promise<boolean> {
		return this.client.isEnabled();
	}

	setEnabled(enabled: boolean): Promise<void> {
		return this.client.setEnabled(enabled);
	}
}
