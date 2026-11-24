/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { renderMarkdown } from '../../../../base/browser/markdownRenderer.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { MarkdownString } from '../../../../base/common/htmlContent.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivity,
	type ExamActivityClient,
	type ExamActivityResponse
} from '../../../../platform/examActivity/common/examActivityProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { PageDialog } from '../../../browser/authenticated/pages/pageDialog.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import type { ActivityExams } from '../activityExams.js';
import type { ActivityFormat } from '../activityFormat.js';
import './media/results.css';

const PAGE = 20;

/** Tags a teacher's remarks may use; images and links to elsewhere stay out. */
const REMARK_TAGS = [
	'p',
	'br',
	'strong',
	'em',
	'del',
	'ul',
	'ol',
	'li',
	'blockquote',
	'pre',
	'code',
	'h1',
	'h2',
	'h3',
	'h4',
	'hr',
	'table',
	'thead',
	'tbody',
	'tr',
	'th',
	'td'
];

/** The results teachers released, newest first, each opening its remarks. */
export class ResultsPage extends Disposable implements PageView {
	private readonly section: PageSection;
	private readonly table: PageTable<ExamActivity>;
	private readonly reading = this._register(new MutableDisposable());
	private readonly dialog = this._register(new MutableDisposable<DisposableStore>());

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly exams: ActivityExams,
		private readonly format: ActivityFormat,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext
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
							run: () => this.openResult(exam)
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

	/** The teacher's remarks, read when asked for, in a dialog over the list. */
	private openResult(exam: ExamActivity): void {
		const attemptId = exam.attemptId;
		if (attemptId === null) return;
		const f = this.format;
		const $ = createElementFactory(this.pane.document);
		const store = new DisposableStore();
		const dialog = store.add(
			new PageDialog(this.pane, {
				title: exam.title,
				description: exam.className,
				size: 'medium'
			})
		);
		this.dialog.value = store;
		const status = $('p.prctr-activity-result__status', {
			attrs: { role: 'status' },
			textContent: f.text('loadingResult')
		});
		const remarks = $('div.prctr-activity-result__remarks');
		dialog.body.append($('div.prctr-activity-result', {}, status, remarks));
		const close = store.add(
			new ButtonControl(dialog.actions, { variant: 'secondary', label: f.text('close') })
		);
		const dismiss = (): void => {
			if (this.dialog.value === store) this.dialog.clear();
		};
		store.add(close.onDidRequest(dismiss));
		store.add(dialog.onDidRequestCancel(dismiss));
		void read(this.exams.client, attemptId).then((result) => {
			if (this.dialog.value !== store) return;
			if (result.kind !== 'result' || result.attemptId !== attemptId) {
				status.textContent = this.pane.describeFailure(
					result.kind === 'error' ? result.reason : 'unavailable'
				);
				return;
			}
			status.textContent = f.text('releasedOn', {
				when: f.moment(Date.parse(result.releasedAt))
			});
			if (!result.remarks.trim()) {
				remarks.append($('p', { textContent: f.text('noRemarks') }));
				return;
			}
			const rendered = store.add(
				renderMarkdown(new MarkdownString(result.remarks), {
					sanitizerConfig: {
						allowedTags: { override: REMARK_TAGS },
						remoteImageIsAllowed: () => false
					}
				})
			);
			remarks.append(rendered.element);
		});
		dialog.show(close.element);
	}
}

async function read(client: ExamActivityClient, attemptId: string): Promise<ExamActivityResponse> {
	try {
		return validateExamActivityResponse(await client.request({ kind: 'result', attemptId }));
	} catch {
		return { kind: 'error', reason: 'unavailable' };
	}
}
