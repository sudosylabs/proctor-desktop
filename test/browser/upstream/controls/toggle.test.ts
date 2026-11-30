/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode src/vs/base/test/browser/ui/toggle/toggle.test.ts at 0611f3a8.

import assert from '../assert.ts';
import { Toggle, unthemedToggleStyles } from '../../../../src/vs/base/browser/ui/toggle/toggle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../upstreamTestUtils.ts';

suite('Toggle', () => {

	ensureNoDisposablesAreLeakedInTestSuite();

	test('focusable toggle is removed from the tab order when disabled', () => {
		const toggle = new Toggle({ title: 'toggle', isChecked: false, ...unthemedToggleStyles });

		// Focusable toggles are tabbable by default.
		assert.strictEqual(toggle.domNode.tabIndex, 0);

		toggle.disable();
		assert.strictEqual(toggle.domNode.tabIndex, -1, 'disabled toggle should not be tabbable');

		toggle.enable();
		assert.strictEqual(toggle.domNode.tabIndex, 0, 'enabled toggle should be tabbable again');

		toggle.dispose();
	});

	test('notFocusable toggle keeps externally managed tabIndex when enabled/disabled', () => {
		const toggle = new Toggle({ title: 'toggle', isChecked: false, notFocusable: true, ...unthemedToggleStyles });

		// notFocusable toggles are never tabbable on their own; their tabIndex is managed by the owner.
		assert.strictEqual(toggle.domNode.tabIndex, -1);

		// The owner (e.g. a toolbar using roving tabindex) may make it focusable.
		toggle.domNode.tabIndex = 0;

		toggle.disable();
		assert.strictEqual(toggle.domNode.tabIndex, 0, 'notFocusable toggle tabIndex should be left untouched on disable');

		toggle.enable();
		assert.strictEqual(toggle.domNode.tabIndex, 0, 'notFocusable toggle tabIndex should be left untouched on enable');

		toggle.dispose();
	});
});

import { suite, test } from '../testAdapter.ts';
