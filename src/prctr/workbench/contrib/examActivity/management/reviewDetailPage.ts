/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { BannerControl } from '../../../../base/browser/ui/banner/bannerControl.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import type { ExamActivityResponse } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamChangeIntent,
	SubmissionReviewDetail
} from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import { PageConfirmation } from '../../../browser/authenticated/pages/pageConfirmation.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import { PageFormDialog } from '../../../browser/authenticated/pages/pageFormDialog.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { ExamChanges, examChangeWording } from '../examChanges.js';
import { ExamRecord } from '../examRecord.js';
import type { ManagementLists } from '../managementLists.js';
import { createRowMenuButton } from '../../../browser/authenticated/pages/rowMenuButton.js';
import {
	openExport,
	openWaiver,
	renderAssistant,
	renderLateRecords,
	renderPreviews,
	type ReviewUse
} from './reviewRecords.js';

type Detail = SubmissionReviewDetail;
type Flag = Detail['flags'][number];
type Outcome = NonNullable<Flag['decision']>['outcome'];

const PAGE = 25;

// Its sections share the exam page's panel rhythm, whose stylesheet the exam page owns.

/**
 * One submission's review, opened from To review: every flag with its decision, the gaps in
 * the record, the sealed work, and the private notes and remarks for the candidate; then
 * Finalize once every flag is decided, and Release to show the remarks.
 */
export class ReviewDetailPage extends Disposable implements PageView {
	private readonly record: ExamRecord<Detail>;
	private readonly changes: ExamChanges;
	private readonly banner: BannerControl;
	private readonly primary: ButtonControl;
	private readonly panel: HTMLElement;
	private readonly content = this._register(new DisposableStore());
	private readonly reading = this._register(new MutableDisposable());
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	/** How the candidate used the assistant and previews, the late records and any waiver. */
	private readonly use = this._register(new MutableDisposable<ExamRecord<ReviewUse>>());
	private readonly useListener = this._register(new MutableDisposable());
	private readonly useReading = this._register(new MutableDisposable());
	private readonly menuStore = this._register(new DisposableStore());
	private readonly menuHost: HTMLElement;
	private visible = false;
	private shown = '';

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		private readonly submissionId: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.record = this._register(
			new ExamRecord<Detail>(
				lists.review.client,
				{ kind: 'review', submissionId: submissionId ?? '' },
				(response) => (response.kind === 'review' ? response : undefined)
			)
		);
		this.changes = this._register(
			instantiationService.createInstance(ExamChanges, lists.review.client)
		);
		this.primary = this._register(
			new ButtonControl(headerActions, {
				variant: 'primary',
				label: format.m('finalize'),
				icon: proctorIconFactory('action.confirm', 16)
			})
		);
		this.primary.element.hidden = true;
		this._register(this.primary.onDidRequest(() => this.finishStep()));
		this.menuHost = createElementFactory(body.ownerDocument)(
			'span.prctr-management-clock__menu'
		);
		headerActions.append(this.menuHost);
		this.banner = this._register(new BannerControl(body));
		this.panel = createElementFactory(body.ownerDocument)('div.prctr-management-exam');
		body.append(this.panel);
		this._register(this.record.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.reading.value =
			visible && this.submissionId !== undefined ? this.record.use() : undefined;
		this.useReading.value = visible ? this.use.value?.use() : undefined;
	}

	/** Starts reading the review's records once the review names its exam and sitting. */
	private ensureUse(detail: Detail): ExamRecord<ReviewUse> {
		const current = this.use.value;
		if (current !== undefined) return current;
		const record = new ExamRecord<ReviewUse>(
			this.lists.review.client,
			{
				kind: 'reviewUse',
				examId: detail.examId,
				sittingId: detail.sittingId,
				submissionId: detail.submissionId
			},
			(response) => (response.kind === 'reviewUse' ? response : undefined)
		);
		this.use.value = record;
		this.useListener.value = record.onDidChange(() => this.render());
		if (this.visible) this.useReading.value = record.use();
		return record;
	}

	/** The candidate as the To review list names them; the review itself names no one. */
	private candidate(): { readonly name: string; readonly username: string | null } | undefined {
		const state = this.lists.review.state;
		return state.kind === 'ready'
			? state.items.find((item) => item.id === this.submissionId)?.candidate
			: undefined;
	}

	private render(): void {
		const f = this.format;
		const state = this.record.state;
		const key = JSON.stringify([state, this.use.value?.state]);
		if (key === this.shown) return;
		this.shown = key;
		this.content.clear();
		this.panel.replaceChildren();
		const candidate = this.candidate();
		const trail = [
			{
				label: f.m('reviewTitle'),
				open: () => this.navigation.selectManagementView('review')
			}
		];
		if (state.kind !== 'ready') {
			this.primary.element.hidden = true;
			this.menuStore.clear();
			this.menuHost.replaceChildren();
			this.banner.hide();
			this.pane.setHeading({
				title: candidate?.name ?? f.m('reviewHeading'),
				description: '',
				trail
			});
			const section = this.section('');
			if (state.kind === 'loading') section.setState({ kind: 'loading' }, false);
			else
				section.setState(
					{ kind: 'failed', reason: state.reason },
					false,
					state.reason === 'restricted' || state.reason === 'sessionEnded'
						? undefined
						: () => this.record.retry()
				);
			return;
		}
		const detail = state.value;
		const useState = this.ensureUse(detail).state;
		const use = useState.kind === 'ready' ? useState.value : undefined;
		const review = detail.review;
		const released = review?.release === 'released';
		const final = review?.state === 'finalized';
		const undecided = detail.flags.filter((flag) => flag.decision === null).length;
		this.pane.setHeading({
			title: candidate?.name ?? f.m('reviewHeading'),
			description: '',
			trail,
			status: released
				? { text: f.m('released'), tone: 'neutral' }
				: final
					? { text: f.m('finalized'), tone: 'neutral' }
					: { text: f.m('notFinalized'), tone: 'attention' },
			record: [
				...(candidate?.username ? [{ text: candidate.username, mono: true as const }] : []),
				...(detail.submittedAt === null
					? []
					: [f.m('submittedAt', { time: f.moment(Date.parse(detail.submittedAt)) })]),
				...(detail.receiptCode === null
					? []
					: [{ text: detail.receiptCode, mono: true as const }])
			]
		});
		this.primary.element.hidden = released;
		this.primary.setState({
			label: f.m(final ? 'releaseResult' : 'finalize'),
			icon: proctorIconFactory(final ? 'action.sendEmail' : 'action.confirm', 16)
		});
		if (released && review?.releasedAt)
			this.banner.show({
				tone: 'neutral',
				icon: proctorIconFactory('action.sendEmail', 16),
				text: f.m('releasedBanner', { when: f.moment(Date.parse(review.releasedAt)) })
			});
		else if (use?.waiver?.current && !use.waiver.current.invalidated)
			this.banner.show({
				tone: 'neutral',
				icon: proctorIconFactory('status.success', 16),
				text: f.m('waivedBanner', {
					when: f.moment(Date.parse(use.waiver.current.recordedAt))
				})
			});
		else if (use?.waiver?.current?.invalidated)
			this.banner.show({
				tone: 'warning',
				icon: proctorIconFactory('status.warning', 16),
				text: f.m('waiverUndone')
			});
		else if (!final && undecided > 0)
			this.banner.show({
				tone: 'warning',
				icon: proctorIconFactory('status.warning', 16),
				text:
					undecided === 1
						? f.m('undecidedBannerOne')
						: f.m('undecidedBanner', { count: f.page.count(undecided) })
			});
		else this.banner.hide();
		this.renderFlags(detail, final);
		this.renderGaps(detail);
		this.renderWork(detail);
		this.renderUse(detail, use);
		this.renderNotes(detail, final, candidate?.name);
		this.renderMenu(detail, use, final, undecided);
	}

	private renderUse(detail: Detail, use: ReviewUse | undefined): void {
		if (use === undefined) return;
		const f = this.format;
		const assistant = this.section(f.m('assistantSection'), f.m('assistantSectionDescription'));
		renderAssistant(assistant, f, use, () =>
			this.navigation.selectManagementView('transcript', detail.submissionId)
		);
		if (use.previews !== null && use.previews.length > 0)
			renderPreviews(
				this.section(f.m('previewsSection'), f.m('previewsDescription')),
				this.content,
				f,
				use.previews
			);
		if (use.lateRecords !== null && use.lateRecords.length > 0)
			renderLateRecords(
				this.section(f.m('lateSection'), f.m('lateDescription')),
				f,
				use.lateRecords
			);
	}

	/** The review's ⋯: export the submission, and mark the review as not needed. */
	private renderMenu(
		detail: Detail,
		use: ReviewUse | undefined,
		final: boolean,
		undecided: number
	): void {
		const f = this.format;
		this.menuStore.clear();
		this.menuHost.replaceChildren();
		const candidate = this.candidate();
		this.menuHost.append(
			createRowMenuButton(this.menuStore, this.pane.menu, this.pane.document, {
				label: f.m('reviewMore'),
				className: 'prctr-management-clock__more',
				actions: [
					{
						label: f.m('exportSubmission'),
						icon: 'action.download',
						run: () => {
							this.dialog.value = openExport(
								this.instantiationService,
								this.changes,
								this.lists.review.client,
								this.pane,
								f,
								detail,
								candidate,
								() => !this._store.isDisposed
							);
						}
					},
					// Only someone who may decide a waiver sees it, before the review is final.
					...(use?.waiver === null || use === undefined || final
						? []
						: [
								{
									label: f.m('waiveReview'),
									icon: 'status.success' as const,
									run: () => {
										if (undecided > 0) {
											this.pane.toast(f.m('waiveUndecided'));
											return;
										}
										this.dialog.value = openWaiver(
											this.instantiationService,
											this.changes,
											f,
											detail,
											use,
											candidate?.name,
											(result) => {
												this.use.value?.retry();
												this.completed(result, f.m('waivedToast'));
											}
										);
									}
								}
							])
				]
			})
		);
	}

	private section(title: string, description?: string): PageSection {
		return this.content.add(
			this.instantiationService.createInstance(PageSection, this.panel, {
				title,
				plain: true,
				...(description === undefined ? {} : { description })
			})
		);
	}

	private outcomeText(outcome: Outcome): string {
		return this.format.m(outcome);
	}

	private renderFlags(detail: Detail, final: boolean): void {
		const f = this.format;
		const section = this.section(f.m('flags'), f.m('flagsDescription'));
		section.setState({ kind: 'ready' }, detail.flags.length === 0 ? f.m('noFlags') : false);
		if (detail.flags.length === 0) return;
		const pager = f.page.pagerLabels(f.m('flags'));
		const table = this.content.add(
			new PageTable<Flag>(section.content, {
				label: f.m('flags'),
				rowId: (flag) => flag.id,
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.m('columnFlagged'),
						cell: (flag) => ({
							kind: 'text',
							primary: flag.summary,
							secondary: `${flag.source} · ${f.moment(Date.parse(flag.at))}`,
							strong: true,
							wrap: true
						})
					},
					{
						label: f.m('columnEvidence'),
						width: '96px',
						align: 'end',
						cell: (flag) => ({
							kind: 'text',
							primary: f.page.count(flag.evidence),
							mono: true
						})
					},
					{
						label: f.m('columnDecision'),
						width: '130px',
						cell: (flag) =>
							flag.decision === null
								? { kind: 'word', text: f.m('undecided'), tone: 'attention' }
								: {
										kind: 'word',
										text: this.outcomeText(flag.decision.outcome),
										tone: 'neutral'
									}
					},
					{
						label: '',
						width: '96px',
						align: 'end',
						cell: (flag) =>
							final
								? { kind: 'button' }
								: {
										kind: 'button',
										label: f.m(flag.decision === null ? 'decide' : 'change'),
										run: () => this.decide(detail, flag)
									}
					}
				]
			})
		);
		table.setItems(detail.flags);
	}

	private renderGaps(detail: Detail): void {
		if (detail.gaps === 0) return;
		const f = this.format;
		const section = this.section(f.m('gaps'), f.m('gapsDescription'));
		section.setState({ kind: 'ready' }, false);
		section.setRows([
			{
				id: 'gaps',
				glyph: 'status.warning',
				glyphTone: 'attention',
				title:
					detail.gaps === 1
						? f.m('gapCountOne')
						: f.m('gapCount', { count: f.page.count(detail.gaps) }),
				detail: f.m('gapDetail')
			}
		]);
	}

	private renderWork(detail: Detail): void {
		if (detail.files === null) return;
		const f = this.format;
		const section = this.section(f.m('work'));
		section.setState({ kind: 'ready' }, false);
		section.setRows([
			{
				id: 'work',
				glyph: 'admin.structure',
				title: f.m('workSummary', {
					count: f.page.count(detail.files.count),
					size: new Intl.NumberFormat(undefined, {
						style: 'unit',
						unit: detail.files.bytes >= 1_000_000 ? 'megabyte' : 'kilobyte',
						unitDisplay: 'short',
						maximumFractionDigits: 1
					}).format(
						detail.files.bytes / (detail.files.bytes >= 1_000_000 ? 1_000_000 : 1_000)
					)
				}),
				...(detail.receiptCode === null
					? {}
					: { detail: f.m('workDetail', { receipt: detail.receiptCode }) }),
				button: {
					label: f.m('openWork'),
					icon: 'action.continue',
					run: () => this.pane.toast(f.m('notYet'))
				}
			}
		]);
	}

	private renderNotes(detail: Detail, final: boolean, name: string | undefined): void {
		const f = this.format;
		const review = detail.review;
		const remarksLabel =
			name === undefined ? f.m('remarksForCandidate') : f.m('remarksFor', { name });
		const section = this.section(f.m('notes'));
		section.setState({ kind: 'ready' }, false);
		const $ = createElementFactory(this.panel.ownerDocument);
		if (final) {
			const host = $('div.prctr-management-exam__details');
			section.content.append(host);
			renderDetails(host, [
				{
					label: f.m('privateNotes'),
					value: review?.notes || f.m('noNotes'),
					empty: !review?.notes
				},
				{
					label: remarksLabel,
					value: review?.remarks || f.m('noNotes'),
					empty: !review?.remarks
				}
			]);
			return;
		}
		const save = this.content.add(
			new ButtonControl(section.content, {
				variant: 'secondary',
				label: f.m('saveNotes'),
				icon: proctorIconFactory('action.edit', 14)
			})
		);
		this.content.add(
			save.onDidRequest(() => {
				this.dialog.value = this.instantiationService.createInstance(
					PageFormDialog<ExamChangeIntent, ExamActivityResponse>,
					{
						title: f.m('notes'),
						confirmLabel: f.m('saveNotes'),
						confirmIcon: 'action.confirm',
						fields: [
							{
								kind: 'longText',
								id: 'notes',
								label: f.m('privateNotes'),
								hint: f.m('privateNotesHint'),
								value: review?.notes ?? ''
							},
							{
								kind: 'longText',
								id: 'remarks',
								label: remarksLabel,
								hint: f.m('remarksHint'),
								value: review?.remarks ?? ''
							}
						],
						submit: (values) => ({
							kind: 'reviewChange',
							submissionId: detail.submissionId,
							...(review === null ? {} : { reviewId: review.id }),
							expectedReviewRevision: review?.revision ?? 0,
							action: 'notes',
							notes: String(values.notes ?? ''),
							remarks: String(values.remarks ?? '')
						}),
						summary: () => [f.m('notes')],
						onDidComplete: (result) => this.completed(result, f.m('notesSaved'))
					},
					this.changes
				);
			})
		);
		const host = $('div.prctr-management-exam__details');
		section.content.prepend(host);
		renderDetails(host, [
			{
				label: f.m('privateNotes'),
				value: review?.notes || f.m('noNotes'),
				empty: !review?.notes
			},
			{
				label: remarksLabel,
				value: review?.remarks || f.m('noNotes'),
				empty: !review?.remarks
			}
		]);
	}

	private decide(detail: Detail, flag: Flag): void {
		const f = this.format;
		const review = detail.review;
		const outcomes: Outcome[] = ['confirmed', 'dismissed', 'inconclusive'];
		this.dialog.value = this.instantiationService.createInstance(
			PageFormDialog<ExamChangeIntent, ExamActivityResponse>,
			{
				title: f.m('decideTitle'),
				description: flag.summary,
				confirmLabel: f.m('saveDecision'),
				confirmIcon: 'action.confirm',
				size: 'small',
				fields: [
					{
						kind: 'select',
						id: 'outcome',
						label: f.m('outcome'),
						value: flag.decision?.outcome ?? 'dismissed',
						choices: outcomes.map((value) => ({
							value,
							label: this.outcomeText(value)
						}))
					},
					{
						kind: 'longText',
						id: 'rationale',
						label: f.m('rationale'),
						hint: f.m('rationaleHint'),
						value: flag.decision?.rationale ?? '',
						required: true
					}
				],
				submit: (values) => {
					const rationale = values.rationale as string | undefined;
					if (rationale === undefined)
						return { field: 'rationale', error: f.m('reasonRequired') };
					return {
						kind: 'reviewChange',
						submissionId: detail.submissionId,
						...(review === null ? {} : { reviewId: review.id }),
						expectedReviewRevision: review?.revision ?? 0,
						action: 'decide',
						flagId: flag.id,
						expectedRevision: flag.decision?.revision ?? 0,
						outcome: values.outcome as Outcome,
						rationale
					};
				},
				summary: () => [flag.summary],
				onDidComplete: (result) => this.completed(result, f.m('decisionSaved'))
			},
			this.changes
		);
	}

	/** Finalize a draft once every flag is decided; release a finalized one. */
	private finishStep(): void {
		const state = this.record.state;
		if (state.kind !== 'ready') return;
		const f = this.format;
		const detail = state.value;
		const review = detail.review;
		const final = review?.state === 'finalized';
		const undecided = detail.flags.some((flag) => flag.decision === null);
		if (!final && (undecided || review === null)) {
			this.pane.toast(
				undecided
					? f.m('undecidedBanner', {
							count: f.page.count(
								detail.flags.filter((flag) => !flag.decision).length
							)
						})
					: f.m('reviewFirst')
			);
			return;
		}
		if (review === null) return;
		const action = final ? 'release' : 'finalize';
		this.dialog.value = this.instantiationService.createInstance(
			PageConfirmation<ExamActivityResponse>,
			{
				title: f.m(final ? 'releaseTitle' : 'finalizeTitle'),
				message: f.m(final ? 'releaseDescription' : 'finalizeDescription'),
				confirmLabel: f.m(final ? 'releaseResult' : 'finalize'),
				confirmIcon: final ? 'action.sendEmail' : 'action.confirm',
				destructive: false,
				run: () =>
					this.changes.send(
						{
							kind: 'reviewChange',
							submissionId: detail.submissionId,
							reviewId: review.id,
							expectedReviewRevision: review.revision,
							action
						},
						[f.m(final ? 'releaseTitle' : 'finalizeTitle')]
					),
				onDidComplete: (result) =>
					this.completed(result, f.m(final ? 'releasedToast' : 'finalizedToast')),
				wording: examChangeWording(this.pane)
			},
			() => this.dialog.clear()
		);
	}

	/** Says how a change went, and reads the review again either way. */
	private completed(result: ExamActivityResponse, done: string): void {
		this.dialog.clear();
		this.pane.toast(result.kind === 'error' ? this.pane.describeFailure(result.reason) : done);
		this.record.retry();
		this.lists.review.retry();
	}
}
