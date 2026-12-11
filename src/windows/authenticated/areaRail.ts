/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable, MutableDisposable, toDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { LocalizationContext } from '../../shared/localization.js';
import { isProfilePhotoDataUrl } from '../../shared/account/profilePhoto.js';
import { createProctorIcon, type ProctorIconControl } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import {
	productDestinations,
	type AuthenticatedDestination,
	type ProductDestination
} from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { RovingFocus } from './rovingFocus.js';
import { IdGenerator } from '../../vs/base/common/idGenerator.js';
import { WorkbenchMotion } from '../workbench/workbenchMotion.js';
import './media/areaRail.css';

const areaPresentation: Readonly<
	Record<
		ProductDestination,
		{ readonly icon: ProctorIconId; readonly label: AuthenticatedMessage }
	>
> = Object.freeze({
	activity: { icon: 'area.activity', label: 'activityArea' },
	management: { icon: 'area.exams', label: 'managementArea' },
	administration: { icon: 'area.administration', label: 'administrationArea' }
});

/**
 * Something about the person or the connection the window wants them to know, shown in the rail
 * just above the account: a fact, such as having no current affiliation, or a problem reaching
 * the server, which can offer to try again.
 */
export interface RailNotice {
	readonly tone: 'info' | 'problem';
	readonly title: string;
	readonly detail?: string;
	readonly retry?: { readonly label: string; run(): void };
}

const noteIds = new IdGenerator('prctr-area-rail-note-');

/**
 * The slim rail on the window material: one entry per available product area and
 * the account photo, which opens Account. One tab stop; arrow keys move between entries.
 */
export class AreaRail extends Disposable {
	readonly element: HTMLElement;

	private readonly selectEmitter = this._register(new Emitter<AuthenticatedDestination>());
	readonly onDidSelect: Event<AuthenticatedDestination> = this.selectEmitter.event;
	private readonly bellEmitter = this._register(new Emitter<void>());
	/** The bell was pressed: the notification panel opens or closes. */
	readonly onDidPressBell: Event<void> = this.bellEmitter.event;

	/** Opens the notification panel; the panel is placed beside it. */
	readonly bell: HTMLButtonElement;
	private readonly bellCount: HTMLElement;

	private readonly areas = new Map<ProductDestination, HTMLButtonElement>();
	private readonly icons = new Map<ProductDestination, ProctorIconControl>();
	private readonly account: HTMLButtonElement;
	private readonly notice: HTMLButtonElement;
	private readonly noticeIcon: ProctorIconControl;
	private readonly note: HTMLElement;
	private readonly noteIcon: ProctorIconControl;
	private readonly noteTitle: HTMLElement;
	private readonly noteDetail: HTMLElement;
	private readonly noteRetry: HTMLButtonElement;
	private current: RailNotice | undefined;
	private readonly avatar: HTMLElement;
	private readonly initials: string;
	private readonly roving: RovingFocus;
	private readonly noticeHover: (target: HTMLElement, label: string) => IDisposable;
	private readonly noticeHoverStore = this._register(new MutableDisposable());
	/** A problem waiting to show, so a blip shorter than the indicator delay shows nothing. */
	private readonly noticeDelay = this._register(new MutableDisposable());
	private readonly motion: WorkbenchMotion;

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		accountName: string,
		hover: (target: HTMLElement, label: string) => IDisposable
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.motion = this._register(new WorkbenchMotion(document));
		const list = $('div.prctr-area-rail__areas');

		for (const destination of productDestinations) {
			const presentation = areaPresentation[destination];
			const icon = this._register(
				createProctorIcon(document, { id: presentation.icon, size: 20 })
			);
			this.icons.set(destination, icon);
			const button = $(
				'button.prctr-area-rail__area',
				{ type: 'button', data: { destination } },
				$('span.prctr-area-rail__tile', {}, icon.element),
				$('span.prctr-area-rail__label', {
					textContent: this.text(presentation.label)
				})
			);
			button.hidden = true;
			list.append(button);
			this.areas.set(destination, button);
		}

		this.initials = initialsOf(accountName);
		this.avatar = $('span.prctr-area-rail__avatar', {
			attrs: { 'aria-hidden': 'true' },
			textContent: this.initials
		});
		const accountLabel = this.localization.format(m.accountButton, { name: accountName });
		this.account = $(
			'button.prctr-area-rail__account',
			{
				type: 'button',
				data: { destination: 'account' },
				attrs: { 'aria-label': accountLabel }
			},
			this.avatar
		);
		this.noticeIcon = this._register(
			createProctorIcon(document, { id: 'status.info', size: 20 })
		);
		this.notice = $(
			'button.prctr-area-rail__notice',
			{
				type: 'button',
				hidden: true,
				attrs: { 'aria-haspopup': 'dialog', 'aria-expanded': 'false' }
			},
			this.noticeIcon.element
		);
		this.noteIcon = this._register(
			createProctorIcon(document, { id: 'status.info', size: 18 })
		);
		this.noteTitle = $('strong.prctr-area-rail__note-title', {
			id: noteIds.nextId()
		});
		this.noteDetail = $('p.prctr-area-rail__note-detail');
		this.noteRetry = $('button.prctr-area-rail__note-retry', { type: 'button' });
		this.note = $(
			'div.prctr-area-rail__note',
			{
				hidden: true,
				tabIndex: -1,
				attrs: { role: 'dialog', 'aria-labelledby': this.noteTitle.id }
			},
			$(
				'span.prctr-area-rail__note-icon',
				{ attrs: { 'aria-hidden': 'true' } },
				this.noteIcon.element
			),
			$('div.prctr-area-rail__note-text', {}, this.noteTitle, this.noteDetail, this.noteRetry)
		);
		const notificationsLabel = this.text('notifications');
		this.bellCount = $('span.prctr-area-rail__bell-count', {
			hidden: true,
			attrs: { 'aria-hidden': 'true' }
		});
		this.bell = $(
			'button.prctr-area-rail__bell',
			{
				type: 'button',
				attrs: {
					'aria-label': notificationsLabel,
					'aria-haspopup': 'dialog',
					'aria-expanded': 'false'
				}
			},
			this._register(createProctorIcon(document, { id: 'area.notifications', size: 20 }))
				.element,
			this.bellCount
		);
		this.element = $(
			'div.prctr-area-rail',
			{},
			list,
			this.notice,
			this.bell,
			this.account,
			this.note
		);
		host.append(this.element);
		this._register(hover(this.account, accountLabel));
		this._register(hover(this.bell, notificationsLabel));
		this.noticeHover = hover;
		this.roving = this._register(new RovingFocus(this.element));
		this.registerListeners();
	}

	private text(key: AuthenticatedMessage): string {
		return this.localization.format(m[key]);
	}

	private registerListeners(): void {
		for (const [destination, button] of this.areas) {
			this._register(
				addDisposableListener(button, 'click', () => {
					this.selectEmitter.fire(destination);
				})
			);
		}

		this._register(
			addDisposableListener(this.account, 'click', () => {
				this.selectEmitter.fire('account');
			})
		);
		this._register(addDisposableListener(this.bell, 'click', () => this.bellEmitter.fire()));
		this._register(
			addDisposableListener(this.notice, 'click', () =>
				this.setNoteOpen(this.note.hidden === true)
			)
		);
		this._register(
			addDisposableListener(this.noteRetry, 'click', () => {
				const retry = this.current?.retry;
				this.setNoteOpen(false);
				retry?.run();
			})
		);
		this._register(
			addDisposableListener(this.element.ownerDocument, 'keydown', (event) => {
				if (event.key !== 'Escape' || this.note.hidden) { return; }
				event.stopPropagation();
				this.setNoteOpen(false);
				this.notice.focus();
			})
		);
		this._register(
			addDisposableListener(this.element.ownerDocument, 'pointerdown', (event) => {
				const target = event.target;
				if (this.note.hidden || !(target instanceof Node)) { return; }
				if (this.note.contains(target) || this.notice.contains(target)) { return; }
				this.setNoteOpen(false);
			})
		);
	}

	/** Shows, changes or removes the notice above the account; an open note follows it. */
	setNotice(notice: RailNotice | undefined): void {
		const showing = !this.notice.hidden;
		this.current = notice;
		this.noticeDelay.clear();

		if (notice === undefined) {
			this.setNoteOpen(false);
			this.noticeHoverStore.clear();

			// Back to normal: the notice fades out, unless another arrived meanwhile.
			if (showing) {
				this.motion.leave(this.notice, () => {
					if (this.current === undefined) { this.notice.hidden = true; }
					this.notice.inert = false;
				});
			} else { this.notice.hidden = true; }

			return;
		}

		this.motion.stop(this.notice);
		this.notice.inert = false;

		// A problem such as losing the connection shows only once it has lasted the indicator
		// delay, then fades in; a fact about access shows at once.
		if (!showing && notice.tone === 'problem') {
			const timer = setTimeout(() => {
				this.noticeDelay.clear();
				this.notice.hidden = false;
				this.motion.fadeIn(this.notice);
			}, this.motion.indicatorDelay);
			this.noticeDelay.value = toDisposable(() => clearTimeout(timer));
		} else { this.notice.hidden = false; }

		const icon = notice.tone === 'problem' ? 'status.offline' : 'status.info';
		this.noticeIcon.setState({ id: icon, size: 20 });
		this.noteIcon.setState({ id: icon, size: 18 });
		this.notice.dataset.tone = notice.tone;
		this.note.dataset.tone = notice.tone;
		this.notice.setAttribute('aria-label', notice.title);
		this.noticeHoverStore.value = this.noticeHover(this.notice, notice.title);
		this.noteTitle.textContent = notice.title;
		this.noteDetail.textContent = notice.detail ?? '';
		this.noteDetail.hidden = notice.detail === undefined || notice.detail === '';
		this.noteRetry.textContent = notice.retry?.label ?? '';
		this.noteRetry.hidden = notice.retry === undefined;
	}

	private setNoteOpen(open: boolean): void {
		if (open === !this.note.hidden) { return; }
		this.note.hidden = !open;
		this.notice.setAttribute('aria-expanded', String(open));
		if (!open) { return; }
		// The note opens beside the rail, its foot level with the notice's.
		const rail = this.element.getBoundingClientRect();
		const button = this.notice.getBoundingClientRect();
		const view = this.element.ownerDocument.defaultView;
		const height = view?.innerHeight ?? button.bottom;
		this.note.style.insetInlineStart = `${rail.right + 8}px`;
		this.note.style.insetBlockEnd = `${Math.max(8, height - button.bottom)}px`;

		if (!this.noteRetry.hidden) { this.noteRetry.focus(); }
		else { this.note.focus(); }
	}

	render(destinations: readonly ProductDestination[], current: AuthenticatedDestination): void {
		for (const [destination, button] of this.areas) {
			button.hidden = !destinations.includes(destination);
			setCurrent(button, destination === current);
			// The current area is drawn in the fill weight.
			this.icons.get(destination)?.setState({
				id: areaPresentation[destination].icon,
				size: 20,
				filled: destination === current
			});
		}

		setCurrent(this.account, current === 'account');
		this.roving.update(this.currentButton(current));
	}

	/** Shows how many notifications are unread on the bell; none hides the count. */
	setUnreadNotifications(count: number): void {
		this.bellCount.hidden = count <= 0;
		this.bellCount.textContent = count > 99 ? '99+' : String(count);
		this.bell.setAttribute(
			'aria-label',
			count > 0
				? this.localization.format(m.notificationsUnreadLabel, { count })
				: this.text('notifications')
		);
	}

	setNotificationsOpen(open: boolean): void {
		this.bell.setAttribute('aria-expanded', String(open));
	}

	setPhoto(dataUrl: string | undefined): void {
		if (this._store.isDisposed) { return; }

		if (dataUrl === undefined) {
			if (this.avatar.dataset.photo === 'true') {
				this.avatar.textContent = this.initials;
				delete this.avatar.dataset.photo;
			}

			return;
		}

		if (!isProfilePhotoDataUrl(dataUrl)) { return; }
		const $ = createElementFactory(this.element.ownerDocument);
		const image = $('img', { alt: '', src: dataUrl, draggable: false });
		this.avatar.replaceChildren(image);
		this.avatar.dataset.photo = 'true';
	}

	private currentButton(current: AuthenticatedDestination): HTMLButtonElement {
		return current === 'account' ? this.account : (this.areas.get(current) ?? this.account);
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}

function setCurrent(button: HTMLButtonElement, current: boolean): void {
	if (current) { button.setAttribute('aria-current', 'page'); }
	else { button.removeAttribute('aria-current'); }
}

function initialsOf(name: string): string {
	return name
		.split(/\s+/u)
		.filter((part) => part.length > 0)
		.slice(0, 2)
		.map((part) => [...part][0] ?? '')
		.join('')
		.toUpperCase();
}
