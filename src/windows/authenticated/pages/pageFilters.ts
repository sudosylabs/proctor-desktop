/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { SelectControl, type SelectChoice } from '../../workbench/controls/selectControl.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import { Disposable, toDisposable } from '../../../vs/base/common/lifecycle.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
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
		readonly select: SelectControl<string>;
	}[] = [];

	/** Each search and filter: what it narrows by now, and how to set it back. */
	private readonly narrowing: {
		describe(): string | undefined;
		clear(): void;
	}[] = [];

	private moreButton: ButtonControl | undefined;
	private moreAvailable = true;

	constructor(host: HTMLElement) {
		super();
		const $ = createElementFactory(host.ownerDocument);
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
		this.element = $(
			'div.prctr-page-filters',
			{},
			$('span.prctr-page-filters__spacer'),
			this.note,
			this.selection
		);
		host.append(this.element);
	}

	/**
	 * Shows the chosen rows' count and changes in place of the filters; `undefined` brings the
	 * filters back. `label` names the toolbar.
	 */
	setSelection(count: string | undefined, label?: string): void {
		const selecting = count !== undefined;
		this.element.dataset.selecting = String(selecting);
		this.selection.hidden = !selecting;
		this.selectionCount.textContent = count ?? '';
		if (label !== undefined) { this.selection.setAttribute('aria-label', label); }
	}

	/** A link after the count, such as "Select all 1,284 matching these filters". */
	setSelectionLink(text: string | undefined, run?: () => void): void {
		this.selectionLink.textContent = text ?? '';
		this.selectionLink.hidden = text === undefined;
		this.linkRun = run;
	}

	/**
	 * A date field at the end of the bar, as "Go to a date": the list jumps to that day. Returns
	 * the input, whose owner listens for its change.
	 */
	addDate(label: string): HTMLInputElement {
		const $ = createElementFactory(this.element.ownerDocument);
		const input = $('input.prctr-page-filters__date-input', {
			type: 'date',
			data: { empty: 'true' }
		});
		const icon = this._register(
			createProctorIcon(this.element.ownerDocument, { id: 'action.goToDate', size: 14 })
		);
		// The calendar glyph stands where the picker opens, in place of the browser's own.
		this._register(
			addDisposableListener(icon.element, 'click', (event) => {
				event.preventDefault();
				input.showPicker();
			})
		);
		this._register(
			addDisposableListener(input, 'change', () => {
				input.dataset.empty = String(input.value === '');
			})
		);
		this.element.append(
			$(
				'label.prctr-page-filters__date',
				{},
				$('span', { textContent: label }),
				$('span.prctr-page-filters__date-field', {}, icon.element, input)
			)
		);

		return input;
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
		onChange: (text: string | undefined) => void,
		minimum = 1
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
			const value = text.length >= minimum ? text : undefined;
			if (value === last) { return; }
			last = value;
			onChange(value);
		};

		this._register(
			addDisposableListener(input, 'input', () => {
				clearTimeout(timer);
				timer = setTimeout(settle, SEARCH_SETTLE_MS);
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
	 * A filter chosen from a short list; `value` is its no-filter choice, which Clear filters
	 * returns to. It starts on `initial` when the page opens already narrowed, such as on this
	 * year. A `more` filter starts out of the bar and is added from More filters; it leaves
	 * again once set back to `value`.
	 */
	addSelect<T extends string>(
		label: string,
		icon: ProctorIconId,
		choices: readonly SelectChoice<T>[],
		value: T,
		onChange: (value: T) => void,
		{ more = false, initial = value }: { readonly more?: boolean; readonly initial?: T } = {}
	): SelectControl<T> {
		const holder = createElementFactory(this.element.ownerDocument)(
			'span.prctr-page-filters__select'
		);
		holder.hidden = more && initial === value;
		this.element.insertBefore(
			holder,
			this.element.querySelector('.prctr-page-filters__spacer')
		);
		const select = this._register(
			new SelectControl(holder, {
				label,
				choices,
				value: initial,
				icon: proctorIconFactory(icon, 14),
				caret: proctorIconFactory('action.expand', 12),
				fit: 'content',
				prefix: label,
				// A filter set to anything but its no-filter choice is filled, so the narrowing shows.
				unset: value
			})
		);
		this._register(
			select.onDidChange((next) => {
				if (more && next === value) {
					holder.hidden = true;
					this.moreButton?.element.focus();
				}

				this.updateMore();
				onChange(next);
			})
		);

		if (more) { this.more.push({ label, holder, select: select as unknown as SelectControl<string> }); }

		this.narrowing.push({
			describe: () => (select.value === value ? undefined : `${label}: ${select.valueLabel}`),
			clear: () => {
				if (select.value === value) { return; }
				select.setValue(value);
				if (more) { holder.hidden = true; }
				this.updateMore();
				onChange(value);
			}
		});

		return select;
	}

	/**
	 * Adds More filters at the end of the filters: a menu of the filters not in the bar, each
	 * added as its own pill when chosen. The menu is gone while every filter is shown.
	 */
	addMoreFilters(label: string, menu: MenuControl): void {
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
				menu.show(
					button.element,
					this.more
						.filter((filter) => filter.holder.hidden)
						.map((filter) => ({
							label: filter.label,
							run: () => {
								filter.holder.hidden = false;
								this.updateMore();
								filter.select.focus();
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
	}

	/** Shows a filter from More filters as its own pill, as when the page opens already narrowed by it. */
	showFilter(select: SelectControl<string>): void {
		const filter = this.more.find((candidate) => candidate.select === select);
		if (filter === undefined) { return; }
		filter.holder.hidden = false;
		this.updateMore();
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

	setNote(text: string): void {
		this.note.textContent = text;
	}
}
