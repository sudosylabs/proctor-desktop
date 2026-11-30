/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * The Exams area's reads, carried by the session-bound exam capability beside the candidate's
 * activity: the exams a manager runs, the sittings live or coming up across them, and the
 * submissions waiting for review. Each is a whitelist projection; the server decides access.
 */

export const examTabs = ['active', 'notScheduled', 'archived'] as const;
export type ExamTab = (typeof examTabs)[number];
export const sittingWindows = ['live', 'upcoming'] as const;
export type SittingWindow = (typeof sittingWindows)[number];
export const managedSittingStates = [
	'scheduled',
	'open',
	'paused',
	'closing',
	'closed',
	'canceled'
] as const;
export const reviewStates = ['none', 'draft', 'finalized'] as const;
export const releaseStates = ['withheld', 'released'] as const;

export type ExamManagementIntent =
	| {
		readonly kind: 'exams';
		readonly tab: ExamTab;
		/** Only exams whose title contains this text. */
		readonly find?: string;
		/** Only exams with a sitting running now, coming up, or ended. */
		readonly sittings?: ExamSittingFilter;
		readonly cursor?: string;
	}
	| { readonly kind: 'sittings'; readonly window: SittingWindow; readonly cursor?: string }
	| { readonly kind: 'submissions'; readonly cursor?: string }
	| { readonly kind: 'exam'; readonly examId: string }
	| { readonly kind: 'sitting'; readonly examId: string; readonly sittingId: string }
	| { readonly kind: 'review'; readonly submissionId: string }
	/** The Institution's top-level units, for a person who manages the whole Institution. */
	| { readonly kind: 'units' };

export const examSittingFilters = ['live', 'upcoming', 'ended'] as const;
export type ExamSittingFilter = (typeof examSittingFilters)[number];
/** The longest text Find sends. */
export const EXAM_FIND_MAX = 100;

export const flagOutcomes = ['confirmed', 'dismissed', 'inconclusive'] as const;

/** One submission's review as its page shows it: the flags and decisions, notes and remarks. */
export interface SubmissionReviewDetail {
	readonly submissionId: string;
	readonly examId: string;
	readonly sittingId: string;
	readonly attemptId: string;
	readonly receiptCode: string | null;
	readonly submittedAt: string | null;
	readonly files: { readonly count: number; readonly bytes: number } | null;
	/** Times Proctor couldn't record; a gap is not a flag. */
	readonly gaps: number;
	/** Goes up when late integrity data is accepted; a waiver names the one it saw. */
	readonly deliveryRevision: number;
	readonly review: {
		readonly id: string;
		readonly revision: number;
		readonly state: 'draft' | 'finalized';
		readonly release: (typeof releaseStates)[number];
		readonly notes: string;
		readonly remarks: string;
		readonly finalizedAt: string | null;
		readonly releasedAt: string | null;
	} | null;
	readonly flags: readonly {
		readonly id: string;
		readonly summary: string;
		readonly source: string;
		readonly at: string;
		readonly evidence: number;
		readonly decision: {
			readonly outcome: (typeof flagOutcomes)[number];
			readonly revision: number;
			readonly rationale: string;
		} | null;
	}[];
}

export const sittingActions = ['pause', 'resume', 'close', 'extend'] as const;
export const attemptActions = ['suspend', 'reallow', 'end'] as const;

/** A change to a running sitting or one candidate's attempt; every one carries a private reason. */
/** The most units the New exam dialog offers. */
export const UNITS_MAX = 100;
/** The longest exam title the server takes. */
export const EXAM_TITLE_MAX = 200;

export type ExamChangeIntent =
	/** A new exam in a unit, blank or a copy of one the person manages. */
	| {
		readonly kind: 'createExam';
		readonly title: string;
		readonly unitId: string;
		readonly copyFrom?: string;
	}
	| {
		readonly kind: 'sittingChange';
		readonly examId: string;
		readonly sittingId: string;
		readonly action: (typeof sittingActions)[number];
		readonly expectedRevision: number;
		readonly reason: string;
		/** The new end, for extend. */
		readonly endsAt?: string;
	}
	| {
		readonly kind: 'attemptChange';
		readonly examId: string;
		readonly sittingId: string;
		readonly attemptId: string;
		readonly action: (typeof attemptActions)[number];
		readonly expectedRevision: number;
		readonly reason: string;
		/** The suspension to close, for reallow. */
		readonly suspensionId?: string;
	}
	| ({
		readonly kind: 'reviewChange';
		readonly submissionId: string;
		/** The review, once it exists; 0 revisions create it. */
		readonly reviewId?: string;
		readonly expectedReviewRevision: number;
	} & (
			| {
				readonly action: 'decide';
				readonly flagId: string;
				readonly expectedRevision: number;
				readonly outcome: (typeof flagOutcomes)[number];
				readonly rationale: string;
			}
			| { readonly action: 'notes'; readonly notes: string; readonly remarks: string }
			| { readonly action: 'finalize' | 'release' }
		));

export function isExamChangeIntent(intent: { readonly kind: string }): intent is ExamChangeIntent {
	return (
		intent.kind === 'createExam' ||
		intent.kind === 'sittingChange' ||
		intent.kind === 'attemptChange' ||
		intent.kind === 'reviewChange'
	);
}

function reason(value: unknown): string {
	const result = text(value, 1000).trim();
	if (result.length === 0) { throw new TypeError('Empty reason'); }

	return result;
}

export function validateExamChangeIntent(value: unknown): ExamChangeIntent {
	const v = object(value);

	if (v.kind === 'createExam') {
		if (Object.keys(v).some((key) => !['kind', 'title', 'unitId', 'copyFrom'].includes(key))) { throw new TypeError('Unexpected intent field'); }

		const title = text(v.title, EXAM_TITLE_MAX).trim();
		if (title.length === 0) { throw new TypeError('Empty title'); }

		return {
			kind: 'createExam',
			title,
			unitId: id(v.unitId),
			...(v.copyFrom === undefined ? {} : { copyFrom: id(v.copyFrom) })
		};
	}

	if (v.kind === 'sittingChange') {
		if (
			Object.keys(v).some(
				(key) =>
					![
						'kind',
						'examId',
						'sittingId',
						'action',
						'expectedRevision',
						'reason',
						'endsAt'
					].includes(key)
			)
		) { throw new TypeError('Unexpected intent field'); }

		const action = member(v.action, sittingActions);

		if ((action === 'extend') !== (v.endsAt !== undefined)) { throw new TypeError('An extension names its new end'); }

		return {
			kind: 'sittingChange',
			examId: id(v.examId),
			sittingId: id(v.sittingId),
			action,
			expectedRevision: count(v.expectedRevision),
			reason: reason(v.reason),
			...(v.endsAt === undefined ? {} : { endsAt: date(v.endsAt) })
		};
	}

	if (v.kind === 'attemptChange') {
		if (
			Object.keys(v).some(
				(key) =>
					![
						'kind',
						'examId',
						'sittingId',
						'attemptId',
						'action',
						'expectedRevision',
						'reason',
						'suspensionId'
					].includes(key)
			)
		) { throw new TypeError('Unexpected intent field'); }

		const action = member(v.action, attemptActions);

		if ((action === 'reallow') !== (v.suspensionId !== undefined)) { throw new TypeError('Letting back in names the suspension'); }

		return {
			kind: 'attemptChange',
			examId: id(v.examId),
			sittingId: id(v.sittingId),
			attemptId: id(v.attemptId),
			action,
			expectedRevision: count(v.expectedRevision),
			reason: reason(v.reason),
			...(v.suspensionId === undefined ? {} : { suspensionId: id(v.suspensionId) })
		};
	}

	if (v.kind === 'reviewChange') {
		const action = member(v.action, ['decide', 'notes', 'finalize', 'release'] as const);
		const allowed = {
			decide: ['flagId', 'expectedRevision', 'outcome', 'rationale'],
			notes: ['notes', 'remarks'],
			finalize: [],
			release: []
		}[action];

		if (
			Object.keys(v).some(
				(key) =>
					![
						'kind',
						'submissionId',
						'reviewId',
						'expectedReviewRevision',
						'action',
						...allowed
					].includes(key)
			)
		) { throw new TypeError('Unexpected intent field'); }

		const base = {
			kind: 'reviewChange' as const,
			submissionId: id(v.submissionId),
			...(v.reviewId === undefined ? {} : { reviewId: id(v.reviewId) }),
			expectedReviewRevision: count(v.expectedReviewRevision)
		};

		if ((action === 'finalize' || action === 'release') && base.reviewId === undefined) { throw new TypeError('Finalizing names the review'); }

		switch (action) {
			case 'decide':
				return {
					...base,
					action,
					flagId: id(v.flagId),
					expectedRevision: count(v.expectedRevision),
					outcome: member(v.outcome, flagOutcomes),
					rationale: reason(v.rationale)
				};
			case 'notes':
				return {
					...base,
					action,
					notes: text(v.notes, 3000).trim(),
					remarks: text(v.remarks, 8192).trim()
				};
			default:
				return { ...base, action };
		}
	}

	throw new TypeError('Unexpected change');
}

/** A count the server may only bound from below, as in "31+". */
export interface BoundedCount {
	readonly count: number;
	readonly atLeast: boolean;
}

export interface ManagedExam {
	readonly id: string;
	readonly title: string;
	readonly unit: string;
	readonly sittingCount: number;
	/** The sitting that matters most now: running, then next, then the latest ended. */
	readonly sitting: {
		readonly id: string;
		readonly className: string;
		readonly state: (typeof managedSittingStates)[number];
		readonly startsAt: string;
		readonly endsAt: string;
	} | null;
	readonly needsAttention: BoundedCount | null;
	readonly toReview: BoundedCount | null;
	readonly updatedAt: string;
	/** Who owns the exam, by name, when the server names them. */
	readonly owner: string | null;
}

export interface ManagedSitting {
	readonly id: string;
	readonly examId: string;
	readonly examTitle: string;
	readonly className: string;
	readonly state: (typeof managedSittingStates)[number];
	readonly startsAt: string;
	readonly endsAt: string;
	readonly needsAttention: number | null;
	/** Candidates by presence, when the server counts them. */
	readonly candidates: {
		readonly total: number;
		readonly working: number;
		readonly notStarted: number;
		readonly submitted: number;
		readonly stopped: number;
	} | null;
}

export interface SubmissionToReview {
	readonly id: string;
	readonly examId: string;
	readonly examTitle: string;
	readonly sittingId: string;
	readonly attemptId: string;
	readonly candidate: { readonly name: string; readonly username: string | null };
	readonly submittedAt: string;
	readonly flagCount: number;
	readonly review: (typeof reviewStates)[number];
	readonly release: (typeof releaseStates)[number];
}

export const checkModes = ['disabled', 'observe', 'enforce'] as const;
export const focusOutcomes = ['flag', 'flag_and_warn', 'flag_and_suspend'] as const;
export const assistantLevels = ['off', 'tutor', 'reviewer', 'pair', 'agent'] as const;

/** One exam as its page shows it: its draft's content and rules, sittings, versions and people. */
export interface ManagedExamDetail {
	readonly id: string;
	readonly title: string;
	/** The newest published version's number, or null before the first. */
	readonly version: number | null;
	/** The draft changed after the newest version was published. */
	readonly changedSinceVersion: boolean;
	readonly updatedAt: string;
	readonly instructions: string;
	readonly files: readonly {
		readonly id: string;
		readonly name: string;
		readonly mediaType: string;
		readonly size: number;
	}[];
	readonly starterFiles: readonly {
		readonly path: string;
		readonly directory: boolean;
		readonly size: number | null;
	}[];
	readonly rules: {
		readonly browser: {
			readonly enabled: boolean;
			readonly sites: readonly {
				readonly label: string | null;
				readonly address: string;
				readonly followRedirects: boolean;
				readonly flagWhenBlocked: boolean;
			}[];
		};
		readonly focus: {
			readonly enabled: boolean;
			readonly minimumSeconds: number;
			readonly count: number;
			readonly windowMinutes: number;
			readonly outcome: (typeof focusOutcomes)[number];
		};
		readonly checks: readonly {
			readonly id: string;
			readonly mode: (typeof checkModes)[number];
			readonly outcome: string | null;
		}[];
		readonly screenRecording: boolean;
		readonly execution: { readonly enabled: boolean; readonly terminals: number };
		readonly assistant: { readonly level: (typeof assistantLevels)[number] };
	};
	readonly sittings: readonly {
		readonly id: string;
		readonly className: string | null;
		readonly state: (typeof managedSittingStates)[number];
		readonly startsAt: string;
		readonly endsAt: string;
		readonly candidates: number | null;
		readonly version: number | null;
	}[];
	readonly versions: readonly {
		readonly number: number;
		readonly publishedAt: string;
		readonly publishedBy: string | null;
		readonly correction: boolean;
	}[];
	readonly managers: readonly {
		readonly name: string;
		readonly owner: boolean;
		readonly creator: boolean;
		readonly addedBy: string | null;
		readonly addedAt: string;
	}[];
}

export const presenceStates = [
	'not_started',
	'ready',
	'connected',
	'reconnecting',
	'lease_expired',
	'suspended',
	'submitted'
] as const;
export const desktopSetups = ['ready', 'not_set_up', 'blocked_release'] as const;

/** One sitting as its monitor shows it: its clock, and every candidate's state. */
export interface ManagedSittingDetail {
	readonly id: string;
	readonly examId: string;
	readonly examTitle: string;
	readonly className: string | null;
	readonly state: (typeof managedSittingStates)[number];
	readonly startsAt: string;
	readonly endsAt: string;
	readonly joinOpensAt: string | null;
	readonly joinClosesAt: string | null;
	readonly pausedAt: string | null;
	readonly version: number | null;
	/** The sitting's revision, which a change names so it never acts on a stale read. */
	readonly revision: number;
	readonly serverTime: string;
	readonly candidates: readonly {
		readonly name: string;
		readonly username: string | null;
		readonly presence: (typeof presenceStates)[number];
		readonly seenAt: string | null;
		readonly lookAt: number;
		/** A computer check is holding the exam until it is met again. */
		readonly blocked: boolean;
		readonly suspension: string | null;
		readonly setup: (typeof desktopSetups)[number] | null;
		readonly attempt: { readonly id: string; readonly revision: number } | null;
		/** The open suspension, and whether the person may let the candidate back in now. */
		readonly suspensionId: string | null;
		readonly reallowAvailable: boolean;
	}[];
	/** More candidates exist than were read. */
	readonly partial: boolean;
}

export type ExamManagementResponse =
	| {
		readonly kind: 'units';
		readonly items: readonly { readonly id: string; readonly name: string }[];
	}
	| ({ readonly kind: 'review' } & SubmissionReviewDetail)
	| ({ readonly kind: 'sitting' } & ManagedSittingDetail)
	| ({ readonly kind: 'exam' } & ManagedExamDetail)
	| {
		readonly kind: 'exams';
		readonly items: readonly ManagedExam[];
		readonly total: BoundedCount | null;
		readonly nextCursor?: string;
	}
	| {
		readonly kind: 'sittings';
		readonly serverTime: string;
		readonly items: readonly ManagedSitting[];
		readonly nextCursor?: string;
	}
	| {
		readonly kind: 'submissions';
		readonly items: readonly SubmissionToReview[];
		readonly total: number | null;
		readonly nextCursor?: string;
	};

export const MANAGEMENT_PAGE_SIZE = 50;

function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) { throw new TypeError('Expected an object'); }

	return value as Record<string, unknown>;
}

function text(value: unknown, max = 2048): string {
	if (
		typeof value !== 'string' ||
		value.length > max ||
		/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)
	) { throw new TypeError('Invalid text'); }

	return value;
}

function id(value: unknown): string {
	if (typeof value !== 'string' || !/^[ybndrfg8ejkmcpqxot1uwisza345h769]{26}$/u.test(value)) { throw new TypeError('Invalid ID'); }

	return value;
}

function date(value: unknown): string {
	const result = text(value, 64);

	if (!/^\d{4}-\d\d-\d\dT/u.test(result) || !Number.isFinite(Date.parse(result))) { throw new TypeError('Invalid date'); }

	return result;
}

function count(value: unknown): number {
	if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) { throw new TypeError('Invalid count'); }

	return value;
}

function member<const T extends string>(value: unknown, values: readonly T[]): T {
	if (!values.includes(value as T)) { throw new TypeError('Invalid enum'); }

	return value as T;
}

function list<T>(value: unknown, max: number, parse: (entry: unknown) => T): readonly T[] {
	if (!Array.isArray(value) || value.length > max) { throw new TypeError('Invalid collection'); }

	return Object.freeze(value.map(parse));
}

function optional<T>(value: unknown, parse: (value: unknown) => T): T | null {
	return value === null ? null : parse(value);
}

function bounded(value: unknown): BoundedCount {
	const v = object(value);
	if (typeof v.atLeast !== 'boolean') { throw new TypeError('Invalid bound'); }

	return Object.freeze({ count: count(v.count), atLeast: v.atLeast });
}

function cursorOf(value: unknown): { readonly nextCursor?: string } {
	return value === undefined ? {} : { nextCursor: text(value) };
}

export function isExamManagementKind(kind: unknown): kind is ExamManagementIntent['kind'] {
	return (
		kind === 'exams' ||
		kind === 'sittings' ||
		kind === 'submissions' ||
		kind === 'exam' ||
		kind === 'sitting' ||
		kind === 'review' ||
		kind === 'units'
	);
}

/** Whether an exam capability intent is one of the Exams area's reads. */
export function isExamManagementIntent(intent: {
	readonly kind: string;
}): intent is ExamManagementIntent {
	return isExamManagementKind(intent.kind);
}

export function validateExamManagementIntent(value: unknown): ExamManagementIntent {
	const v = object(value);
	const kind = member(v.kind, [
		'exams',
		'sittings',
		'submissions',
		'exam',
		'sitting',
		'review',
		'units'
	]);

	if (kind === 'units') {
		if (Object.keys(v).some((key) => key !== 'kind')) { throw new TypeError('Unexpected intent field'); }

		return { kind };
	}

	if (kind === 'review') {
		if (Object.keys(v).some((key) => key !== 'kind' && key !== 'submissionId')) { throw new TypeError('Unexpected intent field'); }

		return { kind, submissionId: id(v.submissionId) };
	}

	if (kind === 'sitting') {
		if (Object.keys(v).some((key) => !['kind', 'examId', 'sittingId'].includes(key))) { throw new TypeError('Unexpected intent field'); }

		return { kind, examId: id(v.examId), sittingId: id(v.sittingId) };
	}

	if (kind === 'exam') {
		if (Object.keys(v).some((key) => key !== 'kind' && key !== 'examId')) { throw new TypeError('Unexpected intent field'); }

		return { kind, examId: id(v.examId) };
	}

	const keys =
		kind === 'exams'
			? ['kind', 'tab', 'find', 'sittings', 'cursor']
			: kind === 'sittings'
				? ['kind', 'window', 'cursor']
				: ['kind', 'cursor'];

	if (Object.keys(v).some((key) => !keys.includes(key))) { throw new TypeError('Unexpected intent field'); }

	const cursor = v.cursor === undefined ? undefined : text(v.cursor);
	if (cursor === '') { throw new TypeError('Empty cursor'); }
	const page = cursor === undefined ? {} : { cursor };

	if (kind === 'exams') {
		const find = v.find === undefined ? undefined : text(v.find, EXAM_FIND_MAX).trim();
		if (find === '') { throw new TypeError('Empty find'); }

		return {
			kind,
			tab: member(v.tab, examTabs),
			...(find === undefined ? {} : { find }),
			...(v.sittings === undefined
				? {}
				: { sittings: member(v.sittings, examSittingFilters) }),
			...page
		};
	}

	if (kind === 'sittings') { return { kind, window: member(v.window, sittingWindows), ...page }; }

	return { kind, ...page };
}

export function validateExamManagementResponse(value: unknown): ExamManagementResponse {
	const v = object(value);

	switch (v.kind) {
		case 'units':
			return {
				kind: 'units',
				items: list(v.items, UNITS_MAX, (entry) => {
					const u = object(entry);

					return Object.freeze({ id: id(u.id), name: text(u.name, 200) });
				})
			};
		case 'exams':
			return {
				kind: 'exams',
				items: list(v.items, MANAGEMENT_PAGE_SIZE, (entry) => {
					const e = object(entry);
					const sitting = optional(e.sitting, (value) => {
						const s = object(value);

						return Object.freeze({
							id: id(s.id),
							className: text(s.className),
							state: member(s.state, managedSittingStates),
							startsAt: date(s.startsAt),
							endsAt: date(s.endsAt)
						});
					});

					return Object.freeze({
						id: id(e.id),
						title: text(e.title, 200),
						unit: text(e.unit),
						sittingCount: count(e.sittingCount),
						sitting,
						needsAttention: optional(e.needsAttention, bounded),
						toReview: optional(e.toReview, bounded),
						updatedAt: date(e.updatedAt),
						owner: optional(e.owner, (value) => text(value))
					});
				}),
				total: optional(v.total, bounded),
				...cursorOf(v.nextCursor)
			};
		case 'sittings':
			return {
				kind: 'sittings',
				serverTime: date(v.serverTime),
				items: list(v.items, MANAGEMENT_PAGE_SIZE, (entry) => {
					const e = object(entry);

					return Object.freeze({
						id: id(e.id),
						examId: id(e.examId),
						examTitle: text(e.examTitle, 200),
						className: text(e.className),
						state: member(e.state, managedSittingStates),
						startsAt: date(e.startsAt),
						endsAt: date(e.endsAt),
						needsAttention: optional(e.needsAttention, count),
						candidates: optional(e.candidates, (value) => {
							const c = object(value);

							return Object.freeze({
								total: count(c.total),
								working: count(c.working),
								notStarted: count(c.notStarted),
								submitted: count(c.submitted),
								stopped: count(c.stopped)
							});
						})
					});
				}),
				...cursorOf(v.nextCursor)
			};
		case 'submissions':
			return {
				kind: 'submissions',
				items: list(v.items, MANAGEMENT_PAGE_SIZE, (entry) => {
					const e = object(entry);
					const candidate = object(e.candidate);

					return Object.freeze({
						id: id(e.id),
						examId: id(e.examId),
						examTitle: text(e.examTitle, 200),
						sittingId: id(e.sittingId),
						attemptId: id(e.attemptId),
						candidate: Object.freeze({
							name: text(candidate.name),
							username: optional(candidate.username, (value) => text(value, 256))
						}),
						submittedAt: date(e.submittedAt),
						flagCount: count(e.flagCount),
						review: member(e.review, reviewStates),
						release: member(e.release, releaseStates)
					});
				}),
				total: optional(v.total, count),
				...cursorOf(v.nextCursor)
			};
		case 'exam':
			return validateExamDetail(v);

		case 'review': {
			const files = optional(v.files, (value) => {
				const f = object(value);

				return Object.freeze({ count: count(f.count), bytes: count(f.bytes) });
			});

			return Object.freeze({
				kind: 'review',
				submissionId: id(v.submissionId),
				examId: id(v.examId),
				sittingId: id(v.sittingId),
				attemptId: id(v.attemptId),
				receiptCode: optional(v.receiptCode, (value) => text(value, 64)),
				submittedAt: optional(v.submittedAt, date),
				files,
				gaps: count(v.gaps),
				deliveryRevision: count(v.deliveryRevision),
				review: optional(v.review, (value) => {
					const r = object(value);

					return Object.freeze({
						id: id(r.id),
						revision: count(r.revision),
						state: member(r.state, ['draft', 'finalized'] as const),
						release: member(r.release, releaseStates),
						notes: text(r.notes, 3000),
						remarks: text(r.remarks, 8192),
						finalizedAt: optional(r.finalizedAt, date),
						releasedAt: optional(r.releasedAt, date)
					});
				}),
				flags: list(v.flags, 200, (entry) => {
					const f = object(entry);

					return Object.freeze({
						id: id(f.id),
						summary: text(f.summary, 1000),
						source: text(f.source, 128),
						at: date(f.at),
						evidence: count(f.evidence),
						decision: optional(f.decision, (value) => {
							const d = object(value);

							return Object.freeze({
								outcome: member(d.outcome, flagOutcomes),
								revision: count(d.revision),
								rationale: text(d.rationale, 1000)
							});
						})
					});
				})
			});
		}

		case 'sitting':
			return Object.freeze({
				kind: 'sitting',
				id: id(v.id),
				examId: id(v.examId),
				examTitle: text(v.examTitle, 200),
				className: optional(v.className, (value) => text(value)),
				state: member(v.state, managedSittingStates),
				startsAt: date(v.startsAt),
				endsAt: date(v.endsAt),
				joinOpensAt: optional(v.joinOpensAt, date),
				joinClosesAt: optional(v.joinClosesAt, date),
				pausedAt: optional(v.pausedAt, date),
				version: optional(v.version, count),
				revision: count(v.revision),
				serverTime: date(v.serverTime),
				candidates: list(v.candidates, 200, (entry) => {
					const c = object(entry);

					return Object.freeze({
						name: text(c.name),
						username: optional(c.username, (value) => text(value, 256)),
						presence: member(c.presence, presenceStates),
						seenAt: optional(c.seenAt, date),
						lookAt: count(c.lookAt),
						blocked: bool(c.blocked),
						suspension: optional(c.suspension, (value) => text(value, 64)),
						setup: optional(c.setup, (value) => member(value, desktopSetups)),
						attempt: optional(c.attempt, (value) => {
							const a = object(value);

							return Object.freeze({ id: id(a.id), revision: count(a.revision) });
						}),
						suspensionId: optional(c.suspensionId, id),
						reallowAvailable: bool(c.reallowAvailable)
					});
				}),
				partial: bool(v.partial)
			});
		default:
			throw new TypeError('Unexpected response');
	}
}

function bool(value: unknown): boolean {
	if (typeof value !== 'boolean') { throw new TypeError('Invalid boolean'); }

	return value;
}

function validateExamDetail(v: Record<string, unknown>): ExamManagementResponse {
	const rules = object(v.rules);
	const browser = object(rules.browser);
	const focus = object(rules.focus);
	const execution = object(rules.execution);
	const assistant = object(rules.assistant);

	return Object.freeze({
		kind: 'exam',
		id: id(v.id),
		title: text(v.title, 200),
		version: optional(v.version, count),
		changedSinceVersion: bool(v.changedSinceVersion),
		updatedAt: date(v.updatedAt),
		instructions: text(v.instructions, 262_144),
		files: list(v.files, 200, (entry) => {
			const f = object(entry);

			return Object.freeze({
				id: id(f.id),
				name: text(f.name, 256),
				mediaType: text(f.mediaType, 128),
				size: count(f.size)
			});
		}),
		starterFiles: list(v.starterFiles, 200, (entry) => {
			const f = object(entry);

			return Object.freeze({
				path: text(f.path, 1024),
				directory: bool(f.directory),
				size: optional(f.size, count)
			});
		}),
		rules: Object.freeze({
			browser: Object.freeze({
				enabled: bool(browser.enabled),
				sites: list(browser.sites, 200, (entry) => {
					const site = object(entry);

					return Object.freeze({
						label: optional(site.label, (value) => text(value, 256)),
						address: text(site.address, 2048),
						followRedirects: bool(site.followRedirects),
						flagWhenBlocked: bool(site.flagWhenBlocked)
					});
				})
			}),
			focus: Object.freeze({
				enabled: bool(focus.enabled),
				minimumSeconds: count(focus.minimumSeconds),
				count: count(focus.count),
				windowMinutes: count(focus.windowMinutes),
				outcome: member(focus.outcome, focusOutcomes)
			}),
			checks: list(rules.checks, 64, (entry) => {
				const check = object(entry);

				return Object.freeze({
					id: text(check.id, 64),
					mode: member(check.mode, checkModes),
					outcome: optional(check.outcome, (value) => text(value, 64))
				});
			}),
			screenRecording: bool(rules.screenRecording),
			execution: Object.freeze({
				enabled: bool(execution.enabled),
				terminals: count(execution.terminals)
			}),
			assistant: Object.freeze({ level: member(assistant.level, assistantLevels) })
		}),
		sittings: list(v.sittings, 200, (entry) => {
			const sitting = object(entry);

			return Object.freeze({
				id: id(sitting.id),
				className: optional(sitting.className, (value) => text(value)),
				state: member(sitting.state, managedSittingStates),
				startsAt: date(sitting.startsAt),
				endsAt: date(sitting.endsAt),
				candidates: optional(sitting.candidates, count),
				version: optional(sitting.version, count)
			});
		}),
		versions: list(v.versions, 200, (entry) => {
			const version = object(entry);

			return Object.freeze({
				number: count(version.number),
				publishedAt: date(version.publishedAt),
				publishedBy: optional(version.publishedBy, (value) => text(value)),
				correction: bool(version.correction)
			});
		}),
		managers: list(v.managers, 200, (entry) => {
			const manager = object(entry);

			return Object.freeze({
				name: text(manager.name),
				owner: bool(manager.owner),
				creator: bool(manager.creator),
				addedBy: optional(manager.addedBy, (value) => text(value)),
				addedAt: date(manager.addedAt)
			});
		})
	});
}
