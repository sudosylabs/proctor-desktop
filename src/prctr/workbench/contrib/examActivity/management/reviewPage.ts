/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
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
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { submissionsByExam } from '../common/managementModel.js';
import { showExamListState } from '../examListSection.js';
import type { ManagementLists } from '../managementLists.js';

const PAGE = 10;

/** Submissions waiting for a decision, one table per exam, in the server's order. */
export class ReviewPage extends Disposable implements PageView {
	private readonly status: PageSection;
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
		const items = showExamListState(this.status, this.lists.review, {
			icon: 'exams.review',
			title: f.m('nothingToReview'),
			text: f.m('nothingToReviewDetail')
		});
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
