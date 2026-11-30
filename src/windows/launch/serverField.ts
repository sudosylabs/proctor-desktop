/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { createElementFactory } from '../../vs/base/browser/documentElements.js';
import { TextFieldControl } from '../../vs/base/browser/ui/field/textField.js';
import { Emitter } from '../../vs/base/common/event.js';
import type { LocalizationContext } from '../../vs/base/common/localization.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { launchMessages as messages } from './launchMessages.js';
import { MESSAGE_OFFSET, type LaunchMotion } from './launchMotion.js';
import './serverField.css';

/** Longest address the coordinator accepts. */
const MAX_ADDRESS_LENGTH = 2048;

/** The scheme the field shows as its prefix, and the one an address without a scheme gets. */
const SHOWN_SCHEME = 'https://';
const SCHEME = /^[a-z][a-z\d+.-]*:\/\//iu;

/**
 * The Institution server address. The typed text is kept across state changes, so a
 * cancelled check or a Change returns the candidate to what they entered.
 */
export class ServerField extends Disposable {
	readonly element: HTMLFormElement;

	private readonly submitEmitter = this._register(new Emitter<string>());
	readonly onDidSubmit = this.submitEmitter.event;

	private readonly field: TextFieldControl;
	private invalid = false;

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		private readonly motion: LaunchMotion
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.element = $('form.prctr-launch-server-field', { noValidate: true });
		host.append(this.element);

		this.field = this._register(
			new TextFieldControl(this.element, {
				label: this.localization.format(messages.serverLabel),
				description: this.localization.format(messages.serverHelp),
				value: '',
				inputMode: 'url',
				prefix: SHOWN_SCHEME,
				autocomplete: 'off',
				required: true
			})
		);
		const input = this.field.input;
		input.placeholder = this.localization.format(messages.serverPlaceholder);
		input.maxLength = MAX_ADDRESS_LENGTH;
		input.spellcheck = false;
		input.autocapitalize = 'none';
		input.dir = 'ltr';

		this._register(
			addDisposableListener(input, 'input', () => {
				this.normalizeScheme();
			})
		);
		this._register(
			addDisposableListener(this.element, 'submit', (event: SubmitEvent) => {
				event.preventDefault();
				this.submitEmitter.fire(this.field.input.value);
			})
		);
	}

	get input(): HTMLInputElement {
		return this.field.input;
	}

	/**
	 * With `animate`, an error that appears rises into the help text's place, and an error
	 * that `repeated` (the same wrong address submitted again) arrives again, so the second
	 * submission visibly got an answer.
	 */
	render(visible: boolean, invalid: boolean, animate: boolean, repeated: boolean): void {
		const wasInvalid = this.invalid;
		this.invalid = invalid;
		this.element.hidden = !visible;
		this.field.setState({
			value: this.field.input.value,
			required: true,
			...(invalid ? { error: this.localization.format(messages.invalidServer) } : {})
		});
		const error = this.field.element.querySelector<HTMLElement>('.prctr-text-field__error');
		if (error === null) return;
		if (animate && invalid && (!wasInvalid || repeated)) {
			this.motion.enter(error, MESSAGE_OFFSET);
		} else if (!invalid) {
			this.motion.stop(error);
		}
	}

	/**
	 * A typed or pasted `https://` repeats the prefix, so the field drops it. Any other
	 * scheme, such as a development server's `http://`, stays, and the prefix hides.
	 */
	private normalizeScheme(): void {
		const input = this.field.input;
		const value = input.value;
		if (value.slice(0, SHOWN_SCHEME.length).toLowerCase() === SHOWN_SCHEME) {
			const caret = input.selectionStart ?? value.length;
			input.value = value.slice(SHOWN_SCHEME.length);
			const position = Math.max(0, caret - SHOWN_SCHEME.length);
			input.setSelectionRange(position, position);
		}
		this.field.setPrefixVisible(!SCHEME.test(input.value));
	}

	/** Submits the address as if the candidate pressed Enter in the field. */
	submit(): void {
		this.element.requestSubmit();
	}

	focus(): void {
		this.field.focus();
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
