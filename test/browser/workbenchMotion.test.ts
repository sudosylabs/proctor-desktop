/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from './upstream/assert.ts';
import { setup, suite, teardown, test } from './upstream/testAdapter.ts';
import { ensureNoDisposablesAreLeakedInTestSuite } from './upstream/upstreamTestUtils.ts';
import { WorkbenchMotion } from '../../src/windows/workbench/workbenchMotion.ts';

/** The motion tokens as a window with full motion has them. */
const tokens: Readonly<Record<string, string>> = {
	'--prctr-motion-duration-fast': '80ms',
	'--prctr-motion-duration-normal': '140ms',
	'--prctr-motion-duration-slow': '200ms',
	'--prctr-motion-duration-fade': '140ms',
	'--prctr-motion-easing-standard': 'cubic-bezier(0.2, 0, 0, 1)',
	'--prctr-motion-easing-entrance': 'cubic-bezier(0, 0, 0, 1)',
	'--prctr-motion-easing-exit': 'cubic-bezier(0.3, 0, 1, 1)'
};

function keyframes(animation: Animation | undefined): ComputedKeyframe[] {
	// The window under test is a frame, whose effects are not this realm's KeyframeEffect.
	const effect = animation?.effect as KeyframeEffect | null | undefined;
	assert.ok(effect !== null && effect !== undefined, 'a motion runs');

	return effect.getKeyframes();
}

suite('Window motion', () => {
	const store = ensureNoDisposablesAreLeakedInTestSuite();
	let frame: HTMLIFrameElement;
	let window: Document;

	setup(() => {
		frame = document.createElement('iframe');
		frame.style.cssText = 'position: fixed; inset: 0; inline-size: 400px; block-size: 300px;';
		document.body.append(frame);
		window = frame.contentDocument!;

		for (const [name, value] of Object.entries(tokens)) { window.documentElement.style.setProperty(name, value); }
	});

	teardown(() => frame.remove());

	function box(left: number, top: number, width: number, height: number): HTMLElement {
		const element = window.createElement('div');
		element.style.cssText = `position: absolute; left: ${left}px; top: ${top}px; width: ${width}px; height: ${height}px;`;
		window.body.append(element);

		return element;
	}

	test('an overlay grows from 96 % at the control that opened it', () => {
		const motion = store.add(new WorkbenchMotion(window));
		const button = box(180, 10, 20, 20);
		const menu = box(0, 34, 200, 100);

		const [first] = keyframes(motion.pop(menu, button));

		assert.strictEqual(first?.opacity, '0');
		assert.strictEqual(first?.transform, 'scale(0.96)');
		assert.strictEqual(first?.transformOrigin, '95% -14%');
	});

	test('with reduced motion an overlay only fades, for at most the fade', () => {
		window.documentElement.dataset.prctrMotion = 'reduced';
		const motion = store.add(new WorkbenchMotion(window));

		const animation = motion.pop(box(0, 0, 100, 100), 'top', 'slow')!;

		assert.deepStrictEqual(
			keyframes(animation).map((frame) => frame.transform),
			[undefined, undefined]
		);
		assert.ok(Number(animation.effect!.getTiming().duration) <= 140);
	});

	test('something leaving stops taking input at once and goes when its fade ends', async () => {
		const motion = store.add(new WorkbenchMotion(window));
		const toast = box(0, 0, 100, 40);
		let gone = 0;

		motion.leave(toast, () => {
			gone++;
			toast.remove();
		});

		assert.ok(toast.inert);
		assert.strictEqual(gone, 0, 'the fade runs first');
		toast.getAnimations()[0]!.finish();
		await Promise.resolve();
		await Promise.resolve();
		assert.strictEqual(gone, 1);
		assert.ok(!toast.isConnected);
	});

	test('an overlay leaves the way it came, shrinking back towards the control that opened it', () => {
		const motion = store.add(new WorkbenchMotion(window));
		const button = box(180, 10, 20, 20);
		const menu = box(0, 34, 200, 100);

		motion.leave(menu, () => menu.remove(), { toward: button });

		const [, last] = keyframes(menu.getAnimations()[0]);
		assert.strictEqual(last?.opacity, '0');
		assert.strictEqual(last?.transform, 'scale(0.96)');
		assert.strictEqual(last?.transformOrigin, '95% -14%');
	});

	test('its owner going away finishes whatever is still leaving', () => {
		const motion = new WorkbenchMotion(window);
		const panel = box(0, 0, 100, 100);
		let hidden = false;

		motion.leave(panel, () => {
			hidden = true;
		});
		motion.dispose();

		assert.ok(hidden);
	});
});
