/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	SubmissionReviewDetail,
	ManagedSittingDetail,
	ManagedExamDetail,
	ExamManagementIntent,
	ExamManagementResponse,
	ManagedExam,
	ManagedSitting,
	SubmissionToReview
} from '../../../src/prctr/platform/examActivity/common/examManagementProtocol.ts';
import { BOARD_NOW } from './boardData.ts';

/* The Exams boards' data, Amara Okafor's exams, at the boards' moment. */
const ALPHABET = 'ybndrfg8ejkmcpqxot1uwisza345h769';
const boardId = (seed: number): string =>
	`${'e'.repeat(22)}${[...String(seed).padStart(4, '1')].map((digit) => ALPHABET[Number(digit) + 1]).join('')}`;
const iso = (time: number): string => new Date(time).toISOString();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Midnight of the boards' day, so sittings land on the boards' times of day. */
const TODAY = BOARD_NOW - (BOARD_NOW % DAY);
const at = (day: number, hour: number, minute = 0): number =>
	TODAY + day * DAY + hour * HOUR + minute * 60_000;

const sitting = (
	id: number,
	className: string,
	state: ManagedSitting['state'],
	start: number,
	end: number
): NonNullable<ManagedExam['sitting']> => ({
	id: boardId(id),
	className,
	state,
	startsAt: iso(start),
	endsAt: iso(end)
});

const exam = (
	index: number,
	title: string,
	unit: string,
	sittingCount: number,
	current: ManagedExam['sitting'],
	needsAttention: number | null,
	toReview: number | null
): ManagedExam => ({
	id: boardId(3000 + index),
	title,
	unit,
	sittingCount,
	sitting: current,
	needsAttention: needsAttention === null ? null : { count: needsAttention, atLeast: false },
	toReview: toReview === null ? null : { count: toReview, atLeast: false },
	updatedAt: iso(BOARD_NOW - (index + 1) * DAY),
	owner: 'Amara Okafor'
});

const ACTIVE: readonly ManagedExam[] = [
	exam(
		0,
		'Databases midterm',
		'Computer Science',
		3,
		sitting(
			4000,
			'Databases (CS204)',
			'open',
			at(0, 11),
			BOARD_NOW + HOUR + 12 * 60_000 + 40_000
		),
		2,
		0
	),
	exam(
		1,
		'Algorithms final',
		'Computer Science',
		1,
		sitting(4001, 'Algorithms (CS201)', 'scheduled', at(1, 9), at(1, 12)),
		0,
		0
	),
	exam(
		2,
		'Linear Algebra quiz 3',
		'Mathematics',
		1,
		sitting(4002, 'Linear Algebra (MA101)', 'scheduled', at(23, 14), at(23, 14, 45)),
		0,
		0
	),
	exam(
		3,
		'Programming 1 quiz 4',
		'Computer Science',
		4,
		sitting(4003, 'Programming 1 (CS101)', 'closed', at(-4, 10), at(-4, 11)),
		0,
		31
	),
	exam(
		4,
		'Networks lab test',
		'Computer Science',
		2,
		sitting(4004, 'Networks (CS310)', 'closed', at(-12, 14), at(-12, 16)),
		0,
		0
	),
	exam(
		5,
		'Statistics midterm',
		'Mathematics',
		1,
		sitting(4005, 'Statistics (MA220)', 'closed', at(-18, 9), at(-18, 11)),
		0,
		0
	)
];

const NOT_SCHEDULED: readonly ManagedExam[] = [
	{
		...exam(6, 'Data Mining coursework', 'Computer Science', 0, null, null, null),
		updatedAt: iso(BOARD_NOW - 4 * HOUR)
	},
	{
		...exam(7, 'Software Design project review', 'Computer Science', 0, null, null, null),
		owner: 'Ahmed Farouk',
		updatedAt: iso(BOARD_NOW - 6 * DAY)
	}
];

const LIVE: readonly ManagedSitting[] = [
	{
		id: boardId(4000),
		examId: boardId(3000),
		examTitle: 'Databases midterm',
		className: 'Databases (CS204)',
		state: 'open',
		startsAt: iso(at(0, 11)),
		endsAt: iso(BOARD_NOW + HOUR + 12 * 60_000 + 40_000),
		needsAttention: 2,
		candidates: { total: 62, working: 57, notStarted: 3, submitted: 2, stopped: 0 }
	},
	{
		id: boardId(4010),
		examId: boardId(3010),
		examTitle: 'Algorithms lab test',
		className: 'Algorithms (CS201)',
		state: 'open',
		startsAt: iso(at(0, 10)),
		endsAt: iso(BOARD_NOW + 18 * 60_000 + 5_000),
		needsAttention: 0,
		candidates: { total: 71, working: 40, notStarted: 0, submitted: 31, stopped: 0 }
	}
];

const UPCOMING: readonly ManagedSitting[] = [
	{
		...LIVE[0]!,
		id: boardId(4020),
		className: 'Databases evening (CS204E)',
		state: 'scheduled',
		startsAt: iso(at(0, 18)),
		endsAt: iso(at(0, 20)),
		needsAttention: null,
		candidates: { total: 18, working: 0, notStarted: 18, submitted: 0, stopped: 0 }
	},
	{
		...LIVE[0]!,
		id: boardId(4001),
		examId: boardId(3001),
		examTitle: 'Algorithms final',
		className: 'Algorithms (CS201)',
		state: 'scheduled',
		startsAt: iso(at(1, 9)),
		endsAt: iso(at(1, 12)),
		needsAttention: null,
		candidates: { total: 71, working: 0, notStarted: 71, submitted: 0, stopped: 0 }
	},
	{
		...LIVE[0]!,
		id: boardId(4002),
		examId: boardId(3002),
		examTitle: 'Linear Algebra quiz 3',
		className: 'Linear Algebra (MA101)',
		state: 'scheduled',
		startsAt: iso(at(23, 14)),
		endsAt: iso(at(23, 14, 45)),
		needsAttention: null,
		candidates: { total: 88, working: 0, notStarted: 88, submitted: 0, stopped: 0 }
	}
];

const submission = (
	index: number,
	examIndex: number,
	examTitle: string,
	name: string,
	username: string,
	flags: number,
	review: SubmissionToReview['review'],
	submitted: number
): SubmissionToReview => ({
	id: boardId(5000 + index),
	examId: boardId(3000 + examIndex),
	examTitle,
	sittingId: boardId(4000 + examIndex),
	attemptId: boardId(6000 + index),
	candidate: { name, username },
	submittedAt: iso(submitted),
	flagCount: flags,
	review,
	release: 'withheld'
});

const TO_REVIEW: readonly SubmissionToReview[] = [
	submission(0, 3, 'Programming 1 quiz 4', 'Hiro Tanaka', 'htanaka', 2, 'none', at(-4, 10, 52)),
	submission(1, 3, 'Programming 1 quiz 4', 'Isla Murray', 'imurray', 1, 'draft', at(-4, 10, 58)),
	submission(
		2,
		8,
		'Databases midterm · mock',
		'Daniel Mensah',
		'dmensah',
		3,
		'none',
		at(-14, 9, 55)
	),
	submission(3, 8, 'Databases midterm · mock', 'Ravi Patel', 'rpatel', 3, 'none', at(-14, 9, 57)),
	submission(4, 8, 'Databases midterm · mock', 'Lena Fischer', 'lfischer', 1, 'none', at(-14, 10))
];

const DETAIL: ManagedExamDetail = {
	id: boardId(3000),
	title: 'Databases midterm',
	version: 3,
	changedSinceVersion: false,
	updatedAt: iso(BOARD_NOW - 2 * HOUR),
	instructions:
		'# Databases midterm\n\nYou have two hours. Answer all four questions in the files under `src/`. Save as you go: your work is kept on the server, even if your computer restarts.\n\n## What you may use\n\n- The PostgreSQL documentation, in the exam browser\n- The schema diagram under Files for this exam\n\n```sql\nSELECT name FROM students WHERE year = 2;\n```',
	files: [
		{ id: boardId(7000), name: 'Schema diagram', mediaType: 'image/png', size: 184_000 },
		{ id: boardId(7001), name: 'Sample data', mediaType: 'text/csv', size: 42_000 }
	],
	starterFiles: [
		{ path: 'src', directory: true, size: null },
		{ path: 'src/schema.sql', directory: false, size: 2_048 },
		{ path: 'src/queries.sql', directory: false, size: 1_024 },
		{ path: 'README.md', directory: false, size: 1_024 },
		{ path: 'tests', directory: true, size: null },
		{ path: 'tests/test_queries.py', directory: false, size: 3_072 }
	],
	rules: {
		browser: {
			enabled: true,
			sites: [
				{
					label: 'PostgreSQL documentation',
					address: 'https://www.postgresql.org/docs/16/',
					followRedirects: true,
					flagWhenBlocked: false
				},
				{
					label: 'Course notes',
					address: 'https://notes.northbridge.example/cs204/',
					followRedirects: true,
					flagWhenBlocked: false
				},
				{
					label: 'Python documentation',
					address: 'https://docs.python.org/',
					followRedirects: false,
					flagWhenBlocked: true
				}
			]
		},
		focus: {
			enabled: true,
			minimumSeconds: 3,
			count: 3,
			windowMinutes: 10,
			outcome: 'flag_and_warn'
		},
		checks: [
			{ id: 'process_application', mode: 'enforce', outcome: 'flag_and_suspend' },
			{ id: 'interactive_session', mode: 'enforce', outcome: 'flag_and_suspend' },
			{ id: 'virtualization', mode: 'enforce', outcome: 'flag' },
			{ id: 'printing', mode: 'enforce', outcome: 'flag' },
			{ id: 'clipboard', mode: 'observe', outcome: null },
			{ id: 'removable_storage', mode: 'disabled', outcome: null }
		],
		screenRecording: true,
		execution: { enabled: false, terminals: 2 },
		assistant: { level: 'off' }
	},
	sittings: [
		{
			id: boardId(4000),
			className: 'Databases (CS204)',
			state: 'open',
			startsAt: LIVE[0]!.startsAt,
			endsAt: LIVE[0]!.endsAt,
			candidates: 64,
			version: 3
		},
		{
			id: boardId(4020),
			className: 'Databases evening (CS204E)',
			state: 'scheduled',
			startsAt: iso(at(0, 18)),
			endsAt: iso(at(0, 20)),
			candidates: 18,
			version: 3
		},
		{
			id: boardId(4030),
			className: 'Databases (CS204) · mock',
			state: 'closed',
			startsAt: iso(at(-14, 9)),
			endsAt: iso(at(-14, 10)),
			candidates: 64,
			version: 2
		}
	],
	versions: [
		{
			number: 3,
			publishedAt: iso(BOARD_NOW - 3 * DAY),
			publishedBy: 'Priya Raman',
			correction: false
		},
		{
			number: 2,
			publishedAt: iso(BOARD_NOW - 20 * DAY),
			publishedBy: 'Priya Raman',
			correction: false
		},
		{
			number: 1,
			publishedAt: iso(BOARD_NOW - 40 * DAY),
			publishedBy: 'Priya Raman',
			correction: false
		}
	],
	managers: [
		{
			name: 'Priya Raman',
			owner: true,
			creator: true,
			addedBy: null,
			addedAt: iso(BOARD_NOW - 40 * DAY)
		},
		{
			name: 'Amara Okafor',
			owner: false,
			creator: false,
			addedBy: 'Priya Raman',
			addedAt: iso(BOARD_NOW - 37 * DAY)
		},
		{
			name: 'Wei Zhang',
			owner: false,
			creator: false,
			addedBy: 'Priya Raman',
			addedAt: iso(BOARD_NOW - 37 * DAY)
		}
	]
};

const seen = (seconds: number): string => iso(BOARD_NOW - seconds * 1000);
const candidate = (
	name: string,
	username: string,
	presence: ManagedSittingDetail['candidates'][number]['presence'],
	seenAt: string | null,
	extra: Partial<ManagedSittingDetail['candidates'][number]> = {}
): ManagedSittingDetail['candidates'][number] => ({
	name,
	username,
	presence,
	seenAt,
	lookAt: 0,
	blocked: false,
	suspension: null,
	setup: 'ready',
	attempt: presence === 'not_started' ? null : { id: boardId(6100 + name.length), revision: 4 },
	suspensionId: presence === 'suspended' ? boardId(6200) : null,
	reallowAvailable: presence === 'suspended',
	...extra
});

const SITTING: ManagedSittingDetail = {
	id: boardId(4000),
	examId: boardId(3000),
	examTitle: 'Databases midterm',
	className: 'Databases (CS204)',
	state: 'open',
	startsAt: LIVE[0]!.startsAt,
	endsAt: LIVE[0]!.endsAt,
	joinOpensAt: iso(at(0, 10, 50)),
	joinClosesAt: iso(at(0, 11, 30)),
	pausedAt: null,
	version: 3,
	revision: 5,
	serverTime: iso(BOARD_NOW),
	candidates: [
		candidate('Omar Saleh', 'osaleh', 'connected', seen(2)),
		candidate('Daniel Mensah', 'dmensah', 'connected', seen(3), { lookAt: 1 }),
		candidate('Lena Fischer', 'lfischer', 'reconnecting', seen(40)),
		candidate('Aisha Bello', 'abello', 'suspended', iso(at(0, 11, 31)), {
			suspension: 'focus_policy_review_required'
		}),
		candidate('Marco Rossi', 'mrossi', 'submitted', iso(at(0, 11, 41))),
		candidate('Yuki Sato', 'ysato', 'connected', seen(1)),
		candidate('Chloé Martin', 'cmartin', 'not_started', null),
		candidate('Ravi Patel', 'rpatel', 'connected', seen(4), { blocked: true }),
		candidate('Sara Lindqvist', 'slindqvist', 'connected', seen(6)),
		candidate('Tariq Hassan', 'thassan', 'connected', seen(5))
	],
	partial: false
};

const REVIEW: SubmissionReviewDetail = {
	submissionId: boardId(5002),
	examId: boardId(3008),
	sittingId: boardId(4008),
	attemptId: boardId(6002),
	receiptCode: 'R7K2-Q94M-3XPA-61BD',
	submittedAt: iso(at(-14, 10, 58)),
	files: { count: 6, bytes: 11_000 },
	gaps: 1,
	deliveryRevision: 0,
	review: {
		id: boardId(8000),
		revision: 3,
		state: 'draft',
		release: 'withheld',
		notes: '',
		remarks: 'Well-structured queries. See question 3 on joins.',
		finalizedAt: null,
		releasedAt: null
	},
	flags: [
		['Left the exam window 4 times in 10 minutes', 'Leaving the exam', 4, null],
		['A blocked app was running: TeamViewer', 'Computer checks', 2, null],
		['An app you haven’t allowed was running', 'Computer checks', 2, null],
		['Opened a page that isn’t allowed', 'Exam browser', 1, null],
		['A second display was connected', 'Computer checks', 2, 'dismissed'],
		['The clipboard changed 3 times', 'Computer checks', 3, 'inconclusive']
	].map(([summary, source, evidence, outcome], index) => ({
		id: boardId(8100 + index),
		summary: summary as string,
		source: source as string,
		at: iso(at(-14, 9, 22 + index * 7)),
		evidence: evidence as number,
		decision:
			outcome === null
				? null
				: {
						outcome: outcome as 'dismissed' | 'inconclusive',
						revision: 1,
						rationale: 'Checked against the recording.'
					}
	}))
};

/** The Exams area's reads answered with the boards' data. */
export function boardExams(intent: ExamManagementIntent): ExamManagementResponse {
	switch (intent.kind) {
		case 'exams':
			return {
				kind: 'exams',
				items:
					intent.tab === 'active'
						? ACTIVE
						: intent.tab === 'notScheduled'
							? NOT_SCHEDULED
							: [],
				total: {
					count: intent.tab === 'active' ? 6 : intent.tab === 'notScheduled' ? 2 : 0,
					atLeast: false
				}
			};
		case 'sittings':
			return {
				kind: 'sittings',
				serverTime: iso(BOARD_NOW),
				items: intent.window === 'live' ? LIVE : UPCOMING
			};
		case 'submissions':
			return { kind: 'submissions', items: TO_REVIEW, total: TO_REVIEW.length };
		case 'exam':
			return { kind: 'exam', ...DETAIL, id: intent.examId };
		case 'sitting':
			return { kind: 'sitting', ...SITTING };
		case 'review':
			return { kind: 'review', ...REVIEW, submissionId: intent.submissionId };
		case 'units':
			return {
				kind: 'units',
				items: [
					{ id: boardId(9001), name: 'Computer Science' },
					{ id: boardId(9002), name: 'Mathematics' }
				]
			};
	}
}
