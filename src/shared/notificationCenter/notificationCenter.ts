/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { ProctorIconId } from '../theme/proctorIcons.js';
import type { PresentationCategory } from '../workbench/restoration.js';
import type {
	AccountPage,
	ActivityView,
	AdministrationPage,
	ManagementView
} from '../authenticatedNavigation/authenticatedNavigationModel.js';

/** Where a notification opens: the page that shows what it is about. */
export type NotificationTarget =
	| { readonly area: 'activity'; readonly view: ActivityView; readonly subject?: string }
	| { readonly area: 'management'; readonly view: ManagementView; readonly subject?: string }
	| { readonly area: 'account'; readonly page: AccountPage }
	| {
		readonly area: 'administration';
		readonly page: AdministrationPage;
		readonly subject?: string;
	};

/** Something to tell the person, as a source reports it. */
export interface NotificationPost {
	/**
	 * Stable for one piece of news, as "result:⟨attempt⟩", so a source that reports it again
	 * on every read updates it rather than adding another; read and dismissed stay as they were.
	 */
	readonly id: string;
	readonly icon: ProctorIconId;
	readonly title: string;
	readonly detail?: string;
	/** Something that went wrong: its icon is drawn in the failure colour. */
	readonly failure?: boolean;
	/** When it happened; by default, when the window first heard of it. */
	readonly at?: number;
	readonly target?: NotificationTarget;
	/** Already seen when posted, as a toast that reported success. */
	readonly read?: boolean;
}

/** One notification as the center lists it. */
export interface NotificationEntry {
	readonly id: string;
	readonly icon: ProctorIconId;
	readonly title: string;
	readonly detail: string | undefined;
	readonly failure: boolean;
	readonly at: number;
	readonly unread: boolean;
	readonly target: NotificationTarget | undefined;
}

export const INotificationCenterService = createDecorator<INotificationCenterService>(
	'notificationCenterService'
);

/**
 * AuthenticatedWindow's notifications: the results of what the person did, which pages report as
 * toasts, and news the window derives from its server reads. The server keeps no notification
 * feed, so which ones were read or dismissed is remembered on this device.
 */
export interface INotificationCenterService {
	readonly _serviceBrand: undefined;
	/** Newest first, without dismissed ones. */
	readonly entries: readonly NotificationEntry[];
	readonly unreadCount: number;
	readonly onDidChange: Event<void>;
	/** Adds a notification, or updates the one with the same id. */
	post(notification: NotificationPost): void;
	/** Removes news its source no longer reports, as when no candidate needs a look any more. */
	withdraw(id: string): void;
	markRead(id: string): void;
	markAllRead(): void;
	dismiss(id: string): void;
}

/** Ids, times and read state only: never titles, names or other content. */
export const notificationStateCategory: PresentationCategory = Object.freeze({
	id: 'prctr.authenticated.notifications',
	scope: 'principalComposition',
	sensitivity: 'nonSensitive',
	cleanupOwner: 'prctr.authenticated.navigation'
});

/** How many remembered ids are kept; the oldest go first. */
export const NOTIFICATION_STATE_LIMIT = 300;
/** How many notifications are listed; older ones drop off. */
export const NOTIFICATION_LIMIT = 100;

interface RememberedState {
	readonly at: number;
	readonly read: boolean;
	readonly dismissed: boolean;
}

/** Where the remembered state is kept, as the window's local storage. */
export interface NotificationStateStorage {
	getItem(key: string): string | null;
	setItem(key: string, value: string): void;
}

/**
 * The center's state for one person on one server. Content lives only for this window; the
 * remembered state lets news read in an earlier window stay read.
 */
export class NotificationCenter extends Disposable implements INotificationCenterService {
	declare readonly _serviceBrand: undefined;

	private readonly changeEmitter = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this.changeEmitter.event;

	private readonly posts = new Map<string, NotificationPost>();
	private readonly state: Map<string, RememberedState>;
	private list: readonly NotificationEntry[] = [];

	constructor(
		private readonly storage: NotificationStateStorage | undefined,
		private readonly key: string,
		private readonly now: () => number
	) {
		super();
		this.state = this.restore();
	}

	get entries(): readonly NotificationEntry[] {
		return this.list;
	}

	get unreadCount(): number {
		return this.list.reduce((count, entry) => count + (entry.unread ? 1 : 0), 0);
	}

	post(notification: NotificationPost): void {
		const previous = this.posts.get(notification.id);
		if (previous !== undefined && samePost(previous, notification)) { return; }
		this.posts.set(notification.id, notification);

		if (!this.state.has(notification.id)) {
			this.state.set(notification.id, {
				at: notification.at ?? this.now(),
				read: notification.read === true,
				dismissed: false
			});
		}

		this.update();
	}

	withdraw(id: string): void {
		if (this.posts.delete(id)) { this.update(false); }
	}

	markRead(id: string): void {
		this.setState(id, { read: true });
	}

	markAllRead(): void {
		let changed = false;

		for (const entry of this.list) {
			if (!entry.unread) { continue; }
			const state = this.state.get(entry.id);
			if (state) { this.state.set(entry.id, { ...state, read: true }); }
			changed = true;
		}

		if (changed) { this.update(); }
	}

	dismiss(id: string): void {
		this.setState(id, { read: true, dismissed: true });
	}

	private setState(id: string, change: Partial<RememberedState>): void {
		const state = this.state.get(id);
		if (state === undefined || !this.posts.has(id)) { return; }
		const next = { ...state, ...change };
		if (next.read === state.read && next.dismissed === state.dismissed) { return; }
		this.state.set(id, next);
		this.update();
	}

	private update(save = true): void {
		const entries: NotificationEntry[] = [];

		for (const [id, post] of this.posts) {
			const state = this.state.get(id);
			if (state === undefined || state.dismissed) { continue; }
			entries.push(
				Object.freeze({
					id,
					icon: post.icon,
					title: post.title,
					detail: post.detail,
					failure: post.failure === true,
					at: post.at ?? state.at,
					unread: !state.read,
					target: post.target
				})
			);
		}

		entries.sort((first, second) => second.at - first.at);
		this.list = Object.freeze(entries.slice(0, NOTIFICATION_LIMIT));
		if (save) { this.save(); }
		this.changeEmitter.fire();
	}

	private restore(): Map<string, RememberedState> {
		const state = new Map<string, RememberedState>();
		let stored: unknown;

		try {
			stored = JSON.parse(this.storage?.getItem(this.key) ?? '[]');
		} catch {
			return state;
		}

		if (!Array.isArray(stored)) { return state; }

		for (const item of stored.slice(-NOTIFICATION_STATE_LIMIT)) {
			if (!Array.isArray(item) || item.length !== 3) { continue; }
			const [id, at, flags] = item as unknown[];
			if (typeof id !== 'string' || id.length > 200) { continue; }
			if (typeof at !== 'number' || !Number.isFinite(at)) { continue; }
			if (flags !== 0 && flags !== 1 && flags !== 2) { continue; }
			state.set(id, { at, read: flags !== 0, dismissed: flags === 2 });
		}

		return state;
	}

	/** Keeps the newest ids, each as [id, at, 0 unread | 1 read | 2 dismissed]. */
	private save(): void {
		const items = [...this.state]
			.sort(([, first], [, second]) => first.at - second.at)
			.slice(-NOTIFICATION_STATE_LIMIT);
		this.state.clear();
		for (const [id, state] of items) { this.state.set(id, state); }
		const stored = items.map(([id, state]) => [
			id,
			state.at,
			state.dismissed ? 2 : state.read ? 1 : 0
		]);

		try {
			this.storage?.setItem(this.key, JSON.stringify(stored));
		} catch {
			/* The center keeps its state for this window when storage is unavailable. */
		}
	}
}

function samePost(first: NotificationPost, second: NotificationPost): boolean {
	return (
		first.icon === second.icon &&
		first.title === second.title &&
		first.detail === second.detail &&
		first.failure === second.failure &&
		first.at === second.at &&
		JSON.stringify(first.target) === JSON.stringify(second.target)
	);
}
