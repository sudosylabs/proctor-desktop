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
	addDays,
	addMonths,
	compareDays,
	dayOf,
	monthWeeks,
	sameDay,
	timeOf,
	type CalendarDay
} from '../../../shared/values/calendarDays.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import { createProctorIcon } from '../../workbench/theme/proctorIcon.js';
import { IPageFormatService } from './pageFormat.js';
import './media/pageCalendar.css';

/** What the calendar marks: one chosen day, or a range whose end may still follow the pointer. */
export type PageCalendarMarks =
	| { readonly kind: 'day'; readonly day?: CalendarDay }
	| { readonly kind: 'range'; readonly start?: CalendarDay; readonly end?: CalendarDay };

export interface PageCalendarOptions {
	/** One month, or two side by side as a range is chosen. */
	readonly months: 1 | 2;
	readonly marks: PageCalendarMarks;
	/** The day the calendar opens on and gives focus to. */
	readonly focus: CalendarDay;
	/** The first month shown, when it isn't the focused day's, as a range ending next month. */
	readonly first?: CalendarDay;
	/** Days after this one are faint and can't be picked, as the future is for "Go to a date". */
	readonly latest?: CalendarDay;
}

/**
 * Months as the boards draw them: Monday first, today ringed, the chosen day filled, a range
 * as a band. The grid is one tab stop: arrows move a day or a week, Page Up and Page Down a
 * month, Home and End the week, Enter or Space picks. The month title opens the year's months.
 */
export class PageCalendar extends Disposable {
	readonly element: HTMLElement;
	private readonly pickEmitter = this._register(new Emitter<CalendarDay>());
	/** The person picked a day. */
	readonly onDidPick: Event<CalendarDay> = this.pickEmitter.event;
	private readonly view = this._register(new DisposableStore());
	private marks: PageCalendarMarks;
	private focused: CalendarDay;
	/** The first month shown. */
	private shown: { year: number; month: number };
	/** The day the pointer is over while a range waits for its end. */
	private hover: CalendarDay | undefined;
	private choosingMonth = false;

	constructor(
		host: HTMLElement,
		private readonly options: PageCalendarOptions,
		@IPageFormatService private readonly format: IPageFormatService
	) {
		super();
		this.marks = options.marks;
		this.focused = options.focus;
		const first = options.first ?? options.focus;
		this.shown = { year: first.year, month: first.month };
		this.element = createElementFactory(host.ownerDocument)('div.prctr-calendar');
		host.append(this.element);
		this.render();
	}

	setMarks(marks: PageCalendarMarks): void {
		this.marks = marks;
		this.hover = undefined;
		this.render();
	}

	/** Moves focus into the grid, onto the focused day. */
	focus(): void {
		this.element.querySelector<HTMLElement>('[tabindex="0"]')?.focus();
	}

	private render(): void {
		const hadFocus = this.element.contains(this.element.ownerDocument.activeElement);
		this.view.clear();
		this.element.replaceChildren();

		if (this.choosingMonth) { this.renderMonths(); }
		else {
			const months = createElementFactory(this.element.ownerDocument)('div.prctr-calendar__months');
			this.element.append(months);

			for (let index = 0; index < this.options.months; index++) {
				const first = addMonths({ year: this.shown.year, month: this.shown.month, day: 1 }, index);
				months.append(this.renderMonth(first.year, first.month, index === 0, index === this.options.months - 1));
			}
		}

		if (hadFocus) { this.focus(); }
	}

	// #region One month

	private renderMonth(year: number, month: number, first: boolean, last: boolean): HTMLElement {
		const $ = createElementFactory(this.element.ownerDocument);
		const title = this.monthTitle(year, month);
		const head = $('div.prctr-calendar__head', {}, first ? this.navButton(-1) : $('span.prctr-calendar__nav-space'));

		if (this.options.months === 1) {
			const caret = this.view.add(createProctorIcon(this.element.ownerDocument, { id: 'action.expand', size: 12 }));
			const titleButton = $(
				'button.prctr-calendar__title',
				{ type: 'button', attrs: { 'aria-label': this.format.text('dateChooseMonth') } },
				$('span', { textContent: title }),
				caret.element
			);
			this.view.add(addDisposableListener(titleButton, 'click', () => this.openMonths()));
			head.append(titleButton);
		} else { head.append($('span.prctr-calendar__title-text', { textContent: title })); }

		head.append(last ? this.navButton(1) : $('span.prctr-calendar__nav-space'));
		const grid = $('div.prctr-calendar__grid', { attrs: { role: 'grid', 'aria-label': title } });
		grid.append(
			$(
				'div.prctr-calendar__row',
				{ attrs: { role: 'row' } },
				...this.weekdays().map(([short, long]) =>
					$('span.prctr-calendar__weekday', {
						textContent: short,
						attrs: { role: 'columnheader', 'aria-label': long }
					})
				)
			)
		);

		for (const week of monthWeeks(year, month)) {
			const row = $('div.prctr-calendar__row', { attrs: { role: 'row' } });

			for (const day of week) { row.append(day === undefined ? $('span.prctr-calendar__cell', { attrs: { role: 'gridcell' } }) : this.dayCell(day, week)); }

			grid.append(row);
		}

		this.view.add(addDisposableListener(grid, 'keydown', (event) => this.onGridKey(event)));
		this.view.add(
			addDisposableListener(grid, 'pointerleave', () => {
				if (this.hover === undefined) { return; }
				this.hover = undefined;
				this.paintBand();
			})
		);

		return $('div.prctr-calendar__month', {}, head, grid);
	}

	private dayCell(day: CalendarDay, week: readonly (CalendarDay | undefined)[]): HTMLElement {
		const $ = createElementFactory(this.element.ownerDocument);
		const today = sameDay(day, dayOf(this.format.now()));
		const chosen = this.isEnd(day);
		const disabled = this.options.latest !== undefined && compareDays(day, this.options.latest) > 0;
		const button = $('button.prctr-calendar__day', {
			type: 'button',
			textContent: String(day.day),
			tabIndex: sameDay(day, this.focused) ? 0 : -1,
			attrs: {
				'aria-label': this.format.longDate(timeOf(day)),
				'aria-selected': String(chosen),
				...(today ? { 'aria-current': 'date' } : {}),
				...(disabled ? { 'aria-disabled': 'true' } : {})
			}
		});
		button.dataset.day = String(timeOf(day));
		const index = week.indexOf(day);
		const cell = $(
			'span.prctr-calendar__cell',
			{
				attrs: { role: 'gridcell' },
				data: {
					weekStart: String(index === 0 || day.day === 1),
					weekEnd: String(index === 6 || week[index + 1] === undefined)
				}
			},
			$('span.prctr-calendar__band'),
			button
		);
		this.view.add(
			addDisposableListener(button, 'click', () => {
				if (!disabled) { this.pick(day); }
			})
		);
		this.view.add(
			addDisposableListener(button, 'pointerenter', () => {
				if (this.marks.kind !== 'range' || this.marks.start === undefined || this.marks.end !== undefined) { return; }
				this.hover = day;
				this.paintBand();
			})
		);
		this.paintCell(cell, day);

		return cell;
	}

	/** The band between a range's ends, or from its start to the pointer. */
	private paintBand(): void {
		for (const cell of this.element.querySelectorAll<HTMLElement>('.prctr-calendar__cell')) {
			const button = cell.querySelector<HTMLElement>('.prctr-calendar__day');
			if (button === null) { continue; }
			this.paintCell(cell, dayOf(Number(button.dataset.day)));
		}
	}

	private paintCell(cell: HTMLElement, day: CalendarDay): void {
		const marks = this.marks;
		cell.removeAttribute('data-band');
		cell.removeAttribute('data-hover');
		if (marks.kind !== 'range' || marks.start === undefined) { return; }

		let low = marks.start;
		let high = marks.end ?? this.hover;
		if (high === undefined) { return; }

		if (compareDays(high, low) < 0) { [low, high] = [high, low]; }
		if (sameDay(low, high) || compareDays(day, low) < 0 || compareDays(day, high) > 0) { return; }

		cell.dataset.band = sameDay(day, low) ? 'start' : sameDay(day, high) ? 'end' : 'middle';
		if (marks.end === undefined && this.hover !== undefined && sameDay(day, this.hover)) { cell.dataset.hover = 'true'; }
	}

	private isEnd(day: CalendarDay): boolean {
		const marks = this.marks;
		if (marks.kind === 'day') { return marks.day !== undefined && sameDay(day, marks.day); }

		return (marks.start !== undefined && sameDay(day, marks.start)) || (marks.end !== undefined && sameDay(day, marks.end));
	}

	private navButton(step: -1 | 1): HTMLElement {
		const icon = this.view.add(
			createProctorIcon(this.element.ownerDocument, {
				id: step < 0 ? 'action.back' : 'action.forward',
				size: 16
			})
		);
		const button = createElementFactory(this.element.ownerDocument)(
			'button.prctr-calendar__nav',
			{
				type: 'button',
				attrs: {
					'aria-label': this.format.text(
						this.choosingMonth
							? step < 0 ? 'datePreviousYear' : 'dateNextYear'
							: step < 0 ? 'datePreviousMonth' : 'dateNextMonth'
					)
				}
			},
			icon.element
		);
		this.view.add(
			addDisposableListener(button, 'click', () => {
				if (this.choosingMonth) { this.shown = { ...this.shown, year: this.shown.year + step }; }
				else {
					const next = addMonths({ ...this.shown, day: 1 }, step);
					this.shown = { year: next.year, month: next.month };
					this.focused = addMonths(this.focused, step);
				}

				this.render();
			})
		);

		return button;
	}

	// #endregion

	// #region Months of a year

	private openMonths(): void {
		this.choosingMonth = true;
		this.render();
		this.element.querySelector<HTMLElement>('[aria-selected="true"], .prctr-calendar__month-cell')?.focus();
	}

	private renderMonths(): void {
		const $ = createElementFactory(this.element.ownerDocument);
		const year = this.shown.year;
		const caret = this.view.add(createProctorIcon(this.element.ownerDocument, { id: 'action.collapse', size: 12 }));
		const title = $(
			'button.prctr-calendar__title',
			{ type: 'button', attrs: { 'aria-label': this.format.text('dateChooseMonth'), 'aria-expanded': 'true' } },
			$('span', { textContent: String(year) }),
			caret.element
		);
		this.view.add(
			addDisposableListener(title, 'click', () => {
				this.choosingMonth = false;
				this.render();
				this.focus();
			})
		);
		const grid = $('div.prctr-calendar__year', {
			attrs: { role: 'grid', 'aria-label': this.format.text('dateMonthsOf', { year }) }
		});
		const names = new Intl.DateTimeFormat(this.localeOf(), { month: 'short' });
		const now = dayOf(this.format.now());

		for (let row = 0; row < 4; row++) {
			const line = $('div.prctr-calendar__year-row', { attrs: { role: 'row' } });

			for (let column = 0; column < 3; column++) {
				const month = row * 3 + column;
				const chosen = year === this.shown.year && month === this.shown.month;
				const button = $('button.prctr-calendar__month-cell', {
					type: 'button',
					textContent: names.format(new Date(year, month, 1)),
					tabIndex: chosen ? 0 : -1,
					attrs: {
						role: 'gridcell',
						'aria-selected': String(chosen),
						...(now.year === year && now.month === month ? { 'aria-current': 'date' } : {})
					}
				});
				this.view.add(
					addDisposableListener(button, 'click', () => {
						this.shown = { year, month };
						this.focused = addMonths({ year, month, day: 1 }, 0);
						this.choosingMonth = false;
						this.render();
						this.focus();
					})
				);
				line.append(button);
			}

			grid.append(line);
		}

		this.view.add(
			addDisposableListener(grid, 'keydown', (event) => {
				const cells = [...grid.querySelectorAll<HTMLElement>('button')];
				const index = cells.indexOf(event.target as HTMLElement);
				const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
				if (index < 0 || step === undefined) { return; }
				event.preventDefault();
				cells[Math.min(11, Math.max(0, index + step))]?.focus();
			})
		);
		this.element.append(
			$('div.prctr-calendar__head', {}, this.navButton(-1), title, this.navButton(1)),
			grid
		);
	}

	// #endregion

	private onGridKey(event: KeyboardEvent): void {
		const rtl = this.element.ownerDocument.documentElement.dir === 'rtl';
		const weekday = (new Date(timeOf(this.focused)).getDay() + 6) % 7;
		const moves: Readonly<Record<string, () => CalendarDay>> = {
			ArrowLeft: () => addDays(this.focused, rtl ? 1 : -1),
			ArrowRight: () => addDays(this.focused, rtl ? -1 : 1),
			ArrowUp: () => addDays(this.focused, -7),
			ArrowDown: () => addDays(this.focused, 7),
			PageUp: () => addMonths(this.focused, -1),
			PageDown: () => addMonths(this.focused, 1),
			Home: () => addDays(this.focused, -weekday),
			End: () => addDays(this.focused, 6 - weekday)
		};

		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			if (this.options.latest === undefined || compareDays(this.focused, this.options.latest) <= 0) { this.pick(this.focused); }

			return;
		}

		const move = moves[event.key];
		if (move === undefined) { return; }

		event.preventDefault();
		this.moveFocus(move());
	}

	private moveFocus(day: CalendarDay): void {
		this.focused = day;
		const last = addMonths({ ...this.shown, day: 1 }, this.options.months - 1);
		const before = compareDays(day, { ...this.shown, day: 1 }) < 0;
		const after = compareDays(day, addMonths(last, 1)) >= 0;

		if (before) { this.shown = { year: day.year, month: day.month }; }
		else if (after) {
			const first = addMonths({ year: day.year, month: day.month, day: 1 }, 1 - this.options.months);
			this.shown = { year: first.year, month: first.month };
		}

		if (before || after) {
			this.render();
			this.focus();

			return;
		}

		for (const button of this.element.querySelectorAll<HTMLElement>('.prctr-calendar__day')) {
			const here = sameDay(dayOf(Number(button.dataset.day)), day);
			button.tabIndex = here ? 0 : -1;
			if (here) { button.focus(); }
		}
	}

	private pick(day: CalendarDay): void {
		this.focused = day;
		this.pickEmitter.fire(day);
	}

	private monthTitle(year: number, month: number): string {
		return new Intl.DateTimeFormat(this.localeOf(), { month: 'long', year: 'numeric' }).format(new Date(year, month, 1));
	}

	/** Two-letter weekday names, Monday first, with their full names for screen readers. */
	private weekdays(): readonly (readonly [string, string])[] {
		const short = new Intl.DateTimeFormat(this.localeOf(), { weekday: 'short' });
		const long = new Intl.DateTimeFormat(this.localeOf(), { weekday: 'long' });

		// 5 January 2026 is a Monday.
		return Array.from({ length: 7 }, (_, index) => {
			const date = new Date(2026, 0, 5 + index);

			return [short.format(date).slice(0, 2), long.format(date)] as const;
		});
	}

	private localeOf(): string {
		return this.format.locale;
	}
}
