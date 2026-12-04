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
	test('on Tahoe they are centred across the 92-point rail, their middle 20 points down', () => {
		assert.deepStrictEqual(authenticatedTrafficLightPosition(52, '25.0.0'), { x: 16, y: 13 });
	});

	test('before Tahoe the taller, narrower button frames are centred the same way', () => {
		assert.deepStrictEqual(authenticatedTrafficLightPosition(52, '24.6.0'), { x: 19, y: 12 });
	});

	test('a larger interface moves them with the rail and title bar', () => {
		const normal = authenticatedTrafficLightPosition(52, '25.0.0');
		const larger = authenticatedTrafficLightPosition(65, '25.0.0');

		assert.ok(larger.x > normal.x);
		assert.ok(larger.y > normal.y);
	});
});
