/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from '../../../../base/common/upstream/testAdapter.ts';
import {
	academicYear,
	yearRange
} from '../../../../../src/prctr/workbench/contrib/administration/common/academicYear.ts';

void test('an academic year starts on 1 September and is named by the year it starts', () => {
	assert.strictEqual(academicYear(new Date(2026, 7, 31, 23, 59)), 2025);
	assert.strictEqual(academicYear(new Date(2026, 8, 1)), 2026);
	assert.strictEqual(academicYear(new Date(2027, 0, 15)), 2026);
	assert.deepStrictEqual(yearRange(2026), {
		overlapsFrom: new Date(2026, 8, 1).getTime(),
		overlapsUntil: new Date(2027, 8, 1).getTime()
	});
});
