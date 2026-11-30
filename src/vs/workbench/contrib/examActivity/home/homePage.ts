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
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityExams } from '../activityExams.js';
import type { ActivityFormat } from '../activityFormat.js';
import { comingUp, nextExam, recentlyHandedIn, RECENT_LIMIT } from '../common/activityModel.js';
import { NextExamBlock, type NextExamIntent } from './nextExam.js';

/** Exams a table holds before it pages; Home shows a few of each. */
const TABLE_PAGE = 10;

/**
 * The student's Activity home, "Your exams": the exam that comes next or is under way with
 * its clock, the other exams coming up, and what was handed in recently.
 */
export class HomePage extends Disposable implements PageView {
	private readonly next: NextExamBlock;
	private readonly upcoming: PageSection;
	private readonly upcomingTable: PageTable<ExamActivity>;
	private readonly recent: PageSection;
	private readonly recentTable: PageTable<ExamActivity>;
	private readonly reading = this._register(new MutableDisposable());

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly exams: ActivityExams,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.next = this._register(new NextExamBlock(body, format));
		this._register(this.next.onDidRequest((intent) => this.run(intent)));
		this.upcoming = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: f.text('comingUp'),
				plain: true,
				skeleton: { kind: 'rows', count: 2 }
			})
		);
		const labels = this.tableLabels();
		this.upcomingTable = this._register(
			new PageTable<ExamActivity>(this.upcoming.content, {
				label: f.text('comingUp'),
				rowId: (exam) => exam.sittingId,
				pageSize: TABLE_PAGE,
				labels,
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
						width: '210px',
						cell: (exam) => ({
							kind: 'text',
							primary: f.when(exam),
							mono: true,
							quiet: true
						})
					},
					{
						label: f.text('columnStatus'),
						width: '150px',
						cell: (exam) => ({ kind: 'word', ...f.word(exam) })
					}
				],
				actions: {
					menu: pane.menu,
					label: (exam) => f.text('examActions', { title: exam.title }),
					actions: (exam) => [
						{
							label: f.text('open'),
							icon: 'action.continue',
							run: () => this.open(exam)
						}
					]
				}
			})
		);
		this.recent = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: f.text('recently'),
				plain: true,
				action: { label: f.text('allExams'), icon: 'action.continue' },
				skeleton: { kind: 'rows', count: 2 }
			})
		);
		this._register(
			this.recent.onDidRequestAction(() => navigation.selectActivityView('exams'))
		);
		this.recentTable = this._register(
			new PageTable<ExamActivity>(this.recent.content, {
				label: f.text('recently'),
				rowId: (exam) => exam.sittingId,
				pageSize: RECENT_LIMIT,
				labels,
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
						label: f.text('columnHandedIn'),
						width: '210px',
						cell: (exam) => ({
							kind: 'text',
							primary: f.moment(Date.parse(exam.submittedAt!)),
							mono: true,
							quiet: true
						})
					},
					{
						label: f.text('columnStatus'),
						width: '150px',
						cell: (exam) => ({ kind: 'word', ...f.word(exam) })
					},
					{
						label: '',
						width: '120px',
						align: 'end',
						cell: (exam) =>
							exam.actions.includes('view_result')
								? {
										kind: 'button',
										label: f.text('viewResult'),
										run: () =>
											navigation.selectActivityView('exam', exam.sittingId)
									}
								: { kind: 'button' }
					}
				]
			})
		);
		this._register(exams.onDidChange(() => this.render()));
		this.render();
	}

	private tableLabels(): ConstructorParameters<typeof PageTable<ExamActivity>>[1]['labels'] {
		const pager = this.format.page.pagerLabels(this.format.text('comingUp'));
		return {
			previous: pager.previous,
			next: pager.next,
			showing: (first, last, total) => pager.range(first, last, total, false)
		};
	}

	setVisible(visible: boolean): void {
		this.reading.value = visible ? this.exams.use() : undefined;
		this.next.setVisible(visible);
	}

	private render(): void {
		const state = this.exams.state;
		if (state.kind === 'loading') {
			this.next.element.hidden = false;
			this.next.showLoading();
			this.upcoming.setState({ kind: 'loading' }, false);
			this.recent.element.hidden = true;
			return;
		}
		if (state.kind === 'failed') {
			this.next.element.hidden = true;
			this.recent.element.hidden = true;
			this.upcoming.setState(
				{ kind: 'failed', reason: state.reason },
				false,
				state.reason === 'restricted' || state.reason === 'sessionEnded'
					? undefined
					: () => this.exams.retry()
			);
			return;
		}
		const now = this.format.now() + state.skew;
		const next = nextExam(state.items, now);
		const others = comingUp(state.items, next?.exam);
		const recent = recentlyHandedIn(state.items);
		this.next.element.hidden = next === undefined;
		if (next !== undefined) this.next.show(next, state.skew);
		// Work under way fills Home: the rest waits until it is handed in.
		const underWay =
			next !== undefined &&
			['inProgress', 'stopped', 'paused', 'reallowed'].includes(next.state);
		this.upcoming.element.hidden = underWay || (next !== undefined && others.length === 0);
		this.upcoming.setState(
			{ kind: 'ready' },
			next === undefined
				? {
						title: this.format.text('nothingComingUp'),
						text: this.format.text('nothingComingUpDetail'),
						icon: 'activity.exam'
					}
				: false
		);
		this.upcomingTable.element.hidden = others.length === 0;
		this.upcomingTable.setItems(others);
		this.recent.element.hidden = false;
		this.recent.setAction(recent.length > 0);
		this.recent.setState(
			{ kind: 'ready' },
			recent.length === 0 ? this.format.text('nothingHandedIn') : false
		);
		this.recentTable.element.hidden = recent.length === 0;
		this.recentTable.setItems(recent);
	}

	private run(intent: NextExamIntent): void {
		if (intent.kind === 'open') {
			this.open(intent.exam);
			return;
		}
		// Secure entry is not built yet: say so rather than pretend to start.
		this.pane.toast(this.format.text('takingUnavailable'));
	}

	private open(exam: ExamActivity): void {
		this.navigation.selectActivityView('exam', exam.sittingId);
	}
}
