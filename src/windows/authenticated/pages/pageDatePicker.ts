/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, DisposableStore } from '../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import {
	compareDays,
	dayOf,
	parseTypedDate,
	timeOf,
	typedDate
} from '../../../shared/values/calendarDays.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import { createProctorIcon } from '../../workbench/theme/proctorIcon.js';
import { PageCalendar } from './pageCalendar.js';
import { IPageFormatService } from './pageFormat.js';
import { IPagePaneContext } from './pagePaneContext.js';
import './media/pageDatePicker.css';

export interface PageDatePickerOptions {
	readonly label: string;
	/** The day chosen, at local midnight. */
	readonly value?: number;
	/** A day must be chosen: there is no No end date. */
	readonly required?: boolean;
	/** Days offered by name, such as the start of a period. */
	readonly presets?: readonly PageDatePreset[];
	/** The name of the open choice; No end date by default. */
	readonly emptyLabel?: string;
	/** The last day that can be chosen, as today is for "Go to a date". */
	readonly latest?: number;
	/** Fills its field's width, as in a dialog; otherwise 226 pixels, as the boards draw it. */
	readonly width?: 'fill';
}

export interface PageDatePreset {
	readonly time: number;
	readonly label: string;
}

/**
 * A day in words ("Mon 14 Dec 2026", "Today · 7 Dec 2026", "No end date") that opens a
 * calendar, or is typed in place as dd/mm/yyyy once a digit is pressed. A typed date that
 * isn't one is reported through `onDidChangeProblem`, for the field to say in its hint's place.
 */
export class PageDatePicker extends Disposable {
	readonly element: HTMLElement;
	private readonly changeEmitter = this._register(new Emitter<number | undefined>());
	/** The person chose a different day, or the open choice. */
	readonly onDidChange: Event<number | undefined> = this.changeEmitter.event;
	private readonly problemEmitter = this._register(new Emitter<string | undefined>());
	/** What is wrong with the typed date, or `undefined` once it is right or gone. */
	readonly onDidChangeProblem: Event<string | undefined> = this.problemEmitter.event;
	private readonly view = this._register(new DisposableStore());
	private current: number | undefined;
	private presets: readonly PageDatePreset[];
	private currentProblem: string | undefined;
	private trigger: HTMLElement | undefined;
	private describedBy: string | undefined;

	constructor(
		host: HTMLElement,
		private readonly options: PageDatePickerOptions,
		@IPageFormatService private readonly format: IPageFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		this.current = options.value;
		this.presets = options.presets ?? [];
		this.element = createElementFactory(host.ownerDocument)('span.prctr-date-picker', {
			data: { fill: String(options.width === 'fill') }
		});
		host.append(this.element);
		this.showClosed();
	}

	get value(): number | undefined {
		return this.current;
	}

	/** What is wrong with a typed date, while one is being typed. */
	get problem(): string | undefined {
		return this.currentProblem;
	}

	/** The element that takes focus and is described by the field's hint. */
	get focusTarget(): HTMLElement {
		return this.trigger ?? this.element;
	}

	/** Chooses a day from code, as when another field settles what it should be. */
	setValue(value: number | undefined): void {
		this.current = value;
		this.showClosed();
	}

	/** Changes the named days offered, keeping the chosen one. */
	setPresets(presets: readonly PageDatePreset[]): void {
		this.presets = presets;
		this.showClosed();
	}

	/** Points the control at the field's hint, which says its problems too. */
	describeWith(id: string): void {
		this.describedBy = id;
		this.trigger?.setAttribute('aria-describedby', id);
	}

	focus(): void {
		this.trigger?.focus();
	}

	// #region Closed

	private showClosed(): void {
		this.view.clear();
		this.element.replaceChildren();
		this.setProblem(undefined);
		const $ = createElementFactory(this.element.ownerDocument);
		const icon = this.view.add(createProctorIcon(this.element.ownerDocument, { id: 'object.calendar', size: 16 }));
		icon.element.classList.add('prctr-date-picker__icon');
		const words = this.words();
		const trigger = $(
			'button.prctr-date-picker__trigger',
			{
				type: 'button',
				attrs: {
					'aria-haspopup': 'dialog',
					'aria-expanded': 'false',
					'aria-label': `${this.options.label}, ${words}`,
					...(this.describedBy === undefined ? {} : { 'aria-describedby': this.describedBy })
				},
				data: { placeholder: String(this.current === undefined) }
			},
			$('span.prctr-date-picker__value', { textContent: words }),
			icon.element
		);
		this.trigger = trigger;
		this.element.append(trigger);
		this.view.add(addDisposableListener(trigger, 'click', () => this.openCalendar()));
		this.view.add(
			addDisposableListener(trigger, 'keydown', (event) => {
				if (/^\d$/u.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
					event.preventDefault();
					this.startTyping(event.key);
				} else if (event.key === 'ArrowDown') {
					event.preventDefault();
					this.openCalendar();
				}
			})
		);
	}

	private words(): string {
		const current = this.current;

		if (current === undefined) {
			return this.options.required === true
				? this.format.text('datePlaceholder')
				: this.options.emptyLabel ?? this.format.text('dateNone');
		}

		const preset = this.presets.find((candidate) => candidate.time === current);
		if (preset !== undefined) { return preset.label; }

		return this.format.isToday(current)
			? this.format.text('dateToday', { date: this.format.date(current) })
			: this.format.dayDate(current);
	}

	// #endregion

	// #region Calendar

	private openCalendar(): void {
		const trigger = this.trigger;
		if (trigger === undefined) { return; }

		const extras: PageCalendarExtra[] = this.presets.map((preset) => ({ label: preset.label, value: preset.time }));
		if (this.options.required !== true) { extras.push({ label: this.options.emptyLabel ?? this.format.text('dateNone'), value: undefined }); }

		this.view.add(
			openDayCalendar(this.instantiationService, this.pane.menu, trigger, {
				label: this.format.text('dateCalendar'),
				...(this.current === undefined ? {} : { value: this.current }),
				...(this.options.latest === undefined ? {} : { latest: this.options.latest }),
				extras
			}, (value) => this.choose(value))
		);
	}

	/** The field is drawn again for the new day, so focus goes to it rather than the old one. */
	private choose(value: number | undefined): void {
		this.pane.menu.hide(false);
		this.set(value);
		this.focus();
	}

	// #endregion

	// #region Typing

	private startTyping(first?: string): void {
		this.view.clear();
		this.element.replaceChildren();
		const $ = createElementFactory(this.element.ownerDocument);
		const icon = this.view.add(createProctorIcon(this.element.ownerDocument, { id: 'object.calendar', size: 16 }));
		icon.element.classList.add('prctr-date-picker__icon');
		const input = $('input.prctr-date-picker__input', {
			type: 'text',
			value: first ?? (this.current === undefined ? '' : typedDate(dayOf(this.current))),
			attrs: {
				'aria-label': this.options.label,
				placeholder: 'dd/mm/yyyy',
				inputmode: 'numeric',
				autocomplete: 'off',
				...(this.describedBy === undefined ? {} : { 'aria-describedby': this.describedBy })
			}
		});
		const field = $('span.prctr-date-picker__field', {}, input, icon.element);
		this.trigger = input;
		this.element.append(field);
		input.focus();
		input.setSelectionRange(input.value.length, input.value.length);
		this.view.add(
			addDisposableListener(input, 'keydown', (event) => {
				if (event.key === 'Enter') {
					event.preventDefault();
					this.commit(input, field);
				} else if (event.key === 'Escape') {
					event.preventDefault();
					event.stopPropagation();
					this.showClosed();
					this.focus();
				}
			})
		);
		this.view.add(
			addDisposableListener(input, 'input', () => {
				if (this.currentProblem === undefined) { return; }
				// A problem stays said until the date is right again.
				const problem = this.typedProblem(input.value);
				if (problem === undefined) { field.removeAttribute('data-invalid'); }
				this.setProblem(problem);
			})
		);
		this.view.add(addDisposableListener(input, 'blur', () => this.commit(input, field, false)));
	}

	/** Keeps a right date, or says what is wrong and keeps typing. */
	private commit(input: HTMLInputElement, field: HTMLElement, refocus = true): void {
		const text = input.value.trim();

		if (text === '' && this.options.required !== true) {
			this.set(undefined);
			if (refocus) { this.focus(); }

			return;
		}

		const problem = this.typedProblem(text);

		if (problem !== undefined) {
			field.dataset.invalid = 'true';
			input.setAttribute('aria-invalid', 'true');
			this.setProblem(problem);

			return;
		}

		const parsed = parseTypedDate(text);
		if (parsed.kind !== 'day') { return; }

		this.set(timeOf(parsed.day));
		if (refocus) { this.focus(); }
	}

	private typedProblem(text: string): string | undefined {
		const parsed = parseTypedDate(text);

		switch (parsed.kind) {
			case 'unreadable':
				return this.format.text('dateUnreadable');
			case 'noSuchDay':
				return this.format.text('dateNoSuchDay', {
					month: new Intl.DateTimeFormat(this.format.locale, { month: 'long', year: 'numeric' }).format(
						new Date(parsed.year, parsed.month, 1)
					),
					days: parsed.days
				});
			case 'day':
				return this.options.latest !== undefined && compareDays(parsed.day, dayOf(this.options.latest)) > 0
					? this.format.text('dateTooLate', { date: this.format.date(this.options.latest) })
					: undefined;
		}
	}

	// #endregion

	private set(value: number | undefined): void {
		const changed = value !== this.current;
		this.current = value;
		this.showClosed();
		if (changed) { this.changeEmitter.fire(value); }
	}

	private setProblem(problem: string | undefined): void {
		if (problem === this.currentProblem) { return; }
		this.currentProblem = problem;
		this.problemEmitter.fire(problem);
	}
}

/** A footer choice after Today, such as a period's start or No end date. */
export interface PageCalendarExtra {
	readonly label: string;
	readonly value: number | undefined;
}

export interface PageDayCalendarOptions {
	/** The panel's accessible name. */
	readonly label: string;
	readonly value?: number;
	readonly latest?: number;
	readonly extras?: readonly PageCalendarExtra[];
}

/**
 * Opens one month beside `anchor` in the window's menu, with Today and any `extras` in its
 * footer. `chosen` hears the day picked; the caller closes the menu. The returned store ends
 * with the panel.
 */
export function openDayCalendar(
	instantiationService: IInstantiationService,
	menu: MenuControl,
	anchor: HTMLElement,
	options: PageDayCalendarOptions,
	chosen: (value: number | undefined) => void
): DisposableStore {
	return instantiationService.invokeFunction((accessor) => {
		const format = accessor.get(IPageFormatService);
		const store = new DisposableStore();
		const $ = createElementFactory(anchor.ownerDocument);
		const body = $('div.prctr-date-picker__body');
		const footer = $('div.prctr-date-picker__footer');
		const panel = $('div.prctr-date-picker', { data: { panel: 'true' } }, body, footer);
		const today = dayOf(format.now());
		const value = options.value === undefined ? undefined : dayOf(options.value);
		const latest = options.latest === undefined ? undefined : dayOf(options.latest);
		const calendar = store.add(
			instantiationService.createInstance(PageCalendar, body, {
				months: 1,
				marks: { kind: 'day', ...(value === undefined ? {} : { day: value }) },
				focus: value ?? (latest !== undefined && compareDays(today, latest) > 0 ? latest : today),
				...(latest === undefined ? {} : { latest })
			})
		);

		const quiet = (label: string, run: () => void, end = false): void => {
			const button = store.add(new ButtonControl(footer, { variant: 'ghost', size: 'small', label }));
			if (end) { button.element.classList.add('prctr-date-picker__footer-end'); }
			store.add(button.onDidRequest(run));
		};

		if (latest === undefined || compareDays(today, latest) <= 0) { quiet(format.text('dateTodayAction'), () => chosen(timeOf(today))); }

		(options.extras ?? []).forEach((extra, index) => quiet(extra.label, () => chosen(extra.value), index === 0));
		store.add(calendar.onDidPick((day) => chosen(timeOf(day))));
		menu.showPanel(anchor, panel, options.label, () => {
			anchor.setAttribute('aria-expanded', 'false');
			store.dispose();
		});
		anchor.setAttribute('aria-expanded', 'true');
		calendar.focus();

		return store;
	});
}
