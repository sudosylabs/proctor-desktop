/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { suite, test } from '../../vs/base/common/upstream/testAdapter.ts';
import { authenticatedTrafficLightPosition } from '../../../src/main/windows/electronWindowChrome.ts';

void suite('AuthenticatedWindow traffic lights', () => {
	test('on Tahoe the wider group starts early enough to end inside the 76-point icon column', () => {
		assert.deepStrictEqual(authenticatedTrafficLightPosition(52, '25.0.0'), { x: 9, y: 19 });
	});

	test('before Tahoe the narrower group ends at the same place, centred down the 52-point row', () => {
		assert.deepStrictEqual(authenticatedTrafficLightPosition(52, '24.6.0'), { x: 16, y: 18 });
	});

	test('a larger interface moves them with the sidebar and title bar', () => {
		const normal = authenticatedTrafficLightPosition(52, '25.0.0');
		const larger = authenticatedTrafficLightPosition(65, '25.0.0');

		assert.ok(larger.x > normal.x);
		assert.ok(larger.y > normal.y);
	});
});
