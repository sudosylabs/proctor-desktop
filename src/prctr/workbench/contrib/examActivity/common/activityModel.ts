/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ExamActivity } from '../../../../platform/examActivity/common/examActivityProtocol.js';

/** Recently handed-in exams Home lists before "All exams". */
export const RECENT_LIMIT = 4;

/**
 * What the exam at the top of Home is doing, as the boards draw it. The server's access state
 * decides it; Desktop never infers that an exam may be entered.
 */
export type NextExamState =
	/** Not open yet: the clock counts down to when joining opens. */
	| 'scheduled'
	/** The join window is open but the exam has not started: checks can run now. */
	| 'waiting'
	| 'open'
	| 'inProgress'
	/** The candidate's attempt stopped and waits for an invigilator. */
	| 'stopped'
	/** An invigilator let the candidate back in. */
	| 'reallowed'
	| 'paused'
	/** Another unfinished attempt is in the way. */
	| 'blocked';

export interface NextExam {
	readonly exam: ExamActivity;
	readonly state: NextExamState;
	/** When the clock reaches zero: the opening for a scheduled exam, otherwise the end. */
	readonly clockTarget: number;
	/** Elapsed share of the sitting, 0–100; a scheduled exam's track stays empty. */
	readonly progress: number;
	/** The unfinished exam in the way, for a blocked one. */
	readonly blockedBy?: ExamActivity;
}

const time = (value: string): number => Date.parse(value);

function nextState(exam: ExamActivity): NextExamState | undefined {
	switch (exam.access) {
		case 'not_open':
			return 'scheduled';
		case 'waiting':
			return 'waiting';
		case 'joinable':
			return 'open';
		case 'resumable':
			return exam.attempt?.reallowedAt !== null && exam.attempt?.state === 'ready'
				? 'reallowed'
				: 'inProgress';
		case 'await_reallow':
			return 'stopped';
		case 'sitting_paused':
			return 'paused';
		case 'blocked_by_other_attempt':
			return 'blocked';
		default:
			return undefined;
	}
}

/** The order Home ranks what is live: work under way first, then what is open, then the soonest. */
const rank: Readonly<Record<NextExamState, number>> = {
	stopped: 0,
	paused: 0,
	reallowed: 0,
	inProgress: 0,
	open: 1,
	blocked: 1,
	waiting: 1,
	scheduled: 2
};

/** The one exam Home leads with, or undefined when nothing is coming up. */
export function nextExam(items: readonly ExamActivity[], now: number): NextExam | undefined {
	let best: { readonly exam: ExamActivity; readonly state: NextExamState } | undefined;
	for (const exam of items) {
		const state = nextState(exam);
		if (state === undefined) continue;
		if (
			best === undefined ||
			rank[state] < rank[best.state] ||
			(rank[state] === rank[best.state] && time(exam.startsAt) < time(best.exam.startsAt))
		)
			best = { exam, state };
	}
	if (best === undefined) return undefined;
	const { exam, state } = best;
	const start = time(exam.startsAt);
	const end = time(exam.endsAt);
	const opens = exam.joinOpensAt === null ? start : time(exam.joinOpensAt);
	const clockTarget = state === 'scheduled' ? opens : state === 'waiting' ? start : end;
	const progress =
		state === 'scheduled' || state === 'waiting' || end <= start
			? 0
			: Math.round(Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)));
	const blockedBy =
		state === 'blocked'
			? items.find((other) => other !== exam && other.activity === 'in_progress')
			: undefined;
	return { exam, state, clockTarget, progress, ...(blockedBy ? { blockedBy } : {}) };
}

/** Whether an exam belongs under Done: handed in, over, or canceled. */
export function isDone(exam: ExamActivity): boolean {
	return (
		exam.sitting === 'canceled' ||
		exam.activity === 'submitted' ||
		exam.activity === 'results_available' ||
		exam.activity === 'past'
	);
}

/** "Coming up": the scheduled and open exams after the one Home leads with, soonest first. */
export function comingUp(
	items: readonly ExamActivity[],
	next: ExamActivity | undefined
): ExamActivity[] {
	return items
		.filter(
			(exam) =>
				exam !== next && (exam.activity === 'upcoming' || exam.activity === 'available')
		)
		.sort((a, b) => time(a.startsAt) - time(b.startsAt));
}

/** "Recently": what was handed in, newest first. */
export function recentlyHandedIn(items: readonly ExamActivity[]): ExamActivity[] {
	return items
		.filter((exam) => exam.submittedAt !== null)
		.sort((a, b) => time(b.submittedAt!) - time(a.submittedAt!))
		.slice(0, RECENT_LIMIT);
}

/** How a status word is coloured: only what is live or needs attention stands out. */
export type ExamWordTone = 'neutral' | 'progress' | 'attention';

/** The status word every Activity list shows for an exam. */
export type ExamWord =
	| 'scheduled'
	| 'open'
	| 'inProgress'
	| 'stopped'
	| 'paused'
	| 'waitingForResult'
	| 'resultReady'
	| 'ended'
	| 'missed'
	| 'canceled'
	| 'notEligible';

export function examWord(exam: ExamActivity): {
	readonly word: ExamWord;
	readonly tone: ExamWordTone;
} {
	if (exam.sitting === 'canceled') return { word: 'canceled', tone: 'neutral' };
	if (exam.access === 'not_eligible') return { word: 'notEligible', tone: 'attention' };
	switch (exam.activity) {
		case 'upcoming':
			return { word: 'scheduled', tone: 'neutral' };
		case 'available':
			return { word: 'open', tone: 'progress' };
		case 'in_progress':
			return exam.access === 'await_reallow'
				? { word: 'stopped', tone: 'attention' }
				: exam.access === 'sitting_paused'
					? { word: 'paused', tone: 'attention' }
					: { word: 'inProgress', tone: 'progress' };
		case 'submitted':
			return { word: 'waitingForResult', tone: 'neutral' };
		case 'results_available':
			return { word: 'resultReady', tone: 'progress' };
		case 'past':
			return exam.submittedAt === null
				? { word: 'missed', tone: 'neutral' }
				: { word: 'ended', tone: 'neutral' };
	}
}

/**
 * The clock's figures: "08:12:40" under a day, whole days beyond it, as the countdown reads
 * from the evening before. Never negative.
 */
export function clockFigures(
	remaining: number
):
	| { readonly kind: 'clock'; readonly text: string }
	| { readonly kind: 'days'; readonly days: number } {
	const seconds = Math.max(0, Math.floor(remaining / 1000));
	if (seconds >= 24 * 3600) return { kind: 'days', days: Math.floor(seconds / (24 * 3600)) };
	const pad = (value: number): string => String(value).padStart(2, '0');
	return {
		kind: 'clock',
		text: `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor((seconds % 3600) / 60))}:${pad(seconds % 60)}`
	};
}

/** Which day an exam falls on, from the person's point of view. */
export function dayOf(value: number, now: number): 'today' | 'tomorrow' | 'yesterday' | 'other' {
	const day = (t: number): number => {
		const d = new Date(t);
		return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
	};
	const difference = Math.round((day(value) - day(now)) / 86_400_000);
	return difference === 0
		? 'today'
		: difference === 1
			? 'tomorrow'
			: difference === -1
				? 'yesterday'
				: 'other';
}
