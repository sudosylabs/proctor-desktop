/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { PageFilterPill, type PageFilterChoice, type PageFilterPillOptions } from './pageFilterPill.js';
import { IPagePaneContext } from './pagePaneContext.js';
import { IPageFormatService } from './pageFormat.js';
import { openRangeChooser, type PageDateRange } from './pageRangePicker.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { addDays, dayOf, timeOf } from '../../../shared/values/calendarDays.js';
import { Disposable, toDisposable } from '../../../vs/base/common/lifecycle.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import { WorkbenchMotion } from '../../workbench/workbenchMotion.js';
import './media/pageFilters.css';

/** Typing settles for this long before a search is sent. */
const SEARCH_SETTLE_MS = 300;

/**
 * The bar above an Administration list: a search field, the list's filters as selects, and a
 * short note at the end, such as how many rows a page shows. While rows are chosen, the bar
 * shows how many and the changes that apply to all of them instead.
 */
export class PageFilters extends Disposable {
	readonly element: HTMLElement;
	/** Where the owner puts the changes for chosen rows. */
	readonly selectionActions: HTMLElement;
	private readonly note: HTMLElement;
	private readonly selection: HTMLElement;
	private readonly selectionCount: HTMLElement;
	private readonly selectionLink: HTMLButtonElement;
	private linkRun: (() => void) | undefined;
	private readonly more: {
		readonly label: string;
		readonly holder: HTMLElement;
		readonly pill: PageFilterPill<string>;
	}[] = [];

	/** Each search and filter: what it narrows by now, and how to set it back. */
	private readonly narrowing: {
		describe(): string | undefined;
		clear(): void;
	}[] = [];

	private moreButton: ButtonControl | undefined;
	private moreAvailable = true;
	private readonly clearButton: ButtonControl;
	private readonly motion: WorkbenchMotion;

	constructor(
		host: HTMLElement,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IPageFormatService private readonly format: IPageFormatService,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.motion = this._register(new WorkbenchMotion(host.ownerDocument));
		this.note = $('span.prctr-page-filters__note', { attrs: { 'aria-live': 'polite' } });
		this.selectionCount = $('span.prctr-page-filters__count', {
			attrs: { 'aria-live': 'polite' }
		});
		this.selectionActions = $('div.prctr-page-filters__actions');
		this.selectionLink = $('button.prctr-page-filters__link', {
			type: 'button',
			hidden: true
		});
		this._register(addDisposableListener(this.selectionLink, 'click', () => this.linkRun?.()));
		this.selection = $(
			'div.prctr-page-filters__selection',
			{ attrs: { role: 'toolbar' } },
			this.selectionCount,
			this.selectionLink,
			this.selectionActions
		);
		this.selection.hidden = true;
		const clear = $('span.prctr-page-filters__clear');
		this.element = $(
			'div.prctr-page-filters',
			{},
			$('span.prctr-page-filters__spacer'),
			clear,
			this.note,
			this.selection
		);
		// Whenever a filter is set, the bar offers to set them all back.
		this.clearButton = this._register(
			new ButtonControl(clear, {
				variant: 'ghost',
				size: 'small',
				label: format.text('filtersClear')
			})
		);
		clear.hidden = true;
		this._register(
			this.clearButton.onDidRequest(() => {
				this.clear();
				this.element.querySelector<HTMLElement>('input, .prctr-filter-pill__button')?.focus();
			})
		);
		host.append(this.element);
	}

	/**
	 * Shows the chosen rows' count and changes in place of the filters; `undefined` brings the
	 * filters back. `label` names the toolbar.
	 */
	setSelection(count: string | undefined, label?: string): void {
		const selecting = count !== undefined;

		const apply = (): void => {
			this.element.dataset.selecting = String(selecting);
			this.selection.hidden = !selecting;
		};

		// The bar takes the toolbar's place: one fades out as the other fades in. The count
		// itself changes at once.
		if (String(selecting) === (this.element.dataset.selecting ?? 'false')) { apply(); }
		else { this.motion.replace(this.element, apply); }

		this.selectionCount.textContent = count ?? '';
		if (label !== undefined) { this.selection.setAttribute('aria-label', label); }
	}

	/** A link after the count, such as "Select all 1,284 matching these filters". */
	setSelectionLink(text: string | undefined, run?: () => void): void {
		this.selectionLink.textContent = text ?? '';
		this.selectionLink.hidden = text === undefined;
		this.linkRun = run;
	}

	/** A place at the end of the bar, after the filters, as "Go to a date" takes. */
	addEnd(): HTMLElement {
		const holder = createElementFactory(this.element.ownerDocument)('span.prctr-page-filters__end');
		this.element.append(holder);

		return holder;
	}

	/**
	 * Counts a filter another control draws, such as a person filter, with the bar's own: Clear
	 * filters sets it back, and it says what it narrows by. Call the returned function after it
	 * changes.
	 */
	track(filter: { describe(): string | undefined; clear(): void }): () => void {
		this.narrowing.push(filter);
		this.updateClear();

		return () => this.updateClear();
	}

	/** A place in the bar for a filter another control draws, such as a person picker. */
	addSlot(): HTMLElement {
		const holder = createElementFactory(this.element.ownerDocument)(
			'span.prctr-page-filters__select'
		);
		this.element.insertBefore(
			holder,
			this.element.querySelector('.prctr-page-filters__spacer')
		);

		return holder;
	}

	/** A search field; `onChange` hears the settled text, or undefined once it is cleared. */
	addSearch(
		label: string,
		onChange: (text: string | undefined) => void
	): HTMLInputElement {
		const $ = createElementFactory(this.element.ownerDocument);
		const icon = this._register(
			createProctorIcon(this.element.ownerDocument, { id: 'action.search', size: 14 })
		);
		const input = $('input.prctr-page-filters__input', {
			type: 'search',
			placeholder: label,
			attrs: { 'aria-label': label, maxlength: '100' }
		});
		const key = $('kbd.prctr-page-filters__key', {
			textContent: '/',
			attrs: { 'aria-hidden': 'true' }
		});
		input.setAttribute('aria-keyshortcuts', '/');
		const field = $('label.prctr-page-filters__find', {}, icon.element, input, key);
		// "/" jumps to the search from anywhere on the page that isn't already taking text.
		this._register(
			addDisposableListener(this.element.ownerDocument, 'keydown', (event) => {
				if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) { return; }
				const target = event.target;

				if (
					(target instanceof Element &&
						target.closest('input, textarea, select, [contenteditable="true"]') !==
						null) ||
					!this.element.isConnected ||
					this.element.closest('[hidden]') !== null
				) { return; }

				event.preventDefault();
				input.focus();
			})
		);
		this.element.insertBefore(field, this.element.querySelector('.prctr-page-filters__spacer'));
		let timer: ReturnType<typeof setTimeout> | undefined;
		let last: string | undefined;

		const settle = (): void => {
			const text = input.value.trim();
			const value = text === '' ? undefined : text;
			if (value === last) { return; }
			last = value;
			this.updateClear();
			onChange(value);
		};

		this._register(
			addDisposableListener(input, 'input', () => {
				clearTimeout(timer);

				// Emptying the field brings the full list back at once; typing waits to settle.
				if (input.value.trim() === '') { settle(); }
				else { timer = setTimeout(settle, SEARCH_SETTLE_MS); }
			})
		);
		this._register(
			addDisposableListener(input, 'keydown', (event) => {
				if (event.key !== 'Enter') { return; }
				clearTimeout(timer);
				settle();
			})
		);
		this._register(toDisposable(() => clearTimeout(timer)));
		this.narrowing.push({
			describe: () => (last === undefined ? undefined : `“${last}”`),
			clear: () => {
				clearTimeout(timer);
				input.value = '';
				settle();
			}
		});

		return input;
	}

	/**
	 * A filter chosen from its choices; `value` is its no-filter choice, which Clear filters
	 * returns to. It starts on `initial` when the page opens already narrowed, such as on this
	 * year. A `more` filter starts out of the bar and is added from More filters; its × takes it
	 * out again. A long list (`find`) opens with a field that narrows it.
	 */
	addSelect<T extends string>(
		label: string,
		icon: ProctorIconId,
		choices: readonly PageFilterChoice<T>[],
		value: T,
		onChange: (value: T) => void,
		{
			more = false,
			initial = value,
			find,
			custom
		}: {
			readonly more?: boolean;
			readonly initial?: T;
			readonly find?: string;
			readonly custom?: PageFilterPillOptions<T>['custom'];
		} = {}
	): PageFilterPill<T> {
		const holder = createElementFactory(this.element.ownerDocument)(
			'span.prctr-page-filters__select'
		);
		holder.hidden = more && initial === value;
		this.element.insertBefore(
			holder,
			this.element.querySelector('.prctr-page-filters__spacer')
		);
		const pill = this._register(
			new PageFilterPill<T>(holder, {
				label,
				icon,
				choices,
				value: initial,
				unset: value,
				menu: this.pane.menu,
				...(find === undefined
					? {}
					: {
						find: {
							placeholder: find,
							noMatch: (text: string) => this.format.text('filtersNoMatch', { text })
						}
					}),
				...(more ? { removeLabel: this.format.text('filtersRemove', { name: label }) } : {}),
				...(custom === undefined
					? {}
					: { custom, clearLabel: this.format.text('filtersClearOne', { name: label }) })
			})
		);
		this._register(
			pill.onDidChange((next) => {
				this.updateMore();
				this.updateClear();
				onChange(next);
			})
		);

		if (more) {
			this.more.push({ label, holder, pill: pill as unknown as PageFilterPill<string> });
			this._register(
				pill.onDidRemove(() => {
					holder.hidden = true;
					const changed = pill.value !== value;
					pill.setValue(value);
					this.updateMore();
					this.updateClear();
					this.moreButton?.element.focus();
					if (changed) { onChange(value); }
				})
			);
		}

		this.narrowing.push({
			describe: () => (pill.value === value ? undefined : `${label}: ${pill.valueLabel}`),
			clear: () => {
				if (pill.value === value && !(more && !holder.hidden)) { return; }
				const changed = pill.value !== value;
				pill.setValue(value);
				if (more) { holder.hidden = true; }
				this.updateMore();
				if (changed) { onChange(value); }
			}
		});
		this.updateClear();

		return pill;
	}

	/**
	 * A period filter: its named periods, then Custom range… for two days chosen on a calendar,
	 * none after today. `onChange` hears a named period or the range, whose end is the last day
	 * it includes.
	 */
	addPeriod<T extends string>(
		label: string,
		icon: ProctorIconId,
		choices: readonly PageFilterChoice<T>[],
		value: T,
		onChange: (period: T | PageDateRange) => void,
		{ initial = value }: { readonly initial?: T } = {}
	): PageFilterPill<string> {
		const ranges = new Map<string, PageDateRange>();
		let pill: PageFilterPill<string> | undefined;
		pill = this.addSelect<string>(
			label,
			icon,
			choices,
			value,
			(next) => onChange(ranges.get(next) ?? (next as T)),
			{
				initial,
				custom: {
					label: this.format.text('filtersCustomRange'),
					icon: 'object.calendar',
					run: (anchor) => {
						let preset: T | undefined;
						openRangeChooser(
							this.pane.menu,
							this.instantiationService,
							anchor,
							{
								label,
								...(ranges.has(pill!.value) ? { range: ranges.get(pill!.value)! } : {}),
								presets: choices.map((choice) => ({
									label: choice.label,
									range: () => {
										preset = choice.value;

										return undefined;
									}
								})),
								latest: this.format.now(),
								confirmLabel: this.format.text('filtersApply')
							},
							(range) => {
								if (range === undefined) {
									if (preset !== undefined) { pill!.pick(preset); }

									return;
								}

								const id = `range:${range.start}:${range.end}`;
								ranges.set(id, range);
								pill!.chooseFound(id, this.format.shortDateRange(range.start, range.end));
							}
						);
					}
				}
			}
		);

		return pill;
	}

	/**
	 * Adds More filters at the end of the filters: a menu of the filters not in the bar, each
	 * added as its own pill when chosen. The menu is gone while every filter is shown.
	 */
	addMoreFilters(label: string): void {
		const holder = createElementFactory(this.element.ownerDocument)(
			'span.prctr-page-filters__more'
		);
		this.element.insertBefore(
			holder,
			this.element.querySelector('.prctr-page-filters__spacer')
		);
		const button = this._register(
			new ButtonControl(holder, {
				variant: 'secondary',
				size: 'small',
				label,
				icon: proctorIconFactory('action.filterMore', 14),
				trailingIcon: proctorIconFactory('action.expand', 12)
			})
		);
		this.moreButton = button;
		this._register(
			button.onDidRequest(() =>
				this.pane.menu.show(
					button.element,
					this.more
						.filter((filter) => filter.holder.hidden)
						.map((filter) => ({
							label: filter.label,
							run: () => {
								filter.holder.hidden = false;
								this.updateMore();
								this.updateClear();
								filter.pill.focus();
							}
						})),
					label
				)
			)
		);
		this.updateMore();
	}

	/**
	 * What the search and filters narrow by now, as "“okoro”" and "Status: Failed", for a list
	 * that says what it looked for; empty while nothing is set.
	 */
	describe(): readonly string[] {
		return this.narrowing.flatMap((filter) => filter.describe() ?? []);
	}

	/** Sets every search and filter back to showing everything, each telling its owner. */
	clear(): void {
		for (const filter of this.narrowing) { filter.clear(); }
		this.updateClear();
	}

	/** Shows a filter from More filters as its own pill, as when the page opens already narrowed by it. */
	showFilter(pill: PageFilterPill<string>): void {
		const filter = this.more.find((candidate) => candidate.pill === pill);
		if (filter === undefined) { return; }
		filter.holder.hidden = false;
		this.updateMore();
		this.updateClear();
	}

	/** Hides or shows More filters for viewers who can't use them, as a scoped administrator. */
	setMoreFiltersAvailable(available: boolean): void {
		this.moreAvailable = available;
		this.updateMore();
	}

	private updateMore(): void {
		if (this.moreButton === undefined) { return; }
		this.moreButton.element.parentElement!.hidden =
			!this.moreAvailable || this.more.every((filter) => !filter.holder.hidden);
	}

	/** Clear filters shows while any search or filter narrows the list, or one from More filters is out. */
	private updateClear(): void {
		const narrowed =
			this.narrowing.some((filter) => filter.describe() !== undefined) ||
			this.more.some((filter) => !filter.holder.hidden);
		this.clearButton.element.parentElement!.hidden = !narrowed;
	}

	setNote(text: string): void {
		this.note.textContent = text;
	}
}

/** A range's bounds as instants: from its first day's start to the start of the day after its last. */
export function rangeBounds(range: PageDateRange): { readonly after: number; readonly before: number } {
	return { after: range.start, before: timeOf(addDays(dayOf(range.end), 1)) };
}
