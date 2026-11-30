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
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import type { ActivityExams } from '../activityExams.js';
import type { ActivityFormat } from '../activityFormat.js';

const PAGE = 20;

/** The results teachers released, newest first, each opening its remarks. */
export class ResultsPage extends Disposable implements PageView {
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
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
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
		const pager = f.page.pagerLabels(f.text('resultsTitle'));
		this.table = this._register(
			new PageTable<ExamActivity>(this.section.content, {
				label: f.text('resultsTitle'),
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
						label: f.text('columnHandedIn'),
						width: '170px',
						cell: (exam) => ({
							kind: 'text',
							primary:
								exam.submittedAt === null
									? '—'
									: f.moment(Date.parse(exam.submittedAt)),
							mono: true,
							quiet: true
						})
					},
					{
						label: f.text('columnReleased'),
						width: '170px',
						cell: (exam) => ({
							kind: 'text',
							primary:
								exam.resultReleasedAt === null
									? '—'
									: f.moment(Date.parse(exam.resultReleasedAt)),
							mono: true,
							quiet: true
						})
					},
					{
						label: '',
						width: '96px',
						align: 'end',
						cell: (exam) => ({
							kind: 'button',
							label: f.text('view'),
							run: () => navigation.selectActivityView('exam', exam.sittingId)
						})
					}
				]
			})
		);
		this._register(exams.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.reading.value = visible ? this.exams.use() : undefined;
	}

	private render(): void {
		const state = this.exams.state;
		if (state.kind === 'loading') {
			this.section.setState({ kind: 'loading' }, false);
			return;
		}
		if (state.kind === 'failed') {
			this.section.setState(
				{ kind: 'failed', reason: state.reason },
				false,
				state.reason === 'restricted' || state.reason === 'sessionEnded'
					? undefined
					: () => this.exams.retry()
			);
			return;
		}
		const released = (exam: ExamActivity): number => Date.parse(exam.resultReleasedAt!);
		const results = state.items
			.filter(
				(exam) => exam.actions.includes('view_result') && exam.resultReleasedAt !== null
			)
			.sort((a, b) => released(b) - released(a));
		this.section.setState(
			{ kind: 'ready' },
			results.length === 0
				? {
						icon: 'activity.results',
						title: this.format.text('noResults'),
						text: this.format.text('noResultsDetail')
					}
				: false
		);
		this.table.element.hidden = results.length === 0;
		this.table.setItems(results);
	}
}
