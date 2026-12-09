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
import { TextAreaControl } from './textAreaControl.js';
import './secretFieldControl.css';

export interface SecretFieldOptions {
	/** A key in PEM: several mono lines, its BEGIN and END kept in sight while hidden. */
	readonly pem?: boolean;
	readonly showLabel: string;
	readonly hideLabel: string;
	/** The id a label points at with `for`. */
	readonly id?: string;
	readonly describedBy?: string;
	/** Shown while empty, such as "Kept as it is" when an empty secret keeps the stored one. */
	readonly placeholder?: string;
	readonly required?: boolean;
}

const PEM_BOUNDARY = /^-----(BEGIN|END) [A-Z0-9 ]+-----$/;
const PEM_MASK_WIDTH = 60;

/**
 * A secret typed or pasted and kept out of sight: Show sets it in the mono face to check it,
 * Hide covers it again. It is never filled with a stored value.
 */
export class SecretFieldControl extends Disposable {
	readonly element: HTMLElement;
	/** The element a label names and errors describe. */
	readonly input: HTMLInputElement | HTMLTextAreaElement;
	private readonly toggle: HTMLButtonElement;
	private readonly area: TextAreaControl | undefined;
	/** A PEM key's text; the box shows it covered while hidden. */
	private pemText = '';
	private shown = false;
	private readonly change = this._register(new Emitter<string>());
	readonly onDidChange: Event<string> = this.change.event;

	constructor(
		host: HTMLElement,
		private readonly options: SecretFieldOptions
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.toggle = $('button.prctr-secret-field__toggle', {
			type: 'button',
			attrs: { 'aria-pressed': 'false' }
		});

		if (options.pem === true) {
			this.element = $('span.prctr-secret-field', { data: { pem: 'true' } });
			this.area = this._register(
				new TextAreaControl(this.element, {
					value: '',
					rows: 7,
					mono: true,
					...(options.id === undefined ? {} : { id: options.id }),
					...(options.describedBy === undefined ? {} : { describedBy: options.describedBy }),
					...(options.placeholder === undefined ? {} : { placeholder: options.placeholder }),
					required: options.required === true
				})
			);
			this.input = this.area.input;
			this.element.append(this.toggle);
			this._register(
				addDisposableListener(this.input, 'beforeinput', (event) => this.coverInput(event as InputEvent))
			);
			this._register(
				addDisposableListener(this.input, 'input', () => {
					if (this.shown) {
						this.pemText = this.input.value;
						this.change.fire(this.pemText);
					}
				})
			);
		} else {
			this.input = $('input.prctr-secret-field__input', {
				attrs: {
					type: 'password',
					autocomplete: 'off',
					spellcheck: 'false',
					...(options.id === undefined ? {} : { id: options.id }),
					...(options.describedBy === undefined ? {} : { 'aria-describedby': options.describedBy }),
					...(options.placeholder === undefined ? {} : { placeholder: options.placeholder })
				}
			});
			this.input.required = options.required === true;
			this.element = $('span.prctr-secret-field', { data: { pem: 'false' } }, this.input, this.toggle);
			this._register(addDisposableListener(this.input, 'input', () => this.change.fire(this.input.value)));
		}

		if (this.input.id !== '') { this.toggle.setAttribute('aria-controls', this.input.id); }

		this._register(
			addDisposableListener(this.toggle, 'click', () => {
				this.setShown(!this.shown);
				this.input.focus();
			})
		);
		// A kept secret's empty box has nothing to show; Show comes once something is typed.
		this._register(this.onDidChange(() => this.updateToggle()));
		host.append(this.element);
		this.setShown(false);
		this.updateToggle();
	}

	private updateToggle(): void {
		this.toggle.hidden = this.options.placeholder !== undefined && this.value === '';
	}

	get value(): string {
		return this.area === undefined ? this.input.value : this.pemText;
	}

	setInvalid(invalid: boolean): void {
		this.input.setAttribute('aria-invalid', String(invalid));
	}

	focus(): void {
		this.input.focus();
	}

	private setShown(shown: boolean): void {
		this.shown = shown;
		this.toggle.textContent = shown ? this.options.hideLabel : this.options.showLabel;
		this.toggle.setAttribute('aria-pressed', String(shown));
		this.element.dataset.shown = String(shown);

		if (this.area === undefined) {
			(this.input as HTMLInputElement).type = shown ? 'text' : 'password';

			return;
		}

		this.input.value = shown ? this.pemText : covered(this.pemText);
	}

	/**
	 * While hidden, the box shows the key covered, so what is typed changes the key itself: a
	 * paste or drop replaces it, a deletion clears it, and typing adds to it.
	 */
	private coverInput(event: InputEvent): void {
		if (this.shown) { return; }
		event.preventDefault();
		const type = event.inputType;

		if (type === 'insertFromPaste' || type === 'insertFromDrop' || type === 'insertReplacementText') {
			this.pemText = event.dataTransfer?.getData('text/plain') ?? event.data ?? '';
		} else if (type.startsWith('delete')) {
			this.pemText = '';
		} else if (type === 'insertLineBreak' || type === 'insertParagraph') {
			this.pemText += '\n';
		} else if (event.data !== null) {
			this.pemText += event.data;
		}

		this.input.value = covered(this.pemText);
		this.input.setSelectionRange(this.input.value.length, this.input.value.length);
		this.change.fire(this.pemText);
	}
}

/** A PEM key with each line between BEGIN and END covered by dots. */
function covered(text: string): string {
	return text
		.split('\n')
		.map((line) =>
			PEM_BOUNDARY.test(line.trim()) || line.trim() === ''
				? line
				: '•'.repeat(Math.min(line.length, PEM_MASK_WIDTH))
		)
		.join('\n');
}
