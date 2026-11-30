/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	object,
	id,
	validateExamActivityResponse,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../vs/platform/examActivity/common/examActivityProtocol.js';

/** Select only candidate-visible fields; never forward raw server objects to the renderer. */
export function readExamActivityWire(
	intent: ExamActivityIntent,
	value: unknown,
	principalId: string,
	registrationId: string
): ExamActivityResponse {
	const v = object(value);
	if (intent.kind === 'context') {
		if (
			id(object(v.user).id) !== principalId ||
			v.current_desktop_registration_id !== registrationId
		)
			throw new TypeError('Context binding mismatch');
		return validateExamActivityResponse({
			kind: 'context',
			context: {
				areas: v.available_product_areas,
				noAffiliation: v.no_current_affiliation,
				noAccess: v.no_assigned_access,
				moreScopes: v.management_scopes_has_more,
				scopes: Array.isArray(v.management_scopes)
					? v.management_scopes.map((value) => {
							const s = object(value);
							return { id: s.scope_id, name: s.display_name, kind: s.scope_type };
						})
					: undefined
			}
		});
	}
	if (intent.kind === 'result') {
		if (v.exam_attempt_id !== intent.attemptId) throw new TypeError('Result binding mismatch');
		return validateExamActivityResponse({
			kind: 'result',
			attemptId: v.exam_attempt_id,
			releasedAt: v.released_at,
			remarks: v.student_remarks_markdown
		});
	}
	return validateExamActivityResponse({
		kind: 'activity',
		serverTime: v.server_time,
		nextCursor: v.next_cursor,
		items: Array.isArray(v.items)
			? v.items.map((value) => {
					const e = object(value);
					const attempt = e.attempt === null ? null : object(e.attempt);
					const submission = e.submission === null ? null : object(e.submission);
					const joinWindow =
						e.join_window === undefined || e.join_window === null
							? undefined
							: object(e.join_window);
					return {
						sittingId: e.exam_sitting_id,
						title: e.title,
						academicUnit: object(e.academic_unit).display_name,
						className: object(e.class).display_name,
						startsAt: e.scheduled_start_at,
						endsAt: e.scheduled_end_at,
						sitting: e.sitting_state,
						joinOpensAt: joinWindow?.opens_at ?? null,
						joinClosesAt: joinWindow?.closes_at ?? null,
						activity: e.activity_state,
						access: e.access_state,
						actions: e.allowed_actions,
						attemptId: attempt === null ? null : attempt.id,
						attempt:
							attempt === null
								? null
								: {
										state: attempt.state,
										savedAt: attempt.last_saved_at ?? null,
										suspendedAt: attempt.suspended_at ?? null,
										reallowedAt: attempt.reallowed_at ?? null,
										suspensionReason: attempt.suspension_reason_code ?? null
									},
						submittedAt: submission === null ? null : submission.submitted_at,
						receiptCode: submission === null ? null : submission.receipt_code,
						handedIn: submission === null ? null : submission.provenance,
						resultReleasedAt: e.result === null ? null : object(e.result).released_at
					};
				})
			: undefined
	});
}
