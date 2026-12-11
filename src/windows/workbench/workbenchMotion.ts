/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../vs/base/common/lifecycle.js';

export type MotionDuration = 'fast' | 'normal' | 'slow' | 'fade';
export type MotionEasing = 'standard' | 'entrance' | 'exit';

/** How something leaves, as the reverse of how it came. */
export interface LeaveOptions {
	/** The control that opened an overlay, or a CSS `transform-origin`, to shrink back towards. */
	readonly toward?: Element | string;
	/** How far a note sinks as it goes, in pixels. */
	readonly offset?: number;
	/** How far a side panel slides back out towards its edge, in pixels. */
	readonly slide?: number;
	/** Leaves in the short duration, and at once with reduced motion. */
	readonly quick?: boolean;
}

/** How long past its end a leave waits for the window to report it finished. */
const LEAVE_GRACE = 50;

/** How small an overlay starts as it grows into place: never from zero. */
const POP_SCALE = 0.96;

/**
 * A window's motion, from the design system's motion tokens. Each motion has a cause, only
 * animates opacity and transform, never blocks input or holds back focus, and is replaced by
 * the next change rather than waited for. With reduced motion every movement and scale becomes
 * a fade, and nothing waits in a stagger. Disposing it finishes whatever is still leaving.
 */
export class WorkbenchMotion extends Disposable {
	/** Finishes each element still fading out. */
	private readonly leaving = new Set<() => void>();

	constructor(private readonly document: Document) {
		super();
	}

	/** Whether the window currently reduces motion, from the system or the user's setting. */
	get reduced(): boolean {
		return this.document.documentElement.dataset.prctrMotion === 'reduced';
	}

	/**
	 * An overlay appears from what opened it: it fades in and grows from 96 %, decelerating.
	 * `from` is the control that opened it, or a CSS `transform-origin` such as `top`.
	 */
	pop(target: Element, from: Element | string, duration: 'normal' | 'slow' = 'normal'): Animation | undefined {
		if (this.reduced) { return this.fadeIn(target); }
		const origin = typeof from === 'string' ? from : originAt(from, target);

		return this.animate(
			target,
			[
				{ opacity: 0, transform: `scale(${POP_SCALE})`, transformOrigin: origin },
				{ opacity: 1, transform: 'none', transformOrigin: origin }
			],
			{ duration: this.duration(duration), easing: this.easing('entrance') }
		);
	}

	/** A note arrives from below: it fades in and rises `offset` pixels into place. */
	rise(target: Element, offset: number): Animation | undefined {
		if (this.reduced) { return this.fadeIn(target); }

		return this.animate(
			target,
			[
				{ opacity: 0, transform: `translateY(${offset}px)` },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: this.duration('slow'), easing: this.easing('entrance') }
		);
	}

	/** A side panel arrives from its edge: it fades in and slides `offset` pixels into place. */
	slideIn(target: Element, offset: number): Animation | undefined {
		if (this.reduced) { return this.fadeIn(target); }

		return this.animate(
			target,
			[
				{ opacity: 0, transform: `translateX(${offset}px)` },
				{ opacity: 1, transform: 'none' }
			],
			{ duration: this.duration('slow'), easing: this.easing('entrance') }
		);
	}

	/** Content changes where the eye already is: it fades in, in place, even with reduced motion. */
	fadeIn(target: Element, pseudoElement?: string): Animation | undefined {
		return this.animate(target, [{ opacity: 0 }, { opacity: 1 }], {
			duration: this.duration('fade'),
			easing: this.easing('standard'),
			...(pseudoElement === undefined ? {} : { pseudoElement })
		});
	}

	/**
	 * Content takes the place of something leaving quickly: it fades in once that is nearly
	 * gone, so the two barely show at once and nothing goes blank between them.
	 */
	fadeInAfterQuickLeave(target: Element): Animation | undefined {
		return this.animate(target, [{ opacity: 0 }, { opacity: 1 }], {
			delay: this.duration('fast') / 2,
			duration: this.duration('fade'),
			easing: this.easing('standard'),
			fill: 'backwards'
		});
	}

	/**
	 * Going deeper takes the place of something leaving quickly: once that is nearly gone, the
	 * new content fades in rising `offset` pixels. With reduced motion it only fades.
	 */
	riseAfterQuickLeave(target: Element, offset: number): Animation | undefined {
		if (this.reduced) { return this.fadeInAfterQuickLeave(target); }

		return this.animate(
			target,
			[
				{ opacity: 0, transform: `translateY(${offset}px)` },
				{ opacity: 1, transform: 'none' }
			],
			{
				delay: this.duration('fast') / 2,
				duration: this.duration('slow'),
				easing: this.easing('entrance'),
				fill: 'backwards'
			}
		);
	}

	/**
	 * Something turns into something else in the same place, such as a toolbar into a selection
	 * bar: a still picture of it as it was fades out quickly over it while `change` makes the new
	 * one, which fades in once the picture is nearly gone.
	 */
	replace(target: HTMLElement, change: () => void): void {
		const picture = this.isDisposed || this.reduced ? undefined : this.picture(target);
		change();
		if (picture === undefined) { return; }
		this.leave(picture, () => picture.remove(), { quick: true });
		this.fadeInAfterQuickLeave(target);
	}

	/**
	 * Something laid out goes away at once, so what is around it takes its room straight away,
	 * while a still picture of it leaves as `options` say. With reduced motion it simply goes.
	 */
	leaveInPlace(target: HTMLElement, remove: () => void, options: LeaveOptions): void {
		const picture = this.isDisposed || this.reduced ? undefined : this.picture(target);
		remove();
		if (picture !== undefined) { this.leave(picture, () => picture.remove(), options); }
	}

	/**
	 * Something leaves: it stops taking input at once, then mirrors how it came. An overlay
	 * shrinks back towards what opened it (`toward`), a note sinks `offset` pixels, and both fade
	 * out on a curve that starts at once and settles. A `quick` leave, such as a page making way
	 * for the next, takes the short duration. With reduced motion it goes at once. Then `done`
	 * removes or hides it. A new motion of the same element ends the fade early, so `done` checks whether the
	 * element is still meant to go.
	 */
	leave(target: HTMLElement, done: () => void, options: LeaveOptions = {}): void {
		target.inert = true;
		const animation = this.isDisposed
			? undefined
			: this.animate(target, this.leaveKeyframes(target, options), {
				duration: this.duration(options.quick === true ? 'fast' : 'normal'),
				easing: this.easing('standard'),
				fill: 'forwards'
			});

		if (animation === undefined) {
			done();

			return;
		}

		let finished = false;
		// A window drawing no frames, such as one hidden behind others, never settles an
		// animation's `finished`, so a timer makes sure it still goes once its time is up.
		const timing = animation.effect?.getTiming();
		const timer = setTimeout(
			() => finish(),
			Number(timing?.duration ?? 0) + Number(timing?.delay ?? 0) + LEAVE_GRACE
		);

		const finish = (): void => {
			if (finished) { return; }
			finished = true;
			clearTimeout(timer);
			this.leaving.delete(finish);
			done();
			// Once hidden or gone, it keeps no faded-out style for the next time it shows.
			animation.cancel();
		};

		this.leaving.add(finish);
		animation.finished.then(finish, finish);
	}

	private get isDisposed(): boolean {
		return this._store.isDisposed;
	}

	/**
	 * A still, inert copy of `target` laid exactly over it, out of the layout, for it to leave
	 * while the real one changes or goes. Nothing when it is not shown.
	 */
	private picture(target: HTMLElement): HTMLElement | undefined {
		if (!target.isConnected || target.offsetParent === null || typeof target.animate !== 'function') {
			return undefined;
		}

		const picture = target.cloneNode(true) as HTMLElement;
		for (const element of [picture, ...picture.querySelectorAll('[id]')]) { element.removeAttribute('id'); }
		picture.inert = true;
		picture.setAttribute('aria-hidden', 'true');
		picture.style.position = 'absolute';
		picture.style.left = `${target.offsetLeft}px`;
		picture.style.top = `${target.offsetTop}px`;
		picture.style.width = `${target.offsetWidth}px`;
		picture.style.height = `${target.offsetHeight}px`;
		picture.style.margin = '0';
		picture.style.boxSizing = 'border-box';
		picture.style.pointerEvents = 'none';
		target.after(picture);

		return picture;
	}

	/** Shows `target` as it is now, ending any motion still running or waiting on it. */
	stop(target: Element): void {
		if (typeof target.getAnimations !== 'function') { return; }
		for (const running of target.getAnimations()) { running.cancel(); }
	}

	/** How long work runs before a progress indicator shows. */
	get indicatorDelay(): number {
		return this.token('--prctr-motion-delay-indicator');
	}

	/** The pause between results that land together; none with reduced motion. */
	get staggerDelay(): number {
		return this.reduced ? 0 : this.token('--prctr-motion-delay-stagger');
	}

	protected duration(role: MotionDuration): number {
		return this.token(`--prctr-motion-duration-${role}`);
	}

	protected easing(role: MotionEasing): string {
		const value = this.style()?.getPropertyValue(`--prctr-motion-easing-${role}`).trim() ?? '';

		return value === '' ? 'linear' : value;
	}

	protected animate(
		target: Element,
		keyframes: Keyframe[],
		options: KeyframeAnimationOptions
	): Animation | undefined {
		// An environment without the Web Animations API shows the change at once.
		if (typeof target.animate !== 'function') { return undefined; }
		// The newest motion of an element replaces the one before, so a quick result never
		// waits behind a motion that had not finished.
		if (options.pseudoElement === undefined) { this.stop(target); }
		// A zero-length motion is no motion.
		if (options.duration === 0) { return undefined; }

		return target.animate(keyframes, options);
	}

	private leaveKeyframes(target: Element, options: LeaveOptions): Keyframe[] {
		if (options.quick === true) { return [{ opacity: 1 }, { opacity: 0 }]; }

		if (options.toward !== undefined) {
			const origin = typeof options.toward === 'string' ? options.toward : originAt(options.toward, target);

			return [
				{ opacity: 1, transform: 'none', transformOrigin: origin },
				{ opacity: 0, transform: `scale(${POP_SCALE})`, transformOrigin: origin }
			];
		}

		if (options.slide !== undefined) {
			return [
				{ opacity: 1, transform: 'none' },
				{ opacity: 0, transform: `translateX(${options.slide}px)` }
			];
		}

		if (options.offset !== undefined) {
			return [
				{ opacity: 1, transform: 'none' },
				{ opacity: 0, transform: `translateY(${options.offset}px)` }
			];
		}

		return [{ opacity: 1 }, { opacity: 0 }];
	}

	override dispose(): void {
		for (const finish of [...this.leaving]) { finish(); }
		super.dispose();
	}

	private token(variable: string): number {
		const value = Number.parseFloat(this.style()?.getPropertyValue(variable) ?? '');

		return Number.isFinite(value) && value > 0 ? value : 0;
	}

	/** The root's computed style, or nothing for a document that is not shown in a window. */
	private style(): CSSStyleDeclaration | undefined {
		return this.document.defaultView?.getComputedStyle(this.document.documentElement);
	}
}

/** Where `anchor` sits on `popup`, as a transform origin, so the popup grows from it. */
function originAt(anchor: Element, popup: Element): string {
	const from = anchor.getBoundingClientRect();
	const to = popup.getBoundingClientRect();
	if (!anchor.isConnected || to.width === 0 || to.height === 0) { return 'top'; }
	const x = ((from.left + from.width / 2 - to.left) / to.width) * 100;
	const y = ((from.top + from.height / 2 - to.top) / to.height) * 100;

	return `${Math.round(x)}% ${Math.round(y)}%`;
}
