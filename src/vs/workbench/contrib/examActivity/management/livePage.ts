/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import type { ManagedSitting } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { showExamListState } from '../examListSection.js';
import type { ManagementLists } from '../managementLists.js';

const PAGE = 25;

/** Every sitting running now, across the exams the person manages, with its clock and people. */
export class LivePage extends Disposable implements PageView {
	private readonly section: PageSection;
	private readonly table: PageTable<ManagedSitting>;
	private readonly reading = this._register(new MutableDisposable<DisposableStore>());

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.section = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 2 }
			})
		);
		const pager = f.page.pagerLabels(f.m('liveTitle'));
		this.table = this._register(
			new PageTable<ManagedSitting>(this.section.content, {
				label: f.m('liveTitle'),
				rowId: (sitting) => sitting.id,
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.m('columnLiveSitting'),
						cell: (sitting) => ({
							kind: 'text',
							primary: sitting.examTitle,
							secondary: sitting.className,
							strong: true
						})
					},
					{
						label: f.m('columnClock'),
						width: '170px',
						cell: (sitting) => ({
							kind: 'text',
							primary: f.clock(sitting, this.now()),
							code: true,
							tone: sitting.state === 'open' ? 'progress' : 'attention'
						})
					},
					{
						label: f.m('columnCandidates'),
						width: '190px',
						cell: (sitting) => {
							const c = sitting.candidates;
							if (c === null) return { kind: 'text', primary: '—', quiet: true };
							return {
								kind: 'text',
								primary: f.m('working', { count: f.page.count(c.working) }),
								secondary:
									c.notStarted > 0
										? f.m('submittedAndNotStarted', {
												submitted: f.page.count(c.submitted),
												notStarted: f.page.count(c.notStarted)
											})
										: f.m('submittedOnly', {
												submitted: f.page.count(c.submitted)
											})
							};
						}
					},
					{
						label: f.m('columnNeeds'),
						width: '150px',
						cell: (sitting) =>
							sitting.needsAttention !== null && sitting.needsAttention > 0
								? {
										kind: 'word',
										text: f.m('needsLookAt', {
											count: f.page.count(sitting.needsAttention)
										}),
										tone: 'attention'
									}
								: { kind: 'word', text: '—', tone: 'neutral' }
					}
				],
				open: (sitting) =>
					this.navigation.selectManagementView(
						'sitting',
						`${sitting.examId}/${sitting.id}`
					),
				actions: {
					menu: pane.menu,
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
		this._register(lists.live.onDidChange(() => this.render()));
		this.render();
	}

	private now(): number {
		const state = this.lists.live.state;
		return this.format.now() + (state.kind === 'ready' ? state.skew : 0);
	}

	setVisible(visible: boolean): void {
		if (!visible) {
			this.reading.clear();
			return;
		}
		const store = new DisposableStore();
		store.add(this.lists.live.use());
		// The clocks count each second while the page is shown.
		const window = this.section.element.ownerDocument.defaultView;
		if (window !== null) {
			const handle = window.setInterval(() => this.render(), 1000);
			store.add({ dispose: () => window.clearInterval(handle) });
		}
		this.reading.value = store;
	}

	private render(): void {
		const f = this.format;
		const items = showExamListState(this.section, this.lists.live, {
			icon: 'exams.live',
			title: f.m('nothingLive'),
			text: f.m('nothingLiveDetail'),
			// A way on, not the page's purpose: the board draws it as the small button.
			secondary: {
				label: f.m('openSchedule'),
				icon: 'area.activity',
				run: () => this.navigation.selectManagementView('schedule')
			}
		});
		this.table.element.hidden = items === undefined || items.length === 0;
		this.table.setItems(items ?? []);
	}
}
