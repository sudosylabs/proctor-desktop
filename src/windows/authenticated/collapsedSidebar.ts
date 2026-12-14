/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable, MutableDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { LocalizationContext } from '../../shared/localization.js';
import { createProctorIcon, proctorIconFactory, type ProctorIconControl } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import type { ProductDestination } from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import type { MenuControl, MenuEntry } from '../workbench/controls/menuControl.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { AccountPhoto } from './accountPhoto.js';
import { RovingFocus } from './rovingFocus.js';
import type { SidebarNotice } from './sidebarNotice.js';
import type {
	SidebarCount,
	SidebarEntry,
	SidebarGroup,
	SidebarSection,
	SidebarSelection,
	SidebarViewState
} from './sidebarSections.js';
import './media/collapsedSidebar.css';

export type CollapsedSidebarAction = 'expand' | 'account' | 'bell';

/** One icon: a page, or an Administration group whose pages open as a menu. */
interface IconView {
	readonly destination: ProductDestination;
	readonly button: HTMLButtonElement;
	readonly icon: ProctorIconControl;
	readonly id: ProctorIconId;
	readonly label: string;
	readonly badge: HTMLElement;
	/** The pages the icon stands for: one for a page, several for a group. */
	readonly entries: readonly SidebarEntry[];
	readonly group?: SidebarGroup;
}

/**
 * The sidebar collapsed to a column of icons: Expand at the top, an icon for each page (one for
 * each Administration group, whose pages open as a menu beside it), and at the foot any notice,
 * the bell and the person's picture.
 */
export class CollapsedSidebar extends Disposable {
	readonly element: HTMLElement;
	readonly expand: HTMLButtonElement;
	readonly account: HTMLButtonElement;
	readonly bell: HTMLButtonElement;

	private readonly selectEmitter = this._register(new Emitter<SidebarSelection>());
	readonly onDidSelect: Event<SidebarSelection> = this.selectEmitter.event;
	private readonly actionEmitter = this._register(new Emitter<CollapsedSidebarAction>());
	readonly onDidRequest: Event<CollapsedSidebarAction> = this.actionEmitter.event;

	private readonly sections = new Map<ProductDestination, HTMLElement>();
	private readonly icons: IconView[] = [];
	private readonly counts = new Map<string, SidebarCount>();
	private readonly photo: AccountPhoto;
	private readonly bellIcon: ProctorIconControl;
	private readonly bellDot: HTMLElement;
	private readonly roving: RovingFocus;
	private readonly list: HTMLElement;
	private readonly openGroup = this._register(new MutableDisposable());
	private state: SidebarViewState | undefined;

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		sections: readonly SidebarSection[],
		accountName: string,
		notice: SidebarNotice,
		private readonly menu: MenuControl,
		private readonly hover: (target: HTMLElement, label: string, command?: string) => IDisposable
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.expand = $(
			'button.prctr-collapsed-sidebar__expand',
			{
				type: 'button',
				attrs: { 'aria-label': this.text('expandSidebar'), 'aria-expanded': 'false' }
			},
			this._register(createProctorIcon(document, { id: 'action.toggleSidebar', size: 20 })).element
		);
		this._register(hover(this.expand, this.text('expandSidebar'), 'prctr.authenticated.toggleSidebar'));
		this.list = $('div.prctr-collapsed-sidebar__sections');
		for (const section of sections) { this.createSection(section); }
		const noticeIcon = this._register(createProctorIcon(document, { id: 'status.info', size: 20 }));
		const noticeButton = $(
			'button.prctr-collapsed-sidebar__notice',
			{ type: 'button' },
			noticeIcon.element
		);
		notice.attach({ button: noticeButton, icon: noticeIcon, iconSize: 20 });
		this.bellIcon = this._register(createProctorIcon(document, { id: 'area.notifications', size: 20 }));
		this.bellDot = $('span.prctr-collapsed-sidebar__bell-dot', { hidden: true, attrs: { 'aria-hidden': 'true' } });
		this.bell = $(
			'button.prctr-collapsed-sidebar__bell',
			{
				type: 'button',
				attrs: {
					'aria-label': this.text('notifications'),
					'aria-haspopup': 'dialog',
					'aria-expanded': 'false'
				}
			},
			this.bellIcon.element,
			this.bellDot
		);
		this._register(hover(this.bell, this.text('notifications')));
		this.photo = new AccountPhoto(document, accountName, 28);
		const accountLabel = this.localization.format(m.accountButton, { name: accountName });
		this.account = $(
			'button.prctr-collapsed-sidebar__account',
			{
				type: 'button',
				attrs: { 'aria-label': accountLabel, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }
			},
			this.photo.element
		);
		this._register(hover(this.account, accountName));
		this.element = $(
			'div.prctr-collapsed-sidebar',
			{},
			$('div.prctr-collapsed-sidebar__top', {}, this.expand),
			this.list,
			$('div.prctr-collapsed-sidebar__foot', {}, noticeButton, this.bell, this.account)
		);
		host.append(this.element);
		this.roving = this._register(new RovingFocus(this.list));
		this.registerListeners();
	}

	private text(key: AuthenticatedMessage, values?: Readonly<Record<string, string>>): string {
		return this.localization.format(m[key], values);
	}

	private createSection(section: SidebarSection): void {
		const document = this.list.ownerDocument;
		const $ = createElementFactory(document);
		const element = $('div.prctr-collapsed-sidebar__section', {
			data: { destination: section.destination },
			attrs: { role: 'group', 'aria-label': this.text(section.title) }
		});
		element.hidden = true;

		for (const group of section.groups) {
			// Administration has too many pages for a column; each group is one icon.
			if (group.label !== undefined && group.icon !== undefined) {
				element.append(this.createIcon(section.destination, group.icon, this.text(group.label), group.entries, group));
				continue;
			}

			for (const entry of group.entries) {
				element.append(this.createIcon(section.destination, entry.icon, this.text(entry.label), [entry]));
			}
		}

		this.list.append(element);
		this.sections.set(section.destination, element);
	}

	private createIcon(
		destination: ProductDestination,
		id: ProctorIconId,
		label: string,
		entries: readonly SidebarEntry[],
		group?: SidebarGroup
	): HTMLButtonElement {
		const document = this.list.ownerDocument;
		const $ = createElementFactory(document);
		const icon = this._register(createProctorIcon(document, { id, size: 20 }));
		const badge = $('span.prctr-collapsed-sidebar__count', {
			hidden: true,
			attrs: { 'aria-hidden': 'true' },
			data: { tone: entries[0]?.live === true ? 'live' : 'quiet' }
		});
		const button = $(
			'button.prctr-collapsed-sidebar__item',
			{ type: 'button', attrs: { 'aria-label': label } },
			icon.element,
			badge
		);

		if (group !== undefined) {
			button.setAttribute('aria-haspopup', 'menu');
			button.setAttribute('aria-expanded', 'false');
		}

		const view: IconView = { destination, button, icon, id, label, badge, entries, ...(group === undefined ? {} : { group }) };
		this.icons.push(view);
		this._register(this.hover(button, label));
		this._register(
			addDisposableListener(button, 'click', () => {
				if (group !== undefined) { this.showGroup(view); }
				else if (entries[0] !== undefined) { this.selectEmitter.fire({ destination, entry: entries[0].id }); }
			})
		);

		return button;
	}

	/** A group's pages, as a menu beside the column, titled with the group. */
	private showGroup(view: IconView): void {
		const group = view.group;
		if (group === undefined) { return; }
		const current = this.state?.current;
		const entries: MenuEntry[] = group.entries.map((entry) => {
			const count = this.counts.get(`${view.destination}/${entry.id}`);

			const label = this.text(entry.label);
			const shown = current?.destination === view.destination && current.entry === entry.id;

			return {
				label,
				...(shown
					? {
						trailingIcon: proctorIconFactory('action.confirm', 16),
						accessibleLabel: this.text('currentPage', { label })
					}
					: {}),
				icon: proctorIconFactory(entry.icon, 16),
				...(count === undefined ? {} : { hint: count.text }),
				run: () => this.selectEmitter.fire({ destination: view.destination, entry: entry.id })
			};
		});
		view.button.setAttribute('aria-expanded', 'true');
		this.menu.show(view.button, entries, view.label, {
			beside: this.element,
			minWidth: 220,
			title: view.label
		});
		this.openGroup.value = this.menu.onDidChangeVisibility((visible) => {
			if (visible) { return; }
			view.button.setAttribute('aria-expanded', 'false');
			this.openGroup.clear();
		});
	}

	private registerListeners(): void {
		this._register(addDisposableListener(this.expand, 'click', () => this.actionEmitter.fire('expand')));
		this._register(addDisposableListener(this.account, 'click', () => this.actionEmitter.fire('account')));
		this._register(addDisposableListener(this.bell, 'click', () => this.actionEmitter.fire('bell')));
	}

	render(state: SidebarViewState): void {
		this.state = state;
		let current: HTMLButtonElement | undefined;

		for (const [destination, element] of this.sections) { element.hidden = !state.destinations.includes(destination); }

		for (const view of this.icons) {
			const selected =
				state.current.destination === view.destination &&
				view.entries.some((entry) => entry.id === state.current.entry);
			view.icon.setState({ id: view.id, size: 20, filled: selected });
			view.button.dataset.current = String(selected);

			if (selected) {
				if (view.group === undefined) { view.button.setAttribute('aria-current', 'page'); }
				if (state.destinations.includes(view.destination)) { current = view.button; }
			} else { view.button.removeAttribute('aria-current'); }

			this.renderCount(view);
		}

		this.account.dataset.current = String(state.onAccount);
		this.roving.update(current);
	}

	setCount(destination: ProductDestination, entry: string, count: SidebarCount | undefined): void {
		const key = `${destination}/${entry}`;

		if (count === undefined) { this.counts.delete(key); }
		else { this.counts.set(key, count); }

		for (const view of this.icons) {
			if (view.destination === destination && view.entries.some((candidate) => candidate.id === entry)) { this.renderCount(view); }
		}
	}

	/** An icon shows its page's count; a group shows a failure first, then the first count. */
	private renderCount(view: IconView): void {
		const counts = view.entries
			.map((entry) => this.counts.get(`${view.destination}/${entry.id}`))
			.filter((count): count is SidebarCount => count !== undefined);
		const count = counts.find((candidate) => candidate.attention) ?? counts[0];
		view.badge.hidden = count === undefined;
		view.badge.textContent = count?.text ?? '';
		view.badge.dataset.attention = String(count?.attention === true);
		const spoken = count === undefined ? undefined : (count.label ?? count.text);
		const selected = view.button.dataset.current === 'true' && view.group !== undefined;
		const name = spoken === undefined ? view.label : this.text('pageCount', { label: view.label, count: spoken });
		view.button.setAttribute('aria-label', selected ? this.text('currentPage', { label: name }) : name);
	}

	setPhoto(dataUrl: string | undefined): void {
		this.photo.setPhoto(dataUrl);
	}

	setUnread(count: number, label: string): void {
		this.bellDot.hidden = count <= 0;
		this.bell.setAttribute('aria-label', label);
	}

	setNotificationsOpen(open: boolean): void {
		this.bell.setAttribute('aria-expanded', String(open));
		this.bellIcon.setState({ id: 'area.notifications', size: 20, filled: open });
	}

	setAccountMenuOpen(open: boolean): void {
		this.account.setAttribute('aria-expanded', String(open));
	}

	focus(): void {
		this.roving.focus();
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
