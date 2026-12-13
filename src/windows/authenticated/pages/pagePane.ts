/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { MenuControl } from '../../workbench/controls/menuControl.js';
import { DomScrollableElement } from '../../../vs/base/browser/ui/scrollbar/scrollableElement.js';
import { ToastHost } from '../../workbench/controls/toastHost.js';
import { Event } from '../../../vs/base/common/event.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../vs/base/common/lifecycle.js';
import { ScrollbarVisibility } from '../../../vs/base/common/scrollable.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { ServiceCollection } from '../../../vs/platform/instantiation/common/serviceCollection.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { IWorkbenchOverlayService } from '../../workbench/workbenchServices.js';
import { IPageFormatService } from './pageFormat.js';
import { INotificationCenterService } from '../../../shared/notificationCenter/notificationCenter.js';
import { isProfilePhotoDataUrl } from '../../../shared/account/profilePhoto.js';
import {
	IPagePaneContext,
	PagePaneContext,
	type PageHeading,
	type PageRecordPart,
	type PageSide
} from './pagePaneContext.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { WorkbenchMotion } from '../../workbench/workbenchMotion.js';
import './media/pagePane.css';

/** One page in the content area. Its pane shows it and says when it is visible. */
export interface PageView extends IDisposable {
	setVisible(visible: boolean): void;
}

/** What a pane shows: one page's heading, description and content. */
/** How far a record rises as you go into it, and a side panel slides in from the edge, in pixels. */
const RECORD_RISE = 8;
const SIDE_SLIDE = 16;

export interface PageContent {
	/** Names the page in the DOM, as in `data-page`, and in its heading's id. */
	readonly id: string;
	readonly title: string;
	readonly description: string;
	/**
	 * The page column: `narrow` (760) for Account's reading pages, `record` (880) for one record,
	 * `wide` (1080) for tables and lists.
	 */
	readonly width?: 'narrow' | 'record' | 'wide';
	/** Builds the page into the pane's body and header actions with the pane's services. */
	create(
		instantiationService: IInstantiationService,
		body: HTMLElement,
		headerActions: HTMLElement
	): PageView;
}

export interface PagePaneOptions {
	/** The area's own root class, which scopes its page styles. */
	readonly className: string;
	/** How the area's failure reasons read in sections and dialogs. */
	describeFailure(reason: string): string;
	/**
	 * Changing page crossfades in place, as the area's accepted motion draws it, and going into a
	 * record from a list rises into place.
	 */
	readonly crossfade?: boolean;
}

/**
 * The pane that shows one area's pages in the content area: the page heading and
 * description, the page's own actions, and one scrolling page body, with the row
 * menu, toasts and focus every page shares. Each page is built afresh; page state
 * lives only for the window session and is never restored.
 */
export class PagePane extends Disposable {
	readonly element: HTMLElement;

	private readonly viewport: HTMLElement;
	private readonly content: HTMLElement;
	private readonly motion: WorkbenchMotion;
	/** The page shown before is fading out over the one being built. */
	private replacing = false;
	/** The page arriving after another, until it has faded in. */
	private entering: Animation | undefined;
	private disposing = false;
	private readonly crossfade: boolean;
	private readonly scroll: DomScrollableElement;
	private readonly heading: HTMLHeadingElement;
	private readonly description: HTMLElement;
	private readonly record: HTMLElement;
	private readonly headerActions: HTMLElement;
	private readonly body: HTMLElement;
	private readonly trail: HTMLElement;
	private readonly initials: HTMLElement;
	private readonly status: HTMLElement;
	private readonly trailStore = this._register(new DisposableStore());
	private readonly menu: MenuControl;
	/** Creates the pane's pages with its row menu, toasts and focus in scope. */
	/** Creates what lives as long as the pane, beside its pages, such as a toast it keeps. */
	readonly scopedInstantiationService: IInstantiationService;
	private readonly page = this._register(new MutableDisposable<PageView>());
	private visible = false;
	/** The record shown beside the page: its panel, header and content. */
	private readonly side: HTMLElement;
	private readonly sideBody: HTMLElement;
	private readonly sideOpen: ButtonControl;
	private readonly sideStore = this._register(new MutableDisposable<DisposableStore>());
	private sideShown: PageSide | undefined;

	constructor(
		document: Document,
		options: PagePaneOptions,
		@IInstantiationService instantiationService: IInstantiationService,
		@IWorkbenchOverlayService overlays: IWorkbenchOverlayService,
		@IPageFormatService format: IPageFormatService,
		@INotificationCenterService notifications: INotificationCenterService
	) {
		super();
		const $ = createElementFactory(document);
		this.motion = this._register(new WorkbenchMotion(document));
		this.heading = $('h1.prctr-page-pane__title', { tabIndex: -1 });
		this.description = $('p.prctr-page-pane__description');
		this.record = $('p.prctr-page-pane__record', { hidden: true });
		this.headerActions = $('div.prctr-page-pane__header-actions');
		this.body = $('div.prctr-page-pane__body');
		this.trail = $('nav.prctr-page-pane__trail', {
			hidden: true,
			attrs: { 'aria-label': format.text('pageTrail') }
		});
		this.initials = $('span.prctr-page-pane__initials', {
			hidden: true,
			attrs: { 'aria-hidden': 'true' }
		});
		this.status = $('span.prctr-page-pane__status', { hidden: true });
		const header = $(
			'header.prctr-page-pane__header',
			{},
			this.initials,
			$(
				'div.prctr-page-pane__heading',
				{},
				$('div.prctr-page-pane__title-row', {}, this.heading, this.status),
				this.record,
				this.description
			),
			this.headerActions
		);
		this.content = $('div.prctr-page-pane__content', {}, this.trail, header, this.body);
		this.viewport = $('div.prctr-page-pane__viewport', { tabIndex: -1 }, this.content);
		this.scroll = this._register(
			new DomScrollableElement(this.viewport, {
				className: 'prctr-page-pane__scroll',
				horizontal: ScrollbarVisibility.Hidden,
				vertical: ScrollbarVisibility.Auto,
				verticalScrollbarSize: 8,
				useShadows: false
			})
		);
		// A record opened from a row sits beside the page, as the boards draw it.
		this.sideBody = $('div.prctr-page-pane__side-body');
		const sideHeader = $('div.prctr-page-pane__side-header');
		this.side = $(
			'aside.prctr-page-pane__side',
			{ hidden: true, tabIndex: -1 },
			sideHeader,
			this.sideBody
		);
		this.sideOpen = this._register(
			new ButtonControl(sideHeader, {
				variant: 'secondary',
				size: 'small',
				label: format.text('sideOpenFull'),
				icon: proctorIconFactory('action.openExternal', 14)
			})
		);
		this._register(this.sideOpen.onDidRequest(() => this.sideShown?.openFull?.()));
		const close = $('button.prctr-page-pane__side-close', {
			type: 'button',
			attrs: { 'aria-label': format.text('sideClose') }
		});
		close.append(
			this._register(createProctorIcon(document, { id: 'action.close', size: 16 })).element
		);
		sideHeader.append(close);
		this._register(addDisposableListener(close, 'click', () => this.closeSide(true)));
		this._register(
			addDisposableListener(this.side, 'keydown', (event) => {
				if (event.key !== 'Escape' || event.defaultPrevented) { return; }
				event.preventDefault();
				this.closeSide(true);
			})
		);
		this.element = $('section.prctr-page-pane', {}, this.scroll.getDomNode(), this.side);
		this.element.classList.add(options.className);
		this.crossfade = options.crossfade === true;
		this.menu = this._register(
			new MenuControl(this.element, {
				canInteract: () => !overlays.visible,
				onDidChangeInteraction: Event.map(overlays.onDidChangeVisibility, () => undefined),
				restoreFocus: () => this.focus(),
				onActionError: () => undefined
			})
		);
		const toasts = this._register(
			new ToastHost(this.element, {
				dismissLabel: format.text('dismiss'),
				dismissIcon: proctorIconFactory('action.close', 14)
			})
		);
		const context = instantiationService.createInstance(
			PagePaneContext,
			document,
			this.menu,
			toasts,
			format.text('retry'),
			format.text('undo'),
			format.text('closeDialog'),
			() => this.focus(),
			(reason) => options.describeFailure(reason),
			(heading) => this.setHeading(heading),
			(notification) => notifications.post(notification),
			{ show: (side) => this.showSide(side), close: () => this.closeSide(true) },
			(element) => this.reveal(element)
		);
		this.scopedInstantiationService = this._register(
			instantiationService.createChild(new ServiceCollection([IPagePaneContext, context]))
		);
		this.registerListeners();
	}

	private registerListeners(): void {
		const observer = new ResizeObserver(() => this.scroll.scanDomNode());
		observer.observe(this.viewport);
		observer.observe(this.body);
		this._register({ dispose: () => observer.disconnect() });
		this._register(
			addDisposableListener(this.viewport, 'scroll', () => {
				this.scroll.scanDomNode();
				// A menu stays beside its row; scrolling closes it rather than leaving it behind.
				if (this.menu.visible) { this.menu.hide(false); }
			})
		);
		this._register(
			addDisposableListener(this.viewport, 'keydown', (event) => this.onKeyDown(event))
		);
	}

	/** Page keys scroll the page when focus is not in a control. */
	private onKeyDown(event: KeyboardEvent): void {
		if (
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey
		) { return; }

		if (
			event.target instanceof HTMLElement &&
			event.target.closest('input,textarea,select,button,[role="img"]')
		) { return; }

		const positions: Record<string, number> = {
			PageDown: this.viewport.scrollTop + this.viewport.clientHeight,
			PageUp: this.viewport.scrollTop - this.viewport.clientHeight,
			Home: 0,
			End: this.viewport.scrollHeight
		};
		const position = positions[event.key];
		if (position === undefined) { return; }
		event.preventDefault();
		this.scroll.setScrollPosition({ scrollTop: position });
	}

	/** Scrolls the page's own scrollbar, never the frame around it, so the top bar stays put. */
	private reveal(element: HTMLElement): void {
		const offset = element.getBoundingClientRect().top - this.viewport.getBoundingClientRect().top;
		this.scroll.setScrollPosition({ scrollTop: this.viewport.scrollTop + offset - 24 });
	}

	private showSide(side: PageSide): void {
		const previous = this.sideShown;
		this.sideShown = side;
		const store = new DisposableStore();
		this.sideStore.value = store;
		previous?.onDidClose?.();
		this.sideBody.replaceChildren();
		this.side.setAttribute('aria-label', side.label);
		this.sideOpen.element.hidden = side.openFull === undefined;
		side.render(this.sideBody, store);
		this.side.hidden = false;
		this.scroll.scanDomNode();

		// The list makes room at once; the panel slides in from the edge, or, already open,
		// crossfades to the next record.
		if (previous === undefined) { this.motion.slideIn(this.side, SIDE_SLIDE); }
		else { this.motion.fadeIn(this.sideBody); }
	}

	/** Closes the side panel; `animate` slides it back out, as a person closing it sees. */
	private closeSide(animate = false): void {
		const shown = this.sideShown;
		if (shown === undefined) { return; }
		this.sideShown = undefined;

		const hide = (): void => {
			this.sideStore.clear();
			this.sideBody.replaceChildren();
			this.side.hidden = true;
			this.scroll.scanDomNode();
		};

		if (animate) { this.motion.leaveInPlace(this.side, hide, { slide: SIDE_SLIDE }); }
		else { this.motion.stop(this.side); hide(); }

		shown.onDidClose?.();
	}

	/** Builds a page afresh in place of the one shown. */
	show(content: PageContent): void {
		const deeper = content.width === 'record' && this.element.dataset.width !== 'record';
		this.closeSide();
		this.clear();
		this.element.dataset.page = content.id;
		this.element.dataset.width = content.width ?? 'narrow';
		this.heading.id = `prctr-page-${content.id}-title`;
		this.element.setAttribute('aria-labelledby', this.heading.id);
		this.setHeading({ title: content.title, description: content.description });
		this.page.value = content.create(
			this.scopedInstantiationService,
			this.body,
			this.headerActions
		);
		this.page.value.setVisible(this.visible);
		this.scroll.setScrollPosition({ scrollTop: 0 });

		// Pages are peers: the old one fades out, then the new one fades in, in place. Only going
		// into a record from a list rises, so depth reads as depth.
		if (this.replacing) {
			this.replacing = false;
			this.entering = deeper
				? this.motion.riseAfterQuickLeave(this.content, RECORD_RISE)
				: this.motion.fadeInAfterQuickLeave(this.content);
		}
	}

	/** Renames the shown page, such as when a record's page learns the record's name. */
	setHeading(heading: PageHeading): void {
		this.heading.textContent = heading.title;
		this.description.textContent = heading.description;
		this.description.hidden = heading.description.length === 0;

		if (isProfilePhotoDataUrl(heading.photo)) {
			const image = createElementFactory(this.initials.ownerDocument)('img', {
				alt: '',
				src: heading.photo,
				draggable: false
			});
			this.initials.replaceChildren(image);
		} else { this.initials.textContent = heading.initials ?? ''; }

		this.initials.hidden = heading.initials === undefined && heading.photo === undefined;
		const status = heading.status;
		this.status.textContent = status?.text ?? '';
		this.status.dataset.tone = status?.tone ?? 'neutral';
		this.status.hidden = status === undefined;
		this.renderRecord(heading.record ?? []);
		this.renderTrail(heading.trail ?? []);
	}

	private renderRecord(record: readonly PageRecordPart[]): void {
		const $ = createElementFactory(this.record.ownerDocument);
		this.record.replaceChildren();
		record.forEach((part, index) => {
			if (index > 0) {
				this.record.append(
					$('span.prctr-page-pane__record-separator', {
						textContent: '·',
						attrs: { 'aria-hidden': 'true' }
					})
				);
			}

			this.record.append(
				typeof part === 'string'
					? $('span', { textContent: part })
					: 'mono' in part
						? $('span.prctr-page-pane__record-mono', { textContent: part.text })
						: $('span.prctr-page-pane__record-word', {
							textContent: part.text,
							data: { tone: part.tone }
						})
			);
		});
		this.record.hidden = record.length === 0;
	}

	private renderTrail(trail: NonNullable<PageHeading['trail']>): void {
		this.trailStore.clear();
		const $ = createElementFactory(this.trail.ownerDocument);
		this.trail.replaceChildren();
		this.trail.hidden = trail.length === 0;

		for (const step of trail) {
			const link = $('button.prctr-page-pane__trail-step', {
				type: 'button',
				textContent: step.label
			});
			this.trailStore.add(addDisposableListener(link, 'click', () => step.open()));
			const separator = this.trailStore.add(
				createProctorIcon(this.trail.ownerDocument, { id: 'action.forward', size: 12 })
			);
			separator.element.setAttribute('aria-hidden', 'true');
			this.trail.append(link, separator.element);
		}

		if (trail.length > 0) {
			this.trail.append(
				$('span.prctr-page-pane__trail-current', {
					textContent: this.heading.textContent ?? '',
					attrs: { 'aria-current': 'page' }
				})
			);
		}
	}

	clear(): void {
		// The host hides the pane while it swaps pages, within one frame, so the page shown last
		// is the one to fade out whether or not the pane is visible right now.
		if (this.crossfade && this.page.value !== undefined && !this.disposing) {
			// A page still fading in was never seen, so the one already leaving stays the one to go.
			if (this.entering?.playState === 'running') { this.replacing = true; }
			else { this.leavePage(); }
		}

		this.menu.hide(false);
		this.closeSide();
		this.page.clear();
		this.trailStore.clear();
		this.body.replaceChildren();
		this.headerActions.replaceChildren();
	}

	/** Leaves a still picture of the page shown, which fades out quickly before the next one fades in. */
	private leavePage(): void {
		const ghost = this.viewport.cloneNode(true) as HTMLElement;
		ghost.classList.add('prctr-page-pane__leaving');
		ghost.removeAttribute('tabindex');
		ghost.setAttribute('aria-hidden', 'true');
		ghost.inert = true;

		for (const element of [ghost, ...ghost.querySelectorAll('[id]')]) { element.removeAttribute('id'); }

		const scrollTop = this.viewport.scrollTop;
		this.scroll.getDomNode().append(ghost);
		ghost.scrollTop = scrollTop;
		this.replacing = true;
		this.motion.leave(ghost, () => ghost.remove(), { quick: true });
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.element.hidden = !visible;
		this.page.value?.setVisible(visible);
		if (!visible) { this.menu.hide(false); }
	}

	layout(): void {
		this.scroll.scanDomNode();
	}

	focus(): void {
		this.heading.focus();
	}

	override dispose(): void {
		if (this._store.isDisposed) { return; }
		this.disposing = true;
		this.clear();
		super.dispose();
		this.element.remove();
	}
}
