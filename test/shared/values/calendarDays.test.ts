/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	addMonths,
	monthWeeks,
	parseTypedDate,
	rangeDays,
	typedDate
} from '../../../src/shared/values/calendarDays.ts';

void test('a month is drawn Monday first, with empty places before the 1st and after the last day', () => {
	// December 2026 starts on a Tuesday and ends on a Thursday.
	const weeks = monthWeeks(2026, 11);

	assert.equal(weeks.length, 5);
	assert.equal(weeks[0]![0], undefined);
	assert.deepEqual(weeks[0]![1], { year: 2026, month: 11, day: 1 });
	assert.deepEqual(weeks[4]![3], { year: 2026, month: 11, day: 31 });
	assert.equal(weeks[4]![4], undefined);
	assert.ok(weeks.every((week) => week.length === 7));
});

void test('a typed date reads day first, and a day its month lacks says how many days it has', () => {
	assert.deepEqual(parseTypedDate('14/12/2026'), { kind: 'day', day: { year: 2026, month: 11, day: 14 } });
	assert.deepEqual(parseTypedDate(' 1.2.2027 '), { kind: 'day', day: { year: 2027, month: 1, day: 1 } });
	assert.deepEqual(parseTypedDate('31/02/2027'), { kind: 'noSuchDay', year: 2027, month: 1, days: 28 });
	assert.deepEqual(parseTypedDate('29/02/2028').kind, 'day');
	assert.deepEqual(parseTypedDate('12/13/2026'), { kind: 'unreadable' });
	assert.deepEqual(parseTypedDate('next week'), { kind: 'unreadable' });
	assert.equal(typedDate({ year: 2027, month: 0, day: 5 }), '05/01/2027');
});

void test('a month on keeps the day inside the shorter month, and a range counts both ends', () => {
	assert.deepEqual(addMonths({ year: 2027, month: 0, day: 31 }, 1), { year: 2027, month: 1, day: 28 });
	assert.deepEqual(addMonths({ year: 2026, month: 11, day: 14 }, 1), { year: 2027, month: 0, day: 14 });
	assert.equal(rangeDays({ year: 2026, month: 10, day: 1 }, { year: 2026, month: 10, day: 14 }), 14);
	assert.equal(rangeDays({ year: 2026, month: 8, day: 14 }, { year: 2026, month: 11, day: 18 }), 96);
});
