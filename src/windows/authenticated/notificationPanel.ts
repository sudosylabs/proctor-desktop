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
import {
	INotificationCenterService,
	type NotificationEntry,
	type NotificationTarget
} from '../../shared/notificationCenter/notificationCenter.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { IAuthenticatedHoverService } from './authenticatedHover.js';
import { IPageFormatService } from './pages/pageFormat.js';
import { IdGenerator } from '../../vs/base/common/idGenerator.js';
import { WorkbenchMotion } from '../workbench/workbenchMotion.js';
import './media/notificationPanel.css';

type Filter = 'all' | 'unread';

const panelIds = new IdGenerator('prctr-notification-center-');

/**
 * The notification panel the rail's bell opens beside the rail, its foot level with the bell:
 * All or Unread, newest first under Today and Earlier. A row opens what it is about and marks it
 * read; hovering or focusing it offers Mark as read and Dismiss. The list scrolls without a
 * visible scrollbar. Escape or a click outside closes it and focus returns to the bell.
 */
export class NotificationPanel extends Disposable {
	readonly element: HTMLElement;

	private readonly title: HTMLElement;
	private readonly tabs: Record<Filter, HTMLButtonElement>;
	private readonly markAll: HTMLButtonElement;
	private readonly list: HTMLElement;
	private readonly empty: HTMLElement;
	private readonly emptyTitle: HTMLElement;
	private readonly emptyBody: HTMLElement;
	private readonly rows = this._register(new DisposableStore());
	private readonly id = panelIds.nextId();
	private filter: Filter = 'all';
	private shown = false;
	private readonly motion: WorkbenchMotion;

	constructor(
		host: HTMLElement,
		private readonly anchor: HTMLElement,
		private readonly onDidOpenTarget: (target: NotificationTarget) => void,
		private readonly onDidChangeVisibility: (visible: boolean) => void,
		@INotificationCenterService private readonly center: INotificationCenterService,
		@ILocalizationService private readonly localization: ILocalizationService,
		@IPageFormatService private readonly format: IPageFormatService,
		@IAuthenticatedHoverService private readonly hover: IAuthenticatedHoverService
	) {
		super();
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
		this.list = $('div.prctr-notification-center__list', {
			id: ids.list,
			attrs: { role: 'tabpanel', 'aria-labelledby': ids.title }
		});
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
				this.markAll
			),
			this.list,
			this.empty
		);
		host.append(this.element);
		this.registerListeners(document);
	}

	get visible(): boolean {
		return this.shown;
	}

	toggle(): void {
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
		this._register(this.center.onDidChange(() => this.visible && this.render()));

		for (const filter of ['all', 'unread'] as const) {
			this._register(
				addDisposableListener(this.tabs[filter], 'click', () => this.select(filter))
			);
		}

		this._register(
			addDisposableListener(this.markAll, 'click', () => {
				this.center.markAllRead();
				status(this.text('notificationsMarkedAllRead'));
				this.tabs[this.filter].focus();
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

	/** Beside the rail, its foot level with the bell's. */
	private position(): void {
		const rail = this.element.parentElement?.getBoundingClientRect();
		const bell = this.anchor.getBoundingClientRect();
		const height = this.element.ownerDocument.defaultView?.innerHeight ?? bell.bottom;
		this.element.style.insetInlineStart = `${(rail?.right ?? bell.right) + 8}px`;
		this.element.style.insetBlockEnd = `${Math.max(8, height - bell.bottom)}px`;
	}

	private render(): void {
		const document = this.element.ownerDocument;
		const focused = document.activeElement;
		const focusedId =
			isHTMLElement(focused) && this.list.contains(focused)
				? focused.closest<HTMLElement>('.prctr-notification-center__row')?.dataset.id
				: undefined;

		for (const filter of ['all', 'unread'] as const) {
			this.tabs[filter].setAttribute('aria-selected', String(filter === this.filter));
			this.tabs[filter].tabIndex = filter === this.filter ? 0 : -1;
		}

		const all = this.center.entries;
		this.markAll.hidden = !all.some((entry) => entry.unread);
		const entries = this.filter === 'unread' ? all.filter((entry) => entry.unread) : all;
		this.rows.clear();
		this.list.replaceChildren();
		this.list.hidden = entries.length === 0;
		this.empty.hidden = entries.length > 0;

		if (entries.length === 0) {
			const unreadOnly = this.filter === 'unread' && all.length > 0;
			this.emptyTitle.textContent = this.text(
				unreadOnly ? 'notificationsNoneUnreadTitle' : 'notificationsEmptyTitle'
			);
			this.emptyBody.textContent = this.text(
				unreadOnly ? 'notificationsNoneUnreadBody' : 'notificationsEmptyBody'
			);

			return;
		}

		const today = entries.filter((entry) => this.format.isToday(entry.at));
		const earlier = entries.filter((entry) => !this.format.isToday(entry.at));
		this.renderGroup('today', this.text('notificationsToday'), today);
		this.renderGroup('earlier', this.text('notificationsEarlier'), earlier);
		if (focusedId === undefined) { return; }
		const row =
			this.list.querySelector<HTMLElement>(
				`.prctr-notification-center__row[data-id="${CSS.escape(focusedId)}"] .prctr-notification-center__open`
			) ?? this.list.querySelector<HTMLElement>('.prctr-notification-center__open');
		(row ?? this.tabs[this.filter]).focus();
	}

	private renderGroup(key: string, label: string, entries: readonly NotificationEntry[]): void {
		if (entries.length === 0) { return; }
		const $ = createElementFactory(this.element.ownerDocument);
		const labelId = `${this.id}-${key}`;
		const group = $(
			'div.prctr-notification-center__group',
			{ attrs: { role: 'group', 'aria-labelledby': labelId } },
			$('span.prctr-notification-center__group-label', { id: labelId, textContent: label })
		);
		for (const entry of entries) { group.append(this.renderRow(entry)); }
		this.list.append(group);
	}

	private renderRow(entry: NotificationEntry): HTMLElement {
		const document = this.element.ownerDocument;
		const $ = createElementFactory(document);
		const icon = this.rows.add(createProctorIcon(document, { id: entry.icon, size: 16 }));
		const stamp = this.format.stamp(entry.at);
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
			$(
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
			)
		);
		const actions = $('div.prctr-notification-center__actions');

		if (entry.unread) {
			const read = this.iconButton(
				document,
				'action.confirm',
				this.text('notificationsMarkRead'),
				this.rows
			);
			this.rows.add(
				addDisposableListener(read, 'click', () => this.center.markRead(entry.id))
			);
			actions.append(read);
		}

		const dismiss = this.iconButton(
			document,
			'action.close',
			this.text('notificationsDismiss'),
			this.rows
		);
		this.rows.add(addDisposableListener(dismiss, 'click', () => this.center.dismiss(entry.id)));
		actions.append(dismiss);
		this.rows.add(
			addDisposableListener(open, 'click', () => {
				this.center.markRead(entry.id);
				if (entry.target === undefined) { return; }
				this.setVisible(false, false);
				this.onDidOpenTarget(entry.target);
			})
		);

		return $(
			'div.prctr-notification-center__row',
			{
				data: { id: entry.id, unread: String(entry.unread), failure: String(entry.failure) }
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
