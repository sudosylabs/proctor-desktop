/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, IpcMainInvokeEvent } from 'electron/main';
import { onUnexpectedError } from '../../vs/base/common/errors.js';
import { Disposable, DisposableStore, toDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { AccountNotification, AccountResponse } from '../../shared/account/accountProtocol.js';
import {
	SYSTEM_NOTIFICATIONS_CHANNEL,
	validateSystemNotificationsIntent
} from '../../shared/notifications/systemNotifications.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import { IAccountMainService } from '../account/account.js';
import { ISystemNotificationPreference } from './systemNotificationPreference.js';

/** At most this many banners for one change of the inbox; the rest wait in the list. */
const MOST_AT_ONCE = 3;

/** The window a presenter speaks for. */
export interface SystemNotificationHost {
	/** Whether the person is looking at the window, so the list itself is enough. */
	isInFront(): boolean;
	/** Shows a banner that brings the window forward when clicked. */
	show(title: string): IDisposable;
}

/**
 * Shows the inbox's new attention and failure items as system notifications, by title alone,
 * while AuthenticatedWindow is behind other windows. It lives and dies with that window, and
 * CandidateWindow only opens once that window has closed, so nothing reaches anyone during an exam.
 */
export class SystemNotificationPresenter extends Disposable {
	private seen: ReadonlySet<string> | undefined;
	private readonly shown = this._register(new DisposableStore());

	constructor(
		binding: SessionBinding,
		private readonly host: SystemNotificationHost,
		@IAccountMainService account: IAccountMainService,
		@ISystemNotificationPreference private readonly preference: ISystemNotificationPreference
	) {
		super();

		try {
			this._register(
				account.observeAccount(binding, { kind: 'readNotifications' }, (response) =>
					this.receive(response)
				)
			);
		} catch {
			// The Session has already ended; its window is closing.
		}
	}

	private receive(response: AccountResponse): void {
		if (this._store.isDisposed) { return; }
		if (response.kind !== 'data' || response.data.section !== 'notifications') { return; }

		const items = response.data.items;
		const earlier = this.seen;
		this.seen = new Set(items.map(occurrence));
		// What the inbox held when the window opened is already waiting in its list.
		if (earlier === undefined) { return; }
		if (!this.preference.isEnabled() || this.host.isInFront()) { return; }

		const fresh = items.filter((item) => !earlier.has(occurrence(item)) && needsYou(item));

		for (const item of fresh.slice(0, MOST_AT_ONCE)) {
			try {
				this.shown.add(this.host.show(item.title));
			} catch (error) {
				onUnexpectedError(error);
			}
		}
	}
}

/** An item that happens again is a new occurrence of it. */
function occurrence(item: AccountNotification): string {
	return `${item.id}@${item.updatedAt}`;
}

function needsYou(item: AccountNotification): boolean {
	return !item.read && !item.resolved && (item.severity === 'attention' || item.severity === 'failure');
}

/** Lets one AuthenticatedWindow read and change this computer's choice, and nothing else. */
export class SystemNotificationsIpcBridge extends Disposable {
	private closed = false;

	constructor(
		ipc: Pick<IpcMain, 'handle' | 'removeHandler'>,
		authorize: (event: IpcMainInvokeEvent) => void,
		@ISystemNotificationPreference preference: ISystemNotificationPreference
	) {
		super();
		ipc.handle(SYSTEM_NOTIFICATIONS_CHANNEL, (event, ...args: unknown[]) => {
			if (this.closed) { throw new Error('System notifications are closed'); }
			authorize(event);
			if (args.length !== 1) { throw new TypeError('Expected one system notifications intent'); }

			const intent = validateSystemNotificationsIntent(args[0]);

			if (intent.kind === 'read') { return preference.isEnabled(); }

			preference.setEnabled(intent.enabled);

			return undefined;
		});
		this._register(
			toDisposable(() => {
				this.closed = true;
				ipc.removeHandler(SYSTEM_NOTIFICATIONS_CHANNEL);
			})
		);
	}
}
