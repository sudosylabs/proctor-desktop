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
	addMonths,
	compareDays,
	dayOf,
	rangeDays,
	timeOf,
	type CalendarDay
} from '../../../shared/values/calendarDays.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import { createProctorIcon } from '../../workbench/theme/proctorIcon.js';
import { PageCalendar } from './pageCalendar.js';
import { IPageFormatService } from './pageFormat.js';
import { IPagePaneContext } from './pagePaneContext.js';
import './media/pageRangePicker.css';

/** Two days, each at local midnight; the end is the last day the range includes. */
export interface PageDateRange {
	readonly start: number;
	readonly end: number;
}

/** A range offered by name beside the months, such as "Last 7 days". */
export interface PageRangePreset {
	readonly label: string;
	readonly range: () => PageDateRange | undefined;
}

export interface PageRangeChooserOptions {
	readonly label: string;
	readonly range?: PageDateRange;
	/** Named ranges listed beside the months; choosing one closes the chooser. */
	readonly presets?: readonly PageRangePreset[];
	/** The last day that can be chosen, as today is for a filter of past activity. */
	readonly latest?: number;
	/** The confirming button's text: Done by default, Apply for a filter. */
	readonly confirmLabel?: string;
}

/**
 * Two months side by side: the first click sets the start and the band follows the pointer to
 * the end; the footer reads the range and its length, with Cancel and Done.
 */
export class PageRangeChooser extends Disposable {
	readonly element: HTMLElement;
	private readonly chooseEmitter = this._register(new Emitter<PageDateRange | undefined>());
	/** A range was chosen, or `undefined` for a preset with no range, such as Any time. */
	readonly onDidChoose: Event<PageDateRange | undefined> = this.chooseEmitter.event;
	private readonly cancelEmitter = this._register(new Emitter<void>());
	readonly onDidCancel: Event<void> = this.cancelEmitter.event;
	private readonly calendar: PageCalendar;
	private readonly text: HTMLElement;
	private readonly done: ButtonControl;
	private readonly doneLabel: string;
	private start: CalendarDay | undefined;
	private end: CalendarDay | undefined;

	constructor(
		host: HTMLElement,
		options: PageRangeChooserOptions,
		@IPageFormatService private readonly format: IPageFormatService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.start = options.range === undefined ? undefined : dayOf(options.range.start);
		this.end = options.range === undefined ? undefined : dayOf(options.range.end);
		const today = dayOf(format.now());
		const latest = options.latest === undefined ? undefined : dayOf(options.latest);
		// The second month holds the range's end, or the last day that can be chosen.
		const last = this.end ?? latest;
		const months = $('div.prctr-range-picker__months');
		const body = $('div.prctr-range-picker__body');

		if (options.presets !== undefined && options.presets.length > 0) {
			const list = $('div.prctr-range-picker__presets', {
				attrs: { role: 'listbox', 'aria-label': options.label }
			});

			for (const preset of options.presets) {
				const option = $('button.prctr-range-picker__preset', {
					type: 'button',
					textContent: preset.label,
					attrs: { role: 'option', 'aria-selected': 'false' }
				});
				this._register(addDisposableListener(option, 'click', () => this.chooseEmitter.fire(preset.range())));
				list.append(option);
			}

			body.append(list);
		}

		body.append(months);
		this.calendar = this._register(
			instantiationService.createInstance(PageCalendar, months, {
				months: 2,
				marks: this.marks(),
				focus: this.end ?? this.start ?? (latest !== undefined && compareDays(today, latest) > 0 ? latest : today),
				...(last === undefined ? {} : { first: addMonths(last, -1) }),
				...(latest === undefined ? {} : { latest })
			})
		);
		this.text = $('span.prctr-range-picker__text', { attrs: { 'aria-live': 'polite' } });
		const footer = $('div.prctr-range-picker__footer', {}, this.text);
		const cancel = this._register(
			new ButtonControl(footer, { variant: 'secondary', size: 'small', label: format.text('cancel') })
		);
		this.done = this._register(
			new ButtonControl(footer, {
				variant: 'primary',
				size: 'small',
				label: options.confirmLabel ?? format.text('rangeDone')
			})
		);
		this.doneLabel = options.confirmLabel ?? format.text('rangeDone');
		this.element = $('div.prctr-range-picker', {}, body, footer);
		host.append(this.element);
		this._register(this.calendar.onDidPick((day) => this.pick(day)));
		this._register(cancel.onDidRequest(() => this.cancelEmitter.fire()));
		this._register(
			this.done.onDidRequest(() => {
				if (this.start === undefined || this.end === undefined) { return; }
				this.chooseEmitter.fire({ start: timeOf(this.start), end: timeOf(this.end) });
			})
		);
		this.render();
	}

	focus(): void {
		this.calendar.focus();
	}

	private pick(day: CalendarDay): void {
		if (this.start === undefined || this.end !== undefined) {
			this.start = day;
			this.end = undefined;
		} else if (compareDays(day, this.start) < 0) {
			this.end = this.start;
			this.start = day;
		} else { this.end = day; }

		this.calendar.setMarks(this.marks());
		this.render();
	}

	private marks(): { kind: 'range'; start?: CalendarDay; end?: CalendarDay } {
		return {
			kind: 'range',
			...(this.start === undefined ? {} : { start: this.start }),
			...(this.end === undefined ? {} : { end: this.end })
		};
	}

	private render(): void {
		const start = this.start;
		const end = this.end;
		this.done.setState({ label: this.doneLabel, disabled: start === undefined || end === undefined });

		if (start === undefined) {
			this.text.textContent = this.format.text('rangeChooseFirst');

			return;
		}

		if (end === undefined) {
			this.text.textContent = this.format.text('rangeChooseLast', { start: this.format.shortDate(timeOf(start)) });

			return;
		}

		this.text.textContent = this.format.join(
			this.format.dateRange(timeOf(start), timeOf(end)),
			rangeLength(this.format, start, end)
		);
	}
}

/** "14 days" under four weeks, otherwise "14 weeks". */
export function rangeLength(format: IPageFormatService, start: CalendarDay, end: CalendarDay): string {
	const days = rangeDays(start, end);

	if (days < 28) { return format.text(format.plural(days) === 'one' ? 'rangeDaysOne' : 'rangeDays', { count: format.count(days) }); }

	return format.text('rangeWeeks', { count: format.count(Math.round(days / 7)) });
}

export interface PageRangePickerOptions {
	readonly label: string;
	readonly range?: PageDateRange;
	readonly width?: 'fill';
}

/** One Dates field ("14 Sep – 18 Dec 2026") that opens the range chooser. */
export class PageRangePicker extends Disposable {
	readonly element: HTMLElement;
	readonly trigger: HTMLButtonElement;
	private readonly changeEmitter = this._register(new Emitter<PageDateRange>());
	readonly onDidChange: Event<PageDateRange> = this.changeEmitter.event;
	private readonly valueText: HTMLElement;
	private current: PageDateRange | undefined;

	constructor(
		host: HTMLElement,
		private readonly options: PageRangePickerOptions,
		@IPageFormatService private readonly format: IPageFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.current = options.range;
		const icon = this._register(createProctorIcon(host.ownerDocument, { id: 'object.calendar', size: 16 }));
		icon.element.classList.add('prctr-range-picker__icon');
		this.valueText = $('span.prctr-range-picker__value');
		this.trigger = $(
			'button.prctr-range-picker__trigger',
			{ type: 'button', attrs: { 'aria-haspopup': 'dialog', 'aria-expanded': 'false' } },
			this.valueText,
			icon.element
		);
		this.element = $('span.prctr-range-picker', { data: { field: 'true', fill: String(options.width === 'fill') } }, this.trigger);
		host.append(this.element);
		this._register(addDisposableListener(this.trigger, 'click', () => this.open()));
		this._register(
			addDisposableListener(this.trigger, 'keydown', (event) => {
				if (event.key !== 'ArrowDown') { return; }
				event.preventDefault();
				this.open();
			})
		);
		this.render();
	}

	get value(): PageDateRange | undefined {
		return this.current;
	}

	focus(): void {
		this.trigger.focus();
	}

	private open(): void {
		openRangeChooser(this.pane.menu, this.instantiationService, this.trigger, {
			label: this.options.label,
			...(this.current === undefined ? {} : { range: this.current })
		}, (range) => {
			if (range === undefined) { return; }
			this.current = range;
			this.render();
			this.changeEmitter.fire(range);
		});
	}

	private render(): void {
		const range = this.current;
		const words = range === undefined ? this.format.text('rangePlaceholder') : this.format.dateRange(range.start, range.end);
		this.valueText.textContent = words;
		this.trigger.dataset.placeholder = String(range === undefined);
		this.trigger.setAttribute('aria-label', `${this.options.label}, ${words}`);
	}
}

/**
 * Opens the range chooser beside `anchor` in the window's menu; `chosen` hears the range picked
 * or a preset's, and the chooser closes either way.
 */
export function openRangeChooser(
	menu: MenuControl,
	instantiationService: IInstantiationService,
	anchor: HTMLElement,
	options: PageRangeChooserOptions,
	chosen: (range: PageDateRange | undefined) => void
): void {
	const store = new DisposableStore();
	const panel = createElementFactory(anchor.ownerDocument)('div');
	const chooser = store.add(instantiationService.createInstance(PageRangeChooser, panel, options));
	store.add(
		chooser.onDidChoose((range) => {
			menu.hide();
			chosen(range);
		})
	);
	store.add(chooser.onDidCancel(() => menu.hide()));
	menu.showPanel(anchor, chooser.element, options.label, () => {
		anchor.setAttribute('aria-expanded', 'false');
		store.dispose();
	});
	anchor.setAttribute('aria-expanded', 'true');
	chooser.focus();
}
