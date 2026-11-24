import type {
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
	}
}
