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
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import type { ManagedSitting } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { dayOf } from '../common/activityModel.js';
import { sittingsByDay } from '../common/managementModel.js';
import type { ExamList } from '../examList.js';
import type { ManagementLists } from '../managementLists.js';

const PAGE = 25;

/** Every sitting running or coming up, one table per day, each with its clock. */
export class SchedulePage extends Disposable implements PageView {
	private readonly status: PageSection;
	private readonly days = this._register(new DisposableStore());
	private readonly reading = this._register(new MutableDisposable<DisposableStore>());
	private tables = new Map<number, PageTable<ManagedSitting>>();
	private shown = '';

	constructor(
		private readonly body: HTMLElement,
		headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		const schedule = this._register(
			new ButtonControl(headerActions, {
				variant: 'primary',
				label: f.m('scheduleSitting'),
				icon: proctorIconFactory('area.activity', 16)
			})
		);
		this._register(schedule.onDidRequest(() => pane.toast(f.m('notYet'))));
		this.status = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 3 }
			})
		);
		this._register(lists.live.onDidChange(() => this.render()));
		this._register(lists.upcoming.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		if (!visible) {
			this.reading.clear();
			return;
		}
		const store = new DisposableStore();
		store.add(this.lists.live.use());
		store.add(this.lists.upcoming.use());
		const window = this.body.ownerDocument.defaultView;
		if (window !== null) {
			const handle = window.setInterval(() => this.render(), 1000);
			store.add({ dispose: () => window.clearInterval(handle) });
		}
		this.reading.value = store;
	}

	private now(): number {
		const state = this.lists.upcoming.state;
		return this.format.now() + (state.kind === 'ready' ? state.skew : 0);
	}

	private render(): void {
		const f = this.format;
		const live = this.lists.live.state;
		const upcoming = this.lists.upcoming.state;
		const failed = [this.lists.live, this.lists.upcoming].find(
			(list: ExamList<ManagedSitting>) => list.state.kind === 'failed'
		);
		if (live.kind === 'loading' || upcoming.kind === 'loading' || failed !== undefined) {
			this.clearDays();
			this.status.element.hidden = false;
			const state = failed?.state;
			if (state?.kind === 'failed')
				this.status.setState(
					{ kind: 'failed', reason: state.reason },
					false,
					state.reason === 'restricted' || state.reason === 'sessionEnded'
						? undefined
						: () => failed!.retry()
				);
			else this.status.setState({ kind: 'loading' }, false);
			return;
		}
		if (live.kind !== 'ready' || upcoming.kind !== 'ready') return;
		const sittings = [...live.items, ...upcoming.items];
		this.status.element.hidden = sittings.length > 0;
		this.status.setState(
			{ kind: 'ready' },
			sittings.length === 0
				? {
						icon: 'area.activity',
						title: f.m('nothingScheduled'),
						text: f.m('nothingScheduledDetail')
					}
				: false
		);
		const groups = sittingsByDay(sittings);
		const key = JSON.stringify(
			groups.map((group) => [group.day, group.sittings.map((s) => s.id)])
		);
		if (key !== this.shown) {
			this.shown = key;
			this.clearDays();
			for (const group of groups) this.tables.set(group.day, this.createDay(group.day));
		}
		// Same days and sittings: only the clocks and counts change.
		for (const group of groups) this.tables.get(group.day)?.setItems(group.sittings);
	}

	private clearDays(): void {
		this.shown = '';
		this.days.clear();
		this.tables = new Map();
	}

	private createDay(day: number): PageTable<ManagedSitting> {
		const f = this.format;
		const relative = dayOf(day, this.now());
		const date = f.longDay(day);
		const title =
			relative === 'other' ? date : f.m('dayHeading', { relative: f.day(day), date });
		const section = this.days.add(
			this.instantiationService.createInstance(PageSection, this.body, { title, plain: true })
		);
		this.days.add({ dispose: () => section.element.remove() });
		section.setState({ kind: 'ready' }, false);
		const pager = f.page.pagerLabels(title);
		return this.days.add(
			new PageTable<ManagedSitting>(section.content, {
				label: title,
				rowId: (sitting) => sitting.id,
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.m('columnTime'),
						width: '130px',
						cell: (sitting) => ({
							kind: 'text',
							primary: `${f.time(Date.parse(sitting.startsAt))}–${f.time(Date.parse(sitting.endsAt))}`,
							mono: true
						})
					},
					{
						label: f.m('columnExamClass'),
						cell: (sitting) => ({
							kind: 'text',
							primary: sitting.examTitle,
							secondary: sitting.className,
							strong: true
						})
					},
					{
						label: f.m('columnCandidates'),
						width: '110px',
						align: 'end',
						cell: (sitting) => ({
							kind: 'text',
							primary:
								sitting.candidates === null
									? '—'
									: f.page.count(sitting.candidates.total),
							mono: true
						})
					},
					{
						label: f.m('columnClock'),
						width: '170px',
						cell: (sitting) => ({
							kind: 'text',
							primary: f.clock(sitting, this.now()),
							...(sitting.state === 'scheduled'
								? { mono: true, quiet: true }
								: { code: true, tone: 'progress' as const })
						})
					}
				],
				open: (sitting) =>
					this.navigation.selectManagementView(
						'sitting',
						`${sitting.examId}/${sitting.id}`
					),
				actions: {
					menu: this.pane.menu,
					label: (sitting) => f.m('rowActions', { title: sitting.examTitle }),
					actions: (sitting) => [
						{
							label: f.m('open'),
							icon: 'action.continue',
							run: () =>
								this.navigation.selectManagementView(
									'sitting',
									`${sitting.examId}/${sitting.id}`
								)
						}
					]
				}
			})
		);
	}
}
