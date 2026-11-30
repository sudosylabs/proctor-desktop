/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	ManagedExam,
	ManagedSitting,
	SubmissionToReview
} from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { dayOf } from './activityModel.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** What a sitting's clock reads in the Exams lists. */
export type SittingClock =
	| { readonly kind: 'left'; readonly remaining: number }
	| { readonly kind: 'paused' }
	| { readonly kind: 'closing' }
	| { readonly kind: 'opensIn'; readonly hours: number; readonly minutes: number }
	| { readonly kind: 'opensTomorrow' }
	| { readonly kind: 'inDays'; readonly days: number }
	| { readonly kind: 'ended' };

export function sittingClock(
	sitting: Pick<ManagedSitting, 'state' | 'startsAt' | 'endsAt'>,
	now: number
): SittingClock {
	switch (sitting.state) {
		case 'open':
			return { kind: 'left', remaining: Math.max(0, Date.parse(sitting.endsAt) - now) };
		case 'paused':
			return { kind: 'paused' };
		case 'closing':
			return { kind: 'closing' };
		case 'scheduled': {
			const start = Date.parse(sitting.startsAt);
			const until = Math.max(0, start - now);
			const day = dayOf(start, now);
			if (day === 'today' || until < 12 * HOUR)
				return {
					kind: 'opensIn',
					hours: Math.floor(until / HOUR),
					minutes: Math.floor((until % HOUR) / MINUTE)
				};
			if (day === 'tomorrow') return { kind: 'opensTomorrow' };
			return { kind: 'inDays', days: Math.max(1, Math.round(until / DAY)) };
		}
		default:
			return { kind: 'ended' };
	}
}

/** What, if anything, an exam needs from its manager now. */
export type ExamNeed =
	| { readonly kind: 'lookAt'; readonly count: number; readonly atLeast: boolean }
	| { readonly kind: 'review'; readonly count: number; readonly atLeast: boolean }
	| { readonly kind: 'nothing' };

export function examNeed(exam: Pick<ManagedExam, 'needsAttention' | 'toReview'>): ExamNeed {
	if (exam.needsAttention !== null && exam.needsAttention.count > 0)
		return { kind: 'lookAt', ...exam.needsAttention };
	if (exam.toReview !== null && exam.toReview.count > 0)
		return { kind: 'review', ...exam.toReview };
	return { kind: 'nothing' };
}

/** Sittings by the day they start, soonest first, each day's sittings by start time. */
export function sittingsByDay(
	sittings: readonly ManagedSitting[]
): { readonly day: number; readonly sittings: readonly ManagedSitting[] }[] {
	const days = new Map<number, ManagedSitting[]>();
	for (const sitting of [...sittings].sort(
		(a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)
	)) {
		const start = new Date(Date.parse(sitting.startsAt));
		const day = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
		const list = days.get(day) ?? [];
		list.push(sitting);
		days.set(day, list);
	}
	return [...days].map(([day, list]) => ({ day, sittings: list }));
}

/** Submissions by the exam they belong to, keeping the server's order within each. */
export function submissionsByExam(submissions: readonly SubmissionToReview[]): {
	readonly examId: string;
	readonly examTitle: string;
	readonly items: readonly SubmissionToReview[];
}[] {
	const groups = new Map<string, { examTitle: string; items: SubmissionToReview[] }>();
	for (const submission of submissions) {
		const group = groups.get(submission.examId) ?? {
			examTitle: submission.examTitle,
			items: []
		};
		group.items.push(submission);
		groups.set(submission.examId, group);
	}
	return [...groups].map(([examId, group]) => ({ examId, ...group }));
}
