/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from '../../../../base/common/upstream/testAdapter.ts';
import type { ManagedSitting } from '../../../../../src/prctr/platform/examActivity/common/examManagementProtocol.ts';
import {
	examNeed,
	sittingClock,
	sittingsByDay
} from '../../../../../src/prctr/workbench/contrib/examActivity/common/managementModel.ts';

const NOW = Date.UTC(2026, 10, 9, 12, 0, 0);
const HOUR = 3_600_000;
const at = (hours: number): string => new Date(NOW + hours * HOUR).toISOString();
const sitting = (
	id: string,
	state: ManagedSitting['state'],
	start: number,
	end: number
): ManagedSitting => ({
	id,
	examId: id,
	examTitle: id,
	className: 'Class',
	state,
	startsAt: at(start),
	endsAt: at(end),
	needsAttention: null,
	candidates: null
});

void test('a sitting’s clock reads what is left, or how long until it opens', () => {
	assert.deepEqual(sittingClock(sitting('a', 'open', -1, 1.5), NOW), {
		kind: 'left',
		remaining: 1.5 * HOUR
	});
	assert.deepEqual(sittingClock(sitting('a', 'scheduled', 6.25, 8), NOW), {
		kind: 'opensIn',
		hours: 6,
		minutes: 15
	});
	assert.deepEqual(sittingClock(sitting('a', 'scheduled', 21, 24), NOW), {
		kind: 'opensTomorrow'
	});
	assert.deepEqual(sittingClock(sitting('a', 'scheduled', 24 * 8, 24 * 8 + 1), NOW), {
		kind: 'inDays',
		days: 8
	});
	assert.deepEqual(sittingClock(sitting('a', 'paused', -1, 1), NOW), { kind: 'paused' });
	assert.deepEqual(sittingClock(sitting('a', 'closed', -3, -1), NOW), { kind: 'ended' });
});

void test('what an exam needs puts a running sitting before reviews', () => {
	assert.deepEqual(
		examNeed({
			needsAttention: { count: 2, atLeast: false },
			toReview: { count: 31, atLeast: false }
		}),
		{ kind: 'lookAt', count: 2, atLeast: false }
	);
	assert.deepEqual(
		examNeed({
			needsAttention: { count: 0, atLeast: false },
			toReview: { count: 31, atLeast: true }
		}),
		{
			kind: 'review',
			count: 31,
			atLeast: true
		}
	);
	assert.deepEqual(examNeed({ needsAttention: null, toReview: null }), { kind: 'nothing' });
});

void test('the schedule groups sittings by the day they start, soonest first', () => {
	const days = sittingsByDay([
		sitting('later', 'scheduled', 48, 50),
		sitting('evening', 'scheduled', 6, 8),
		sitting('now', 'open', -1, 1)
	]);
	assert.deepEqual(
		days.map((day) => day.sittings.map((s) => s.id)),
		[['now', 'evening'], ['later']]
	);
});
