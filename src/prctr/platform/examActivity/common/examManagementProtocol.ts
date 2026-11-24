/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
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
	| { readonly kind: 'exams'; readonly tab: ExamTab; readonly cursor?: string }
	| { readonly kind: 'sittings'; readonly window: SittingWindow; readonly cursor?: string }
	| { readonly kind: 'submissions'; readonly cursor?: string };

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

export type ExamManagementResponse =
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
function bounded(value: unknown): BoundedCount {
	const v = object(value);
	if (typeof v.atLeast !== 'boolean') throw new TypeError('Invalid bound');
	return Object.freeze({ count: count(v.count), atLeast: v.atLeast });
}
function cursorOf(value: unknown): { readonly nextCursor?: string } {
	return value === undefined ? {} : { nextCursor: text(value) };
}

export function isExamManagementKind(kind: unknown): kind is ExamManagementIntent['kind'] {
	return kind === 'exams' || kind === 'sittings' || kind === 'submissions';
}

/** Whether an exam capability intent is one of the Exams area's reads. */
export function isExamManagementIntent(intent: {
	readonly kind: string;
}): intent is ExamManagementIntent {
	return isExamManagementKind(intent.kind);
}

export function validateExamManagementIntent(value: unknown): ExamManagementIntent {
	const v = object(value);
	const kind = member(v.kind, ['exams', 'sittings', 'submissions']);
	const keys =
		kind === 'exams'
			? ['kind', 'tab', 'cursor']
			: kind === 'sittings'
				? ['kind', 'window', 'cursor']
				: ['kind', 'cursor'];
	if (Object.keys(v).some((key) => !keys.includes(key)))
		throw new TypeError('Unexpected intent field');
	const cursor = v.cursor === undefined ? undefined : text(v.cursor);
	if (cursor === '') throw new TypeError('Empty cursor');
	const page = cursor === undefined ? {} : { cursor };
	if (kind === 'exams') return { kind, tab: member(v.tab, examTabs), ...page };
	if (kind === 'sittings') return { kind, window: member(v.window, sittingWindows), ...page };
	return { kind, ...page };
}

export function validateExamManagementResponse(value: unknown): ExamManagementResponse {
	const v = object(value);
	switch (v.kind) {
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
		default:
			throw new TypeError('Unexpected response');
	}
}
