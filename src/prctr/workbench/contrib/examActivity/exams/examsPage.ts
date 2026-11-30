/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable, MutableDisposable } from '../../../../base/common/lifecycle.js';
import type { ExamActivity } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { PageTabs } from '../../../browser/authenticated/pages/pageTabs.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityExams } from '../activityExams.js';
import type { ActivityFormat } from '../activityFormat.js';
import { isDone } from '../common/activityModel.js';

const PAGE = 20;

type Tab = 'upcoming' | 'done';

/**
 * Every sitting the student is part of, in two tabs: what is coming up, soonest first, and
 * what is done, newest first.
 */
export class ExamsPage extends Disposable implements PageView {
	private readonly tabs: PageTabs<Tab>;
	private readonly section: PageSection;
	private readonly table: PageTable<ExamActivity>;
	private readonly reading = this._register(new MutableDisposable());

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly exams: ActivityExams,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.tabs = this._register(
			new PageTabs<Tab>(
				body,
				f.text('examsTitle'),
				[
					{ id: 'upcoming', label: f.text('comingUp') },
					{ id: 'done', label: f.text('done') }
				],
				'upcoming'
			)
		);
		body.append(this.tabs.element);
		this.section = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 3 }
			})
		);
		this.tabs.setPanel('upcoming', this.section.element);
		const pager = f.page.pagerLabels(f.text('examsTitle'));
		this.table = this._register(
			new PageTable<ExamActivity>(this.section.content, {
				label: f.text('examsTitle'),
				rowId: (exam) => exam.sittingId,
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.text('columnExam'),
						cell: (exam) => ({
							kind: 'text',
							primary: exam.title,
							secondary: exam.className,
							strong: true
						})
					},
					{
						label: f.text('columnWhen'),
						width: '200px',
						cell: (exam) => ({
							kind: 'text',
							primary: f.when(exam),
							mono: true,
							quiet: true
						})
					},
					{
						label: f.text('columnStatus'),
						width: '170px',
						cell: (exam) => ({ kind: 'word', ...f.word(exam) })
					},
					{
						label: '',
						width: '128px',
						align: 'end',
						cell: (exam) =>
							exam.actions.includes('view_result')
								? {
										kind: 'button',
										label: f.text('viewResult'),
										run: () =>
											navigation.selectActivityView('exam', exam.sittingId)
									}
								: exam.actions.includes('enter') ||
									  exam.actions.includes('resume') ||
									  f.opensToday(exam)
									? {
											kind: 'button',
											label: f.text('getReady'),
											run: () => pane.toast(f.text('takingUnavailable'))
										}
									: { kind: 'button' }
					}
				]
			})
		);
		this._register(this.tabs.onDidChange(() => this.render()));
		this._register(exams.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.reading.value = visible ? this.exams.use() : undefined;
	}

	private render(): void {
		const state = this.exams.state;
		if (state.kind === 'loading') {
			this.tabs.element.hidden = true;
			this.section.setState({ kind: 'loading' }, false);
			return;
		}
		if (state.kind === 'failed') {
			this.tabs.element.hidden = true;
			this.section.setState(
				{ kind: 'failed', reason: state.reason },
				false,
				state.reason === 'restricted' || state.reason === 'sessionEnded'
					? undefined
					: () => this.exams.retry()
			);
			return;
		}
		const f = this.format;
		const time = (exam: ExamActivity): number => Date.parse(exam.startsAt);
		const upcoming = state.items
			.filter((exam) => !isDone(exam))
			.sort((a, b) => time(a) - time(b));
		const done = state.items.filter(isDone).sort((a, b) => time(b) - time(a));
		this.tabs.element.hidden = state.items.length === 0;
		this.tabs.setCount('upcoming', f.page.count(upcoming.length));
		this.tabs.setCount('done', f.page.count(done.length));
		const tab = this.tabs.value;
		this.tabs.setPanel(tab, this.section.element);
		const shown = tab === 'upcoming' ? upcoming : done;
		this.section.setState(
			{ kind: 'ready' },
			state.items.length === 0
				? {
						icon: 'activity.exam',
						title: f.text('noExams'),
						text: f.text('noExamsDetail')
					}
				: shown.length === 0
					? f.text(tab === 'upcoming' ? 'nothingComingUp' : 'nothingDone')
					: false
		);
		this.table.element.hidden = shown.length === 0;
		this.table.setItems(shown);
	}
}
