/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { addDisposableListener } from '../../vs/base/browser/dom.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	toDisposable,
	type IDisposable
} from '../../vs/base/common/lifecycle.js';
import { createProctorIcon, type ProctorIconControl } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconSize } from '../../shared/theme/proctorIcons.js';
import { IdGenerator } from '../../vs/base/common/idGenerator.js';
import { WorkbenchMotion } from '../workbench/workbenchMotion.js';
import './media/sidebarNotice.css';

/**
 * Something about the person or the connection the window wants them to know, shown just above
 * their name: a fact, such as having no current affiliation, or a problem reaching the server,
 * which can offer to try again.
 */
export interface SidebarNoticeState {
	readonly tone: 'info' | 'problem';
	readonly title: string;
	readonly detail?: string;
	readonly retry?: { readonly label: string; run(): void };
}

/** A button that shows the notice: the row in the sidebar or the icon when it is collapsed. */
export interface SidebarNoticeTrigger {
	readonly button: HTMLButtonElement;
	readonly icon: ProctorIconControl;
	readonly iconSize: ProctorIconSize;
	/** Where the row writes the title; the icon names itself instead. */
	readonly title?: HTMLElement;
}

const noteIds = new IdGenerator('prctr-sidebar-note-');

/**
 * The notice and its note. The note opens beside the sidebar, its foot level with the button
 * that opened it, and holds the detail and any Try again.
 */
export class SidebarNotice extends Disposable {
	private readonly triggers: SidebarNoticeTrigger[] = [];
	private readonly note: HTMLElement;
	private readonly noteIcon: ProctorIconControl;
	private readonly noteTitle: HTMLElement;
	private readonly noteDetail: HTMLElement;
	private readonly noteRetry: HTMLButtonElement;
	private readonly noteRetryLabel: HTMLElement;
	private readonly motion: WorkbenchMotion;
	private readonly hovers = this._register(new MutableDisposable());
	/** A problem waiting to show, so a blip shorter than the indicator delay shows nothing. */
	private readonly delay = this._register(new MutableDisposable());
	private current: SidebarNoticeState | undefined;
	private shown = false;
	private opener: HTMLButtonElement | undefined;

	constructor(
		host: HTMLElement,
		private readonly hover: (target: HTMLElement, label: string) => IDisposable
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.motion = this._register(new WorkbenchMotion(document));
		this.noteIcon = this._register(createProctorIcon(document, { id: 'status.info', size: 18 }));
		this.noteTitle = $('strong.prctr-sidebar-note__title', { id: noteIds.nextId() });
		this.noteDetail = $('p.prctr-sidebar-note__detail');
		this.noteRetryLabel = $('span');
		this.noteRetry = $(
			'button.prctr-sidebar-note__retry',
			{ type: 'button' },
			this._register(createProctorIcon(document, { id: 'action.retry', size: 14 })).element,
			this.noteRetryLabel
		);
		this.note = $(
			'div.prctr-sidebar-note',
			{
				hidden: true,
				tabIndex: -1,
				attrs: { role: 'dialog', 'aria-labelledby': this.noteTitle.id }
			},
			$('span.prctr-sidebar-note__icon', { attrs: { 'aria-hidden': 'true' } }, this.noteIcon.element),
			$('div.prctr-sidebar-note__text', {}, this.noteTitle, this.noteDetail, this.noteRetry)
		);
		host.append(this.note);
		this._register(toDisposable(() => this.note.remove()));
		this.registerListeners(document);
	}

	private registerListeners(document: Document): void {
		this._register(
			addDisposableListener(this.noteRetry, 'click', () => {
				const retry = this.current?.retry;
				this.close(false);
				retry?.run();
			})
		);
		this._register(
			addDisposableListener(document, 'keydown', (event) => {
				if (event.key !== 'Escape' || this.note.hidden) { return; }
				event.stopPropagation();
				this.close(true);
			})
		);
		this._register(
			addDisposableListener(document, 'pointerdown', (event) => {
				const target = event.target;
				if (this.note.hidden || !(target instanceof Node)) { return; }
				if (this.note.contains(target) || this.opener?.contains(target)) { return; }
				this.close(false);
			})
		);
	}

	/** Adds a button that shows the notice and opens its note. */
	attach(trigger: SidebarNoticeTrigger): void {
		trigger.button.hidden = true;
		trigger.button.setAttribute('aria-haspopup', 'dialog');
		trigger.button.setAttribute('aria-expanded', 'false');
		this.triggers.push(trigger);
		this._register(
			addDisposableListener(trigger.button, 'click', () => {
				if (this.opener === trigger.button && !this.note.hidden) { this.close(false); }
				else { this.open(trigger.button); }
			})
		);
		this.renderTrigger(trigger);
	}

	/** Shows, changes or removes the notice; an open note follows it. */
	set(notice: SidebarNoticeState | undefined): void {
		this.current = notice;
		this.delay.clear();

		if (notice === undefined) {
			this.close(false);
			this.hovers.clear();

			// Back to normal: the notice fades out, unless another arrived meanwhile.
			if (this.shown) {
				this.shown = false;

				for (const { button } of this.triggers) {
					this.motion.leave(button, () => {
						if (this.current === undefined) { button.hidden = true; }
						button.inert = false;
					});
				}
			}

			return;
		}

		// A problem such as losing the connection shows only once it has lasted the indicator
		// delay, then fades in; a fact about access shows at once.
		if (!this.shown && notice.tone === 'problem') {
			const timer = setTimeout(() => {
				this.delay.clear();
				this.shown = true;

				for (const trigger of this.triggers) {
					this.renderTrigger(trigger);
					if (!trigger.button.closest('[hidden]')) { this.motion.fadeIn(trigger.button); }
				}
			}, this.motion.indicatorDelay);
			this.delay.value = toDisposable(() => clearTimeout(timer));
		} else { this.shown = true; }

		for (const trigger of this.triggers) { this.renderTrigger(trigger); }

		const store = new DisposableStore();

		for (const { button, title } of this.triggers) {
			// The row says its title; the icon is named by its hover.
			if (title === undefined) { store.add(this.hover(button, notice.title)); }
		}

		this.hovers.value = store;
		const icon = notice.tone === 'problem' ? 'status.offline' : 'status.info';
		this.noteIcon.setState({ id: icon, size: 18 });
		this.note.dataset.tone = notice.tone;
		this.noteTitle.textContent = notice.title;
		this.noteDetail.textContent = notice.detail ?? '';
		this.noteDetail.hidden = notice.detail === undefined || notice.detail === '';
		this.noteRetryLabel.textContent = notice.retry?.label ?? '';
		this.noteRetry.hidden = notice.retry === undefined;
	}

	private renderTrigger(trigger: SidebarNoticeTrigger): void {
		const notice = this.current;
		const { button } = trigger;
		this.motion.stop(button);
		button.inert = false;
		button.hidden = notice === undefined || !this.shown;
		if (notice === undefined) { return; }
		const icon = notice.tone === 'problem' ? 'status.offline' : 'status.info';
		trigger.icon.setState({ id: icon, size: trigger.iconSize });
		button.dataset.tone = notice.tone;

		if (trigger.title === undefined) { button.setAttribute('aria-label', notice.title); }
		else { trigger.title.textContent = notice.title; }
	}

	private open(button: HTMLButtonElement): void {
		this.close(false);
		this.opener = button;
		this.note.hidden = false;
		button.setAttribute('aria-expanded', 'true');
		this.place(button);

		if (!this.noteRetry.hidden) { this.noteRetry.focus(); }
		else { this.note.focus(); }
	}

	/** Beside the sidebar that holds the button, its foot level with the button's. */
	private place(button: HTMLButtonElement): void {
		const edge = (button.closest('nav') ?? button).getBoundingClientRect();
		const bounds = button.getBoundingClientRect();
		const view = button.ownerDocument.defaultView;
		const height = view?.innerHeight ?? bounds.bottom;
		this.note.style.insetInlineStart = `${edge.right + 8}px`;
		this.note.style.insetBlockEnd = `${Math.max(8, height - bounds.bottom)}px`;
	}

	private close(restoreFocus: boolean): void {
		if (this.note.hidden) { return; }
		this.note.hidden = true;
		const opener = this.opener;
		this.opener = undefined;
		opener?.setAttribute('aria-expanded', 'false');
		if (restoreFocus && opener !== undefined && !opener.closest('[hidden]')) { opener.focus(); }
	}
}

