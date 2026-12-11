/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../workbench/documentElements.js';
import { PageDateJump } from '../../pages/pageDateJump.js';
import type { PageFilters } from '../../pages/pageFilters.js';
import { addDisposableListener } from '../../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Emitter, type Event } from '../../../../vs/base/common/event.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import {
	ADMINISTRATION_PAGE_SIZE,
	ADMINISTRATION_PAGE_SIZES,
	type AdministrationPageSize,
	type AdministrationFailure,
	type AdministrationIntentOf,
	type AdministrationReadKind,
	type AdministrationResponse,
	type AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { createProctorIcon, proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../../shared/theme/proctorIcons.js';
import { PageRead } from '../../pages/pageRead.js';
import { WorkbenchMotion } from '../../../workbench/workbenchMotion.js';
import { createRowMenuButton } from '../../pages/rowMenuButton.js';
import { PageSection, type PageEmpty, type PageRowAction } from '../../pages/pageSection.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { serverDataSource } from '../../pages/serverRead.js';
import { IAdministrationListsService } from '../../../../shared/administration/administrationLists.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { administrationFailureWithdraws } from '../../../../shared/administration/administrationPresentation.js';
import {
	foldColumns,
	type AdminColumnLayout,
	type AdminTablePlan,
	type AdminTone
} from '../../../../shared/administration/adminTableLayout.js';
import './media/adminList.css';

export type { AdminTone } from '../../../../shared/administration/adminTableLayout.js';

/** Every read that answers one page of a list. */
export type AdminListKind = {
	[K in AdministrationReadKind]: AdministrationValue<K> extends {
		readonly items: readonly unknown[];
	}
	? K
	: never;
}[AdministrationReadKind];
export type AdminListItem<K extends AdminListKind> =
	AdministrationValue<K> extends {
		readonly items: readonly (infer T)[];
	}
	? T
	: never;
/** A list's filters: its read without the kind and the page. */
export type AdminListQuery<K extends AdminListKind> = Omit<
	AdministrationIntentOf<K>,
	'kind' | 'cursor' | 'limit'
>;

/** What one table cell shows, in the forms the Administration boards draw. */
export type AdminCell =
	| {
		readonly kind: 'person';
		readonly name: string;
		/** The name in the quiet colour, as for an account that is turned off. */
		readonly quiet?: boolean;
		readonly detail?: string;
		readonly detailTone?: 'fail' | 'attention';
		/** The person's picture as a data URL, once read. */
		readonly photo?: string;
	}
	| {
		readonly kind: 'text';
		readonly primary: string;
		readonly secondary?: string;
		/** Names the row, as an email does in a list of invitations. */
		readonly strong?: boolean;
		/** Dates and counts line up as tabular figures. */
		readonly mono?: boolean;
		/** An identifier, such as a provider's name in the server's configuration, in the monospace face. */
		readonly code?: boolean;
		/** Ordinary text reads in the primary colour; the rest of a row is quieter. */
		readonly quiet?: boolean;
		/** The second line names a problem, or something that lapses soon. */
		readonly secondaryTone?: 'fail' | 'attention';
		/** The second line is an identifier, such as an address, in the monospace face. */
		readonly secondaryMono?: boolean;
	}
	/** A status word, shown as a badge without an icon. */
	| {
		readonly kind: 'status';
		readonly text: string;
		readonly tone: AdminTone;
	}
	| { readonly kind: 'check'; readonly on: boolean; readonly label: string }
	/** The row's one obvious action, such as Retry. */
	| {
		readonly kind: 'button';
		readonly label: string;
		/** Every button has an icon, except Cancel. */
		readonly icon?: ProctorIconId;
		/** Drawn as its icon alone, quietly, with the label as its name: a way into the row. */
		readonly iconOnly?: boolean;
		readonly run: () => void;
	}
	| { readonly kind: 'empty' };

export interface AdminColumn<T> extends AdminColumnLayout {
	cell(item: T): AdminCell;
	/**
	 * The server order this column's header asks for, and the direction it takes when first
	 * chosen: dates start newest first, names A to Z.
	 */
	readonly sort?: {
		readonly key: string;
		readonly first: AdminSortDirection;
		/** Whether the viewer may use this order on the current page. */
		readonly available?: () => boolean;
	};
}

export type AdminSortDirection = 'asc' | 'desc';
export interface AdminSort {
	readonly key: string;
	readonly dir: AdminSortDirection;
}

export interface AdminListOptions<K extends AdminListKind> {
	/** The section heading; a page's only table has none and is named by `label`. */
	readonly title?: string;
	readonly description?: string;
	/**
	 * When nothing exists yet, the empty state stands alone: the filters and the description,
	 * which speak of rows, are hidden until there are some.
	 */
	readonly bareWhenEmpty?: boolean;
	/** The table's accessible name, used by its pager too. */
	readonly label: string;
	readonly columns: readonly AdminColumn<AdminListItem<K>>[];
	rowId(item: AdminListItem<K>): string;
	/** The row's name, for its actions button and its checkbox. */
	rowName(item: AdminListItem<K>): string;
	/** Opens the row's own page from its first cell. */
	open?(item: AdminListItem<K>): void;
	/** The row's actions; the destructive ones come last after a separator. */
	actions?(item: AdminListItem<K>): readonly PageRowAction[];
	/** Rows can be chosen for one change to all of them. */
	readonly selectable?: boolean;
	readonly empty: string | PageEmpty;
	/** Drawn above the empty and filtered-empty states. */
	readonly icon?: ProctorIconId;
	/**
	 * Rows other filters would show; replaces `empty` while any filter is set. A title alone
	 * gains a sentence naming what the filters looked for and Clear filters, from `filters`.
	 */
	readonly filteredEmpty?: string | PageEmpty;
	/**
	 * Whether the query narrows what the person would see by default. Without it, any set
	 * field counts, which suits lists that start unfiltered.
	 */
	readonly filtered?: (query: AdminListQuery<K>) => boolean;
	readonly action?: { readonly label: string; readonly icon: ProctorIconId };
	/** How the server can order the list; each sortable column names its key. */
	readonly sorting?: {
		readonly initial: AdminSort;
		/** The query fields that ask the server for this order. */
		params(sort: AdminSort): Partial<AdminListQuery<K>>;
	};
	/** The filters above the list; a refusal hides them, since nothing can be narrowed. */
	readonly filters?: Pick<PageFilters, 'element' | 'addEnd' | 'describe' | 'clear'>;
	/** The list can start from a day: the query fields for "up to the end of this day". */
	readonly dateJump?: (endOfDay: number) => Partial<AdminListQuery<K>>;
	/** A short list kept by the server for a while has no page size to choose. */
	readonly fixedPageSize?: boolean;
	/** The initial read can wait for the table to be shown and observed. */
	readonly loadOnShow?: boolean;
}

/**
 * One server-paged list shown as a table without a card: hairline rows, ten at a time,
 * Previous and Next by the cursors the server issued, and the section's loading, slow, failed,
 * stale and empty states. As the table narrows, its lesser columns fold into the first
 * column's second line; only when what is left still cannot fit does it scroll sideways with
 * its first column pinned. The first page carries the list's total when the server counts it.
 * A refusal reads as a calm state without a retry, since trying again cannot change the answer.
 */
export class AdminList<K extends AdminListKind> extends Disposable {
	readonly section: PageSection;
	private readonly root: HTMLElement;
	private readonly wrap: HTMLElement;
	private readonly frame: HTMLElement;
	private readonly table: HTMLTableElement;
	private readonly colgroup: HTMLTableColElement;
	private readonly headRow: HTMLTableRowElement;
	private readonly body: HTMLTableSectionElement;
	private readonly foot: HTMLElement;
	/** Says the list changed under the rows shown, with Show changes. */
	private readonly changed: HTMLElement;
	private readonly changedText: HTMLElement;
	private readonly showChanges: ButtonControl;
	private readonly motion: WorkbenchMotion;
	private readonly range: HTMLElement;
	private readonly hint: HTMLElement;
	private readonly steps: HTMLElement;
	private readonly pageSizeButton: ButtonControl;
	private readonly previous: ButtonControl;
	private readonly next: ButtonControl;
	private readonly pageAll: HTMLInputElement | undefined;
	private readonly rowStore = this._register(new DisposableStore());
	private readonly read = this._register(
		new MutableDisposable<
			PageRead<AdministrationValue<K>, AdministrationFailure, AdministrationResponse>
		>()
	);

	private readonly readListener = this._register(new MutableDisposable());
	/** The person moved to the shown page, so its arrival is announced and focused. */
	private announce = false;
	private readonly loadEmitter = this._register(new Emitter<readonly AdminListItem<K>[]>());
	/** A page of rows arrived. */
	readonly onDidLoad: Event<readonly AdminListItem<K>[]> = this.loadEmitter.event;
	private readonly selectionEmitter = this._register(new Emitter<readonly AdminListItem<K>[]>());
	/** The chosen rows changed. */
	readonly onDidChangeSelection: Event<readonly AdminListItem<K>[]> = this.selectionEmitter.event;
	private readonly sortEmitter = this._register(new Emitter<AdminSort>());
	/** The order changed, from a column header or `sortBy`. */
	readonly onDidChangeSort: Event<AdminSort> = this.sortEmitter.event;

	private query: AdminListQuery<K>;
	/** The cursor that reads each page; the first page needs none. */
	private cursors: (string | undefined)[] = [undefined];
	private page = 1;
	private active = false;
	private items: readonly AdminListItem<K>[] = [];
	/**
	 * The read whose rows are shown. A newer answer from the same read never moves them: rows
	 * that stay take their new values in place, rows that left are held, and new rows wait for
	 * Show changes.
	 */
	private shownRead: object | undefined;
	/**
	 * Whether the rows shown came from the server since the read began, rather than from the
	 * window's memory of an earlier visit; only those are held.
	 */
	private settled = false;
	/** Shown rows the latest answer no longer has. */
	private held = new Set<string>();
	/** Whether the latest answer would show other rows or another order. */
	private waiting = false;
	/** The first page's count, kept while the person moves through later pages. */
	private total: { readonly count: number; readonly atLeast: boolean } | undefined;
	private readonly chosen = new Set<string>();
	private sort: AdminSort | undefined;
	private pageSize: AdministrationPageSize = ADMINISTRATION_PAGE_SIZE;
	/** The day the list starts from, as the end of that day; unset shows the newest. */
	private jumpTo: number | undefined;
	private width = 0;
	private folded = '';

	constructor(
		host: HTMLElement,
		private readonly kind: K,
		query: AdminListQuery<K>,
		private readonly options: AdminListOptions<K>,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationListsService private readonly lists: IAdministrationListsService
	) {
		super();
		this.query = query;
		// Each list remembers its page size in the person's settings, by the list's name.
		this.pageSize = lists.pageSize(kind) ?? ADMINISTRATION_PAGE_SIZE;
		void lists.ready.then(() => {
			const remembered = lists.pageSize(kind);

			if (this._store.isDisposed || remembered === undefined || remembered === this.pageSize) { return; }

			this.applyPageSize(remembered);
		});
		this.sort = options.sorting?.initial;
		this.section = this._register(
			instantiationService.createInstance(PageSection, host, {
				title: options.title ?? '',
				...(options.description === undefined ? {} : { description: options.description }),
				...(options.action === undefined ? {} : { action: options.action }),
				plain: true
			})
		);
		this.section.setAction(options.action !== undefined);
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.body = $('tbody');
		this.colgroup = $('colgroup');
		this.headRow = $('tr');
		this.table = $(
			'table.prctr-admin-list__table',
			{ attrs: { 'aria-label': options.label } },
			this.colgroup,
			$('thead', {}, this.headRow),
			this.body
		);
		this.table.dataset.selectable = String(options.selectable === true);

		if (options.selectable === true) {
			this.pageAll = $('input.prctr-admin-list__select', {
				type: 'checkbox',
				attrs: { 'aria-label': format.text('listSelectPage') }
			});
			this._register(
				addDisposableListener(this.pageAll, 'change', () => {
					const on = this.pageAll!.checked;

					for (const item of this.shownItems()) {
						if (on) { this.chosen.add(options.rowId(item)); }
						else { this.chosen.delete(options.rowId(item)); }
					}

					this.renderRows();
					this.selectionEmitter.fire(this.selection);
				})
			);
		}

		this.frame = $('div.prctr-admin-list__frame', {}, this.table);
		this.range = $('span.prctr-admin-list__range');
		this.hint = $('span.prctr-admin-list__hint', {
			textContent: format.text('listScrollHint')
		});
		this.steps = $('div.prctr-admin-list__steps', {
			attrs: { role: 'navigation', 'aria-label': format.pagerLabels(options.label).name }
		});
		this.previous = this._register(
			new ButtonControl(this.steps, {
				variant: 'ghost',
				size: 'small',
				label: format.text('pagerPrevious'),
				icon: proctorIconFactory('action.back', 14)
			})
		);
		this.next = this._register(
			new ButtonControl(this.steps, {
				variant: 'ghost',
				size: 'small',
				label: format.text('pagerNext'),
				trailingIcon: proctorIconFactory('action.forward', 14)
			})
		);
		this.pageSizeButton = this._register(
			new ButtonControl($('div.prctr-admin-list__size'), {
				variant: 'ghost',
				size: 'small',
				label: format.text('listPageSize', { count: format.count(this.pageSize) }),
				trailingIcon: proctorIconFactory('action.expand', 12)
			})
		);
		this._register(this.pageSizeButton.onDidRequest(() => this.choosePageSize()));

		const tools = $('div.prctr-admin-list__tools');

		if (options.dateJump !== undefined) {
			// With a filter bar, the date ends it; otherwise it sits by the pager.
			const jump = this._register(
				instantiationService.createInstance(
					PageDateJump,
					options.filters !== undefined ? options.filters.addEnd() : tools,
					format.text('listGoToDate')
				)
			);
			this._register(
				jump.onDidChange((before) => {
					this.jumpTo = before;
					this.restart();
				})
			);
		}

		this._register(this.previous.onDidRequest(() => this.showPage(this.page - 1, true)));
		this._register(this.next.onDidRequest(() => this.showPage(this.page + 1, true)));
		if (options.fixedPageSize !== true) { tools.append(this.pageSizeButton.element); }
		this.motion = this._register(new WorkbenchMotion(document));
		this.changedText = $('span.prctr-admin-list__changed-text');
		this.changed = $(
			'div.prctr-admin-list__changed',
			{ hidden: true, attrs: { role: 'status' } },
			this.changedText
		);
		this.showChanges = this._register(
			new ButtonControl(this.changed, {
				variant: 'ghost',
				size: 'small',
				label: format.text('listShowChanges'),
				icon: proctorIconFactory('action.retry', 16)
			})
		);
		this._register(this.showChanges.onDidRequest(() => this.applyChanges()));
		this.foot = $(
			'div.prctr-admin-list__foot',
			{},
			$('div.prctr-admin-list__notes', {}, this.range, this.hint),
			tools,
			this.steps
		);
		this.wrap = $(
			'div.prctr-admin-list__wrap',
			{},
			this.frame,
			$('div.prctr-admin-list__fade', { attrs: { 'aria-hidden': 'true' } })
		);
		this.root = $('div.prctr-admin-list', {}, this.changed, this.wrap, this.foot);
		this.section.content.append(this.root);
		this.wrap.hidden = true;
		this.foot.hidden = true;
		this._register(
			addDisposableListener(this.frame, 'scroll', () => this.updateFade(), { passive: true })
		);
		const view = document.defaultView;

		if (view?.ResizeObserver !== undefined) {
			const observer = new view.ResizeObserver(() => this.layout());
			observer.observe(this.section.content);
			this._register({ dispose: () => observer.disconnect() });
		}

		this.showPage(1, false);
	}

	/** Metadata and rows from the currently observed server page. */
	get pageData(): AdministrationValue<K> | undefined {
		return this.read.value?.data;
	}

	/** The rows on the page shown. */
	get rows(): readonly AdminListItem<K>[] {
		return this.items;
	}

	/** The rows chosen on the page shown. */
	get selection(): readonly AdminListItem<K>[] {
		return this.items.filter((item) => this.chosen.has(this.options.rowId(item)));
	}

	get onDidRequestAction(): Event<void> {
		return this.section.onDidRequestAction;
	}

	setActive(active: boolean): void {
		this.active = active;
		this.read.value?.setActive(active);
	}

	/** Reads from the first page with new filters. */
	setQuery(query: AdminListQuery<K>): void {
		this.query = query;
		this.restart();
	}

	/** A new order, page size, filter or start day: a cursor belongs to the old one. */
	/**
	 * A filtered list that came back empty says what it looked for and offers Clear filters,
	 * as "No invitations match · Nothing matches “okoro” and Purpose: Teacher".
	 */
	private noMatch(shown: string | PageEmpty): string | PageEmpty {
		const filters = this.options.filters;
		if (typeof shown !== 'string' || filters === undefined) { return shown; }
		const looked = filters.describe();

		return {
			title: shown,
			text:
				looked.length === 0
					? this.format.text('listNoMatchPlain')
					: this.format.text('listNoMatchText', { filters: this.format.list(looked) }),
			secondary: {
				label: this.format.text('listClearFilters'),
				icon: 'action.close',
				run: () => {
					filters.clear();
					// The button goes with the empty state, so focus stays in the filters.
					filters.element.querySelector<HTMLElement>('input, .prctr-filter-pill__button')?.focus();
				}
			}
		};
	}

	private restart(): void {
		this.cursors = [undefined];
		this.total = undefined;
		this.showPage(1, false);
	}

	/** Orders the list as a control beside it asks, such as an Order filter. */
	sortBy(sort: AdminSort): void {
		if (this.sort?.key === sort.key && this.sort.dir === sort.dir) { return; }
		this.sort = sort;
		this.restart();
		this.sortEmitter.fire(sort);
	}

	private setSort(key: string, first: AdminSortDirection): void {
		const dir: AdminSortDirection =
			this.sort?.key === key ? (this.sort.dir === 'asc' ? 'desc' : 'asc') : first;
		this.sortBy({ key, dir });
	}

	private applyPageSize(size: AdministrationPageSize): void {
		this.pageSize = size;
		this.pageSizeButton.setState({
			label: this.format.text('listPageSize', { count: this.format.count(size) }),
			trailingIcon: proctorIconFactory('action.expand', 12)
		});
		this.restart();
	}

	private choosePageSize(): void {
		const button = this.pageSizeButton.element;
		this.pane.menu.show(
			button,
			ADMINISTRATION_PAGE_SIZES.map((size) => ({
				label: this.format.text('listPageSize', { count: this.format.count(size) }),
				...(size === this.pageSize
					? { icon: proctorIconFactory('action.confirm', 16) }
					: {}),
				run: () => {
					if (size === this.pageSize) { return; }
					this.applyPageSize(size);
					void this.lists.setPageSize(this.kind, size);
				}
			})),
			this.format.text('listPageSizeChoice')
		);
	}

	/** How many the list holds, from its first page, when the server counts it. */
	get totalCount(): { readonly count: number; readonly atLeast: boolean } | undefined {
		return this.total;
	}

	/** Focuses the checkbox that chooses the whole page. */
	focusPageAll(): void {
		this.pageAll?.focus();
	}

	clearSelection(): void {
		if (this.chosen.size === 0) { return; }
		this.chosen.clear();
		this.renderRows();
		this.selectionEmitter.fire([]);
	}

	/** Draws the shown rows again, as once names they show have arrived. */
	redraw(): void {
		this.renderRows();
	}

	/** Updates the picture in a person row while keeping its controls and focus in place. */
	setRowPhoto(id: string, name: string, photo: string | undefined): void {
		const avatar = this.body.querySelector<HTMLElement>(
			`[data-row-id="${CSS.escape(id)}"] .prctr-admin-list__avatar`
		);
		if (avatar !== null) { this.setPhoto(avatar, name, photo); }
	}

	/** The row whose record is open beside the list, marked as the boards draw it. */
	private current: string | undefined;

	setCurrent(id: string | undefined): void {
		this.current = id;

		for (const row of this.body.querySelectorAll<HTMLElement>('tr[data-row-id]')) { row.dataset.current = String(row.dataset.rowId === id); }
	}

	/** Reads the shown page again, as after a change to one of its rows. */
	refresh(): Promise<boolean> {
		return this.read.value?.refresh() ?? Promise.resolve(false);
	}

	focusRow(id: string): boolean {
		const row = `[data-row-id="${CSS.escape(id)}"]`;
		const target = this.body.querySelector<HTMLElement>(
			`${row} .prctr-admin-list__more, ${row} .prctr-admin-list__open, ${row} .prctr-admin-list__select`
		);
		target?.focus();

		return target !== null;
	}

	private showPage(page: number, announce: boolean): void {
		if (page < 1 || page > this.cursors.length) { return; }
		this.page = page;

		if (this.chosen.size > 0) {
			this.chosen.clear();
			this.selectionEmitter.fire([]);
		}

		const cursor = this.cursors[page - 1];
		const intent = {
			...this.query,
			...(this.sort === undefined ? {} : this.options.sorting!.params(this.sort)),
			...(this.jumpTo === undefined ? {} : this.options.dateJump!(this.jumpTo)),
			kind: this.kind,
			limit: this.pageSize,
			...(cursor === undefined ? {} : { cursor })
		} as unknown as AdministrationIntentOf<K>;
		const read = new PageRead<
			AdministrationValue<K>,
			AdministrationFailure,
			AdministrationResponse
		>({
			source: {
				...serverDataSource(this.serverData, 'administration', intent)
			},
			interpret: (response) => {
				if (response.kind === 'data' && response.data.resource === this.kind) { return { kind: 'data', data: response.data.value as AdministrationValue<K> }; }

				return {
					kind: 'failure',
					reason: response.kind === 'error' ? response.reason : 'invalid'
				};
			},
			withdraws: administrationFailureWithdraws,
			timeout: 'unavailable'
		});
		this.announce = announce;
		this.read.value = read;
		this.readListener.value = read.onDidChange(() => this.render());
		this.render();

		if (this.active) { read.setActive(true); }
		else if (this.options.loadOnShow !== true) { void read.refresh(); }
	}

	private render(): void {
		const read = this.read.value;
		if (read === undefined) { return; }
		const data = read.data as
			| {
				readonly items: readonly AdminListItem<K>[];
				readonly cursor?: string;
				readonly total?: number;
				readonly totalAtLeast?: boolean;
			}
			| undefined;
		const state = read.state;
		const items = data === undefined ? [] : this.hold(read, data.items);
		if (state.kind === 'ready' && this.shownRead === read) { this.settled = true; }
		const retry =
			state.kind === 'failed' && !retriable(state.reason)
				? undefined
				: () => void read.refresh();
		const filtered =
			this.options.filteredEmpty !== undefined &&
			(this.options.filtered?.(this.query) ?? hasFilter(this.query));
		// The section's empty state applies only when the table has no rows of its own.
		const shown = filtered ? this.noMatch(this.options.filteredEmpty!) : this.options.empty;
		const empty =
			items.length > 0
				? false
				: {
					icon: this.options.icon,
					...(typeof shown === 'string' ? { text: shown } : shown)
				};
		this.section.setState(state, empty, retry);
		const bare =
			this.options.bareWhenEmpty === true &&
			!filtered &&
			data !== undefined &&
			data.items.length === 0;

		if (this.options.filters !== undefined) {
			this.options.filters.element.hidden =
				bare ||
				(state.kind === 'failed' &&
					(state.reason === 'noAccess' || state.reason === 'denied'));
		}

		if (this.options.description !== undefined) { this.section.setDescription(bare ? '' : this.options.description); }

		if (data === undefined) {
			this.items = [];
			this.wrap.hidden = true;
			this.foot.hidden = true;

			return;
		}

		this.items = items;
		this.renderChanged();

		if (this.page === 1 && data.total !== undefined) { this.total = { count: data.total, atLeast: data.totalAtLeast === true }; }

		if (data.cursor !== undefined) { this.cursors[this.page] = data.cursor; }
		else { this.cursors.length = this.page; }

		this.renderRows();
		const first = (this.page - 1) * this.pageSize + 1;
		// The range counts the server's rows; a held row is extra until Show changes.
		const last = first + data.items.length - 1;
		const hasNext = data.cursor !== undefined;
		const paged = this.page > 1 || hasNext;
		const labels = this.format.pagerLabels(this.options.label);
		this.range.textContent =
			data.items.length === 0
				? ''
				: this.format.text('listShowing', {
					range: labels.range(
						first,
						last,
						// A list on one page holds exactly what it shows.
						this.total?.count ?? (paged ? undefined : last),
						this.total?.atLeast === true
					)
				});
		// Every list says how many it shows, and keeps its steps in place, disabled on one page.
		this.range.hidden = items.length === 0;
		this.steps.hidden = items.length === 0;
		this.previous.setState({
			label: this.format.text('pagerPrevious'),
			icon: proctorIconFactory('action.back', 14),
			disabled: this.page === 1
		});
		this.next.setState({
			label: this.format.text('pagerNext'),
			trailingIcon: proctorIconFactory('action.forward', 14),
			disabled: !hasNext
		});
		this.updateFoot();
		if (state.kind === 'ready') { this.loadEmitter.fire(items); }

		if (this.announce && state.kind === 'ready') {
			this.announce = false;
			this.pane.announce(this.format.text('pageShownOpen', { page: this.page, first, last }));
			const target = this.body.querySelector<HTMLElement>(
				'.prctr-admin-list__open, .prctr-admin-list__more, .prctr-admin-list__select'
			);
			if (target !== null) { target.focus(); }
		}
	}

	/**
	 * The rows to show for an answer. A new read shows its rows as they come. A later answer of
	 * the read already shown keeps every row in its place: a row that stays takes its new
	 * values, a row that left is held, and the rest waits for Show changes.
	 */
	private hold(read: object, next: readonly AdminListItem<K>[]): readonly AdminListItem<K>[] {
		const shown = this.items;

		if (this.shownRead !== read || shown.length === 0 || !this.settled) {
			if (this.shownRead !== read) { this.settled = false; }
			this.shownRead = read;
			this.release();

			return next;
		}

		const id = (item: AdminListItem<K>): string => this.options.rowId(item);
		const fresh = new Map(next.map((item) => [id(item), item]));
		const held = new Set(shown.filter((item) => !fresh.has(id(item))).map(id));
		const same =
			held.size === 0 &&
			next.length === shown.length &&
			next.every((item, index) => id(item) === id(shown[index]!));

		if (same) {
			this.release();

			return next;
		}

		this.held = held;
		this.waiting = true;
		let unchosen = false;

		for (const key of held) { unchosen = this.chosen.delete(key) || unchosen; }

		if (unchosen) { this.selectionEmitter.fire(this.selection); }

		return shown.map((item) => fresh.get(id(item)) ?? item);
	}

	private release(): void {
		this.held = new Set();
		this.waiting = false;
	}

	/** The note above the rows: it fades in when the list first changes under them. */
	private renderChanged(): void {
		const showing = !this.changed.hidden;
		this.changed.hidden = !this.waiting;
		if (!this.waiting) { return; }
		const filtered = this.options.filtered?.(this.query) ?? hasFilter(this.query);
		const only = this.held.size === 1 && this.items.length > 0 ? this.heldName() : undefined;
		this.changedText.textContent =
			filtered && only !== undefined && this.onlyLeft()
				? this.format.text('listHeldOne', { name: only })
				: this.format.text('listChanged');
		if (!showing) { this.motion.fadeIn(this.changed); }
	}

	private heldName(): string | undefined {
		const item = this.items.find((row) => this.held.has(this.options.rowId(row)));

		return item === undefined ? undefined : this.options.rowName(item);
	}

	/**
	 * Whether the only change is rows leaving: the rows that stay keep their order at the top,
	 * and anything after them only moved up from the next page to fill the room.
	 */
	private onlyLeft(): boolean {
		const next = (this.read.value?.data as { readonly items?: readonly AdminListItem<K>[] } | undefined)?.items ?? [];
		const kept = this.items.filter((item) => !this.held.has(this.options.rowId(item)));

		return (
			next.length <= this.items.length &&
			kept.every((item, index) => next[index] !== undefined && this.options.rowId(item) === this.options.rowId(next[index]))
		);
	}

	/** Shows the list as the server has it now, crossfading the rows. */
	private applyChanges(): void {
		const hadFocus = this.changed.contains(this.root.ownerDocument.activeElement);
		this.motion.replace(this.wrap, () => {
			this.items = [];
			this.render();
		});

		if (hadFocus) {
			const target = this.body.querySelector<HTMLElement>(
				'.prctr-admin-list__open, .prctr-admin-list__more, .prctr-admin-list__select'
			);

			if (target !== null) { target.focus(); }
			else { this.table.focus(); }
		}
	}

	private shownItems(): readonly AdminListItem<K>[] {
		return this.items;
	}

	/** Folds columns again when the table's width crosses a threshold. */
	private layout(): void {
		const width = this.section.content.clientWidth;
		if (width === 0 || width === this.width) { return; }
		this.width = width;
		const plan = this.plan();
		const key = plan.hidden.join();

		if (key !== this.folded) { this.renderRows(); }
		else { this.applyOverflow(plan.minimum); }
	}

	/** The table is exactly as wide as its column. */
	private tableWidth(): number {
		return this.width || this.section.content.clientWidth;
	}

	private plan(): AdminTablePlan {
		return foldColumns(this.options.columns, this.sampleKinds(), this.tableWidth(), {
			// At rest the checkbox column takes no room; it opens once a row is chosen.
			select: this.options.selectable === true && this.chosen.size > 0,
			more: this.options.actions !== undefined
		});
	}

	private sampleKinds(): readonly string[] {
		const sample = this.shownItems()[0];

		return this.options.columns.map((column) =>
			sample === undefined ? 'text' : sampleKind(column.cell(sample))
		);
	}

	private renderRows(): void {
		const focus = this.focusedPlace();
		this.rowStore.clear();
		const $ = createElementFactory(this.body.ownerDocument);
		const shown = this.shownItems();
		const columns = this.options.columns;
		const plan = this.plan();
		this.folded = plan.hidden.join();
		const visible = columns.map((_, index) => !plan.hidden.includes(index));
		const target = plan.foldInto;

		// Columns and their header.
		const cols: HTMLTableColElement[] = [];
		const headers: HTMLTableCellElement[] = [];

		if (this.pageAll !== undefined) {
			cols.push($('col', { data: { kind: 'select' } }));
			headers.push($('th', { data: { kind: 'select' } }, this.pageAll));
		}

		const lastShown = visible.lastIndexOf(true);
		const menu = this.options.actions !== undefined;
		columns.forEach((column, index) => {
			if (!visible[index]) { return; }
			const col = $('col');
			const width = plan.widths[index];

			// A column's width is its content's, as the boards give it; the cell adds the
			// padding that makes the 16-pixel gap, only at its start when nothing follows.
			if (width !== undefined) {
				col.style.width = width.endsWith('px')
					? `${Number.parseInt(width, 10) + (index === lastShown && !menu ? 8 : 16)}px`
					: width;
			}

			cols.push(col);
			headers.push(this.renderHeader($, column));
		});

		if (this.options.actions !== undefined) {
			cols.push($('col', { data: { kind: 'more' } }));
			headers.push($('th', { data: { kind: 'more' } }));
		}

		this.colgroup.replaceChildren(...cols);
		this.headRow.replaceChildren(...headers);

		// Rows.
		let twoLines = false;
		const rows = shown.map((item) => {
			const id = this.options.rowId(item);
			const name = this.options.rowName(item);
			const on = this.chosen.has(id);
			// A row that left the list stays, quiet and without its actions, until Show changes.
			const held = this.held.has(id);
			const cells = columns.map((column) => column.cell(item));
			const extra = plan.hidden
				.map((index) => foldedText(columns[index]!, cells[index]!))
				.filter((text): text is string => text !== undefined);
			const row = $('tr', {
				data: {
					rowId: id,
					selected: String(on),
					current: String(id === this.current),
					held: String(held)
				}
			});

			if (this.pageAll !== undefined) {
				const box = $('input.prctr-admin-list__select', {
					type: 'checkbox',
					attrs: { 'aria-label': this.format.text('listSelectRow', { name }) }
				});
				box.checked = on;
				box.disabled = held;
				this.rowStore.add(
					addDisposableListener(box, 'change', () => {
						if (box.checked) { this.chosen.add(id); }
						else { this.chosen.delete(id); }

						row.dataset.selected = String(box.checked);
						this.updatePageAll();
						this.selectionEmitter.fire(this.selection);
					})
				);
				row.append($('td', { data: { kind: 'select' } }, box));
			}

			columns.forEach((column, index) => {
				if (!visible[index]) { return; }
				let cell = cells[index]!;
				if (index === target && extra.length > 0) { cell = withSecondLine(cell, extra); }

				if (
					(cell.kind === 'text' && (cell.secondary ?? '') !== '') ||
					(cell.kind === 'person' && (cell.detail ?? '') !== '')
				) { twoLines = true; }

				const td = $('td', {
					data: {
						align: column.align ?? 'start',
						kind: cell.kind,
						wrap: String(column.wrap === true)
					}
				});
				const content = this.renderCell($, cell);
				if (held && index === plan.first) { this.markHeld($, content); }

				if (index === plan.first && this.options.open !== undefined) {
					const open = $('button.prctr-admin-list__open', { type: 'button' }, content);
					this.rowStore.add(
						addDisposableListener(open, 'click', () => this.options.open!(item))
					);
					td.append(open);
				} else { td.append(content); }

				row.append(td);
			});

			if (this.options.actions !== undefined) {
				const actions = this.options.actions(item);
				const td = $('td', { data: { kind: 'more' } });

				if (actions.length > 0) {
					const more = this.createMenuButton($, name, actions);
					more.disabled = held;
					td.append(more);
				}

				row.append(td);
			}

			return row;
		});
		this.body.replaceChildren(...rows);
		this.body.dataset.lines = twoLines ? '2' : '1';
		this.wrap.hidden = shown.length === 0;
		this.updatePageAll();
		this.applyOverflow(plan.minimum);
		this.restoreFocus(focus);
	}

	private renderHeader(
		$: ReturnType<typeof createElementFactory>,
		column: AdminColumn<AdminListItem<K>>
	): HTMLTableCellElement {
		const sort = column.sort;
		const th = $('th', {
			attrs: { scope: 'col' },
			data: { align: column.align ?? 'start' }
		});

		if (
			sort === undefined ||
			this.options.sorting === undefined ||
			sort.available?.() === false
		) {
			th.textContent = column.label;

			return th;
		}

		const sorted = this.sort?.key === sort.key ? this.sort.dir : undefined;
		th.setAttribute(
			'aria-sort',
			sorted === undefined ? 'none' : sorted === 'asc' ? 'ascending' : 'descending'
		);
		const button = $(
			'button.prctr-admin-list__sort',
			{
				type: 'button',
				data: { sortKey: sort.key, sorted: String(sorted !== undefined) }
			},
			$('span', { textContent: column.label })
		);

		if (sorted !== undefined) {
			button.append(
				this.rowStore.add(
					createProctorIcon(button.ownerDocument, {
						id: sorted === 'asc' ? 'action.sortAscending' : 'action.sortDescending',
						size: 14
					})
				).element
			);
		}

		this.rowStore.add(
			addDisposableListener(button, 'click', () => this.setSort(sort.key, sort.first))
		);
		th.append(button);

		return th;
	}

	/** Where keyboard focus is in the table, so a redraw can put it back. */
	private focusedPlace(): { readonly row?: string; readonly selector: string } | undefined {
		const active = this.root.ownerDocument.activeElement;
		if (!(active instanceof HTMLElement) || !this.table.contains(active)) { return undefined; }
		const sortKey = active.closest<HTMLElement>('.prctr-admin-list__sort')?.dataset.sortKey;

		if (sortKey !== undefined) { return { selector: `.prctr-admin-list__sort[data-sort-key="${CSS.escape(sortKey)}"]` }; }

		if (active === this.pageAll) { return { selector: 'thead .prctr-admin-list__select' }; }
		const row = active.closest<HTMLElement>('tr[data-row-id]')?.dataset.rowId;
		const kind = [
			'prctr-admin-list__open',
			'prctr-admin-list__more',
			'prctr-admin-list__select'
		].find((name) => active.classList.contains(name));
		if (row === undefined || kind === undefined) { return undefined; }

		return { row, selector: `.${kind}` };
	}

	private restoreFocus(place: ReturnType<AdminList<K>['focusedPlace']>): void {
		if (place === undefined) { return; }
		const scope =
			place.row === undefined
				? this.table
				: this.body.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(place.row)}"]`);
		scope?.querySelector<HTMLElement>(place.selector)?.focus();
	}

	private applyOverflow(minimum: number): void {
		const overflows = minimum > this.tableWidth();
		this.wrap.dataset.overflow = String(overflows);
		this.table.style.minWidth = overflows ? `${minimum}px` : '';
		this.updateFade();
		this.updateFoot();
	}

	private updateFade(): void {
		const end = this.frame.scrollLeft + this.frame.clientWidth >= this.frame.scrollWidth - 1;
		this.wrap.dataset.end = String(end);
	}

	private updateFoot(): void {
		this.hint.hidden = this.wrap.hidden || this.wrap.dataset.overflow !== 'true';
		// A page whose rows are all hidden, as reads under Changes only, still offers Next.
		const rows = this.items.length > 0;
		this.foot.hidden = !rows || (this.range.hidden && this.steps.hidden && this.hint.hidden);
	}

	private updatePageAll(): void {
		// While anything is chosen, every row shows its checkbox in place of its picture, and the
		// checkbox column takes its room: the columns are planned again.
		const choosing = String(this.chosen.size > 0);
		const changed = this.table.dataset.choosing !== choosing;
		this.table.dataset.choosing = choosing;

		if (changed) {
			this.width = 0;
			// No fold matches, so the rows are drawn again with the new plan.
			this.folded = '\u0000';
			this.layout();
		}

		if (this.pageAll === undefined) { return; }
		const ids = this.shownItems().map((item) => this.options.rowId(item));
		const count = ids.filter((id) => this.chosen.has(id)).length;
		this.pageAll.checked = count > 0 && count === ids.length;
		this.pageAll.indeterminate = count > 0 && count < ids.length;
	}

	private setPhoto(avatar: HTMLElement, name: string, photo: string | undefined): void {
		if (photo === undefined) {
			avatar.textContent = initialsOf(name);

			return;
		}

		const image = avatar.querySelector('img');

		if (image !== null) {
			if (image.src !== photo) { image.src = photo; }

			return;
		}

		const $ = createElementFactory(avatar.ownerDocument);
		avatar.replaceChildren($('img', { alt: '', src: photo, draggable: false }));
	}

	private renderCell($: ReturnType<typeof createElementFactory>, cell: AdminCell): HTMLElement {
		switch (cell.kind) {
			case 'person': {
				const avatar = $('span.prctr-admin-list__avatar', {
					attrs: { 'aria-hidden': 'true' }
				});
				this.setPhoto(avatar, cell.name, cell.photo);

				return $(
					'span.prctr-admin-list__person',
					{},
					avatar,
					$(
						'span.prctr-admin-list__text',
						{},
						$('span.prctr-admin-list__primary', {
							data: { strong: 'true', quiet: String(cell.quiet === true) },
							textContent: cell.name,
							title: cell.name
						}),
						...(cell.detail === undefined || cell.detail === ''
							? []
							: [
								$('span.prctr-admin-list__secondary', {
									textContent: cell.detail,
									title: cell.detail,
									data: { tone: cell.detailTone ?? '' }
								})
							])
					)
				);
			}

			case 'text':
				return $(
					'span.prctr-admin-list__text',
					{},
					$('span.prctr-admin-list__primary', {
						textContent: cell.primary,
						title: cell.primary,
						data: {
							strong: String(cell.strong === true),
							mono: String(cell.mono === true),
							code: String(cell.code === true),
							// A cell with nothing to say ("—") is as quiet as the boards draw it.
							quiet: String(cell.quiet === true || cell.primary === '—')
						}
					}),
					...(cell.secondary === undefined || cell.secondary === ''
						? []
						: [
							$('span.prctr-admin-list__secondary', {
								textContent: cell.secondary,
								title: cell.secondary,
								data: {
									tone: cell.secondaryTone ?? '',
									mono: String(cell.secondaryMono === true)
								}
							})
						])
				);
			case 'status':
				return $('span.prctr-admin-list__status', {
					textContent: cell.text,
					data: { tone: cell.tone }
				});

			case 'check': {
				const element = $('span.prctr-admin-list__check', {
					attrs: { role: 'img', 'aria-label': cell.label },
					data: { on: String(cell.on) }
				});

				if (cell.on) {
					element.append(
						this.rowStore.add(
							createProctorIcon(element.ownerDocument, {
								id: 'action.confirm',
								size: 16
							})
						).element
					);
				}
				else {
					element.append(
						$('span', { textContent: '—', attrs: { 'aria-hidden': 'true' } })
					);
				}

				return element;
			}

			case 'button': {
				const holder = $('span.prctr-admin-list__button');
				if (cell.iconOnly === true) { holder.dataset.iconOnly = 'true'; }
				const button = this.rowStore.add(
					new ButtonControl(holder, {
						variant: cell.iconOnly === true ? 'ghost' : 'secondary',
						size: 'small',
						...(cell.iconOnly === true
							? { label: '', accessibleLabel: cell.label }
							: { label: cell.label }),
						...(cell.icon === undefined
							? {}
							: { icon: proctorIconFactory(cell.icon, 14) })
					})
				);
				this.rowStore.add(button.onDidRequest(cell.run));

				return holder;
			}

			case 'empty':
				return $('span');
		}
	}

	/** Labels a held row's first cell beside its name, as the boards draw it. */
	private markHeld($: ReturnType<typeof createElementFactory>, content: HTMLElement): void {
		const primary = content.querySelector<HTMLElement>('.prctr-admin-list__primary');
		if (primary === null) { return; }
		const line = $('span.prctr-admin-list__line');
		primary.replaceWith(line);
		line.append(
			primary,
			$('span.prctr-admin-list__held', { textContent: this.format.text('listHeld') })
		);
	}

	private createMenuButton(
		_$: ReturnType<typeof createElementFactory>,
		name: string,
		actions: readonly PageRowAction[]
	): HTMLButtonElement {
		return createRowMenuButton(this.rowStore, this.pane.menu, this.body.ownerDocument, {
			label: this.format.text('rowActions', { name }),
			actions,
			className: 'prctr-admin-list__more'
		});
	}
}

function sampleKind(cell: AdminCell): string {
	return cell.kind === 'text' && cell.mono === true ? 'mono' : cell.kind;
}

/** A folded cell's value, labelled when a bare value would not say what it is. */
function foldedText<T>(column: AdminColumn<T>, cell: AdminCell): string | undefined {
	const value =
		cell.kind === 'text'
			? cell.primary
			: cell.kind === 'person'
				? cell.name
				: cell.kind === 'status'
					? cell.text
					: undefined;
	if (value === undefined || value === '' || value === '—') { return undefined; }
	const labelled = column.foldLabel ?? (cell.kind === 'text' && cell.mono === true);

	return labelled ? `${column.label} ${value}` : value;
}

function withSecondLine(cell: AdminCell, extra: readonly string[]): AdminCell {
	if (cell.kind === 'text') { return { ...cell, secondary: [cell.secondary, ...extra].filter(Boolean).join(' · ') }; }

	if (cell.kind === 'person') { return { ...cell, detail: [cell.detail, ...extra].filter(Boolean).join(' · ') }; }

	return cell;
}

/** A refusal or a lost session will not change by trying again. */
function retriable(reason: AdministrationFailure): boolean {
	return (
		reason !== 'noAccess' &&
		reason !== 'denied' &&
		reason !== 'sessionEnded' &&
		reason !== 'strongRequired'
	);
}

function hasFilter(query: object): boolean {
	return Object.values(query).some((value) => value !== undefined && value !== false);
}

export function initialsOf(name: string): string {
	return name
		.trim()
		.split(/\s+/u)
		.slice(0, 2)
		.map((part) => part[0]?.toLocaleUpperCase() ?? '')
		.join('');
}
