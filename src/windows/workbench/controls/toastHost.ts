/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	toDisposable
} from '../../../vs/base/common/lifecycle.js';
import type { ControlIconFactory } from './controlIcon.js';
import { WorkbenchMotion } from '../workbenchMotion.js';
import './toastHost.css';

/** How long a success stays before it leaves on its own. A failure stays until dismissed. */
export const TOAST_SUCCESS_MS = 5_000;
/** How far a toast rises into place, in pixels. */
const TOAST_RISE = 8;

export interface ToastAction {
	readonly label: string;
	readonly icon: ControlIconFactory;
	readonly run: () => void;
	/** The toast stays after the action, as for Stop on work still going, which asks first. */
	readonly keepsToast?: boolean;
}

/**
 * What a toast reports: a result that leaves on its own (`success`), one that stays (`failure`),
 * work still going (`progress`, its icon turning), something ready to act on (`accent`), or a
 * quiet fact (`neutral`). Only a success leaves on its own.
 */
export type ToastTone = 'success' | 'failure' | 'progress' | 'accent' | 'neutral';

export interface Toast {
	readonly tone: ToastTone;
	readonly icon: ControlIconFactory;
	readonly title: string;
	readonly body?: string;
	readonly action?: ToastAction;
	/** A success that offers Undo stays until it is dismissed, so the chance isn't missed. */
	readonly persistent?: boolean;
	/** How much of the work is done, from 0 to 1, as a bar under the body. */
	readonly progress?: number;
}

/** A toast that is showing, which work still going keeps current. */
export interface ToastHandle {
	/** Whether it is still the toast shown; a newer toast or a dismissal ends it. */
	readonly isShown: boolean;
	/** Changes the body and the bar in place, without showing the toast again. */
	update(change: { readonly body: string; readonly progress?: number }): void;
}

export interface ToastHostOptions {
	readonly dismissLabel: string;
	readonly dismissIcon: ControlIconFactory;
}

/**
 * Reports the result of something the person just did, bottom right, one at a time. A new toast
 * replaces the current one. It is never the only place a lasting problem is shown.
 */
export class ToastHost extends Disposable {
	readonly element: HTMLDivElement;
	private readonly current = this._register(new MutableDisposable<DisposableStore>());
	private readonly motion: WorkbenchMotion;

	constructor(
		host: HTMLElement,
		private readonly options: ToastHostOptions
	) {
		super();
		this.motion = this._register(new WorkbenchMotion(host.ownerDocument));
		this.element = createElementFactory(host.ownerDocument)('div.prctr-toast-host');
		host.append(this.element);
		this._register(toDisposable(() => this.element.remove()));
	}

	show(toast: Toast): ToastHandle {
		const document = this.element.ownerDocument;
		const $ = createElementFactory(document);
		const store = new DisposableStore();
		this.current.value = store;
		const icon = store.add(toast.icon(document));
		const text = $(
			'span.prctr-toast__text',
			{},
			$('span.prctr-toast__title', { textContent: toast.title })
		);

		const body = $('span.prctr-toast__body', {
			hidden: toast.body === undefined,
			textContent: toast.body ?? ''
		});
		text.append(body);
		// The body already says how far it has come, so the bar is not read out as well.
		const fill = $('span.prctr-toast__fill');
		const track = $(
			'span.prctr-toast__track',
			{ hidden: toast.progress === undefined, attrs: { 'aria-hidden': 'true' } },
			fill
		);

		const setProgress = (progress: number | undefined): void => {
			track.hidden = progress === undefined;
			fill.style.transform = `scaleX(${Math.min(1, Math.max(0, progress ?? 0))})`;
		};

		setProgress(toast.progress);
		text.append(track);

		const element = $(
			'div.prctr-toast',
			{
				data: { tone: toast.tone },
				attrs: { role: toast.tone === 'failure' ? 'alert' : 'status' }
			},
			$('span.prctr-toast__icon', {}, icon.element),
			text
		);

		// The action sits under what it acts on.
		if (toast.action !== undefined) {
			const action = toast.action;
			const actionIcon = store.add(action.icon(document));
			const button = $(
				'button.prctr-toast__action',
				{ type: 'button' },
				actionIcon.element,
				action.label
			);
			store.add(
				addDisposableListener(button, 'click', () => {
					if (action.keepsToast !== true) { this.dismiss(); }
					action.run();
				})
			);
			text.append($('span.prctr-toast__actions', {}, button));
		}

		const closeIcon = store.add(this.options.dismissIcon(document));
		const close = $(
			'button.prctr-toast__close',
			{ type: 'button', attrs: { 'aria-label': this.options.dismissLabel } },
			closeIcon.element
		);
		store.add(addDisposableListener(close, 'click', () => this.dismiss()));
		element.append(close);
		// A toast that replaces another rises in the same place while the other fades.
		this.element.append(element);
		this.motion.rise(element, TOAST_RISE);
		store.add(toDisposable(() => this.motion.leave(element, () => element.remove(), { offset: TOAST_RISE })));

		if (toast.tone === 'success' && toast.persistent !== true) {
			const timer = setTimeout(() => {
				if (this.current.value === store) { this.dismiss(); }
			}, TOAST_SUCCESS_MS);
			store.add(toDisposable(() => clearTimeout(timer)));
		}

		const current = this.current;

		return {
			get isShown() {
				return current.value === store;
			},
			update: (change) => {
				if (current.value !== store) { return; }
				body.hidden = false;
				body.textContent = change.body;
				setProgress(change.progress);
			}
		};
	}

	dismiss(): void {
		this.current.clear();
	}
}
