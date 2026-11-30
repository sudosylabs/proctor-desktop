/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { DisposableStore, IDisposable } from '../../../../base/common/lifecycle.js';
import { onUnexpectedError } from '../../../../base/common/errors.js';
import type {
	ExamActivityClient,
	ExamActivityResponse
} from '../../../../platform/examActivity/common/examActivityProtocol.js';
import { validateExamActivityResponse } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type { SubmissionReviewDetail } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import {
	WAIVER_REASON_MAX,
	type ExportCategory,
	type ExamRecordsChangeIntent,
	type ExamRecordsResponse,
	type LateRecord,
	type WaiverReason
} from '../../../../platform/examActivity/common/examRecordsProtocol.js';
import type { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { PageFormDialog } from '../../../browser/authenticated/pages/pageFormDialog.js';
import type { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import type { ActivityFormat } from '../activityFormat.js';
import type { ExamChanges } from '../examChanges.js';
import type { ManagementMessage } from '../managementMessages.js';

export type ReviewUse = Extract<ExamRecordsResponse, { kind: 'reviewUse' }>;
type Preview = NonNullable<ReviewUse['previews']>[number];

const waiverReasonNames: Readonly<Record<WaiverReason, ManagementMessage>> = {
	review_not_required: 'reasonNotRequired',
	institution_request: 'reasonInstitution',
	integrity_review: 'reasonIntegrity',
	records_review: 'reasonRecords',
	case_closed: 'reasonCaseClosed',
	mistake: 'reasonMistake',
	other: 'reasonOther'
};

/** A size as "1.4 MB" or "18 KB", in decimal units as storage reads. */
export function sizeText(bytes: number): string {
	const unit = bytes >= 1_000_000 ? 'megabyte' : 'kilobyte';
	return new Intl.NumberFormat(undefined, {
		style: 'unit',
		unit,
		unitDisplay: 'short',
		maximumFractionDigits: 1
	}).format(bytes / (unit === 'megabyte' ? 1_000_000 : 1_000));
}

/** How the candidate used the assistant, with a way to the transcript. */
export function renderAssistant(
	section: PageSection,
	format: ActivityFormat,
	use: ReviewUse,
	openTranscript: () => void
): void {
	const f = format;
	const a = use.assistant;
	section.setState({ kind: 'ready' }, false);
	if (a === null || a.messages + a.replies === 0) {
		section.setRows([
			{ id: 'assistant', glyph: 'admin.assistant', title: f.m('assistantNotUsed') }
		]);
		return;
	}
	const asked =
		a.messages === 1
			? f.m('assistantAskedOne', { replies: f.page.count(a.replies) })
			: f.m('assistantAsked', {
					messages: f.page.count(a.messages),
					replies: f.page.count(a.replies)
				});
	const commands =
		a.commands === 0
			? f.m('assistantNoCommands')
			: f.m(a.commands === 1 ? 'assistantCommandsRunOne' : 'assistantCommandsRun', {
					count: f.page.count(a.commands),
					approved: f.page.count(a.approved)
				});
	const edits =
		a.editsProposed === 0
			? []
			: [
					f.m('assistantEdits', {
						proposed: f.page.count(a.editsProposed),
						applied: f.page.count(a.editsApplied)
					})
				];
	section.setRows([
		{
			id: 'assistant',
			glyph: 'admin.assistant',
			title: asked,
			detail: [
				commands,
				...edits,
				f.m('transcriptTokens', { count: f.page.count(a.tokens) })
			].join(' · '),
			button: { label: f.m('openTranscript'), icon: 'action.continue', run: openTranscript }
		}
	]);
}

/** Each port the candidate previewed, with its connections and data; never what it showed. */
export function renderPreviews(
	section: PageSection,
	store: DisposableStore,
	format: ActivityFormat,
	previews: readonly Preview[]
): void {
	const f = format;
	section.setState({ kind: 'ready' }, false);
	const time = (iso: string) => f.page.time(Date.parse(iso));
	const table = store.add(
		new PageTable<Preview>(section.content, {
			label: f.m('previewsSection'),
			rowId: (preview) => String(preview.port),
			pageSize: 20,
			labels: (() => {
				const pager = f.page.pagerLabels(f.m('previewsSection'));
				return {
					previous: pager.previous,
					next: pager.next,
					showing: (first: number, last: number, total: number) =>
						pager.range(first, last, total, false)
				};
			})(),
			columns: [
				{
					label: f.m('columnPort'),
					width: '90px',
					cell: (preview) => ({ kind: 'text', primary: String(preview.port), mono: true })
				},
				{
					label: f.m('columnConnections'),
					width: '120px',
					align: 'end',
					cell: (preview) => ({
						kind: 'text',
						primary: f.page.count(preview.connections),
						mono: true
					})
				},
				{
					label: f.m('columnData'),
					width: '120px',
					align: 'end',
					cell: (preview) => ({
						kind: 'text',
						primary: sizeText(preview.bytes),
						mono: true
					})
				},
				{
					label: f.m('columnUsed'),
					cell: (preview) => ({
						kind: 'text',
						primary: f.m('timeRange', {
							from: time(preview.firstUsedAt),
							until: time(preview.lastUsedAt)
						}),
						mono: true
					})
				}
			]
		})
	);
	table.setItems(previews);
}

/** Records that arrived after collection ended, or never arrived. */
export function renderLateRecords(
	section: PageSection,
	format: ActivityFormat,
	records: readonly LateRecord[]
): void {
	const f = format;
	section.setState({ kind: 'ready' }, false);
	const counted = (one: ManagementMessage, many: ManagementMessage, count: number) =>
		count === 1 ? f.m(one) : f.m(many, { count: f.page.count(count) });
	section.setRows(
		records.map((record) => {
			const arrived = f.m('lateArrived', {
				time: f.page.time(Date.parse(record.receivedAt))
			});
			switch (record.kind) {
				case 'late_focus_loss':
					return {
						id: record.id,
						glyph: 'status.time' as const,
						title: f.m('lateFocusLoss'),
						detail: [
							arrived,
							...(record.missing > 0
								? [counted('lateEarlierOne', 'lateEarlier', record.missing)]
								: [])
						].join(' · ')
					};
				case 'correction_acknowledgement_missing':
					return {
						id: record.id,
						glyph: 'status.attention' as const,
						glyphTone: 'attention' as const,
						title: f.m('lateCorrection'),
						detail: arrived
					};
				default:
					return {
						id: record.id,
						glyph: 'status.attention' as const,
						glyphTone: 'attention' as const,
						title: f.m(
							record.kind === 'focus_loss_gap' ? 'lateFocusGap' : 'lateBrowserGap'
						),
						detail: counted('lateMissingOne', 'lateMissing', record.missing)
					};
			}
		})
	);
}

/**
 * Mark as not needed: the reason, the private words only managers read, and the inventory the
 * person looked at, which a late record arriving afterwards undoes.
 */
export function openWaiver(
	instantiationService: IInstantiationService,
	changes: ExamChanges,
	format: ActivityFormat,
	detail: SubmissionReviewDetail,
	use: ReviewUse,
	candidate: string | undefined,
	onDidComplete: (result: ExamActivityResponse) => void
): IDisposable {
	const f = format;
	const late = use.lateRecords?.length ?? 0;
	return instantiationService.createInstance(
		PageFormDialog<ExamRecordsChangeIntent, ExamActivityResponse>,
		{
			title: f.m('waiveTitle'),
			description:
				candidate === undefined
					? f.m('waiveBodyGeneric')
					: f.m('waiveBody', { name: candidate }),
			confirmLabel: f.m('waiveConfirm'),
			confirmIcon: 'action.confirm',
			footnote: () => f.m('waiveFootnote'),
			fields: [
				{
					kind: 'select',
					id: 'reason',
					label: f.m('waiveReason'),
					hint: f.m('waiveReasonHint'),
					icon: 'exams.review',
					value: 'review_not_required',
					choices: (Object.keys(waiverReasonNames) as WaiverReason[]).map((reason) => ({
						value: reason,
						label: f.m(waiverReasonNames[reason])
					}))
				},
				{
					kind: 'longText',
					id: 'privateReason',
					label: f.m('waivePrivate'),
					hint: f.m('waivePrivateHint'),
					required: true,
					rows: 3
				},
				{
					kind: 'details',
					id: 'inventory',
					rows: [
						{
							label: f.m('waiveFlags'),
							value:
								detail.flags.length === 0
									? f.m('waiveFlagsNone')
									: f.m('waiveFlagsAll', {
											count: f.page.count(detail.flags.length)
										})
						},
						{
							label: f.m('waiveLate'),
							value:
								late === 0
									? f.m('waiveFlagsNone')
									: f.m('waiveLateValue', { count: f.page.count(late) })
						}
					]
				}
			],
			submit: (values) => {
				const privateReason = String(values.privateReason ?? '').slice(
					0,
					WAIVER_REASON_MAX
				);
				if (privateReason === '')
					return { field: 'privateReason', error: f.m('reasonRequired') };
				return {
					kind: 'waiveReview',
					examId: detail.examId,
					sittingId: detail.sittingId,
					submissionId: detail.submissionId,
					expectedRevision: use.waiver?.current?.revision ?? 0,
					expectedReviewRevision: detail.review?.revision ?? 0,
					expectedDeliveryInventoryRevision: detail.deliveryRevision,
					expectedLateRecords: late,
					reason: values.reason as WaiverReason,
					privateReason
				};
			},
			summary: () => [f.m('waiveTitle')],
			onDidComplete
		},
		changes
	);
}

/** How long Proctor follows an export being prepared before it stops asking. */
const EXPORT_FOLLOW_MS = 10 * 60_000;
const EXPORT_POLL_MS = 2_000;

/**
 * Export this submission: what to include, then Proctor prepares the ZIP while the person keeps
 * working and says when it is ready, with Download.
 */
export function openExport(
	instantiationService: IInstantiationService,
	changes: ExamChanges,
	client: ExamActivityClient,
	pane: IPagePaneContext,
	format: ActivityFormat,
	detail: SubmissionReviewDetail,
	candidate: { readonly name: string; readonly username: string | null } | undefined,
	alive: () => boolean
): IDisposable {
	const f = format;
	const scope = {
		examId: detail.examId,
		sittingId: detail.sittingId,
		submissionId: detail.submissionId
	};
	const fileName = candidate?.username ?? candidate?.name ?? detail.submissionId;
	const request = async (intent: Parameters<ExamActivityClient['request']>[0]) => {
		try {
			return validateExamActivityResponse(await client.request(intent));
		} catch {
			return { kind: 'error', reason: 'unavailable' } as const;
		}
	};
	const save = async (exportId: string): Promise<void> => {
		const result = await request({
			kind: 'saveSubmissionExport',
			...scope,
			exportId,
			fileName
		});
		if (result.kind === 'saved')
			pane.toast(f.m('exportSaved', { file: result.fileName, folder: result.folder }));
		else if (result.kind === 'error' && result.reason !== 'cancelled')
			pane.toast(f.m('exportDownload'), {
				body: pane.describeFailure(result.reason),
				retry: () => void save(exportId)
			});
	};
	const follow = async (exportId: string): Promise<void> => {
		const until = Date.now() + EXPORT_FOLLOW_MS;
		while (Date.now() < until && alive()) {
			const state = await request({ kind: 'submissionExport', ...scope, exportId });
			if (state.kind === 'submissionExport' && state.state === 'ready') {
				pane.notify({
					tone: 'success',
					icon: 'action.download',
					title: f.m('exportReady'),
					body: f.m('exportReadyBody', {
						size: sizeText(state.sizeBytes ?? 0),
						date: f.page.date(Date.parse(state.expiresAt))
					}),
					action: {
						label: f.m('exportDownload'),
						icon: 'action.download',
						run: () => void save(exportId)
					}
				});
				return;
			}
			if (state.kind === 'submissionExport' && state.state !== 'queued') {
				pane.toast(f.m(state.state === 'expired' ? 'exportExpired' : 'exportFailed'));
				return;
			}
			await new Promise((resolve) => setTimeout(resolve, EXPORT_POLL_MS));
		}
	};
	return instantiationService.createInstance(
		PageFormDialog<ExamRecordsChangeIntent, ExamActivityResponse>,
		{
			title:
				candidate === undefined
					? f.m('exportTitleGeneric')
					: f.m('exportTitle', { name: candidate.name }),
			description: f.m('exportBody'),
			confirmLabel: f.m('exportConfirm'),
			confirmIcon: 'action.download',
			fields: [
				{
					kind: 'check',
					id: 'work',
					label: f.m('exportWork'),
					hint: f.m('exportWorkHint'),
					value: true
				},
				{
					kind: 'check',
					id: 'integrity',
					label: f.m('exportIntegrity'),
					hint: f.m('exportIntegrityHint'),
					value: true
				},
				{
					kind: 'check',
					id: 'browser',
					label: f.m('exportBrowser'),
					hint: f.m('exportBrowserHint'),
					value: false
				},
				{
					kind: 'details',
					id: 'facts',
					rows: [
						{ label: f.m('exportWho'), value: f.m('exportWhoValue') },
						{ label: f.m('exportRecorded'), value: f.m('exportRecordedValue') }
					]
				}
			],
			submit: (values) => {
				const categories: ExportCategory[] = [
					...(values.work === true ? (['work'] as const) : []),
					...(values.integrity === true ? (['integrity'] as const) : []),
					...(values.browser === true ? (['browser_activity'] as const) : [])
				];
				if (categories.length === 0) return { field: 'work', error: f.m('exportChoose') };
				if (categories.includes('browser_activity') && categories.length > 1)
					return { field: 'browser', error: f.m('exportBrowserAlone') };
				return { kind: 'exportSubmission', ...scope, categories };
			},
			summary: () => [f.m('exportSubmission')],
			onDidComplete: (result) => {
				if (result.kind !== 'created') {
					if (result.kind === 'error') pane.toast(pane.describeFailure(result.reason));
					return;
				}
				pane.notify({
					tone: 'progress',
					icon: 'action.download',
					title: f.m('exportPreparing'),
					body: f.m('exportPreparingBody')
				});
				follow(result.id).catch(onUnexpectedError);
			}
		},
		changes
	);
}
