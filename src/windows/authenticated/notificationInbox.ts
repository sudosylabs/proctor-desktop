/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { autorun } from '../../vs/base/common/observable.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type {
	AccountData,
	AccountNotification,
	AccountNotificationSeverity
} from '../../shared/account/accountProtocol.js';
import {
	INotificationCenterService,
	type NotificationTarget
} from '../../shared/notificationCenter/notificationCenter.js';
import { IServerDataService, type QueryState } from '../../shared/serverData/serverData.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import { ILogService } from '../../vs/platform/log/common/log.js';

type InboxPage = Extract<AccountData, { section: 'notifications' }>;

/** One row of the notification panel: an item of the server inbox, or a result reported here. */
export interface InboxEntry {
	/** Unique across both origins. */
	readonly key: string;
	readonly origin: 'server' | 'local';
	readonly id: string;
	readonly icon: ProctorIconId;
	readonly title: string;
	readonly detail: string | undefined;
	readonly severity: AccountNotificationSeverity;
	/** Settled, as a host that answers again; it is drawn quietly and never counts as unread. */
	readonly resolved: boolean;
	readonly at: number;
	readonly unread: boolean;
	readonly target: NotificationTarget | undefined;
}

/**
 * Whether the server inbox can be shown: still on its first read, shown and current, shown from
 * the last good read because the server can't be reached (`since` is when it was read), or not
 * read at all.
 */
export type InboxState =
	| { readonly kind: 'loading'; readonly slow: boolean }
	| { readonly kind: 'ready' }
	| { readonly kind: 'offline'; readonly since: number }
	| { readonly kind: 'failed' };

export const INotificationInboxService =
	createDecorator<INotificationInboxService>('notificationInboxService');

/**
 * The notification panel's list: the person's server inbox, shared with their other devices,
 * together with the results of what they did in this window. Reading and dismissing a server
 * item changes it on the server; the change shows at once and is undone if the server refuses.
 */
export interface INotificationInboxService {
	readonly _serviceBrand: undefined;
	readonly entries: readonly InboxEntry[];
	readonly unreadCount: number;
	readonly state: InboxState;
	/** Older server notifications can be read with {@link showMore}. */
	readonly hasMore: boolean;
	readonly onDidChange: Event<void>;
	markRead(entry: InboxEntry): void;
	markAllRead(): void;
	dismiss(entry: InboxEntry): void;
	showMore(): Promise<void>;
	retry(): Promise<void>;
}

const kindIcons: Readonly<Record<string, ProctorIconId>> = Object.freeze({
	'account.desktop_registered': 'device.desktop',
	'account.role_changed': 'object.access',
	'account.session_ended': 'account.sessions',
	'account.token_expiring': 'object.key',
	'desktop_release.revoked': 'device.desktop',
	'exam_sitting.closed': 'exams.live',
	'exam_sitting.help_waiting': 'exams.live',
	'exam_sitting.needs_attention': 'exams.live',
	'execution_host.unreachable': 'object.disk',
	'job.failed': 'admin.jobs',
	'mail.delivery_failing': 'object.mail',
	'onboarding_import.completed_with_errors': 'object.csv',
	'onboarding_import.failed': 'object.csv'
});

/** Where a server notification's subject is shown. A role change opens nothing. */
export function notificationTarget(
	subject: AccountNotification['subject']
): NotificationTarget | undefined {
	switch (subject?.type) {
		case 'desktop_registration':
		case 'session':
			return { area: 'account', page: 'sessions' };
		case 'personal_access_token':
			return { area: 'account', page: 'tokens' };
		case 'job':
			return { area: 'administration', page: 'job', subject: subject.id };
		case 'onboarding_import':
			return { area: 'administration', page: 'import', subject: subject.id };
		case 'mail_deliveries':
			return { area: 'administration', page: 'mail' };
		case 'execution_host':
			return { area: 'administration', page: 'serverStatus' };
		case 'desktop_compatibility_policy':
			return { area: 'administration', page: 'desktop' };
		case 'exam_sitting':
			return { area: 'management', view: 'sitting', subject: subject.id };
		case 'role_binding':
		case undefined:
			return undefined;
	}
}

export class NotificationInbox extends Disposable implements INotificationInboxService {
	declare readonly _serviceBrand: undefined;

	private readonly changeEmitter = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this.changeEmitter.event;

	private first: InboxPage | undefined;
	/** Older pages read with Show more, in order. */
	private older: InboxPage[] = [];
	private queryState: QueryState = { kind: 'loading', slow: false };
	private lastRead = 0;
	private readonly reading = new Set<string>();
	private readonly dismissing = new Set<string>();
	/** Mark all as read, shown before the server confirms it. */
	private readAllUpTo: number | undefined;
	private loadingMore = false;
	private list: readonly InboxEntry[] = [];
	private unread = 0;
	private readonly refresh: () => Promise<void>;

	constructor(
		@IServerDataService private readonly serverData: IServerDataService,
		@INotificationCenterService private readonly center: INotificationCenterService,
		@ILogService private readonly log: ILogService
	) {
		super();
		const inbox = this._register(
			serverData.observe('account', { kind: 'readNotifications' })
		);
		this.refresh = () => inbox.refresh();
		this._register(
			autorun((reader) => {
				const answer = inbox.data.read(reader);
				const state = inbox.state.read(reader);
				this.queryState = state;

				if (answer?.kind === 'data' && answer.data.section === 'notifications') {
					if (answer.data !== this.first) { this.onFirstPage(answer.data); }
				}

				this.update();
			})
		);
		this._register(center.onDidChange(() => this.update()));
	}

	get entries(): readonly InboxEntry[] {
		return this.list;
	}

	get unreadCount(): number {
		return this.unread;
	}

	get state(): InboxState {
		const state = this.queryState;

		switch (state.kind) {
			case 'loading':
				return { kind: 'loading', slow: state.slow };
			case 'failed':
				return this.first === undefined ? { kind: 'failed' } : { kind: 'offline', since: this.lastRead };
			case 'stale':
				return { kind: 'offline', since: state.since };
			case 'ready':
			case 'refreshing':
				return { kind: 'ready' };
		}
	}

	get hasMore(): boolean {
		return (this.older.at(-1) ?? this.first)?.cursor !== undefined;
	}

	markRead(entry: InboxEntry): void {
		if (!entry.unread) { return; }

		if (entry.origin === 'local') {
			this.center.markRead(entry.id);

			return;
		}

		this.reading.add(entry.id);
		this.update();
		void this.send({ kind: 'markNotificationRead', id: entry.id }, () => this.reading.delete(entry.id));
	}

	markAllRead(): void {
		this.center.markAllRead();
		const upTo = this.first?.syncCursor;
		if (upTo === undefined || this.state.kind !== 'ready') { return; }
		this.readAllUpTo = upTo;
		this.update();
		void this.send({ kind: 'markNotificationsRead', upTo }, () => {
			if (this.readAllUpTo === upTo) { this.readAllUpTo = undefined; }
		});
	}

	dismiss(entry: InboxEntry): void {
		if (entry.origin === 'local') {
			this.center.dismiss(entry.id);

			return;
		}

		this.dismissing.add(entry.id);
		this.update();
		void this.send({ kind: 'dismissNotification', id: entry.id }, () => this.dismissing.delete(entry.id));
	}

	async showMore(): Promise<void> {
		const cursor = (this.older.at(-1) ?? this.first)?.cursor;
		if (cursor === undefined || this.loadingMore) { return; }
		this.loadingMore = true;

		try {
			const answer = await this.serverData.read('account', { kind: 'readNotifications', cursor });
			if (this._store.isDisposed) { return; }

			if (answer.kind === 'data' && answer.data.section === 'notifications') {
				this.older = [...this.older, answer.data];
				this.update();
			}
		} finally {
			this.loadingMore = false;
		}
	}

	retry(): Promise<void> {
		return this.refresh();
	}

	private onFirstPage(page: InboxPage): void {
		this.first = page;
		this.lastRead = Date.now();
		// The server now answers for what was shown before it confirmed.
		this.readAllUpTo = undefined;
		for (const id of [...this.reading]) { if (page.items.some((item) => item.id === id && item.read)) { this.reading.delete(id); } }

		for (const id of [...this.dismissing]) { if (!page.items.some((item) => item.id === id)) { this.dismissing.delete(id); } }
	}

	private async send(
		intent:
			| { readonly kind: 'markNotificationRead'; readonly id: string }
			| { readonly kind: 'markNotificationsRead'; readonly upTo: number }
			| { readonly kind: 'dismissNotification'; readonly id: string },
		undo: () => void
	): Promise<void> {
		const reply = await this.serverData.change('account', intent);
		if (this._store.isDisposed) { return; }

		if (reply.kind === 'error') {
			this.log.warn(`notifications: ${intent.kind} failed (${reply.reason})`);
			undo();
			this.update();
		}
	}

	private update(): void {
		const server = this.serverEntries();
		const local = this.center.entries.map(
			(entry): InboxEntry =>
				Object.freeze({
					key: `local:${entry.id}`,
					origin: 'local',
					id: entry.id,
					icon: entry.icon,
					title: entry.title,
					detail: entry.detail,
					severity: entry.failure ? 'failure' : 'info',
					resolved: false,
					at: entry.at,
					unread: entry.unread,
					target: entry.target
				})
		);
		this.list = Object.freeze([...server, ...local].sort((a, b) => b.at - a.at));
		const shownUnread = server.filter((entry) => entry.unread).length;
		const serverUnread =
			this.readAllUpTo !== undefined
				? 0
				: Math.max(
					shownUnread,
					(this.first?.unreadCount ?? 0) - this.optimisticallyRead()
				);
		this.unread = serverUnread + local.filter((entry) => entry.unread).length;
		this.changeEmitter.fire();
	}

	/** Unread items marked read or dismissed here and not yet confirmed. */
	private optimisticallyRead(): number {
		let count = 0;

		for (const item of this.serverItems()) {
			if (item.read || item.resolved) { continue; }
			if (this.reading.has(item.id) || this.dismissing.has(item.id)) { count++; }
		}

		return count;
	}

	private serverItems(): readonly AccountNotification[] {
		const seen = new Set<string>();
		const items: AccountNotification[] = [];

		for (const page of this.first === undefined ? [] : [this.first, ...this.older]) {
			for (const item of page.items) {
				if (seen.has(item.id)) { continue; }
				seen.add(item.id);
				items.push(item);
			}
		}

		return items;
	}

	private serverEntries(): InboxEntry[] {
		return this.serverItems()
			.filter((item) => !this.dismissing.has(item.id))
			.map((item) =>
				Object.freeze({
					key: `server:${item.id}`,
					origin: 'server',
					id: item.id,
					icon: kindIcons[item.kind] ?? 'area.notifications',
					title: item.title,
					detail: item.body,
					severity: item.severity,
					resolved: item.resolved,
					at: item.updatedAt,
					unread:
						!item.read &&
						!item.resolved &&
						!this.reading.has(item.id) &&
						this.readAllUpTo === undefined,
					target: notificationTarget(item.subject)
				})
			);
	}
}
