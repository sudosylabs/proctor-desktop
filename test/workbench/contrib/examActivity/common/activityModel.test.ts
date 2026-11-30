/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from '../../../../base/common/upstream/testAdapter.ts';
import type { ExamActivity } from '../../../../../src/prctr/platform/examActivity/common/examActivityProtocol.ts';
import {
	clockFigures,
	comingUp,
	dayOf,
	examWord,
	isDone,
	nextExam,
	recentlyHandedIn
} from '../../../../../src/prctr/workbench/contrib/examActivity/common/activityModel.ts';

const NOW = Date.UTC(2026, 10, 9, 12, 0, 0);
const at = (hours: number): string => new Date(NOW + hours * 3_600_000).toISOString();

function exam(overrides: Partial<ExamActivity> & Pick<ExamActivity, 'sittingId'>): ExamActivity {
	return {
		title: overrides.sittingId,
		academicUnit: 'Computing',
		className: 'Databases (CS204)',
		startsAt: at(6),
		endsAt: at(8),
		sitting: 'scheduled',
		joinOpensAt: null,
		joinClosesAt: null,
		activity: 'upcoming',
		access: 'not_open',
		actions: [],
		attemptId: null,
		attempt: null,
		submittedAt: null,
		receiptCode: null,
		handedIn: null,
		resultReleasedAt: null,
		...overrides
	};
}

void test('Home leads with work under way, then what is open, then the soonest exam', () => {
	const later = exam({ sittingId: 'later', startsAt: at(30), endsAt: at(32) });
	const soon = exam({ sittingId: 'soon', joinOpensAt: at(5.5) });
	assert.equal(nextExam([later, soon], NOW)?.exam, soon);
	const scheduled = nextExam([later, soon], NOW)!;
	assert.equal(scheduled.state, 'scheduled');
	assert.equal(scheduled.clockTarget, Date.parse(at(5.5)), 'counts down to when joining opens');
	assert.equal(scheduled.progress, 0);

	const open = exam({
		sittingId: 'open',
		startsAt: at(-1),
		endsAt: at(1),
		sitting: 'open',
		activity: 'available',
		access: 'joinable',
		actions: ['enter']
	});
	assert.equal(nextExam([soon, open], NOW)?.state, 'open');
	assert.equal(nextExam([soon, open], NOW)?.progress, 50);
	assert.equal(nextExam([soon, open], NOW)?.clockTarget, Date.parse(at(1)));

	const stopped = exam({
		sittingId: 'stopped',
		startsAt: at(-1),
		endsAt: at(1),
		sitting: 'open',
		activity: 'in_progress',
		access: 'await_reallow',
		attemptId: 'a',
		attempt: {
			state: 'suspended',
			savedAt: null,
			suspendedAt: at(-0.5),
			reallowedAt: null,
			suspensionReason: null
		}
	});
	assert.equal(nextExam([open, stopped], NOW)?.state, 'stopped');
	assert.equal(
		nextExam(
			[
				{
					...stopped,
					access: 'resumable',
					attempt: {
						state: 'ready',
						savedAt: null,
						suspendedAt: null,
						reallowedAt: at(-0.2),
						suspensionReason: null
					}
				}
			],
			NOW
		)?.state,
		'reallowed'
	);
	const blocked = { ...open, sittingId: 'blocked', access: 'blocked_by_other_attempt' as const };
	assert.equal(nextExam([blocked, stopped], NOW)?.exam, stopped);
	assert.equal(
		nextExam([blocked, { ...stopped, access: 'resumable' }], NOW)?.exam.sittingId,
		'stopped'
	);
	const alone = nextExam(
		[blocked, { ...stopped, activity: 'in_progress', access: 'ended' }],
		NOW
	)!;
	assert.equal(alone.state, 'blocked');
	assert.equal(alone.blockedBy?.sittingId, 'stopped', 'names the unfinished exam in the way');

	const done = exam({ sittingId: 'done', activity: 'past', access: 'ended' });
	assert.equal(nextExam([done], NOW), undefined, 'nothing coming up');
});

void test('Coming up and Recently order what is left', () => {
	const a = exam({ sittingId: 'a', startsAt: at(30) });
	const b = exam({ sittingId: 'b', startsAt: at(10) });
	const c = exam({ sittingId: 'c', startsAt: at(5) });
	assert.deepEqual(
		comingUp([a, b, c], c).map((item) => item.sittingId),
		['b', 'a']
	);
	const handed = (id: string, hours: number): ExamActivity =>
		exam({
			sittingId: id,
			activity: 'submitted',
			access: 'submitted',
			sitting: 'closed',
			submittedAt: at(hours)
		});
	assert.deepEqual(
		recentlyHandedIn([
			handed('old', -90),
			handed('new', -1),
			handed('mid', -20),
			handed('older', -100),
			handed('oldest', -200)
		]).map((item) => item.sittingId),
		['new', 'mid', 'old', 'older']
	);
	assert.ok(isDone(handed('x', -1)));
	assert.ok(isDone({ ...a, sitting: 'canceled' }));
	assert.ok(!isDone(a));
});

void test('status words colour only what is live or needs attention', () => {
	assert.deepEqual(examWord(exam({ sittingId: 'a' })), { word: 'scheduled', tone: 'neutral' });
	assert.deepEqual(examWord(exam({ sittingId: 'a', sitting: 'canceled' })), {
		word: 'canceled',
		tone: 'neutral'
	});
	assert.deepEqual(
		examWord(exam({ sittingId: 'a', activity: 'in_progress', access: 'sitting_paused' })),
		{ word: 'paused', tone: 'attention' }
	);
	assert.deepEqual(
		examWord(
			exam({ sittingId: 'a', activity: 'results_available', access: 'result_available' })
		),
		{ word: 'resultReady', tone: 'progress' }
	);
	assert.deepEqual(examWord(exam({ sittingId: 'a', activity: 'past', access: 'ended' })), {
		word: 'missed',
		tone: 'neutral'
	});
});

void test('the clock reads hours under a day and whole days beyond', () => {
	assert.deepEqual(clockFigures(8 * 3_600_000 + 12 * 60_000 + 40_000), {
		kind: 'clock',
		text: '08:12:40'
	});
	assert.deepEqual(clockFigures(-5_000), { kind: 'clock', text: '00:00:00' });
	assert.deepEqual(clockFigures(3 * 86_400_000 + 5), { kind: 'days', days: 3 });
	assert.equal(dayOf(NOW + 3_600_000, NOW), 'today');
	assert.equal(dayOf(NOW + 86_400_000, NOW), 'tomorrow');
	assert.equal(dayOf(NOW - 86_400_000, NOW), 'yesterday');
	assert.equal(dayOf(NOW + 5 * 86_400_000, NOW), 'other');
});
