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
import type { SubmissionToReview } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import type { SelectControl } from '../../../../base/browser/ui/select/selectControl.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { submissionsByExam } from '../common/managementModel.js';
import { showExamListState } from '../examListSection.js';
import type { ManagementLists } from '../managementLists.js';

const PAGE = 10;
const ANY = 'any';
type FlagFilter = 'with' | 'without' | typeof ANY;

/** Submissions waiting for a decision, one table per exam, in the server's order. */
export class ReviewPage extends Disposable implements PageView {
	private readonly status: PageSection;
	private readonly filters: PageFilters;
	private readonly examSelect: SelectControl<string>;
	/** Narrowing over what was read: the server's list has no search or exam filter. */
	private find = '';
	private exam = ANY;
	private flags: FlagFilter = ANY;
	private readonly groups = this._register(new DisposableStore());
	private readonly reading = this._register(new MutableDisposable());
	private shown = '';

	constructor(
		private readonly body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		_subject: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.filters = this._register(new PageFilters(body));
		this.filters.addSearch(f.m('findCandidate'), (text) => {
			this.find = (text ?? '').trim().toLocaleLowerCase();
			this.render();
		});
		this.examSelect = this.filters.addSelect<string>(
			f.m('filterExam'),
			'area.exams',
			[{ value: ANY, label: f.m('sittingsAny') }],
			ANY,
			(value) => {
				this.exam = value;
				this.render();
			}
		);
		this.filters.addSelect<FlagFilter>(
			f.m('filterFlags'),
			'status.attention',
			[
				{ value: ANY, label: f.m('sittingsAny') },
				{ value: 'with', label: f.m('flagsWith') },
				{ value: 'without', label: f.m('flagsWithout') }
			],
			ANY,
			(value) => {
				this.flags = value;
				this.render();
			}
		);
		this.status = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 3 }
			})
		);
		this._register(lists.review.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.reading.value = visible ? this.lists.review.use() : undefined;
	}

	private render(): void {
		const f = this.format;
		const all = showExamListState(this.status, this.lists.review, {
			title: f.m('nothingToReview'),
			text: f.m('nothingToReviewDetail')
		});
		// The Exam filter offers the exams waiting, by title.
		const exams = [...new Map((all ?? []).map((s) => [s.examId, s.examTitle])).entries()];
		// An exam that has left the list no longer narrows it.
		if (all !== undefined && !exams.some(([id]) => id === this.exam)) this.exam = ANY;
		const filtered = this.find !== '' || this.exam !== ANY || this.flags !== ANY;
		this.examSelect.setChoices(
			[
				{ value: ANY, label: f.m('sittingsAny') },
				...exams.map(([id, title]) => ({ value: id, label: title }))
			],
			this.exam
		);
		this.filters.element.hidden = !filtered && (all === undefined || all.length === 0);
		const items = all?.filter(
			(s) =>
				(this.exam === ANY || s.examId === this.exam) &&
				(this.flags === ANY || (this.flags === 'with') === s.flagCount > 0) &&
				(this.find === '' ||
					s.candidate.name.toLocaleLowerCase().includes(this.find) ||
					(s.candidate.username ?? '').toLocaleLowerCase().includes(this.find))
		);
		if (all !== undefined && all.length > 0 && items !== undefined && items.length === 0)
			this.status.setState(
				{ kind: 'ready' },
				{
					title: f.m('noSubmissionsMatch'),
					text: f.m('noSubmissionsMatchDetail'),
					secondary: {
						label: f.m('clearFilters'),
						icon: 'action.close',
						run: () => this.filters.clear()
					}
				}
			);
		this.status.element.hidden = items !== undefined && items.length > 0;
		const key = JSON.stringify(items ?? []);
		if (key === this.shown) return;
		this.shown = key;
		this.groups.clear();
		const pager = f.page.pagerLabels(f.m('reviewTitle'));
		for (const group of submissionsByExam(items ?? [])) {
			const section = this.groups.add(
				this.instantiationService.createInstance(PageSection, this.body, {
					title: group.examTitle,
					plain: true
				})
			);
			const table = this.groups.add(
				new PageTable<SubmissionToReview>(section.content, {
					label: group.examTitle,
					rowId: (submission) => submission.id,
					open: (submission) =>
						this.navigation.selectManagementView('submission', submission.id),
					pageSize: PAGE,
					labels: {
						previous: pager.previous,
						next: pager.next,
						showing: (first, last, total) => pager.range(first, last, total, false)
					},
					columns: [
						{
							label: f.m('columnCandidate'),
							cell: (submission) => ({
								kind: 'text',
								primary: submission.candidate.name,
								secondary: submission.candidate.username ?? '',
								strong: true
							})
						},
						{
							label: f.m('columnFlags'),
							width: '72px',
							align: 'end',
							cell: (submission) => ({
								kind: 'text',
								primary: f.page.count(submission.flagCount),
								mono: true
							})
						},
						{
							label: f.m('columnReview'),
							width: '120px',
							cell: (submission) =>
								submission.review === 'draft'
									? { kind: 'word', text: f.m('reviewDraft'), tone: 'neutral' }
									: {
											kind: 'word',
											text: f.m('reviewNotStarted'),
											tone: 'attention'
										}
						},
						{
							label: '',
							width: '96px',
							align: 'end',
							cell: (submission) => ({
								kind: 'button',
								label: f.m('review'),
								run: () =>
									this.navigation.selectManagementView(
										'submission',
										submission.id
									)
							})
						}
					]
				})
			);
			section.setState({ kind: 'ready' }, false);
			table.setItems(group.items);
			this.groups.add({ dispose: () => section.element.remove() });
		}
	}
}
