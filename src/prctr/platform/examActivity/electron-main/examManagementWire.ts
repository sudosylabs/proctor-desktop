/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import {
	validateExamManagementResponse,
	type ExamManagementIntent,
	type ExamManagementResponse
} from '../common/examManagementProtocol.js';

function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value))
		throw new TypeError('Expected an object');
	return value as Record<string, unknown>;
}
const items = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const name = (value: unknown): unknown =>
	value === undefined || value === null ? null : (object(value).display_name ?? null);
const bounded = (count: unknown, atLeast: unknown): unknown =>
	count === undefined || count === null ? null : { count, atLeast: atLeast === true };
const sum = (...values: unknown[]): number =>
	values.reduce<number>((total, value) => total + (typeof value === 'number' ? value : 0), 0);

/** The server's operation and query for one Exams read. */
export function examManagementRequest(
	intent: ExamManagementIntent,
	limit: number
):
	| { readonly operation: 'listExams'; readonly query: Record<string, unknown> }
	| { readonly operation: 'listExamSittingsAcrossExams'; readonly query: Record<string, unknown> }
	| { readonly operation: 'listSubmissions'; readonly query: Record<string, unknown> } {
	const page = { limit, ...(intent.cursor === undefined ? {} : { cursor: intent.cursor }) };
	switch (intent.kind) {
		case 'exams':
			return {
				operation: 'listExams',
				query: {
					...page,
					archive_state: intent.tab === 'archived' ? 'archived' : 'active',
					...(intent.tab === 'archived' ? {} : { has_sittings: intent.tab === 'active' })
				}
			};
		case 'sittings':
			return {
				operation: 'listExamSittingsAcrossExams',
				query: {
					...page,
					state: intent.window === 'live' ? ['open', 'paused', 'closing'] : ['scheduled']
				}
			};
		case 'submissions':
			return {
				operation: 'listSubmissions',
				query: { ...page, review_state: ['none', 'draft'], sort: 'submitted' }
			};
	}
}

/** Select only what the Exams pages show; never forward raw server objects to the renderer. */
export function readExamManagementWire(
	intent: ExamManagementIntent,
	value: unknown
): ExamManagementResponse {
	const v = object(value);
	switch (intent.kind) {
		case 'exams':
			return validateExamManagementResponse({
				kind: 'exams',
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const sitting =
						e.sitting_summary === null || e.sitting_summary === undefined
							? null
							: object(e.sitting_summary);
					return {
						id: e.id,
						title: e.title,
						unit: e.academic_unit_display_name,
						sittingCount: e.sitting_count,
						sitting:
							sitting === null
								? null
								: {
										id: sitting.id,
										className: sitting.class_display_name,
										state: sitting.state,
										startsAt: sitting.scheduled_start_at,
										endsAt: sitting.scheduled_end_at
									},
						needsAttention: bounded(
							e.needs_attention_count,
							e.needs_attention_count_is_lower_bound
						),
						toReview: bounded(
							e.pending_review_count,
							e.pending_review_count_is_lower_bound
						),
						updatedAt: e.updated_at,
						owner: name(e.owner)
					};
				}),
				total: bounded(v.total, v.total_is_lower_bound),
				nextCursor: v.next_cursor ?? undefined
			});
		case 'sittings':
			return validateExamManagementResponse({
				kind: 'sittings',
				serverTime: v.server_time,
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const counts =
						e.counts === undefined || e.counts === null ? null : object(e.counts);
					const presence = counts === null ? null : object(counts.by_presence_state);
					return {
						id: e.id,
						examId: object(e.exam).id,
						examTitle: object(e.exam).display_name,
						className: object(e.class).display_name,
						state: e.state,
						startsAt: e.scheduled_start_at,
						endsAt: e.scheduled_end_at,
						needsAttention: e.needs_attention_count ?? null,
						candidates:
							counts === null || presence === null
								? null
								: {
										total: counts.total,
										working: sum(presence.connected, presence.reconnecting),
										notStarted: sum(presence.not_started, presence.ready),
										submitted: sum(presence.submitted),
										stopped: sum(presence.suspended, presence.lease_expired)
									}
					};
				}),
				nextCursor: v.next_cursor ?? undefined
			});
		case 'submissions':
			return validateExamManagementResponse({
				kind: 'submissions',
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const candidate = object(e.candidate);
					const review =
						e.review === undefined || e.review === null ? null : object(e.review);
					return {
						id: e.submission_id,
						examId: e.exam_id,
						examTitle: name(e.exam) ?? '',
						sittingId: e.exam_sitting_id,
						attemptId: e.exam_attempt_id,
						candidate: {
							name: candidate.display_name ?? candidate.username ?? '',
							username: candidate.username ?? null
						},
						submittedAt: e.submitted_at,
						flagCount: e.flag_count,
						review: review?.state ?? 'none',
						release: review?.release_state ?? 'withheld'
					};
				}),
				total: v.counts === undefined || v.counts === null ? null : object(v.counts).total,
				nextCursor: v.next_cursor ?? undefined
			});
	}
}
