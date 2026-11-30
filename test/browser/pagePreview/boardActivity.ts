/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	ExamActivity,
	ExamActivityClient,
	ExamActivityIntent,
	ExamActivityResponse
} from '../../../src/prctr/platform/examActivity/common/examActivityProtocol.ts';
import type { ProductArea } from '../../../src/prctr/platform/identity/common/authenticatedIdentity.ts';
import { BOARD_NOW } from './boardData.ts';
import { boardExams } from './boardExams.ts';
import { boardRecords } from './boardRecords.ts';

/** A z-base-32 id, as Activity's server ids are. */
const ALPHABET = 'ybndrfg8ejkmcpqxot1uwisza345h769';
const boardId = (seed: number): string =>
	`${'y'.repeat(22)}${[...String(seed).padStart(4, '1')].map((digit) => ALPHABET[Number(digit) + 1]).join('')}`;

/* Daniel Mensah's exams as the Activity boards draw them, at the boards' moment. */
const iso = (time: number): string => new Date(time).toISOString();
const at = (month: number, day: number, hour: number, minute = 0): number =>
	Date.UTC(2026, month, day, hour, minute);

const EXAMS: readonly ExamActivity[] = [
	[
		'Databases midterm',
		'Databases evening (CS204E)',
		at(10, 9, 18),
		at(10, 9, 20),
		'upcoming',
		'not_open'
	],
	[
		'Algorithms final',
		'Algorithms (CS201)',
		at(10, 10, 9),
		at(10, 10, 12),
		'upcoming',
		'not_open'
	],
	[
		'Linear Algebra quiz 3',
		'Linear Algebra (MA101)',
		at(11, 2, 14),
		at(11, 2, 14, 45),
		'upcoming',
		'not_open'
	],
	[
		'Programming 1 quiz 4',
		'Programming 1 (CS101)',
		at(10, 6, 9),
		at(10, 6, 10, 41),
		'results_available',
		'result_available'
	],
	[
		'Networks lab test',
		'Networks (CS350)',
		at(10, 4, 14),
		at(10, 4, 15, 41),
		'submitted',
		'submitted'
	]
].map(([title, className, start, end, activity, access], index) => ({
	sittingId: boardId(2000 + index),
	title: title as string,
	academicUnit: 'Computer Science',
	className: className as string,
	startsAt: iso(start as number),
	endsAt: iso(end as number),
	sitting: activity === 'upcoming' ? 'scheduled' : 'closed',
	// Candidates may join ten minutes early to check their computer.
	joinOpensAt: iso((start as number) - 10 * 60_000),
	joinClosesAt: iso((start as number) + 30 * 60_000),
	activity: activity as ExamActivity['activity'],
	access: access as ExamActivity['access'],
	actions: activity === 'results_available' ? ['view_result'] : [],
	attemptId: activity === 'upcoming' ? null : boardId(2100 + index),
	attempt:
		activity === 'upcoming'
			? null
			: {
					state: 'submitted',
					savedAt: iso(end as number),
					suspendedAt: null,
					reallowedAt: null,
					suspensionReason: null
				},
	submittedAt: activity === 'upcoming' ? null : iso(end as number),
	// Receipts as the boards print them, in the server's groups of four.
	receiptCode: activity === 'upcoming' ? null : `R3MP-A61${index}-9C4T-27QX`,
	handedIn: activity === 'upcoming' ? null : 'candidate_submitted',
	resultReleasedAt: activity === 'results_available' ? iso(BOARD_NOW - 86_400_000) : null
}));

/** Activity answering the boards' reads. */
export class BoardActivity implements ExamActivityClient {
	constructor(private readonly areas: readonly ProductArea[]) {}

	async request(intent: ExamActivityIntent): Promise<ExamActivityResponse> {
		switch (intent.kind) {
			case 'context':
				return {
					kind: 'context',
					context: {
						areas: this.areas,
						scopes: [
							{
								id: boardId(9000),
								kind: 'institution',
								name: 'Northbridge University'
							}
						],
						moreScopes: false,
						noAccess: false,
						noAffiliation: false
					}
				};
			case 'activity':
				return { kind: 'activity', serverTime: iso(BOARD_NOW), items: EXAMS };
			case 'result':
				return {
					kind: 'result',
					attemptId: intent.attemptId,
					releasedAt: iso(BOARD_NOW - 86_400_000),
					remarks: 'Well structured answers. Revisit question 3 on recursion.'
				};
			case 'createExam':
				return { kind: 'created', id: boardId(9100) };
			case 'sittingChange':
			case 'attemptChange':
			case 'reviewChange':
			case 'waiveReview':
				return { kind: 'changed' };
			case 'exportSubmission':
				return { kind: 'created', id: boardId(9200) };
			case 'saveSubmissionExport':
				return {
					kind: 'saved',
					fileName: 'dmensah-databases-midterm.zip',
					folder: 'Downloads'
				};
			case 'reviewUse':
			case 'transcript':
			case 'timeline':
			case 'submissionExport':
				return boardRecords(intent);
			default:
				return boardExams(intent);
		}
	}
}
