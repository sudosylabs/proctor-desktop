/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { StatusBadgeTone } from '../../workbench/controls/statusBadge.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Disposable, DisposableStore } from '../../../vs/base/common/lifecycle.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import {
	createProctorIcon,
	proctorIconFactory,
	type ProctorIconControl
} from '../../workbench/theme/proctorIcon.js';
import type { PageRowAction } from './pageSection.js';
import { createRowMenuButton } from './rowMenuButton.js';
import './media/pageTable.css';

/** What one cell shows, in the forms the boards draw. */
export type PageTableCell =
	| {
		readonly kind: 'text';
		readonly primary: string;
		/** A quieter second line, such as an email under a name. */
		readonly secondary?: string;
		/** Sets the second line in the monospace face, as for an identifier. */
		readonly secondaryMono?: boolean;
		readonly strong?: boolean;
		/** Identifiers, counts and times. */
		readonly mono?: boolean;
		/** A live clock or code, set in the monospace face. */
		readonly code?: boolean;
		/** Colours the first line, as a running clock in the accent. */
		readonly tone?: StatusBadgeTone;
		readonly quiet?: boolean;
		/** Long text wraps instead of ending in "…". */
		readonly wrap?: boolean;
		/** An accent word after the first line, such as "Added" on a row not saved yet. */
		readonly tag?: string;
	}
	| { readonly kind: 'word'; readonly text: string; readonly tone: StatusBadgeTone }
	/** A small button for the row's one action, such as View result; empty when undefined. */
	| { readonly kind: 'button'; readonly label?: string; readonly run?: () => void }
	/** A control the row edits in place, such as a choice; the table owns what it registers. */
	| { readonly kind: 'control'; render(host: HTMLElement, store: DisposableStore): void };

export interface PageTableColumn<T> {
	readonly label: string;
	/** A fixed width, as in "56px"; a column without one shares what is left. */
	readonly width?: string;
	readonly align?: 'start' | 'end';
	cell(item: T): PageTableCell;
	/**
	 * Makes the header sort the rows the table holds: `compare` gives ascending order, and
	 * `first` the direction the column takes when chosen.
	 */
	readonly sort?: {
		compare(a: T, b: T): number;
		readonly first?: PageTableSortDirection;
	};
}

export type PageTableSortDirection = 'asc' | 'desc';

export interface PageTableOptions<T> {
	/** The table's accessible name. */
	readonly label: string;
	readonly columns: readonly PageTableColumn<T>[];
	readonly rowId: (item: T) => string;
	/** Rows marked with an accent edge, such as ones added since the last save. */
	readonly marked?: (item: T) => boolean;
	/** Opens the row's record; the first cell becomes the button that does it. */
	readonly open?: (item: T) => void;
	/** A row's ⋯ menu: its accessible name and actions, the destructive ones last. */
	readonly actions?: {
		readonly menu: MenuControl;
		label(item: T): string;
		actions(item: T): readonly PageRowAction[];
	};
	/** The column, by index, the rows are sorted by when the table opens. */
	readonly sort?: { readonly column: number; readonly dir: PageTableSortDirection };
	/** Rows per page; the pager steps through the items the page already has. */
	readonly pageSize: number;
	readonly labels: {
		readonly previous: string;
		readonly next: string;
		/** "Showing 1–4 of 7". */
		showing(first: number, last: number, total: number): string;
	};
}

/**
 * A table of rows a record page already holds, such as an import's rows that need a look: the
 * same header, hairlines and cell forms as the server-paged lists, paged in place.
 */
export class PageTable<T> extends Disposable {
	readonly element: HTMLElement;
	private readonly body: HTMLTableSectionElement;
	private readonly range: HTMLElement;
	private readonly previous: ButtonControl;
	private readonly next: ButtonControl;
	private readonly foot: HTMLElement;
	private readonly rowStore = this._register(new DisposableStore());
	private items: readonly T[] = [];
	private page = 1;
	private sort: { column: number; dir: PageTableSortDirection } | undefined;
	private readonly sortHeaders: {
		readonly column: number;
		readonly th: HTMLElement;
		readonly button: HTMLElement;
		readonly icon: ProctorIconControl;
	}[] = [];

	constructor(
		host: HTMLElement,
		private readonly options: PageTableOptions<T>
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.body = $('tbody');
		this.sort = options.sort === undefined ? undefined : { ...options.sort };
		const table = $(
			'table.prctr-page-table__table',
			{ attrs: { 'aria-label': options.label } },
			$(
				'colgroup',
				{},
				...options.columns.map((column) => {
					const col = $('col');
					if (column.width !== undefined) { col.style.width = column.width; }

					return col;
				}),
				// The ⋯ column keeps its own width; without it, it shares what is left.
				...(options.actions === undefined ? [] : [$('col', { data: { kind: 'more' } })])
			),
			$(
				'thead',
				{},
				$(
					'tr',
					{},
					...options.columns.map((column, index) => this.header(column, index)),
					...(options.actions === undefined ? [] : [$('th', { data: { kind: 'more' } })])
				)
			),
			this.body
		);
		this.range = $('span.prctr-page-table__range');
		const steps = $('div.prctr-page-table__steps');
		this.previous = this._register(
			new ButtonControl(steps, {
				variant: 'ghost',
				size: 'small',
				label: options.labels.previous,
				icon: proctorIconFactory('action.back', 14)
			})
		);
		this.next = this._register(
			new ButtonControl(steps, {
				variant: 'ghost',
				size: 'small',
				label: options.labels.next,
				trailingIcon: proctorIconFactory('action.forward', 14)
			})
		);
		this._register(this.previous.onDidRequest(() => this.show(this.page - 1)));
		this._register(this.next.onDidRequest(() => this.show(this.page + 1)));
		this.foot = $('div.prctr-page-table__foot', {}, this.range, steps);
		this.element = $(
			'div.prctr-page-table',
			{},
			$('div.prctr-page-table__frame', {}, table),
			this.foot
		);
		host.append(this.element);
	}

	private header(column: PageTableColumn<T>, index: number): HTMLElement {
		const $ = createElementFactory(this.body.ownerDocument);
		const th = $('th', { attrs: { scope: 'col' }, data: { align: column.align ?? 'start' } });
		const sort = column.sort;

		if (sort === undefined) {
			th.textContent = column.label;

			return th;
		}

		const icon = this._register(
			createProctorIcon(this.body.ownerDocument, { id: 'action.sortAscending', size: 14 })
		);
		const button = $(
			'button.prctr-page-table__sort',
			{ type: 'button' },
			$('span', { textContent: column.label }),
			icon.element
		);
		this._register(
			addDisposableListener(button, 'click', () => {
				const dir =
					this.sort?.column === index
						? this.sort.dir === 'asc'
							? 'desc'
							: 'asc'
						: (sort.first ?? 'asc');
				this.sort = { column: index, dir };
				this.updateSortHeaders();
				this.show(1);
			})
		);
		th.append(button);
		this.sortHeaders.push({ column: index, th, button, icon });
		this.updateSortHeaders();

		return th;
	}

	private updateSortHeaders(): void {
		for (const header of this.sortHeaders) {
			const dir = this.sort?.column === header.column ? this.sort.dir : undefined;
			header.th.setAttribute(
				'aria-sort',
				dir === undefined ? 'none' : dir === 'asc' ? 'ascending' : 'descending'
			);
			header.button.dataset.sorted = String(dir !== undefined);
			header.icon.element.hidden = dir === undefined;

			if (dir !== undefined) {
				header.icon.setState({
					id: dir === 'asc' ? 'action.sortAscending' : 'action.sortDescending',
					size: 14
				});
			}
		}
	}

	/** The items in the chosen order; the order they came in when nothing is chosen. */
	private ordered(): readonly T[] {
		const sort = this.sort;
		const compare = sort === undefined ? undefined : this.options.columns[sort.column]?.sort;
		if (sort === undefined || compare === undefined) { return this.items; }
		const sign = sort.dir === 'asc' ? 1 : -1;

		return [...this.items].sort((a, b) => sign * compare.compare(a, b));
	}

	setItems(items: readonly T[]): void {
		this.items = items;
		this.show(Math.min(this.page, this.pages()));
	}

	private pages(): number {
		return Math.max(1, Math.ceil(this.items.length / this.options.pageSize));
	}

	private show(page: number): void {
		const $ = createElementFactory(this.element.ownerDocument);
		this.page = Math.max(1, Math.min(page, this.pages()));
		this.rowStore.clear();
		const first = (this.page - 1) * this.options.pageSize;
		const shown = this.ordered().slice(first, first + this.options.pageSize);
		this.body.dataset.lines = shown.some((item) =>
			this.options.columns.some((column) => {
				const cell = column.cell(item);

				return (
					cell.kind === 'text' && cell.secondary !== undefined && cell.secondary !== ''
				);
			})
		)
			? '2'
			: '1';
		this.body.replaceChildren(
			...shown.map((item) =>
				$(
					'tr',
					{ data: { rowId: this.options.rowId(item), marked: String(this.options.marked?.(item) === true) } },
					...this.options.columns.map((column, index) =>
						$(
							'td',
							{ data: { align: column.align ?? 'start' } },
							this.openable(item, index, this.cell(column.cell(item)))
						)
					),
					...this.menuCell(item)
				)
			)
		);
		this.range.textContent = this.options.labels.showing(
			first + 1,
			first + shown.length,
			this.items.length
		);
		// Rows that fit on one page need no pager.
		this.foot.hidden = this.pages() === 1;
		this.previous.setState({
			label: this.options.labels.previous,
			icon: proctorIconFactory('action.back', 14),
			disabled: this.page === 1
		});
		this.next.setState({
			label: this.options.labels.next,
			trailingIcon: proctorIconFactory('action.forward', 14),
			disabled: this.page === this.pages()
		});
	}

	/** The first cell of a row that opens a record, as the button that opens it. */
	private openable(item: T, index: number, content: HTMLElement): HTMLElement {
		const open = this.options.open;
		if (index !== 0 || open === undefined) { return content; }
		const $ = createElementFactory(this.element.ownerDocument);
		const button = $('button.prctr-page-table__open', { type: 'button' }, content);
		this.rowStore.add(addDisposableListener(button, 'click', () => open(item)));

		return button;
	}

	private menuCell(item: T): HTMLElement[] {
		const menu = this.options.actions;
		if (menu === undefined) { return []; }
		const $ = createElementFactory(this.element.ownerDocument);
		const td = $('td', { data: { kind: 'more' } });
		const actions = menu.actions(item);

		if (actions.length > 0) {
			td.append(
				createRowMenuButton(this.rowStore, menu.menu, this.element.ownerDocument, {
					label: menu.label(item),
					actions,
					className: 'prctr-page-table__more'
				})
			);
		}

		return [td];
	}

	private cell(cell: PageTableCell): HTMLElement {
		const $ = createElementFactory(this.element.ownerDocument);

		if (cell.kind === 'button') {
			const host = $('div.prctr-page-table__action');
			const run = cell.run;

			if (cell.label !== undefined && run !== undefined) {
				const button = this.rowStore.add(
					new ButtonControl(host, {
						variant: 'secondary',
						size: 'small',
						label: cell.label
					})
				);
				this.rowStore.add(button.onDidRequest(() => run()));
			}

			return host;
		}

		if (cell.kind === 'control') {
			const host = $('div.prctr-page-table__control');
			cell.render(host, this.rowStore);

			return host;
		}

		if (cell.kind === 'word') {
			return $('span.prctr-page-table__word', {
				textContent: cell.text,
				data: { tone: cell.tone }
			});
		}

		return $(
			'div.prctr-page-table__text',
			{
				data: {
					strong: String(cell.strong === true),
					mono: String(cell.mono === true),
					code: String(cell.code === true),
					tone: cell.tone ?? 'neutral',
					quiet: String(cell.quiet === true),
					wrap: String(cell.wrap === true),
					secondaryMono: String(cell.secondaryMono === true)
				}
			},
			cell.tag === undefined
				? $('span.prctr-page-table__primary', { textContent: cell.primary })
				: $(
					'span.prctr-page-table__line',
					{},
					$('span.prctr-page-table__primary', { textContent: cell.primary }),
					$('span.prctr-page-table__tag', { textContent: cell.tag })
				),
			...(cell.secondary === undefined || cell.secondary === ''
				? []
				: [$('span.prctr-page-table__secondary', { textContent: cell.secondary })])
		);
	}
}
