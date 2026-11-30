/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import {
	EXAM_FIND_MAX,
	type ExamSittingFilter,
	type ExamTab,
	type ManagedExam
} from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable, type PageTableColumn } from '../../../browser/authenticated/pages/pageTable.js';
import { PageTabs } from '../../../browser/authenticated/pages/pageTabs.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { showExamListState } from '../examListSection.js';
import { openNewExam } from './newExam.js';
import type { ManagementLists } from '../managementLists.js';

const PAGE = 25;

/**
 * The board's order for "Next or last sitting": running first, then coming up soonest first,
 * then ended most recently first, then exams with no sitting.
 */
function sittingOrder(exam: ManagedExam): readonly [number, number] {
	const sitting = exam.sitting;
	if (sitting === null) return [3, 0];
	if (sitting.state === 'scheduled') return [1, Date.parse(sitting.startsAt)];
	if (sitting.state === 'closed' || sitting.state === 'canceled')
		return [2, -Date.parse(sitting.endsAt)];
	return [0, Date.parse(sitting.startsAt)];
}

function compareSittings(a: ManagedExam, b: ManagedExam): number {
	const [groupA, timeA] = sittingOrder(a);
	const [groupB, timeB] = sittingOrder(b);
	return groupA - groupB || timeA - timeB;
}

const compareTitles = (a: ManagedExam, b: ManagedExam): number => a.title.localeCompare(b.title);

/**
 * Every exam the person runs, in three tabs: those with sittings, those written but never
 * scheduled, and the archived. Each row names the sitting that matters most and what waits.
 */
export class ExamsListPage extends Disposable implements PageView {
	private readonly tabs: PageTabs<ExamTab>;
	private readonly section: PageSection;
	private readonly filters: PageFilters;
	private readonly tables: Readonly<Record<'scheduled' | 'notScheduled', PageTable<ManagedExam>>>;
	private readonly reading = this._register(new MutableDisposable<DisposableStore>());
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		const create = this._register(
			new ButtonControl(headerActions, {
				variant: 'primary',
				label: f.m('newExam'),
				icon: proctorIconFactory('action.add', 16)
			})
		);
		this._register(
			create.onDidRequest(async () => {
				const dialog = await openNewExam(
					lists.live.client,
					f,
					instantiationService,
					pane,
					navigation
				);
				if (dialog === undefined) return;
				if (this._store.isDisposed) dialog.dispose();
				else this.dialog.value = dialog;
			})
		);
		this.tabs = this._register(
			new PageTabs<ExamTab>(
				body,
				f.m('examsTitle'),
				[
					{ id: 'active', label: f.m('tabActive') },
					{ id: 'notScheduled', label: f.m('tabNotScheduled') },
					{ id: 'archived', label: f.m('tabArchived') }
				],
				'active'
			)
		);
		body.append(this.tabs.element);
		// Find matches titles on the server; Sittings narrows to when an exam's sittings run.
		this.filters = this._register(new PageFilters(body));
		this.filters.addSearch(f.m('findExam'), (text) =>
			lists.setExamFilters({
				...lists.examFilters,
				find:
					text === undefined || text.trim() === ''
						? undefined
						: text.trim().slice(0, EXAM_FIND_MAX)
			})
		);
		const ANY = 'any';
		this.filters.addSelect<ExamSittingFilter | typeof ANY>(
			f.m('filterSittings'),
			'exams.live',
			[
				{ value: ANY, label: f.m('sittingsAny') },
				{ value: 'live', label: f.m('sittingsLive') },
				{ value: 'upcoming', label: f.m('sittingsUpcoming') },
				{ value: 'ended', label: f.m('sittingsEnded') }
			],
			ANY,
			(value) =>
				lists.setExamFilters({
					...lists.examFilters,
					sittings: value === ANY ? undefined : value
				})
		);
		this.section = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 6 }
			})
		);
		const pager = f.page.pagerLabels(f.m('examsTitle'));
		const labels = {
			previous: pager.previous,
			next: pager.next,
			showing: (first: number, last: number, total: number) =>
				pager.range(first, last, total, false)
		};
		const title: PageTableColumn<ManagedExam> = {
			label: f.m('columnExam'),
			sort: { compare: compareTitles },
			cell: (exam) => ({
				kind: 'text',
				primary: exam.title,
				secondary: exam.unit,
				strong: true
			})
		};
		const actions = {
			menu: pane.menu,
			label: (exam: ManagedExam) => f.m('rowActions', { title: exam.title }),
			actions: (exam: ManagedExam) => [
				{
					label: f.m('open'),
					icon: 'action.continue' as const,
					run: () => navigation.selectManagementView('exam', exam.id)
				}
			]
		};
		this.tables = {
			scheduled: this._register(
				new PageTable<ManagedExam>(this.section.content, {
					label: f.m('examsTitle'),
					rowId: (exam) => exam.id,
					sort: { column: 1, dir: 'asc' },
					pageSize: PAGE,
					labels,
					actions,
					open: (exam: ManagedExam) => navigation.selectManagementView('exam', exam.id),
					columns: [
						title,
						{
							label: f.m('columnSitting'),
							sort: { compare: compareSittings },
							width: '260px',
							cell: (exam) => {
								const sitting = f.examSitting(exam, this.now());
								return {
									kind: 'text',
									primary: sitting.when,
									secondary: sitting.className,
									...(sitting.live
										? { code: true, tone: 'progress' as const }
										: { mono: true, quiet: true })
								};
							}
						},
						{
							label: f.m('columnSittings'),
							sort: {
								compare: (a, b) => a.sittingCount - b.sittingCount,
								first: 'desc'
							},
							width: '96px',
							align: 'end',
							cell: (exam) => ({
								kind: 'text',
								primary: f.page.count(exam.sittingCount),
								mono: true
							})
						},
						{
							label: f.m('columnNeeds'),
							width: '140px',
							cell: (exam) => ({ kind: 'word', ...f.need(exam) })
						}
					]
				})
			),
			notScheduled: this._register(
				new PageTable<ManagedExam>(this.section.content, {
					label: f.m('tabNotScheduled'),
					rowId: (exam) => exam.id,
					sort: { column: 1, dir: 'desc' },
					pageSize: PAGE,
					labels,
					actions,
					open: (exam: ManagedExam) => navigation.selectManagementView('exam', exam.id),
					columns: [
						title,
						{
							label: f.m('columnEdited'),
							sort: {
								compare: (a, b) =>
									Date.parse(a.updatedAt) - Date.parse(b.updatedAt),
								first: 'desc'
							},
							width: '150px',
							align: 'end',
							cell: (exam) => ({
								kind: 'text',
								primary: f.page.relativeStandalone(Date.parse(exam.updatedAt)),
								mono: true,
								quiet: true
							})
						},
						{
							label: f.m('columnOwner'),
							width: '170px',
							cell: (exam) => ({
								kind: 'text',
								primary: exam.owner ?? '—',
								quiet: true
							})
						}
					]
				})
			)
		};
		this._register(this.tabs.onDidChange(() => this.render()));
		for (const list of Object.values(lists.exams))
			this._register(list.onDidChange(() => this.render()));
		this.render();
	}

	private now(): number {
		const state = this.lists.exams.active.state;
		return this.format.now() + (state.kind === 'ready' ? state.skew : 0);
	}

	setVisible(visible: boolean): void {
		if (!visible) {
			this.reading.clear();
			return;
		}
		// All three tabs are read, so each shows its count.
		const store = new DisposableStore();
		for (const list of Object.values(this.lists.exams)) store.add(list.use());
		this.reading.value = store;
	}

	private render(): void {
		const f = this.format;
		for (const [tab, list] of Object.entries(this.lists.exams) as [
			ExamTab,
			typeof this.lists.exams.active
		][]) {
			const state = list.state;
			this.tabs.setCount(
				tab,
				state.kind === 'ready' ? f.page.count(state.total ?? state.items.length) : undefined
			);
		}
		const tab = this.tabs.value;
		this.tabs.setPanel(tab, this.section.element);
		const all = Object.values(this.lists.exams).map((list) => list.state);
		const filtered =
			this.lists.examFilters.find !== undefined ||
			this.lists.examFilters.sittings !== undefined;
		// With no exams at all there is nothing to narrow: the page says how to start.
		const none =
			!filtered && all.every((state) => state.kind === 'ready' && state.items.length === 0);
		this.tabs.element.hidden = none;
		this.filters.element.hidden = none;
		this.section.setDescription(tab === 'notScheduled' ? f.m('notScheduledNote') : '');
		const items = showExamListState(
			this.section,
			this.lists.exams[tab],
			none
				? { title: f.m('noExams'), text: f.m('noExamsDetail') }
				: filtered
					? {
							title: f.m('noExamsMatch'),
							text: f.m('noExamsMatchDetail'),
							secondary: {
								label: f.m('clearFilters'),
								icon: 'action.close',
								run: () => this.filters.clear()
							}
						}
					: f.m('noExamsInTab')
		);
		const table = tab === 'notScheduled' ? this.tables.notScheduled : this.tables.scheduled;
		const other = tab === 'notScheduled' ? this.tables.scheduled : this.tables.notScheduled;
		other.element.hidden = true;
		table.element.hidden = items === undefined || items.length === 0;
		table.setItems(items ?? []);
	}
}
