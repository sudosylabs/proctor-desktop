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

	show(toast: Toast): void {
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

		if (toast.body !== undefined) { text.append($('span.prctr-toast__body', { textContent: toast.body })); }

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
					this.dismiss();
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
	}

	dismiss(): void {
		this.current.clear();
	}
}
