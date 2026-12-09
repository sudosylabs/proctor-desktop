/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { createElementFactory } from '../documentElements.js';
import './textAreaControl.css';

export interface TextAreaOptions {
	readonly value: string;
	/** The lines it starts at; it grows with what is typed, up to six (eight in mono), then scrolls. */
	readonly rows: number;
	/** Certificates and JSON: the mono face, no wrapping, a sideways scroll. */
	readonly mono?: boolean;
	/** The most characters the server keeps; a count shows from 80% of it. */
	readonly maximum?: number;
	/** "120 / 500", in the page's language. */
	readonly count?: (length: number, maximum: number) => string;
	/** The id a label points at with `for`. */
	readonly id?: string;
	/** Its name when no label points at it. */
	readonly label?: string;
	readonly describedBy?: string;
	readonly placeholder?: string;
	readonly required?: boolean;
	readonly disabled?: boolean;
}

/**
 * A multi-line text box: it starts at its rows and grows with what is typed, then scrolls,
 * and counts the characters as it nears the most the server keeps.
 */
export class TextAreaControl extends Disposable {
	readonly element: HTMLElement;
	readonly input: HTMLTextAreaElement;
	private readonly counter: HTMLElement;
	private readonly change = this._register(new Emitter<string>());
	readonly onDidChange: Event<string> = this.change.event;

	constructor(
		host: HTMLElement,
		private readonly options: TextAreaOptions
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		const mono = options.mono === true;
		this.input = $('textarea.prctr-text-area__input', {
			attrs: {
				rows: String(options.rows),
				...(options.id === undefined ? {} : { id: options.id }),
				...(options.label === undefined ? {} : { 'aria-label': options.label }),
				...(options.describedBy === undefined ? {} : { 'aria-describedby': options.describedBy }),
				...(mono ? { wrap: 'off', spellcheck: 'false' } : {})
			},
			data: { mono: String(mono) }
		});
		this.input.style.setProperty('--prctr-text-area-rows', String(options.rows));
		this.input.value = options.value;
		this.input.required = options.required === true;
		this.input.disabled = options.disabled === true;
		if (options.placeholder !== undefined) { this.input.placeholder = options.placeholder; }
		this.counter = $('span.prctr-text-area__count', { attrs: { 'aria-hidden': 'true' } });
		this.element = $('span.prctr-text-area', {}, this.input, this.counter);
		host.append(this.element);

		this._register(
			addDisposableListener(this.input, 'input', () => {
				this.updateCount();
				this.change.fire(this.input.value);
			})
		);
		this.updateCount();
	}

	get value(): string {
		return this.input.value;
	}

	setInvalid(invalid: boolean): void {
		this.input.setAttribute('aria-invalid', String(invalid));
	}

	focus(): void {
		this.input.focus();
	}

	private updateCount(): void {
		const { maximum, count } = this.options;
		const length = this.input.value.length;
		const shown = maximum !== undefined && count !== undefined && length >= maximum * 0.8;
		this.counter.hidden = !shown;
		this.element.dataset.counted = String(shown);

		if (shown) {
			this.counter.textContent = count(length, maximum);
			this.counter.dataset.over = String(length > maximum);
		}
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
