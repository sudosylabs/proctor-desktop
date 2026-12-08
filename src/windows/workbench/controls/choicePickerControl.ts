/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { createElementFactory } from '../documentElements.js';
import type { ControlIconFactory } from './controlIcon.js';
import type { MenuControl } from './menuControl.js';
import './choicePickerControl.css';

/** A choice and, when it helps someone choose, a quiet word about it, such as "Default". */
export interface PickerChoice<T extends string> {
	readonly value: T;
	readonly label: string;
	readonly hint?: string;
}

export interface ChoicePickerOptions<T extends string> {
	readonly label: string;
	readonly choices: readonly PickerChoice<T>[];
	readonly value: T;
	readonly caret: ControlIconFactory;
	/** The window's menu, which shows the choices with their hints. */
	readonly menu: MenuControl;
	readonly disabled?: boolean;
}

/**
 * A closed field that opens the window's menu of choices, for choices a native select cannot
 * describe: each one can carry a hint after its name.
 */
export class ChoicePickerControl<T extends string> extends Disposable {
	readonly element: HTMLSpanElement;
	readonly button: HTMLButtonElement;
	private readonly valueText: HTMLSpanElement;
	private readonly changeEmitter = this._register(new Emitter<T>());
	/** The person chose a different value. */
	readonly onDidChange: Event<T> = this.changeEmitter.event;
	private choices: readonly PickerChoice<T>[];
	private current: T;
	/** The shared menu is open for this picker, not another control. */
	private ownsMenu = false;

	constructor(
		host: HTMLElement,
		private readonly options: ChoicePickerOptions<T>
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.choices = options.choices;
		this.current = options.value;
		const caret = this._register(options.caret(document));
		caret.element.classList.add('prctr-choice-picker__caret');
		this.valueText = $('span.prctr-choice-picker__value');
		this.button = $(
			'button.prctr-choice-picker__button',
			{
				type: 'button',
				disabled: options.disabled === true,
				attrs: { 'aria-haspopup': 'menu', 'aria-expanded': 'false' }
			},
			this.valueText,
			caret.element
		);
		this.element = $('span.prctr-choice-picker', {}, this.button);
		host.append(this.element);
		this.render();
		this.registerListeners();
	}

	get value(): T {
		return this.current;
	}

	setValue(value: T): void {
		this.current = value;
		this.render();
	}

	setChoices(choices: readonly PickerChoice<T>[], value: T): void {
		this.choices = choices;
		this.setValue(value);
	}

	setDisabled(disabled: boolean): void {
		this.button.disabled = disabled;
	}

	focus(): void {
		this.button.focus();
	}

	private registerListeners(): void {
		this._register(addDisposableListener(this.button, 'click', () => this.open()));
		this._register(
			addDisposableListener(this.button, 'keydown', (event) => {
				if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
					event.preventDefault();
					this.open();
				}
			})
		);
		this._register(
			this.options.menu.onDidChangeVisibility((visible) => {
				if (!visible) { this.ownsMenu = false; }

				this.button.setAttribute('aria-expanded', String(visible && this.ownsMenu));
			})
		);
	}

	private open(): void {
		const hasHints = this.choices.some((choice) => choice.hint !== undefined && choice.hint !== '');
		this.options.menu.show(
			this.button,
			this.choices.map((choice) => ({
				label: choice.label,
				checked: choice.value === this.current,
				...(choice.hint === undefined || choice.hint === '' ? {} : { hint: choice.hint }),
				run: () => this.choose(choice.value)
			})),
			this.options.label,
			// Wide enough for a name and its hint, ending where the field ends.
			{ matchWidth: true, minWidth: hasHints ? 340 : 0, alignEnd: true }
		);
		this.ownsMenu = true;
		this.button.setAttribute('aria-expanded', 'true');
	}

	private choose(value: T): void {
		if (value === this.current) { return; }

		this.current = value;
		this.render();
		this.changeEmitter.fire(value);
	}

	private render(): void {
		const label = this.choices.find((choice) => choice.value === this.current)?.label ?? this.current;
		this.valueText.textContent = label;
		this.button.setAttribute('aria-label', `${this.options.label}, ${label}`);
	}
}
