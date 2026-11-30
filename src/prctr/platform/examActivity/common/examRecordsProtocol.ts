/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * What a reviewer reads beside a submission and a manager beside a running attempt: how the
 * candidate used the assistant and previews, the records that arrived late, the sealed assistant
 * transcript and an attempt's timeline; and the records changes, waiving a review and exporting
 * one submission. Each is a whitelist projection; the server decides access.
 */

export const waiverReasons = [
	'institution_request',
	'integrity_review',
	'records_review',
	'review_not_required',
	'case_closed',
	'mistake',
	'other'
] as const;
export type WaiverReason = (typeof waiverReasons)[number];
export const exportCategories = ['work', 'integrity', 'browser_activity'] as const;
export type ExportCategory = (typeof exportCategories)[number];
export const exportStates = ['queued', 'ready', 'failed', 'expired'] as const;
export const lateRecordKinds = [
	'late_focus_loss',
	'focus_loss_gap',
	'browser_activity_gap',
	'correction_acknowledgement_missing'
] as const;
export const transcriptTools = [
	'list_files',
	'read_file',
	'search',
	'read_terminal',
	'run_command',
	'start_session',
	'send_input',
	'stop_session',
	'propose_edit',
	'apply_edit',
	'output_check'
] as const;
export const transcriptPhases = [
	'requested',
	'reserved',
	'decision',
	'completed',
	'applied',
	'session_ended'
] as const;
export const conditionStatuses = ['met', 'not_met', 'unknown'] as const;
/** The most late records a review reads, to count them for a waiver. */
export const LATE_RECORDS_MAX = 500;
/** One page of a transcript or a timeline. */
export const RECORDS_PAGE_SIZE = 100;
/** The longest private reason a waiver takes, in characters. */
export const WAIVER_REASON_MAX = 4000;

export type ExamRecordsReadIntent =
	| {
			readonly kind: 'reviewUse';
			readonly examId: string;
			readonly sittingId: string;
			readonly submissionId: string;
	  }
	| { readonly kind: 'transcript'; readonly submissionId: string; readonly cursor?: string }
	| {
			readonly kind: 'timeline';
			readonly examId: string;
			readonly sittingId: string;
			readonly attemptId: string;
			readonly cursor?: string;
	  }
	| {
			readonly kind: 'submissionExport';
			readonly examId: string;
			readonly sittingId: string;
			readonly submissionId: string;
			readonly exportId: string;
	  };

interface SubmissionScope {
	readonly examId: string;
	readonly sittingId: string;
	readonly submissionId: string;
}
export type ExamRecordsChangeIntent =
	/** Marks a closed sitting's review as not needed, on the inventory the person looked at. */
	| (SubmissionScope & {
			readonly kind: 'waiveReview';
			/** The waiver's revision, 0 for the first decision. */
			readonly expectedRevision: number;
			readonly expectedReviewRevision: number;
			readonly expectedDeliveryInventoryRevision: number;
			readonly expectedLateRecords: number;
			readonly reason: WaiverReason;
			readonly privateReason: string;
	  })
	| (SubmissionScope & {
			readonly kind: 'exportSubmission';
			readonly categories: readonly ExportCategory[];
	  })
	/**
	 * Saves a ready export where the person chooses, through the window's own save dialog. The
	 * file never reaches the renderer; `fileName` only suggests a name.
	 */
	| (SubmissionScope & {
			readonly kind: 'saveSubmissionExport';
			readonly exportId: string;
			readonly fileName: string;
	  });

/** How the candidate used the assistant, from the sealed transcript; never a score or a flag. */
export interface AssistantUse {
	readonly messages: number;
	readonly replies: number;
	readonly commands: number;
	readonly approved: number;
	readonly declined: number;
	readonly editsProposed: number;
	readonly editsApplied: number;
	readonly gaps: number;
	/** Tokens in and out across the attempt. */
	readonly tokens: number;
}
export interface PreviewUse {
	readonly port: number;
	readonly connections: number;
	readonly bytes: number;
	readonly firstUsedAt: string;
	readonly lastUsedAt: string;
}
export interface LateRecord {
	readonly id: string;
	readonly kind: (typeof lateRecordKinds)[number];
	readonly receivedAt: string;
	/** How long focus was lost, for a late focus loss. */
	readonly durationMs: number | null;
	/** Earlier signals still missing when it arrived, or the items a gap stands for. */
	readonly missing: number;
}
export interface ReviewWaiver {
	readonly revision: number;
	readonly reason: WaiverReason;
	readonly privateReason: string;
	readonly recordedAt: string;
	/** Late records or edits since undid it. */
	readonly invalidated: boolean;
}

export type TranscriptEntry =
	| {
			readonly kind: 'turn';
			readonly sequence: number;
			readonly at: string;
			readonly gap: boolean;
			readonly role: 'candidate' | 'assistant';
			readonly text: string;
			/** The reply's last record, with the tokens it used. */
			readonly outputTokens: number | null;
	  }
	| {
			readonly kind: 'call';
			readonly sequence: number;
			readonly at: string;
			readonly gap: boolean;
			readonly tool: (typeof transcriptTools)[number];
			readonly phase: (typeof transcriptPhases)[number];
			readonly approval: string;
			readonly outcome: string;
			/** What the call acted on: a command, a path or a search. */
			readonly subject: string;
			readonly processTag: string;
			readonly exitCode: number | null;
			readonly durationMs: number | null;
	  };

export type TimelineEntry =
	| {
			readonly kind: 'flag';
			readonly at: string;
			readonly summary: string;
			readonly open: boolean;
	  }
	| {
			readonly kind: 'evidence';
			readonly at: string;
			readonly policy: string;
			/** How long focus was lost, for a focus loss. */
			readonly durationMs: number;
	  }
	| {
			readonly kind: 'condition';
			readonly at: string;
			readonly capability: string;
			readonly reason: string;
			readonly status: (typeof conditionStatuses)[number];
	  };

export type ExamRecordsResponse =
	| {
			readonly kind: 'reviewUse';
			/** Null when there is no transcript or it can't be read. */
			readonly assistant: AssistantUse | null;
			readonly previews: readonly PreviewUse[] | null;
			readonly lateRecords: readonly LateRecord[] | null;
			/** Whether the person may decide a waiver; the waiver itself when one is recorded. */
			readonly waiver: { readonly current: ReviewWaiver | null } | null;
	  }
	| {
			readonly kind: 'transcript';
			readonly records: number;
			readonly gaps: number;
			readonly digest: string;
			readonly items: readonly TranscriptEntry[];
			readonly nextCursor?: string;
	  }
	| {
			readonly kind: 'timeline';
			/** The attempt is sealed or its records retired: nothing more will arrive. */
			readonly complete: boolean;
			readonly items: readonly TimelineEntry[];
			readonly nextCursor?: string;
	  }
	| {
			readonly kind: 'submissionExport';
			readonly id: string;
			readonly state: (typeof exportStates)[number];
			readonly sizeBytes: number | null;
			readonly expiresAt: string;
	  }
	/** A file was saved: its name and the folder it is in, for the person to read. */
	| { readonly kind: 'saved'; readonly fileName: string; readonly folder: string };

const readKinds = ['reviewUse', 'transcript', 'timeline', 'submissionExport'] as const;
const changeKinds = ['waiveReview', 'exportSubmission', 'saveSubmissionExport'] as const;
const responseKinds = [...readKinds, 'saved'] as const;

export function isExamRecordsReadKind(kind: unknown): kind is ExamRecordsReadIntent['kind'] {
	return readKinds.includes(kind as never);
}
export function isExamRecordsChangeKind(kind: unknown): kind is ExamRecordsChangeIntent['kind'] {
	return changeKinds.includes(kind as never);
}
export function isExamRecordsResponseKind(kind: unknown): boolean {
	return responseKinds.includes(kind as never);
}

function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value))
		throw new TypeError('Expected an object');
	return value as Record<string, unknown>;
}
function text(value: unknown, max = 2048): string {
	if (
		typeof value !== 'string' ||
		value.length > max ||
		/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)
	)
		throw new TypeError('Invalid text');
	return value;
}
function id(value: unknown): string {
	if (typeof value !== 'string' || !/^[ybndrfg8ejkmcpqxot1uwisza345h769]{26}$/u.test(value))
		throw new TypeError('Invalid ID');
	return value;
}
function date(value: unknown): string {
	const result = text(value, 64);
	if (!/^\d{4}-\d\d-\d\dT/u.test(result) || !Number.isFinite(Date.parse(result)))
		throw new TypeError('Invalid date');
	return result;
}
function count(value: unknown): number {
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
		throw new TypeError('Invalid count');
	return value;
}
function integer(value: unknown): number {
	if (typeof value !== 'number' || !Number.isSafeInteger(value))
		throw new TypeError('Invalid number');
	return value;
}
function flag(value: unknown): boolean {
	if (typeof value !== 'boolean') throw new TypeError('Invalid flag');
	return value;
}
function member<const T extends string>(value: unknown, values: readonly T[]): T {
	if (!values.includes(value as T)) throw new TypeError('Invalid enum');
	return value as T;
}
function list<T>(value: unknown, max: number, parse: (entry: unknown) => T): readonly T[] {
	if (!Array.isArray(value) || value.length > max) throw new TypeError('Invalid collection');
	return Object.freeze(value.map(parse));
}
function optional<T>(value: unknown, parse: (value: unknown) => T): T | null {
	return value === null ? null : parse(value);
}
function exact(v: Record<string, unknown>, keys: readonly string[]): void {
	if (Object.keys(v).some((key) => !keys.includes(key)))
		throw new TypeError('Unexpected intent field');
}
function cursor(value: unknown): { readonly cursor?: string } {
	if (value === undefined) return {};
	const result = text(value);
	if (result === '') throw new TypeError('Empty cursor');
	return { cursor: result };
}
function scope(v: Record<string, unknown>): SubmissionScope {
	return { examId: id(v.examId), sittingId: id(v.sittingId), submissionId: id(v.submissionId) };
}

export function validateExamRecordsReadIntent(value: unknown): ExamRecordsReadIntent {
	const v = object(value);
	switch (member(v.kind, readKinds)) {
		case 'reviewUse':
			exact(v, ['kind', 'examId', 'sittingId', 'submissionId']);
			return { kind: 'reviewUse', ...scope(v) };
		case 'transcript':
			exact(v, ['kind', 'submissionId', 'cursor']);
			return { kind: 'transcript', submissionId: id(v.submissionId), ...cursor(v.cursor) };
		case 'timeline':
			exact(v, ['kind', 'examId', 'sittingId', 'attemptId', 'cursor']);
			return {
				kind: 'timeline',
				examId: id(v.examId),
				sittingId: id(v.sittingId),
				attemptId: id(v.attemptId),
				...cursor(v.cursor)
			};
		case 'submissionExport':
			exact(v, ['kind', 'examId', 'sittingId', 'submissionId', 'exportId']);
			return { kind: 'submissionExport', ...scope(v), exportId: id(v.exportId) };
	}
}

export function validateExamRecordsChangeIntent(value: unknown): ExamRecordsChangeIntent {
	const v = object(value);
	const base = ['kind', 'examId', 'sittingId', 'submissionId'];
	switch (member(v.kind, changeKinds)) {
		case 'waiveReview': {
			exact(v, [
				...base,
				'expectedRevision',
				'expectedReviewRevision',
				'expectedDeliveryInventoryRevision',
				'expectedLateRecords',
				'reason',
				'privateReason'
			]);
			const privateReason = text(v.privateReason, WAIVER_REASON_MAX).trim();
			if (privateReason === '') throw new TypeError('Empty reason');
			return {
				kind: 'waiveReview',
				...scope(v),
				expectedRevision: count(v.expectedRevision),
				expectedReviewRevision: count(v.expectedReviewRevision),
				expectedDeliveryInventoryRevision: count(v.expectedDeliveryInventoryRevision),
				expectedLateRecords: count(v.expectedLateRecords),
				reason: member(v.reason, waiverReasons),
				privateReason
			};
		}
		case 'exportSubmission': {
			exact(v, [...base, 'categories']);
			const categories = list(v.categories, 3, (entry) => member(entry, exportCategories));
			// Work, integrity or both; Browser Activity only on its own.
			if (
				categories.length === 0 ||
				new Set(categories).size !== categories.length ||
				(categories.includes('browser_activity') && categories.length > 1)
			)
				throw new TypeError('Invalid export categories');
			return { kind: 'exportSubmission', ...scope(v), categories };
		}
		case 'saveSubmissionExport':
			exact(v, [...base, 'exportId', 'fileName']);
			return {
				kind: 'saveSubmissionExport',
				...scope(v),
				exportId: id(v.exportId),
				fileName: text(v.fileName, 255)
			};
	}
}

function transcriptEntry(value: unknown): TranscriptEntry {
	const e = object(value);
	const base = { sequence: count(e.sequence), at: date(e.at), gap: flag(e.gap) };
	if (e.kind === 'turn')
		return Object.freeze({
			kind: 'turn',
			...base,
			role: member(e.role, ['candidate', 'assistant'] as const),
			text: text(e.text, 16_384),
			outputTokens: optional(e.outputTokens, count)
		});
	if (e.kind !== 'call') throw new TypeError('Invalid transcript entry');
	return Object.freeze({
		kind: 'call',
		...base,
		tool: member(e.tool, transcriptTools),
		phase: member(e.phase, transcriptPhases),
		approval: text(e.approval, 32),
		outcome: text(e.outcome, 32),
		subject: text(e.subject, 512),
		processTag: text(e.processTag, 64),
		exitCode: optional(e.exitCode, integer),
		durationMs: optional(e.durationMs, count)
	});
}

function timelineEntry(value: unknown): TimelineEntry {
	const e = object(value);
	const at = date(e.at);
	switch (e.kind) {
		case 'flag':
			return Object.freeze({
				kind: 'flag',
				at,
				summary: text(e.summary, 1000),
				open: flag(e.open)
			});
		case 'evidence':
			return Object.freeze({
				kind: 'evidence',
				at,
				policy: text(e.policy, 128),
				durationMs: count(e.durationMs)
			});
		case 'condition':
			return Object.freeze({
				kind: 'condition',
				at,
				capability: text(e.capability, 128),
				reason: text(e.reason, 128),
				status: member(e.status, conditionStatuses)
			});
		default:
			throw new TypeError('Invalid timeline entry');
	}
}

export function validateExamRecordsResponse(value: unknown): ExamRecordsResponse {
	const v = object(value);
	const next = v.nextCursor === undefined ? {} : { nextCursor: text(v.nextCursor) };
	switch (v.kind) {
		case 'reviewUse':
			return Object.freeze({
				kind: 'reviewUse',
				assistant: optional(v.assistant, (entry) => {
					const a = object(entry);
					return Object.freeze({
						messages: count(a.messages),
						replies: count(a.replies),
						commands: count(a.commands),
						approved: count(a.approved),
						declined: count(a.declined),
						editsProposed: count(a.editsProposed),
						editsApplied: count(a.editsApplied),
						gaps: count(a.gaps),
						tokens: count(a.tokens)
					});
				}),
				previews: optional(v.previews, (entry) =>
					list(entry, 64, (port) => {
						const p = object(port);
						return Object.freeze({
							port: count(p.port),
							connections: count(p.connections),
							bytes: count(p.bytes),
							firstUsedAt: date(p.firstUsedAt),
							lastUsedAt: date(p.lastUsedAt)
						});
					})
				),
				lateRecords: optional(v.lateRecords, (entry) =>
					list(entry, LATE_RECORDS_MAX, (record) => {
						const r = object(record);
						return Object.freeze({
							id: id(r.id),
							kind: member(r.kind, lateRecordKinds),
							receivedAt: date(r.receivedAt),
							durationMs: optional(r.durationMs, count),
							missing: count(r.missing)
						});
					})
				),
				waiver: optional(v.waiver, (entry) =>
					Object.freeze({
						current: optional(object(entry).current, (current) => {
							const w = object(current);
							return Object.freeze({
								revision: count(w.revision),
								reason: member(w.reason, waiverReasons),
								privateReason: text(w.privateReason, WAIVER_REASON_MAX),
								recordedAt: date(w.recordedAt),
								invalidated: flag(w.invalidated)
							});
						})
					})
				)
			});
		case 'transcript':
			return Object.freeze({
				kind: 'transcript',
				records: count(v.records),
				gaps: count(v.gaps),
				digest: text(v.digest, 128),
				items: list(v.items, RECORDS_PAGE_SIZE, transcriptEntry),
				...next
			});
		case 'timeline':
			return Object.freeze({
				kind: 'timeline',
				complete: flag(v.complete),
				items: list(v.items, RECORDS_PAGE_SIZE, timelineEntry),
				...next
			});
		case 'submissionExport':
			return Object.freeze({
				kind: 'submissionExport',
				id: id(v.id),
				state: member(v.state, exportStates),
				sizeBytes: optional(v.sizeBytes, count),
				expiresAt: date(v.expiresAt)
			});
		case 'saved':
			if (Object.keys(v).sort().join() !== 'fileName,folder,kind')
				throw new TypeError('Unexpected response field');
			return Object.freeze({
				kind: 'saved',
				fileName: text(v.fileName, 255),
				folder: text(v.folder, 255)
			});
		default:
			throw new TypeError('Unexpected records response');
	}
}
