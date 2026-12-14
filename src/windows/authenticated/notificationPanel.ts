/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { addDisposableListener, isHTMLElement } from '../../vs/base/browser/dom.js';
import { status } from '../../vs/base/browser/ui/aria/aria.js';
import { DisposableStore, Disposable } from '../../vs/base/common/lifecycle.js';
import type { LocalizationValue } from '../../shared/localization.js';
import { createProctorIcon } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import { ILocalizationService } from '../../shared/localization/localization.js';
import type { NotificationTarget } from '../../shared/notificationCenter/notificationCenter.js';
import { INotificationInboxService, type InboxEntry } from './notificationInbox.js';
import { IWorkbenchWindowService } from '../workbench/workbenchServices.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { IAuthenticatedHoverService } from './authenticatedHover.js';
import { IPageFormatService } from './pages/pageFormat.js';
import { IdGenerator } from '../../vs/base/common/idGenerator.js';
import { WorkbenchMotion } from '../workbench/workbenchMotion.js';
import './media/notificationPanel.css';

type Filter = 'all' | 'unread';

const panelIds = new IdGenerator('prctr-notification-center-');

/** Rows of the skeleton shown while the inbox is slow to arrive; the stylesheet sizes each. */
const SKELETON_ROWS = 4;

/**
 * The notification panel the sidebar's bell opens beside the sidebar, its foot level with the bell:
 * the server inbox and this window's results, All or Unread, newest first under Today and
 * Earlier. A row opens what it is about and marks it read; hovering or focusing it offers Mark as
 * read and Dismiss. Show more reads older server notifications. While the server can't be
 * reached the last list stays, says so, and can't be changed. The list scrolls without a visible
 * scrollbar. Escape or a click outside closes it and focus returns to the bell.
 */
export class NotificationPanel extends Disposable {
	readonly element: HTMLElement;

	private readonly title: HTMLElement;
	private readonly tabs: Record<Filter, HTMLButtonElement>;
	private readonly markAll: HTMLButtonElement;
	private readonly settings: HTMLButtonElement;
	private readonly offline: HTMLElement;
	private readonly offlineText: HTMLElement;
	private readonly skeleton: HTMLElement;
	private readonly failed: HTMLElement;
	private readonly retry: HTMLButtonElement;
	private readonly list: HTMLElement;
	private readonly groups: HTMLElement;
	private readonly more: HTMLButtonElement;
	private readonly empty: HTMLElement;
	private readonly emptyTitle: HTMLElement;
	private readonly emptyBody: HTMLElement;
	private readonly rows = this._register(new DisposableStore());
	private readonly id = panelIds.nextId();
	private filter: Filter = 'all';
	private shown = false;
	private readonly motion: WorkbenchMotion;

	/** The bell that opened the panel: the sidebar's or the icon column's. */
	private anchor: HTMLElement;

	constructor(
		host: HTMLElement,
		anchor: HTMLElement,
		private readonly onDidOpenTarget: (target: NotificationTarget) => void,
		private readonly onDidChangeVisibility: (visible: boolean) => void,
		private readonly onDidRequestSettings: () => void,
		@INotificationInboxService private readonly inbox: INotificationInboxService,
		@IWorkbenchWindowService private readonly windowService: IWorkbenchWindowService,
		@ILocalizationService private readonly localization: ILocalizationService,
		@IPageFormatService private readonly format: IPageFormatService,
		@IAuthenticatedHoverService private readonly hover: IAuthenticatedHoverService
	) {
		super();
		this.anchor = anchor;
		this.motion = this._register(new WorkbenchMotion(host.ownerDocument));
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		const ids = {
			title: `${this.id}-title`,
			list: `${this.id}-list`
		};
		this.title = $('h2.prctr-notification-center__title', {
			id: ids.title,
			textContent: this.text('notifications')
		});
		const tab = (filter: Filter, label: AuthenticatedMessage): HTMLButtonElement =>
			$('button.prctr-notification-center__tab', {
				type: 'button',
				textContent: this.text(label),
				data: { filter },
				attrs: { role: 'tab', 'aria-controls': ids.list }
			});
		this.tabs = {
			all: tab('all', 'notificationsAll'),
			unread: tab('unread', 'notificationsUnread')
		};
		const markAllLabel = this.text('notificationsMarkAllRead');
		this.markAll = this.iconButton(document, 'action.confirm', markAllLabel, this._store);
		this.markAll.classList.add('prctr-notification-center__mark-all');
		this.settings = this.iconButton(
			document,
			'account.settings',
			this.text('notificationsSettings'),
			this._store
		);
		const offlineIcon = this._register(
			createProctorIcon(document, { id: 'status.disconnected', size: 14 })
		);
		this.offlineText = $('span');
		this.offline = $(
			'div.prctr-notification-center__offline',
			{ attrs: { role: 'status' } },
			$('span.prctr-notification-center__offline-icon', {}, offlineIcon.element),
			this.offlineText
		);
		this.skeleton = $(
			'div.prctr-notification-center__skeleton',
			{
				attrs: {
					role: 'status',
					'aria-busy': 'true',
					'aria-label': this.text('notificationsLoading')
				}
			},
			...Array.from({ length: SKELETON_ROWS }, () =>
				$(
					'div.prctr-notification-center__skeleton-row',
					{},
					$('span.prctr-notification-center__skeleton-glyph'),
					$(
						'span.prctr-notification-center__skeleton-text',
						{},
						$('span.prctr-notification-center__skeleton-title'),
						$('span.prctr-notification-center__skeleton-detail')
					),
					$('span.prctr-notification-center__skeleton-time')
				)
			)
		);
		const retryIcon = this._register(createProctorIcon(document, { id: 'action.retry', size: 14 }));
		this.retry = $(
			'button.prctr-notification-center__retry',
			{ type: 'button' },
			retryIcon.element,
			$('span', { textContent: this.text('notificationsTryAgain') })
		);
		const binding = this.windowService.binding;
		const institution =
			binding.kind === 'authenticated'
				? binding.identity?.institutionName.trim() || undefined
				: undefined;
		this.failed = $(
			'div.prctr-notification-center__failed',
			{ attrs: { role: 'alert' } },
			$('strong.prctr-notification-center__empty-title', {
				textContent: this.text('notificationsFailedTitle')
			}),
			$('p.prctr-notification-center__empty-body', {
				textContent:
					institution === undefined
						? this.text('notificationsFailedBodyServer')
						: this.text('notificationsFailedBody', { institution })
			}),
			this.retry
		);
		this.groups = $('div.prctr-notification-center__groups');
		this.more = $('button.prctr-notification-center__more', {
			type: 'button',
			textContent: this.text('notificationsShowMore')
		});
		this.list = $(
			'div.prctr-notification-center__list',
			{
				id: ids.list,
				attrs: { role: 'tabpanel', 'aria-labelledby': ids.title }
			},
			this.groups,
			$('div.prctr-notification-center__more-row', {}, this.more)
		);
		this.emptyTitle = $('strong.prctr-notification-center__empty-title');
		this.emptyBody = $('p.prctr-notification-center__empty-body');
		this.empty = $('div.prctr-notification-center__empty', {}, this.emptyTitle, this.emptyBody);
		this.element = $(
			'section.prctr-notification-center',
			{
				hidden: true,
				tabIndex: -1,
				attrs: { role: 'dialog', 'aria-labelledby': ids.title }
			},
			$(
				'div.prctr-notification-center__head',
				{},
				this.title,
				$(
					'div.prctr-notification-center__tabs',
					{ attrs: { role: 'tablist', 'aria-label': this.text('notificationsShow') } },
					this.tabs.all,
					this.tabs.unread
				),
				this.markAll,
				this.settings
			),
			this.offline,
			this.skeleton,
			this.failed,
			this.list,
			this.empty
		);
		host.append(this.element);
		this.registerListeners(document);
	}

	get visible(): boolean {
		return this.shown;
	}

	/** Opens beside the sidebar that holds `anchor`, or closes when open. */
	toggle(anchor: HTMLElement = this.anchor): void {
		if (!this.visible) { this.anchor = anchor; }
		this.setVisible(!this.visible);
	}

	setVisible(visible: boolean, restoreFocus = true): void {
		if (visible === this.shown) { return; }
		this.shown = visible;
		this.onDidChangeVisibility(visible);

		if (!visible) {
			// Focus returns at once; the panel fades out behind it.
			if (restoreFocus) { this.anchor.focus(); }
			this.motion.leave(this.element, () => {
				if (this.shown) { return; }
				this.element.hidden = true;
				this.rows.clear();
			}, { toward: this.anchor });

			return;
		}

		this.element.hidden = false;
		this.element.inert = false;
		this.filter = 'all';
		this.position();
		this.render();
		this.motion.pop(this.element, this.anchor);
		// Focus starts on the chosen tab, so Tab reaches Mark all as read and then the list.
		this.tabs[this.filter].focus();
	}

	private text(
		key: AuthenticatedMessage,
		values?: Readonly<Record<string, LocalizationValue>>
	): string {
		return this.localization.format(m[key], values);
	}

	private registerListeners(document: Document): void {
		this._register(this.inbox.onDidChange(() => this.visible && this.render()));

		for (const filter of ['all', 'unread'] as const) {
			this._register(
				addDisposableListener(this.tabs[filter], 'click', () => this.select(filter))
			);
		}

		this._register(
			addDisposableListener(this.markAll, 'click', () => {
				if (this.markAll.getAttribute('aria-disabled') === 'true') { return; }
				this.inbox.markAllRead();
				status(this.text('notificationsMarkedAllRead'));
				this.tabs[this.filter].focus();
			})
		);
		this._register(
			addDisposableListener(this.settings, 'click', () => {
				this.setVisible(false, false);
				this.onDidRequestSettings();
			})
		);
		this._register(addDisposableListener(this.retry, 'click', () => void this.inbox.retry()));
		this._register(
			addDisposableListener(this.more, 'click', () => {
				this.more.disabled = true;
				void this.inbox.showMore().finally(() => {
					if (this._store.isDisposed) { return; }
					this.more.disabled = false;
					this.render();
				});
			})
		);
		this._register(
			addDisposableListener(this.element, 'keydown', (event) => this.onKeyDown(event))
		);
		this._register(
			addDisposableListener(
				document,
				'pointerdown',
				(event) => {
					const target = event.target;
					// Any element, from whichever realm dispatched the event.
					if (!this.visible || !isHTMLElement(target)) { return; }
					if (this.element.contains(target) || this.anchor.contains(target)) { return; }
					this.setVisible(false, false);
				},
				true
			)
		);
		this._register(
			addDisposableListener(document.defaultView ?? window, 'resize', () => {
				if (this.visible) { this.position(); }
			})
		);
	}

	private select(filter: Filter): void {
		if (filter === this.filter) { return; }
		this.filter = filter;
		this.render();
		this.tabs[filter].focus();
	}

	private onKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			event.preventDefault();
			event.stopPropagation();
			this.setVisible(false);

			return;
		}

		const active = this.element.ownerDocument.activeElement;

		if (isHTMLElement(active) && active.getAttribute('role') === 'tab') {
			if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') { return; }
			event.preventDefault();
			this.select(this.filter === 'all' ? 'unread' : 'all');

			return;
		}

		if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) { return; }
		const rows = [
			...this.list.querySelectorAll<HTMLElement>('.prctr-notification-center__open')
		];
		if (rows.length === 0) { return; }
		const index = isHTMLElement(active) ? rows.indexOf(active) : -1;
		const next =
			event.key === 'Home'
				? 0
				: event.key === 'End'
					? rows.length - 1
					: event.key === 'ArrowDown'
						? Math.min(rows.length - 1, index + 1)
						: Math.max(0, index - 1);
		event.preventDefault();
		rows[next]?.focus();
	}

	/** Beside the sidebar, its foot level with the bell's. */
	private position(): void {
		const sidebar = this.anchor.closest('nav')?.getBoundingClientRect();
		const bell = this.anchor.getBoundingClientRect();
		const height = this.element.ownerDocument.defaultView?.innerHeight ?? bell.bottom;
		this.element.style.insetInlineStart = `${(sidebar?.right ?? bell.right) + 8}px`;
		this.element.style.insetBlockEnd = `${Math.max(8, height - bell.bottom)}px`;
	}

	private render(): void {
		const document = this.element.ownerDocument;
		const focused = document.activeElement;
		const focusedKey =
			isHTMLElement(focused) && this.list.contains(focused)
				? focused.closest<HTMLElement>('.prctr-notification-center__row')?.dataset.key
				: undefined;

		for (const filter of ['all', 'unread'] as const) {
			this.tabs[filter].setAttribute('aria-selected', String(filter === this.filter));
			this.tabs[filter].tabIndex = filter === this.filter ? 0 : -1;
		}

		const state = this.inbox.state;
		const all = this.inbox.entries;
		const offline = state.kind === 'offline';
		const waiting = state.kind === 'loading' || state.kind === 'failed';
		this.markAll.hidden = !all.some((entry) => entry.unread);
		this.markAll.setAttribute('aria-disabled', String(offline));
		this.offline.hidden = !offline;

		if (offline) {
			this.offlineText.textContent = this.text('notificationsOffline', {
				time: this.format.time(state.since)
			});
		}

		this.skeleton.hidden = !(state.kind === 'loading' && state.slow);
		this.failed.hidden = state.kind !== 'failed';
		const entries = this.filter === 'unread' ? all.filter((entry) => entry.unread) : all;
		this.rows.clear();
		this.groups.replaceChildren();
		// Results reported in this window still show while the server inbox is loading or failed.
		this.list.hidden = entries.length === 0;
		this.empty.hidden = waiting || entries.length > 0;
		this.more.parentElement!.hidden = !this.inbox.hasMore || offline;

		if (entries.length === 0) {
			if (waiting) { return; }

			const unreadOnly = this.filter === 'unread' && all.length > 0;
			this.emptyTitle.textContent = this.text(
				unreadOnly ? 'notificationsNoneUnreadTitle' : 'notificationsEmptyTitle'
			);
			this.emptyBody.textContent = unreadOnly ? this.text('notificationsNoneUnreadBody') : '';
			this.emptyBody.hidden = !unreadOnly;

			return;
		}

		const today = entries.filter((entry) => this.format.isToday(entry.at));
		const earlier = entries.filter((entry) => !this.format.isToday(entry.at));
		this.renderGroup('today', this.text('notificationsToday'), today, offline);
		this.renderGroup('earlier', this.text('notificationsEarlier'), earlier, offline);
		if (focusedKey === undefined) { return; }
		const row =
			this.list.querySelector<HTMLElement>(
				`.prctr-notification-center__row[data-key="${CSS.escape(focusedKey)}"] .prctr-notification-center__open`
			) ?? this.list.querySelector<HTMLElement>('.prctr-notification-center__open');
		(row ?? this.tabs[this.filter]).focus();
	}

	private renderGroup(
		key: string,
		label: string,
		entries: readonly InboxEntry[],
		offline: boolean
	): void {
		if (entries.length === 0) { return; }
		const $ = createElementFactory(this.element.ownerDocument);
		const labelId = `${this.id}-${key}`;
		const group = $(
			'div.prctr-notification-center__group',
			{ attrs: { role: 'group', 'aria-labelledby': labelId } },
			$('span.prctr-notification-center__group-label', { id: labelId, textContent: label })
		);
		for (const entry of entries) { group.append(this.renderRow(entry, offline)); }
		this.groups.append(group);
	}

	private renderRow(entry: InboxEntry, offline: boolean): HTMLElement {
		const document = this.element.ownerDocument;
		const $ = createElementFactory(document);
		const icon = this.rows.add(createProctorIcon(document, { id: entry.icon, size: 16 }));
		const stamp = this.format.stamp(entry.at);
		const meta = entry.resolved
			? $('span.prctr-notification-center__state', {
				textContent: this.text('notificationsResolved')
			})
			: $(
				'span.prctr-notification-center__meta',
				{},
				$('time.prctr-notification-center__time', {
					textContent: stamp,
					attrs: { datetime: new Date(entry.at).toISOString() }
				}),
				entry.unread
					? $(
						'span.prctr-notification-center__dot',
						{},
						$('span.prctr-notification-center__hidden', {
							textContent: this.text('notificationsUnread')
						})
					)
					: ''
			);
		const open = $(
			'button.prctr-notification-center__open',
			{ type: 'button' },
			$(
				'span.prctr-notification-center__glyph',
				{ attrs: { 'aria-hidden': 'true' } },
				icon.element
			),
			$(
				'span.prctr-notification-center__text',
				{},
				$('span.prctr-notification-center__row-title', { textContent: entry.title }),
				entry.detail === undefined
					? ''
					: $('span.prctr-notification-center__detail', { textContent: entry.detail })
			),
			meta
		);
		// Changing a server notification needs the server, so offline rows only open.
		const changeable = entry.origin === 'local' || !offline;
		const actions = $('div.prctr-notification-center__actions');

		if (entry.unread && changeable) {
			const read = this.iconButton(
				document,
				'action.confirm',
				this.text('notificationsMarkRead'),
				this.rows
			);
			this.rows.add(addDisposableListener(read, 'click', () => this.inbox.markRead(entry)));
			actions.append(read);
		}

		if (changeable) {
			const dismiss = this.iconButton(
				document,
				'action.close',
				this.text('notificationsDismiss'),
				this.rows
			);
			this.rows.add(addDisposableListener(dismiss, 'click', () => this.inbox.dismiss(entry)));
			actions.append(dismiss);
		}

		this.rows.add(
			addDisposableListener(open, 'click', () => {
				if (changeable) { this.inbox.markRead(entry); }
				if (entry.target === undefined) { return; }
				this.setVisible(false, false);
				this.onDidOpenTarget(entry.target);
			})
		);

		return $(
			'div.prctr-notification-center__row',
			{
				data: {
					key: entry.key,
					unread: String(entry.unread),
					severity: entry.severity,
					resolved: String(entry.resolved),
					actions: String(actions.childElementCount > 0)
				}
			},
			open,
			actions
		);
	}

	private iconButton(
		document: Document,
		id: ProctorIconId,
		label: string,
		store: DisposableStore
	): HTMLButtonElement {
		const $ = createElementFactory(document);
		const icon = store.add(createProctorIcon(document, { id, size: 16 }));
		const button = $(
			'button.prctr-notification-center__icon-button',
			{ type: 'button', attrs: { 'aria-label': label } },
			icon.element
		);
		store.add(this.hover.setupHover(button, label));

		return button;
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
