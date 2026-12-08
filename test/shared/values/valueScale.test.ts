/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	parseValue,
	valueAmount,
	valueChoices,
	valueProblem,
	valueSuggestions,
	valueUnits
} from '../../../src/shared/values/valueScale.ts';

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

void test('suggestions come from the scale’s ladder, cut to the range, with the maximum offered', () => {
	assert.deepEqual(valueSuggestions('count', { minimum: 1, maximum: 100 }), [1, 5, 10, 20, 50, 100]);
	assert.deepEqual(
		valueSuggestions('bytes', { minimum: MIB, maximum: 100 * MIB }).map((value) => value / MIB),
		[1, 5, 10, 25, 50, 100]
	);
	assert.deepEqual(valueSuggestions('count', { minimum: 1, maximum: 5000 }).at(-1), 5000);
	assert.deepEqual(valueSuggestions('count', { minimum: 1, maximum: 64 }).at(-1), 64);
	assert.ok(valueSuggestions('seconds', { minimum: 1, maximum: 365 * 86_400 }).length <= 7);
	assert.deepEqual(valueSuggestions('count', { minimum: 1, maximum: 1000 }, [20, 40, 80, 200, 2000]), [
		20, 40, 80, 200
	]);
});

void test('a value that is none of the suggestions takes its sorted place', () => {
	assert.deepEqual(valueChoices([1, 5, 10], 7), [1, 5, 7, 10]);
	assert.deepEqual(valueChoices([1, 5, 10], 5), [1, 5, 10]);
});

void test('a stored value reads in the largest unit that holds it whole', () => {
	assert.deepEqual(valueAmount('bytes', 25 * MIB), { amount: 25, unit: 'mebibytes' });
	assert.deepEqual(valueAmount('bytes', GIB), { amount: 1, unit: 'gibibytes' });
	assert.deepEqual(valueAmount('bytes', 1536 * 1024), { amount: 1.5, unit: 'mebibytes' });
	assert.deepEqual(valueAmount('seconds', 900), { amount: 15, unit: 'minutes' });
	assert.deepEqual(valueAmount('seconds', 86_400), { amount: 24, unit: 'hours' });
	assert.deepEqual(valueAmount('seconds', 90 * 86_400), { amount: 90, unit: 'days' });
	assert.deepEqual(valueAmount('seconds', 45), { amount: 45, unit: 'seconds' });
	assert.deepEqual(valueAmount('days', 730), { amount: 2, unit: 'years' });
	assert.deepEqual(valueAmount('days', 90), { amount: 90, unit: 'days' });
	assert.deepEqual(valueAmount('count', 500), { amount: 500, unit: 'count' });
});

void test('a custom value is typed in the units the range allows', () => {
	assert.deepEqual(valueUnits('bytes', { minimum: MIB, maximum: GIB }), ['mebibytes', 'gibibytes']);
	assert.deepEqual(valueUnits('bytes', { minimum: MIB, maximum: 100 * MIB }), ['mebibytes']);
	assert.deepEqual(valueUnits('seconds', { minimum: 60, maximum: 86_400 }), ['minutes', 'hours', 'days']);
	assert.deepEqual(valueUnits('count', { minimum: 1, maximum: 10 }), ['count']);
	assert.equal(parseValue('bytes', '2', 'gibibytes'), 2 * GIB);
	assert.equal(parseValue('days', ' 1,000 ', 'days'), 1000);
	assert.equal(parseValue('seconds', '1.5', 'hours'), 5400);
	assert.equal(parseValue('count', 'ten', 'count'), undefined);
	assert.equal(parseValue('count', '-1', 'count'), undefined);
	assert.equal(valueProblem(2 * GIB, { minimum: MIB, maximum: GIB }), 'tooLarge');
	assert.equal(valueProblem(0, { minimum: 1, maximum: 10 }), 'tooSmall');
	assert.equal(valueProblem(5, { minimum: 1, maximum: 10 }), undefined);
});
