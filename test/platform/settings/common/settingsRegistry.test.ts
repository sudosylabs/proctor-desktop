/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { suite, test } from '../../../base/common/upstream/testAdapter.ts';
import { SETTINGS_MANIFEST } from '../../../../src/prctr/platform/settings/common/settingsManifest.ts';
import {
	activeSettingIds,
	registryFingerprint,
	settingsRegistry
} from '../../../../src/prctr/platform/settings/common/settingsRegistry.ts';

suite('Proctor settings registry', () => {
	test('is finite, immutable, unique, and fingerprinted deterministically', () => {
		assert.strictEqual(
			new Set(SETTINGS_MANIFEST.map((item) => item.id)).size,
			SETTINGS_MANIFEST.length
		);
		assert.strictEqual(settingsRegistry.declarations.length, SETTINGS_MANIFEST.length);
		assert.ok(Object.isFrozen(settingsRegistry.declarations));
		assert.strictEqual(
			settingsRegistry.fingerprint,
			registryFingerprint({ declarations: settingsRegistry.declarations })
		);
		assert.strictEqual(
			activeSettingIds().length,
			SETTINGS_MANIFEST.filter((item) => item.candidate !== 'prohibited').length
		);
	});

	test('normalizes only complete values and never activates prohibited keys', () => {
		assert.strictEqual(settingsRegistry.normalize('editor.fontSize', 18), 18);
		assert.strictEqual(settingsRegistry.normalize('editor.fontSize', 100), undefined);
		assert.strictEqual(settingsRegistry.normalize('editor.cursorStyle', 'beam'), undefined);
		assert.strictEqual(settingsRegistry.isEffective('http.proxy'), false);
	});
});
