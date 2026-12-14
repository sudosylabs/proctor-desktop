/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { DomScrollableElement } from '../../vs/base/browser/ui/scrollbar/scrollableElement.js';
import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { LocalizationContext } from '../../shared/localization.js';
import { ScrollbarVisibility } from '../../vs/base/common/scrollable.js';
import { createProctorIcon, type ProctorIconControl } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import type { ProductDestination } from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { AccountPhoto } from './accountPhoto.js';
import { RovingFocus } from './rovingFocus.js';
import type { SidebarNotice } from './sidebarNotice.js';
import type {
	SidebarCount,
	SidebarSection,
	SidebarSelection,
	SidebarViewState
} from './sidebarSections.js';
import './media/expandedSidebar.css';

export type ExpandedSidebarAction = 'collapse' | 'back' | 'forward' | 'account' | 'bell';

interface EntryView {
	readonly button: HTMLButtonElement;
	readonly icon: ProctorIconControl;
	readonly id: ProctorIconId;
	readonly badge: HTMLElement;
}

interface SectionView {
	readonly element: HTMLElement;
	readonly head: HTMLButtonElement;
	readonly headCaret: ProctorIconControl;
	readonly title: HTMLElement;
	/** The title alone, for a section with no other beside it. */
	readonly plain: HTMLElement;
	readonly pages: HTMLElement;
	readonly entries: ReadonlyMap<string, EntryView>;
}

/**
 * The sidebar at its full width: Collapse, Back and Forward at the top; a section for each area
 * the person has, with its pages; any notice; and at the foot the person's picture and name,
 * which open the account menu, and the bell.
 */
export class ExpandedSidebar extends Disposable {
	readonly element: HTMLElement;
	/** Opens the account menu, which is placed above it. */
	readonly account: HTMLButtonElement;
	/** Opens the notification panel, which is placed beside the sidebar. */
	readonly bell: HTMLButtonElement;

	private readonly selectEmitter = this._register(new Emitter<SidebarSelection>());
	readonly onDidSelect: Event<SidebarSelection> = this.selectEmitter.event;
	private readonly toggleEmitter = this._register(new Emitter<ProductDestination>());
	/** A section's heading was pressed: its pages close or open. */
	readonly onDidToggleSection: Event<ProductDestination> = this.toggleEmitter.event;
	private readonly actionEmitter = this._register(new Emitter<ExpandedSidebarAction>());
	readonly onDidRequest: Event<ExpandedSidebarAction> = this.actionEmitter.event;

	private readonly collapse: HTMLButtonElement;
	private readonly back: HTMLButtonElement;
	private readonly forward: HTMLButtonElement;
	private readonly list: HTMLElement;
	private readonly scroll: DomScrollableElement;
	private readonly sections = new Map<ProductDestination, SectionView>();
	private readonly photo: AccountPhoto;
	private readonly bellIcon: ProctorIconControl;
	private readonly bellDot: HTMLElement;
	private readonly roving: RovingFocus;

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		sections: readonly SidebarSection[],
		accountName: string,
		notice: SidebarNotice,
		hover: (target: HTMLElement, label: string, command?: string) => IDisposable
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.collapse = this.iconButton(document, 'collapse', 'action.toggleSidebar', 18, 'collapseSidebar');
		this.collapse.setAttribute('aria-controls', host.id);
		this.collapse.setAttribute('aria-expanded', 'true');
		this.back = this.iconButton(document, 'back', 'action.back', 16, 'back');
		this.forward = this.iconButton(document, 'forward', 'action.forward', 16, 'forward');
		this._register(hover(this.collapse, this.text('collapseSidebar'), 'prctr.authenticated.toggleSidebar'));
		this._register(hover(this.back, this.text('back'), 'prctr.authenticated.navigateBack'));
		this._register(hover(this.forward, this.text('forward'), 'prctr.authenticated.navigateForward'));
		const top = $(
			'div.prctr-expanded-sidebar__top',
			{},
			this.collapse,
			$('span.prctr-expanded-sidebar__spacer'),
			this.back,
			this.forward
		);
		this.list = $('div.prctr-expanded-sidebar__sections');
		for (const section of sections) { this.createSection(section); }
		this.scroll = this._register(
			new DomScrollableElement(this.list, {
				className: 'prctr-expanded-sidebar__scroll',
				horizontal: ScrollbarVisibility.Hidden,
				vertical: ScrollbarVisibility.Auto,
				verticalScrollbarSize: 8,
				useShadows: false
			})
		);
		const noticeIcon = this._register(createProctorIcon(document, { id: 'status.info', size: 16 }));
		const noticeTitle = $('span.prctr-expanded-sidebar__notice-title');
		const noticeRow = $(
			'button.prctr-expanded-sidebar__notice',
			{ type: 'button' },
			noticeIcon.element,
			noticeTitle
		);
		notice.attach({ button: noticeRow, icon: noticeIcon, iconSize: 16, title: noticeTitle });
		this.photo = new AccountPhoto(document, accountName, 28);
		const accountLabel = this.localization.format(m.accountButton, { name: accountName });
		this.account = $(
			'button.prctr-expanded-sidebar__account',
			{
				type: 'button',
				attrs: { 'aria-label': accountLabel, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }
			},
			this.photo.element,
			$('span.prctr-expanded-sidebar__name', { textContent: accountName }),
			this._register(createProctorIcon(document, { id: 'action.openAccountMenu', size: 14 })).element
		);
		this.bellIcon = this._register(createProctorIcon(document, { id: 'area.notifications', size: 18 }));
		this.bellDot = $('span.prctr-expanded-sidebar__bell-dot', { hidden: true, attrs: { 'aria-hidden': 'true' } });
		this.bell = $(
			'button.prctr-expanded-sidebar__bell',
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
		this.element = $(
			'div.prctr-expanded-sidebar',
			{},
			top,
			this.scroll.getDomNode(),
			noticeRow,
			$('div.prctr-expanded-sidebar__foot', {}, this.account, this.bell)
		);
		host.append(this.element);
		this.roving = this._register(new RovingFocus(this.list));
		this.watchScrollRange(host.ownerDocument.defaultView);
		this.registerListeners();
	}

	/** Window size, zoom, a section opening or closing and counts arriving all change what there
	 * is to scroll, and focus moving down the list scrolls it without going through the scroller. */
	private watchScrollRange(view: (Window & typeof globalThis) | null): void {
		if (view !== null) {
			const observer = new view.ResizeObserver(() => this.scroll.scanDomNode());
			observer.observe(this.list);
			for (const section of this.sections.values()) { observer.observe(section.element); }
			this._register({ dispose: () => observer.disconnect() });
		}

		this._register(
			addDisposableListener(this.list, 'scroll', () => {
				// The scroller moves the list on every frame of a smooth scroll; rescanning then
				// would cut it short, so only a move made elsewhere is taken up.
				if (Math.abs(this.list.scrollTop - this.scroll.getScrollPosition().scrollTop) > 1) {
					this.scroll.scanDomNode();
				}
			})
		);
	}

	private text(key: AuthenticatedMessage): string {
		return this.localization.format(m[key]);
	}

	private iconButton(
		document: Document,
		action: ExpandedSidebarAction,
		icon: ProctorIconId,
		size: 16 | 18,
		label: AuthenticatedMessage
	): HTMLButtonElement {
		const $ = createElementFactory(document);

		return $(
			'button.prctr-expanded-sidebar__icon-button',
			{ type: 'button', data: { action }, attrs: { 'aria-label': this.text(label) } },
			this._register(createProctorIcon(document, { id: icon, size })).element
		);
	}

	private createSection(section: SidebarSection): void {
		const document = this.list.ownerDocument;
		const $ = createElementFactory(document);
		const id = `prctr-sidebar-${section.destination}`;
		const headCaret = this._register(createProctorIcon(document, { id: 'action.expand', size: 14 }));
		const title = $('span.prctr-expanded-sidebar__section-title', {
			id: `${id}-title`,
			textContent: this.text(section.title)
		});
		const head = $(
			'button.prctr-expanded-sidebar__head',
			{ type: 'button', attrs: { 'aria-expanded': 'true', 'aria-controls': `${id}-pages` } },
			title,
			headCaret.element
		);
		const plain = $('span.prctr-expanded-sidebar__plain-title', {
			id: `${id}-name`,
			textContent: this.text(section.title)
		});
		const heading = $('h2.prctr-expanded-sidebar__heading', {}, head, plain);
		const pages = $('div.prctr-expanded-sidebar__pages', { id: `${id}-pages` });
		const entries = new Map<string, EntryView>();

		for (const [index, group] of section.groups.entries()) {
			const groupElement = $('div.prctr-expanded-sidebar__group');

			if (group.label !== undefined) {
				const labelId = `${id}-group-${index}`;
				groupElement.setAttribute('role', 'group');
				groupElement.setAttribute('aria-labelledby', labelId);
				groupElement.append(
					$('span.prctr-expanded-sidebar__group-label', { id: labelId, textContent: this.text(group.label) })
				);
			}

			for (const entry of group.entries) {
				const icon = this._register(createProctorIcon(document, { id: entry.icon, size: 18 }));
				const badge = $('span.prctr-expanded-sidebar__count', {
					hidden: true,
					data: { tone: entry.live === true ? 'live' : 'quiet' }
				});
				const button = $(
					'button.prctr-expanded-sidebar__entry',
					{ type: 'button', data: { entry: entry.id } },
					icon.element,
					$('span.prctr-expanded-sidebar__label', { textContent: this.text(entry.label) }),
					badge
				);
				groupElement.append(button);
				entries.set(entry.id, { button, icon, id: entry.icon, badge });
				this._register(
					addDisposableListener(button, 'click', () =>
						this.selectEmitter.fire({ destination: section.destination, entry: entry.id })
					)
				);
			}

			pages.append(groupElement);
		}

		const element = $(
			'section.prctr-expanded-sidebar__section',
			{ data: { destination: section.destination }, attrs: { 'aria-labelledby': title.id } },
			heading,
			pages
		);
		element.hidden = true;
		this.list.append(element);
		this.sections.set(section.destination, { element, head, headCaret, title, plain, pages, entries });
		this._register(addDisposableListener(head, 'click', () => this.toggleEmitter.fire(section.destination)));
	}

	private registerListeners(): void {
		for (const button of [this.collapse, this.back, this.forward]) {
			this._register(
				addDisposableListener(button, 'click', () =>
					this.actionEmitter.fire(button.dataset.action as ExpandedSidebarAction)
				)
			);
		}

		this._register(addDisposableListener(this.account, 'click', () => this.actionEmitter.fire('account')));
		this._register(addDisposableListener(this.bell, 'click', () => this.actionEmitter.fire('bell')));
	}

	render(state: SidebarViewState): void {
		// One section alone needs no heading to open or close it; it is only titled.
		const single = state.destinations.length === 1;
		let current: HTMLButtonElement | undefined;

		for (const [destination, view] of this.sections) {
			const shown = state.destinations.includes(destination);
			const open = single || !state.closed.has(destination);
			view.element.hidden = !shown;
			view.head.hidden = single;
			view.plain.hidden = !single;
			view.element.setAttribute('aria-labelledby', single ? view.plain.id : view.title.id);
			view.head.setAttribute('aria-expanded', String(open));
			view.headCaret.setState({ id: open ? 'action.expand' : 'action.forward', size: 14 });
			view.pages.hidden = !open;

			for (const [id, entry] of view.entries) {
				const selected = state.current.destination === destination && state.current.entry === id;
				entry.icon.setState({ id: entry.id, size: 18, filled: selected });

				if (selected) {
					entry.button.setAttribute('aria-current', 'page');
					if (shown && open) { current = entry.button; }
				} else { entry.button.removeAttribute('aria-current'); }
			}
		}

		this.account.dataset.current = String(state.onAccount);
		this.roving.update(current);
		this.scroll.scanDomNode();
		if (current !== undefined) { this.reveal(current); }
	}

	/** The list scrolls on its own so the current page stays in view. */
	private reveal(button: HTMLButtonElement): void {
		const top = button.offsetTop;
		const viewport = this.scroll.getDomNode().clientHeight;
		const position = this.scroll.getScrollPosition().scrollTop;
		if (viewport === 0 || (top >= position && top + button.offsetHeight <= position + viewport)) { return; }
		this.scroll.setScrollPosition({ scrollTop: Math.max(0, top - Math.round(viewport / 2)) });
	}

	setNavigation(canGoBack: boolean, canGoForward: boolean): void {
		this.back.disabled = !canGoBack;
		this.forward.disabled = !canGoForward;
	}

	setCount(destination: ProductDestination, entry: string, count: SidebarCount | undefined): void {
		const badge = this.sections.get(destination)?.entries.get(entry)?.badge;
		if (badge === undefined) { return; }
		badge.textContent = count?.text ?? '';

		// A bare number means little when read aloud; the label says what it counts.
		if (count?.label !== undefined) {
			badge.setAttribute('role', 'img');
			badge.setAttribute('aria-label', count.label);
		} else {
			badge.removeAttribute('role');
			badge.removeAttribute('aria-label');
		}

		badge.dataset.attention = String(count?.attention === true);
		badge.hidden = count === undefined;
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
		this.bellIcon.setState({ id: 'area.notifications', size: 18, filled: open });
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
