/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { WorkbenchMotion } from '../workbench/workbenchMotion.js';

/** How far a step travels into place, in pixels. */
export const STEP_OFFSET = 8;
/** How far a message travels into place, in pixels. */
export const MESSAGE_OFFSET = 4;

/**
 * The LaunchWindow's own motions on top of the window's shared ones: steps and messages that
 * arrive, result marks that land together, and an indicator for work that runs long.
 */
export class LaunchMotion extends WorkbenchMotion {
	constructor(root: HTMLElement) {
		super(root.ownerDocument);
	}

	/**
	 * A step or a message arrives: it fades in and travels `offset` pixels into place,
	 * decelerating. `delay` lets it follow results that are still landing.
	 */
	enter(target: HTMLElement, offset: number, delay = 0): Animation | undefined {
		if (this.reduced) {
			return this.animate(target, [{ opacity: 0 }, { opacity: 1 }], {
				duration: this.duration('fade'),
				easing: this.easing('standard'),
				fill: 'backwards'
			});
		}

		return this.animate(
			target,
			[
				{ opacity: 0, transform: `translateY(${offset}px)` },
				{ opacity: 1, transform: 'none' }
			],
			{
				duration: this.duration('slow'),
				delay,
				easing: this.easing('entrance'),
				fill: 'backwards'
			}
		);
	}

	/** A result mark crossfades in where the eye already is; `order` staggers marks that land together. */
	mark(target: HTMLElement, order: number): Animation | undefined {
		if (this.reduced) {
			return this.animate(target, [{ opacity: 0 }, { opacity: 1 }], {
				duration: this.duration('fade'),
				easing: this.easing('standard'),
				fill: 'backwards'
			});
		}

		return this.animate(
			target,
			[
				{ opacity: 0, transform: 'scale(0.96)' },
				{ opacity: 1, transform: 'none' }
			],
			{
				duration: this.duration('normal'),
				delay: order * this.staggerDelay,
				easing: this.easing('standard'),
				fill: 'backwards'
			}
		);
	}

	/** A progress indicator appears only once work has run long enough to need one. */
	appear(target: HTMLElement): Animation | undefined {
		return this.animate(target, [{ opacity: 0 }, { opacity: 1 }], {
			duration: this.duration(this.reduced ? 'fade' : 'normal'),
			delay: this.indicatorDelay,
			easing: this.easing('standard'),
			fill: 'backwards'
		});
	}
}
