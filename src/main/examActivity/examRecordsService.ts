/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createHash } from 'node:crypto';
import { basename, dirname } from 'node:path';
import type { components } from '../../vs/platform/serverApi/common/serverApi.generated.js';
import type { SessionApi } from '../serverApi/sessionApi.js';
import { savedFileName, type SavedFileHost } from '../../vs/platform/files/common/savedFiles.js';
import {
	LATE_RECORDS_MAX,
	RECORDS_PAGE_SIZE,
	validateExamRecordsResponse,
	type ExamRecordsChangeIntent,
	type ExamRecordsReadIntent,
	type ExamRecordsResponse,
	type TimelineEntry,
	type TranscriptEntry
} from '../../vs/platform/examActivity/common/examRecordsProtocol.js';

type Schema<N extends keyof components['schemas']> = components['schemas'][N];
type Api = Pick<SessionApi, 'request'>;

/** A read part the person may not see, or that doesn't exist yet, is left out, never failed. */
async function optionalPart<T>(read: () => Promise<T>): Promise<T | null> {
	try {
		return await read();
	} catch {
		return null;
	}
}

/** What a tool call acted on, from the arguments the model sent: a command, path or search. */
function subjectOf(argumentsValue: Readonly<Record<string, unknown>> | undefined): string {
	for (const key of ['command', 'path', 'query', 'input', 'pattern']) {
		const value = argumentsValue?.[key];
		if (typeof value === 'string' && value.trim() !== '')
			return value.replace(/\s+/gu, ' ').trim().slice(0, 512);
	}
	return '';
}

/**
 * One transcript page as a reader follows it: a reply's parts joined into one turn, and each
 * tool call's phases joined into one line at the time it was asked for.
 */
export function readTranscriptPage(
	page: Schema<'AssistantTranscriptResponse'>
): ExamRecordsResponse {
	const items: TranscriptEntry[] = [];
	const turns = new Map<string, number>();
	const calls = new Map<string, number>();
	for (const record of page.items) {
		const base = { sequence: record.sequence, at: record.created_at, gap: record.gap };
		if (record.turn !== undefined) {
			const turn = record.turn;
			const known = turns.get(turn.turn_id);
			const entry = known === undefined ? undefined : items[known];
			if (entry?.kind === 'turn' && entry.role === turn.role) {
				items[known!] = {
					...entry,
					text: (entry.text + turn.text).slice(0, 16_384),
					gap: entry.gap || record.gap,
					outputTokens: turn.final ? turn.usage.output : entry.outputTokens
				};
				continue;
			}
			turns.set(turn.turn_id, items.length);
			items.push({
				kind: 'turn',
				...base,
				role: turn.role,
				text: turn.text.slice(0, 16_384),
				outputTokens: turn.final ? turn.usage.output : null
			});
			continue;
		}
		const call = record.call;
		if (call === undefined) continue;
		const known = calls.get(call.call_id);
		const entry = known === undefined ? undefined : items[known];
		if (entry?.kind === 'call') {
			items[known!] = {
				...entry,
				gap: entry.gap || record.gap,
				phase: call.phase,
				approval: call.approval || entry.approval,
				outcome: call.outcome || entry.outcome,
				subject: entry.subject || subjectOf(call.arguments),
				processTag: call.process_tag || entry.processTag,
				exitCode: call.exit_code ?? entry.exitCode,
				durationMs:
					call.duration_milliseconds > 0 ? call.duration_milliseconds : entry.durationMs
			};
			continue;
		}
		calls.set(call.call_id, items.length);
		items.push({
			kind: 'call',
			...base,
			tool: call.tool,
			phase: call.phase,
			approval: call.approval,
			outcome: call.outcome,
			subject: subjectOf(call.arguments),
			processTag: call.process_tag,
			exitCode: call.exit_code ?? null,
			durationMs: call.duration_milliseconds > 0 ? call.duration_milliseconds : null
		});
	}
	return validateExamRecordsResponse({
		kind: 'transcript',
		records: page.inventory.records,
		gaps: page.inventory.gaps,
		digest: page.inventory.digest,
		items,
		...(page.next_cursor === undefined ? {} : { nextCursor: page.next_cursor })
	});
}

export function readTimelinePage(page: Schema<'LiveAttemptTimelineResponse'>): ExamRecordsResponse {
	const items: TimelineEntry[] = [];
	for (const item of page.items) {
		if (item.kind === 'flag' && item.flag !== undefined)
			items.push({
				kind: 'flag',
				at: item.at,
				summary: item.flag.summary,
				open: item.flag.state === 'open'
			});
		else if (item.kind === 'evidence' && item.evidence !== undefined)
			items.push({
				kind: 'evidence',
				at: item.at,
				policy: item.evidence.policy_kind,
				durationMs: item.evidence.duration_milliseconds
			});
		else if (item.kind === 'native_condition' && item.native_condition !== undefined) {
			const transition = item.native_condition.transition;
			items.push({
				kind: 'condition',
				at: item.at,
				capability: transition.capability,
				reason: transition.reason,
				status: transition.to.status
			});
		}
	}
	return validateExamRecordsResponse({
		kind: 'timeline',
		complete: page.complete,
		items,
		...(page.next_cursor === undefined ? {} : { nextCursor: page.next_cursor })
	});
}

export async function readExamRecords(
	api: Api,
	intent: ExamRecordsReadIntent,
	signal: AbortSignal
): Promise<ExamRecordsResponse> {
	const options = { signal };
	switch (intent.kind) {
		case 'reviewUse': {
			const path = { submission_id: intent.submissionId };
			const [usage, previews, late, waiver] = await Promise.all([
				optionalPart(
					async () =>
						(await api.request('getSubmissionAssistantUsage', { path }, options))
							.value as Schema<'AssistantUsageSummary'>
				),
				optionalPart(
					async () =>
						(await api.request('getSubmissionPreviewUsage', { path }, options))
							.value as Schema<'PreviewUsageSummary'>
				),
				optionalPart(async () => {
					// Every late record is read, so a waiver names exactly how many were looked at.
					const records: Schema<'ExamIntegrityDiscrepancyResponse'>[] = [];
					let cursor: string | undefined;
					do {
						const page = (
							await api.request(
								'listExamIntegrityDiscrepancies',
								{
									path,
									query: {
										limit: RECORDS_PAGE_SIZE,
										...(cursor ? { cursor } : {})
									}
								},
								options
							)
						).value as Schema<'ExamIntegrityDiscrepancyListResponse'>;
						records.push(...page.items);
						cursor = page.next_cursor;
					} while (cursor !== undefined && records.length < LATE_RECORDS_MAX);
					return records.slice(0, LATE_RECORDS_MAX);
				}),
				optionalPart(
					async () =>
						(
							await api.request(
								'getSubmissionReviewWaiver',
								{
									path: {
										exam_id: intent.examId,
										exam_sitting_id: intent.sittingId,
										submission_id: intent.submissionId
									}
								},
								options
							)
						).value as Schema<'SubmissionReviewWaiverEnvelope'>
				)
			]);
			const current = waiver?.waiver ?? null;
			return validateExamRecordsResponse({
				kind: 'reviewUse',
				assistant:
					usage === null
						? null
						: {
								messages: usage.messages,
								replies: usage.replies,
								commands: (usage.tools as Record<string, number>).run_command ?? 0,
								approved: usage.approved,
								declined: usage.declined,
								editsProposed: usage.edits_proposed,
								editsApplied: usage.edits_applied,
								gaps: usage.gaps,
								tokens: usage.input_tokens + usage.output_tokens
							},
				previews:
					previews === null
						? null
						: previews.ports.map((port) => ({
								port: port.port,
								connections: port.connections,
								bytes: port.bytes_in + port.bytes_out,
								firstUsedAt: port.first_used_at,
								lastUsedAt: port.last_used_at
							})),
				lateRecords:
					late === null
						? null
						: late.map((record) => ({
								id: record.id,
								kind: record.kind,
								receivedAt: record.received_at,
								durationMs: record.duration_milliseconds ?? null,
								missing: record.missing_before ?? record.unresolved_count ?? 0
							})),
				waiver:
					waiver === null
						? null
						: {
								current:
									current === null
										? null
										: {
												revision: current.revision,
												reason: current.reason_code,
												privateReason: current.private_reason,
												recordedAt: current.recorded_at,
												invalidated: current.inventory_invalidated
											}
							}
			});
		}
		case 'transcript':
			return readTranscriptPage(
				(
					await api.request(
						'listSubmissionAssistantTranscript',
						{
							path: { submission_id: intent.submissionId },
							query: {
								limit: RECORDS_PAGE_SIZE,
								...(intent.cursor ? { cursor: intent.cursor } : {})
							}
						},
						options
					)
				).value as Schema<'AssistantTranscriptResponse'>
			);
		case 'timeline':
			return readTimelinePage(
				(
					await api.request(
						'listLiveAttemptTimeline',
						{
							path: {
								exam_id: intent.examId,
								exam_sitting_id: intent.sittingId,
								exam_attempt_id: intent.attemptId
							},
							query: {
								limit: RECORDS_PAGE_SIZE,
								...(intent.cursor ? { cursor: intent.cursor } : {})
							}
						},
						options
					)
				).value as Schema<'LiveAttemptTimelineResponse'>
			);
		case 'submissionExport': {
			const exported = (
				await api.request(
					'getSubmissionExport',
					{ path: exportPath(intent, intent.exportId) },
					options
				)
			).value as Schema<'ExamExportResponse'>;
			return validateExamRecordsResponse({
				kind: 'submissionExport',
				id: exported.id,
				state: exported.state,
				sizeBytes: exported.archive_size_bytes ?? null,
				expiresAt: exported.expires_at
			});
		}
	}
}

function exportPath(
	scope: { readonly examId: string; readonly sittingId: string; readonly submissionId: string },
	exportId: string
) {
	return {
		exam_id: scope.examId,
		exam_sitting_id: scope.sittingId,
		submission_id: scope.submissionId,
		exam_export_id: exportId
	};
}

/**
 * One records change. Returns the new export's id for an export, the saved file for a save,
 * and nothing for a waiver. A save asks where first, then downloads and checks the file
 * against the hash the server gave; nothing is written if any step fails.
 */
export async function changeExamRecords(
	api: Api,
	intent: ExamRecordsChangeIntent,
	idempotencyKey: string,
	files: SavedFileHost | undefined
): Promise<
	| { readonly kind: 'done' }
	| { readonly kind: 'created'; readonly id: string }
	| ExamRecordsResponse
	| { readonly kind: 'error'; readonly reason: 'cancelled' | 'unavailable' | 'conflict' }
> {
	const path = {
		exam_id: intent.examId,
		exam_sitting_id: intent.sittingId,
		submission_id: intent.submissionId
	};
	const header = { 'Idempotency-Key': idempotencyKey };
	switch (intent.kind) {
		case 'waiveReview':
			await api.request('waiveSubmissionReview', {
				path,
				header,
				body: {
					expected_revision: intent.expectedRevision,
					expected_review_revision: intent.expectedReviewRevision,
					expected_delivery_inventory_revision: intent.expectedDeliveryInventoryRevision,
					expected_discrepancy_count: intent.expectedLateRecords,
					reason_code: intent.reason,
					private_reason: intent.privateReason
				}
			});
			return { kind: 'done' };
		case 'exportSubmission': {
			const created = (
				await api.request('createSubmissionExport', {
					path,
					header,
					body: { categories: [...intent.categories] }
				})
			).value as Schema<'ExamExportResponse'>;
			return { kind: 'created', id: created.id };
		}
		case 'saveSubmissionExport': {
			if (files === undefined) return { kind: 'error', reason: 'unavailable' };
			const exported = (
				await api.request('getSubmissionExport', {
					path: exportPath(intent, intent.exportId)
				})
			).value as Schema<'ExamExportResponse'>;
			if (exported.state !== 'ready' || exported.archive_sha256 === undefined)
				return { kind: 'error', reason: 'conflict' };
			const target = await files.chooseSavePath(
				savedFileName(intent.fileName, 'zip', 'Submission'),
				'zip'
			);
			if (target === undefined) return { kind: 'error', reason: 'cancelled' };
			const download = (
				await api.request('downloadSubmissionExport', {
					path: exportPath(intent, intent.exportId)
				})
			).value as unknown;
			if (
				!(download instanceof Uint8Array) ||
				(exported.archive_size_bytes !== undefined &&
					download.byteLength !== exported.archive_size_bytes) ||
				createHash('sha256').update(download).digest('hex') !== exported.archive_sha256
			)
				return { kind: 'error', reason: 'unavailable' };
			await files.writeFile(target, download);
			return validateExamRecordsResponse({
				kind: 'saved',
				fileName: basename(target),
				folder: basename(dirname(target))
			});
		}
	}
}
