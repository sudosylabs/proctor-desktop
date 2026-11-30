/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** How far a step travels into place, in pixels. */
export const STEP_OFFSET = 8;
/** How far a message travels into place, in pixels. */
export const MESSAGE_OFFSET = 4;

/**
 * The LaunchWindow's motion, from the design system's motion tokens. Each motion has a cause
 * (an action or a state change), only animates opacity and transform, never blocks input, and
 * is cancelled by the next change rather than waited for. With reduced motion, movement becomes
 * a fade and nothing waits in a stagger.
 */
export class LaunchMotion {
	constructor(private readonly root: HTMLElement) { }

	/** Whether the window currently reduces motion, from the system or the user's setting. */
	get reduced(): boolean {
		return this.root.ownerDocument.documentElement.dataset.prctrMotion === 'reduced';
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

	/** Shows `target` as it is now, ending any motion still running or waiting on it. */
	stop(target: HTMLElement): void {
		if (typeof target.getAnimations !== 'function') { return; }
		for (const running of target.getAnimations()) { running.cancel(); }
	}

	/** The pause between results that land together; none with reduced motion. */
	get staggerDelay(): number {
		return this.reduced ? 0 : this.token('--prctr-motion-delay-stagger');
	}

	private get indicatorDelay(): number {
		return this.token('--prctr-motion-delay-indicator');
	}

	private duration(role: 'normal' | 'slow' | 'fade'): number {
		return this.token(`--prctr-motion-duration-${role}`);
	}

	private easing(role: 'standard' | 'entrance'): string {
		const value = this.style()?.getPropertyValue(`--prctr-motion-easing-${role}`).trim() ?? '';

		return value === '' ? 'linear' : value;
	}

	private token(variable: string): number {
		const value = Number.parseFloat(this.style()?.getPropertyValue(variable) ?? '');

		return Number.isFinite(value) && value > 0 ? value : 0;
	}

	/** The root's computed style, or nothing for a document that is not shown in a window. */
	private style(): CSSStyleDeclaration | undefined {
		const view = this.root.ownerDocument.defaultView;

		return view?.getComputedStyle(this.root.ownerDocument.documentElement);
	}

	private animate(
		target: HTMLElement,
		keyframes: Keyframe[],
		options: KeyframeAnimationOptions
	): Animation | undefined {
		// A zero-length motion is no motion, and an environment without the Web Animations API
		// shows the change at once.
		if (typeof target.animate !== 'function') { return undefined; }
		// The newest motion of an element replaces the one before, so a quick result never
		// waits behind a spinner that had not yet appeared.
		this.stop(target);
		if (options.duration === 0) { return undefined; }

		return target.animate(keyframes, options);
	}
}
