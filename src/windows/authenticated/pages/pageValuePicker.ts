/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, DisposableStore } from '../../../vs/base/common/lifecycle.js';
import {
	parseValue,
	valueAmount,
	valueProblem,
	valueChoices,
	valueSuggestions,
	valueUnits,
	valueUnitSize,
	type ValueRange,
	type ValueScale,
	type ValueUnit
} from '../../../shared/values/valueScale.js';
import type { MenuEntry } from '../../workbench/controls/menuControl.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { IPageFormatService } from './pageFormat.js';
import type { PageMessage } from './pageMessages.js';
import { IPagePaneContext } from './pagePaneContext.js';
import './media/pageValuePicker.css';

/** A value with a name of its own, such as "Server default", listed before the suggestions. */
export interface PageValueNamed {
	readonly value: number;
	readonly label: string;
	readonly hint?: string;
	/** What the closed field says when this value is chosen, as "Server default · 1 hour". */
	readonly shown?: string;
	/** Listed after the suggestions, set apart, as "Forever" after lengths of time. */
	readonly last?: boolean;
}

/** A custom value while it is being typed, kept by the page across a redraw. */
export interface PageValueTyping {
	readonly text: string;
	readonly unit: ValueUnit;
}

export interface PageValuePickerOptions {
	/** The setting's name, as the picker's accessible name. */
	readonly label: string;
	readonly scale: ValueScale;
	readonly range: ValueRange;
	/** The stored value: bytes, seconds, days or a count. */
	readonly value: number;
	/** The field's own suggestions, where a domain answer is known; otherwise the scale's ladder. */
	readonly suggestions?: readonly number[];
	/** Values with a name of their own, listed first and shown by that name. */
	readonly named?: readonly PageValueNamed[];
	/** A count in its own words, as "10 files"; counts need one. */
	readonly count?: (amount: string, value: number) => string;
	/** A custom value being typed, from before a redraw. */
	readonly typing?: PageValueTyping;
	/** The value is out of range: the field is drawn in the error colour. */
	readonly invalid?: boolean;
	readonly disabled?: boolean;
	/** The field's width in pixels, or `fill` for the width of a form; 240 unless set. */
	readonly width?: number | 'fill';
}

/** A value in words, as a picker says it, for text beside the picker such as its error. */
export function valueWords(
	format: IPageFormatService,
	scale: ValueScale,
	value: number,
	options: Pick<PageValuePickerOptions, 'named' | 'count'> = {}
): string {
	const named = options.named?.find((entry) => entry.value === value);
	if (named !== undefined) { return named.shown ?? named.label; }

	const { amount, unit } = valueAmount(scale, value);
	const shown = format.count(amount);

	if (unit === 'count') { return options.count?.(shown, value) ?? shown; }

	return format.text(amountMessage(unit, format.plural(amount) === 'one'), { amount: shown });
}

/**
 * The values a setting takes, in words: "1 KiB to 2 MiB.", or "1 to 30 seconds." when both ends
 * share a unit; empty when it takes any value.
 */
export function valueRangeWords(
	format: IPageFormatService,
	scale: ValueScale,
	range: ValueRange,
	options: Pick<PageValuePickerOptions, 'count'> = {}
): string {
	const words = (value: number): string => valueWords(format, scale, value, options);
	const bounded = Number.isFinite(range.maximum);

	if (!bounded) {
		return range.minimum > 0 ? format.text('valueAtLeast', { minimum: words(range.minimum) }) : '';
	}

	if (range.minimum <= 0 && scale !== 'count') {
		return format.text('valueAtMost', { maximum: words(range.maximum) });
	}

	const low = valueAmount(scale, range.minimum);
	const high = valueAmount(scale, range.maximum);
	const minimum = low.unit === high.unit ? format.count(low.amount) : words(range.minimum);

	return format.text('valueRange', { minimum, maximum: words(range.maximum) });
}

/**
 * How much, how long or how many, chosen from a few sensible values or typed. Closed it reads as
 * a select with the value in words; open it lists the suggestions with the current value ticked,
 * then Custom value…, which turns the field into a number with its unit, in place.
 */
export class PageValuePicker extends Disposable {
	readonly element: HTMLElement;

	private readonly choose = this._register(new Emitter<number>());
	/** The person chose a value, or finished typing one that reads as a number. */
	readonly onDidChoose: Event<number> = this.choose.event;

	private readonly type = this._register(new Emitter<PageValueTyping>());
	/** The person typed or changed the unit; the page decides whether it is in range. */
	readonly onDidType: Event<PageValueTyping> = this.type.event;

	private readonly cancel = this._register(new Emitter<void>());
	/** Escape left a custom value; the field shows what was there before. */
	readonly onDidCancelTyping: Event<void> = this.cancel.event;

	private readonly view = this._register(new DisposableStore());
	private typing: PageValueTyping | undefined;
	private value: number;

	/** Whether the shared page menu is showing this picker's values, not another control's. */
	private ownsMenu = false;

	private invalid: boolean;

	constructor(
		host: HTMLElement,
		private readonly options: PageValuePickerOptions,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IPageFormatService private readonly format: IPageFormatService
	) {
		super();
		this.value = options.value;
		const $ = createElementFactory(host.ownerDocument);
		this.element = $('span.prctr-value-picker');

		if (options.width === 'fill') { this.element.dataset.fill = 'true'; }
		else if (options.width !== undefined) { this.element.style.inlineSize = `${options.width}px`; }

		host.append(this.element);
		this.typing = options.typing;
		this.invalid = options.invalid === true;

		if (this.typing === undefined) { this.showClosed(); }
		else { this.showTyping(false); }
	}

	/** The value being typed, or undefined while a value is chosen. */
	get typedValue(): PageValueTyping | undefined {
		return this.typing;
	}

	/** The chosen value, kept while a custom one is typed. */
	get chosenValue(): number {
		return this.value;
	}

	/** Draws the field in the error colour, for a form that checks its fields when it is sent. */
	setInvalid(invalid: boolean): void {
		this.invalid = invalid;
		this.element.querySelector('.prctr-value-picker__field')?.setAttribute('data-invalid', String(invalid));
		this.element.querySelector('.prctr-value-picker__input')?.setAttribute('aria-invalid', String(invalid));
	}

	/** Moves focus into the picker, as after a redraw. */
	focus(): void {
		this.element.querySelector<HTMLElement>('input, button')?.focus();
	}

	/** The value in words, as the closed field and its menu say it: "25 MiB", "15 minutes". */
	words(value: number): string {
		return valueWords(this.format, this.options.scale, value, this.options);
	}

	// #region Closed

	private showClosed(): void {
		this.view.clear();
		this.element.replaceChildren();
		this.element.removeAttribute('data-typing');
		const $ = createElementFactory(this.element.ownerDocument);
		const caret = this.view.add(
			createProctorIcon(this.element.ownerDocument, { id: 'action.expand', size: 14 })
		);
		caret.element.classList.add('prctr-value-picker__caret');
		const trigger = $(
			'button.prctr-value-picker__trigger',
			{
				type: 'button',
				disabled: this.options.disabled === true,
				attrs: {
					'aria-haspopup': 'menu',
					'aria-expanded': 'false',
					'aria-label': `${this.options.label}, ${this.words(this.value)}`
				}
			},
			$('span.prctr-value-picker__value', { textContent: this.words(this.value) }),
			caret.element
		);
		this.element.append(trigger);
		this.view.add(addDisposableListener(trigger, 'click', () => this.openMenu(trigger)));
		this.view.add(
			addDisposableListener(trigger, 'keydown', (event) => {
				// A digit starts a custom value with that digit already typed.
				if (/^\d$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
					event.preventDefault();
					this.startTyping(event.key);
				}
			})
		);
		this.view.add(
			this.pane.menu.onDidChangeVisibility((visible) => {
				if (!visible) { this.ownsMenu = false; }

				trigger.setAttribute('aria-expanded', String(visible && this.ownsMenu));
			})
		);
	}

	private openMenu(trigger: HTMLElement): void {
		const named = this.options.named ?? [];
		const suggestions = valueSuggestions(
			this.options.scale,
			this.options.range,
			this.options.suggestions
		).filter((value) => !named.some((entry) => entry.value === value));
		const current = named.some((entry) => entry.value === this.value) ? undefined : this.value;
		const choices = valueChoices(suggestions, current);
		const custom = current !== undefined && !suggestions.includes(current);
		const namedEntry = (entry: PageValueNamed, index: number, first: boolean): MenuEntry => ({
			label: entry.label,
			checked: entry.value === this.value,
			...(entry.hint === undefined ? {} : { hint: entry.hint }),
			...(first && index === 0 ? { separatorBefore: true } : {}),
			run: () => this.chose(entry.value)
		});
		const entries: MenuEntry[] = [
			...named.filter((entry) => entry.last !== true).map((entry, index) => namedEntry(entry, index, false)),
			...choices.map((value) => {
				const hint =
					custom && value === current
						? this.format.text('valueCustomMark')
						: value === this.options.range.maximum
							? this.format.text('valueLargest')
							: undefined;

				return {
					label: this.words(value),
					checked: value === this.value,
					...(hint === undefined ? {} : { hint }),
					run: () => this.chose(value)
				};
			}),
			...named.filter((entry) => entry.last === true).map((entry, index) => namedEntry(entry, index, true)),
			{
				label: this.format.text('valueCustom'),
				separatorBefore: true,
				accent: true,
				icon: proctorIconFactory('action.edit', 16),
				run: () => this.startTyping()
			}
		];
		this.pane.menu.show(trigger, entries, this.options.label, { matchWidth: true });
		this.ownsMenu = true;
		trigger.setAttribute('aria-expanded', 'true');
	}

	// #endregion

	// #region Typing

	private startTyping(first?: string): void {
		const units = valueUnits(this.options.scale, this.options.range);
		const { amount, unit } = valueAmount(this.options.scale, this.value);
		const fits = units.includes(unit);
		const typedUnit = fits ? unit : units[units.length - 1]!;
		const text =
			first ??
			(fits
				? String(amount)
				: String(
					Math.round(
						(this.value / valueUnitSize(this.options.scale, typedUnit)) * 10
					) / 10
				));
		this.typing = { text, unit: typedUnit };
		this.showTyping(first === undefined);
		if (first !== undefined) { this.type.fire(this.typing); }
	}

	private showTyping(selectAll: boolean): void {
		const typing = this.typing!;
		this.view.clear();
		this.element.replaceChildren();
		this.element.dataset.typing = 'true';
		const document = this.element.ownerDocument;
		const $ = createElementFactory(document);
		const input = $('input.prctr-value-picker__input', {
			type: 'text',
			value: typing.text,
			inputMode: 'decimal',
			disabled: this.options.disabled === true,
			attrs: {
				'aria-label': this.options.label,
				'aria-invalid': String(this.invalid),
				autocomplete: 'off',
				spellcheck: 'false'
			}
		});
		const field = $(
			'span.prctr-value-picker__field',
			{
				attrs: { role: 'group', 'aria-label': this.options.label },
				data: { invalid: String(this.invalid) }
			},
			input
		);
		const units = valueUnits(this.options.scale, this.options.range);
		const unitWord = this.format.text(unitMessage(typing.unit));

		if (units.length > 1) {
			const caret = this.view.add(createProctorIcon(document, { id: 'action.expand', size: 12 }));
			const chooser = $(
				'button.prctr-value-picker__unit-menu',
				{
					type: 'button',
					attrs: {
						'aria-haspopup': 'menu',
						'aria-label': `${this.format.text('valueUnit')}, ${unitWord}`
					}
				},
				$('span', { textContent: unitWord }),
				caret.element
			);
			field.append(chooser);
			this.view.add(
				addDisposableListener(chooser, 'click', () =>
					this.pane.menu.show(
						chooser,
						units.map((unit) => ({
							label: this.format.text(unitMessage(unit)),
							checked: unit === this.typing?.unit,
							run: () => {
								this.typing = { text: input.value, unit };
								this.showTyping(false);
								this.focus();
								this.type.fire(this.typing);
							}
						})),
						this.format.text('valueUnit')
					)
				)
			);
		} else if (units[0] !== 'count') {
			field.append($('span.prctr-value-picker__unit', { textContent: unitWord }));
		}

		this.element.append(field);
		this.view.add(
			addDisposableListener(input, 'input', () => {
				this.typing = { text: input.value, unit: this.typing!.unit };
				this.type.fire(this.typing);
			})
		);
		this.view.add(
			addDisposableListener(input, 'keydown', (event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					if (this.finishTyping()) { this.focus(); }
				} else if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					this.cancelTyping();
				}
			})
		);
		this.view.add(
			addDisposableListener(field, 'focusout', (event) => {
				const next = event.relatedTarget as Node | null;
				// Choosing a unit keeps the value being typed; leaving the field keeps it.
				if (next !== null && field.contains(next)) { return; }
				if (this.pane.menu.visible) { return; }
				this.finishTyping();
			})
		);

		if (selectAll) {
			input.focus();
			input.select();
		}
	}

	/**
	 * Enter or leaving the field keeps a value that reads as a number and is in range; anything
	 * else stays in the field, with the page saying what is wrong.
	 */
	private finishTyping(): boolean {
		const typing = this.typing;
		if (typing === undefined) { return false; }

		const value = parseValue(this.options.scale, typing.text, typing.unit);

		if (value === undefined || valueProblem(value, this.options.range) !== undefined) { return false; }

		this.typing = undefined;
		this.chose(value);

		return true;
	}

	private chose(value: number): void {
		this.value = value;
		this.showClosed();
		this.choose.fire(value);
	}

	private cancelTyping(): void {
		this.typing = undefined;
		this.showClosed();
		this.focus();
		this.cancel.fire();
	}

	// #endregion
}

function amountMessage(unit: ValueUnit, one: boolean): PageMessage {
	switch (unit) {
		case 'bytes':
			return one ? 'valueBytesOne' : 'valueBytesOther';
		case 'kibibytes':
			return 'valueKibibytes';
		case 'mebibytes':
			return 'valueMebibytes';
		case 'gibibytes':
			return 'valueGibibytes';
		case 'seconds':
			return one ? 'valueSecondsOne' : 'valueSecondsOther';
		case 'minutes':
			return one ? 'valueMinutesOne' : 'valueMinutesOther';
		case 'hours':
			return one ? 'valueHoursOne' : 'valueHoursOther';
		case 'days':
			return one ? 'valueDaysOne' : 'valueDaysOther';
		case 'years':
			return one ? 'valueYearsOne' : 'valueYearsOther';
		case 'count':
			return 'valueCustomMark';
	}
}

function unitMessage(unit: ValueUnit): PageMessage {
	switch (unit) {
		case 'bytes':
			return 'valueUnitBytes';
		case 'kibibytes':
			return 'valueUnitKibibytes';
		case 'mebibytes':
			return 'valueUnitMebibytes';
		case 'gibibytes':
			return 'valueUnitGibibytes';
		case 'seconds':
			return 'valueUnitSeconds';
		case 'minutes':
			return 'valueUnitMinutes';
		case 'hours':
			return 'valueUnitHours';
		case 'days':
			return 'valueUnitDays';
		case 'years':
			return 'valueUnitYears';
		case 'count':
			return 'valueUnit';
	}
}
