/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { IdGenerator } from '../../../vs/base/common/idGenerator.js';
import './textField.css';

export interface TextFieldState {
	readonly value: string;
	readonly disabled?: boolean;
	readonly readOnly?: boolean;
	readonly unavailable?: boolean;
	readonly unavailableMessage?: string;
	readonly required?: boolean;
	readonly error?: string;
}
export interface TextFieldOptions extends TextFieldState {
	readonly label: string;
	readonly description?: string;
	readonly inputMode?: HTMLInputElement['inputMode'];
	readonly autocomplete?: AutoFill;
	/** Fixed text shown inside the box before the value, such as a URL scheme. It is not part of the value. */
	readonly prefix?: string;
	/** Fixed text shown inside the box after the value, such as its unit. It is not part of the value. */
	readonly suffix?: string;
	/** Shown while the box is empty, such as what an empty value means. */
	readonly placeholder?: string;
	/** Values offered as the person types; any other value can still be typed. */
	readonly suggestions?: readonly string[];
}

const fieldIds = new IdGenerator('prctr-field-');
export class TextFieldControl extends Disposable {
	readonly element: HTMLDivElement;
	readonly input: HTMLInputElement;
	private readonly change = this._register(new Emitter<string>());
	readonly onDidChange: Event<string> = this.change.event;
	private readonly error: HTMLParagraphElement;
	private readonly unavailable: HTMLParagraphElement;
	private prefix: HTMLSpanElement | undefined;
	private disposed = false;
	constructor(host: HTMLElement, options: TextFieldOptions) {
		super();
		const document = host.ownerDocument;
		const id = fieldIds.nextId();
		this.element = document.createElement('div');
		this.element.className = 'prctr-text-field';
		const label = document.createElement('label');
		label.className = 'prctr-text-field__label';
		label.htmlFor = id;
		label.textContent = options.label;
		this.input = document.createElement('input');
		this.input.className = 'prctr-text-field__input';
		this.input.id = id;
		this.input.type = 'text';
		this.input.inputMode = options.inputMode ?? 'text';
		if (options.placeholder !== undefined) { this.input.placeholder = options.placeholder; }
		this.input.autocomplete = options.autocomplete ?? 'off';
		const description = document.createElement('p');
		description.className = 'prctr-text-field__description';
		description.id = `${id}-description`;
		description.textContent = options.description ?? '';
		this.error = document.createElement('p');
		this.error.className = 'prctr-text-field__error';
		this.error.id = `${id}-error`;
		this.unavailable = document.createElement('p');
		this.unavailable.className = 'prctr-text-field__unavailable';
		this.unavailable.id = `${id}-unavailable`;
		this.element.append(
			label,
			this.createBox(document, options.prefix, options.suffix),
			description,
			this.error,
			this.unavailable
		);

		if (options.suggestions !== undefined && options.suggestions.length > 0) {
			const list = document.createElement('datalist');
			list.id = `${id}-suggestions`;
			list.append(
				...options.suggestions.map((value) => {
					const option = document.createElement('option');
					option.value = value;

					return option;
				})
			);
			this.element.append(list);
			this.input.setAttribute('list', list.id);
		}

		host.append(this.element);
		this._register(
			addDisposableListener(this.input, 'input', () => this.change.fire(this.input.value))
		);
		this.setState(options);
	}

	setState(state: TextFieldState): void {
		if (this.disposed) { throw new Error('TextFieldControl is disposed'); }

		if (state.unavailable && !state.unavailableMessage) { throw new Error('Unavailable TextField state requires a localized message'); }

		this.input.value = state.value;
		this.input.disabled = state.disabled === true || state.unavailable === true;
		this.input.readOnly = state.readOnly === true;
		this.input.required = state.required === true;
		this.input.setAttribute('aria-invalid', String(state.error !== undefined));
		this.error.textContent = state.error ?? '';
		this.error.hidden = state.error === undefined;
		this.unavailable.textContent = state.unavailable ? (state.unavailableMessage ?? '') : '';
		this.unavailable.hidden = !state.unavailable;
		const describedBy = [
			this.element.querySelector('.prctr-text-field__description')?.id,
			state.error === undefined ? undefined : this.error.id,
			state.unavailable ? this.unavailable.id : undefined
		]
			.filter(Boolean)
			.join(' ');
		this.input.setAttribute('aria-describedby', describedBy);
		this.element.dataset.state = state.unavailable
			? 'unavailable'
			: state.disabled
				? 'disabled'
				: state.readOnly
					? 'readonly'
					: state.error
						? 'invalid'
						: 'ready';
	}

	focus(): void {
		this.input.focus();
	}

	/** Shows or hides the fixed prefix, for a value that already carries its own. */
	setPrefixVisible(visible: boolean): void {
		if (this.prefix !== undefined) { this.prefix.hidden = !visible; }
	}

	/** The input alone, or the input inside a box that also shows its fixed prefix or suffix. */
	private createBox(
		document: Document,
		prefix: string | undefined,
		suffix: string | undefined
	): HTMLElement {
		if (prefix === undefined && suffix === undefined) {
			return this.input;
		}

		const box = document.createElement('div');
		box.className = 'prctr-text-field__box';

		if (prefix !== undefined) {
			const prefixElement = document.createElement('span');
			prefixElement.className = 'prctr-text-field__prefix';
			prefixElement.setAttribute('aria-hidden', 'true');
			prefixElement.textContent = prefix;
			this.prefix = prefixElement;
			box.append(prefixElement);
		}

		box.append(this.input);

		if (suffix !== undefined) {
			const suffixElement = document.createElement('span');
			suffixElement.className = 'prctr-text-field__suffix';
			suffixElement.setAttribute('aria-hidden', 'true');
			suffixElement.textContent = suffix;
			box.append(suffixElement);
		}

		return box;
	}

	override dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		super.dispose();
		this.element.remove();
	}
}
