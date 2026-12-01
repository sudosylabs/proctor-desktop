/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** How many turns of the event loop a test waits for work it started to finish. */
const MAX_TURNS = 200;

/** The real timer, kept before any test fakes the global one, so a turn still lets zero-delay tasks run. */
const realSetTimeout = globalThis.setTimeout;

/**
 * Waits until `condition` holds while work the test started runs on fakes: microtasks and
 * zero-delay tasks, never the clock, and it still turns while a test fakes its timers. Bounded by
 * turns rather than time, so it is as fast and as certain on a slow machine as on a fast one,
 * and it fails saying what never happened.
 */
export async function settle(condition: () => boolean, what: string): Promise<void> {
	for (let turn = 0; turn < MAX_TURNS; turn++) {
		if (condition()) {
			return;
		}

		await Promise.resolve();

		if (turn % 10 === 9) {
			await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
		}
	}

	if (!condition()) {
		throw new Error(`Never settled: ${what}`);
	}
}

/**
 * Lets work the test started run until nothing more is pending on microtasks or zero-delay
 * tasks, without a condition: for asserting that something did not happen yet.
 */
export async function drain(): Promise<void> {
	for (let turn = 0; turn < MAX_TURNS; turn++) {
		await Promise.resolve();

		if (turn % 10 === 9) {
			await new Promise<void>((resolve) => realSetTimeout(resolve, 0));
		}
	}
}
