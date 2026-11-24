/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../base/common/event.js';
import { Disposable, DisposableStore, type IDisposable } from '../../../base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivity,
	type ExamActivityClient,
	type ExamActivityResponse
} from '../../../platform/examActivity/common/examActivityProtocol.js';

/** Pages of exams read at most; a student is part of far fewer sittings than this holds. */
const MAX_PAGES = 5;

type Failure = Extract<ExamActivityResponse, { kind: 'error' }>['reason'];

export type ActivityExamsState =
	| { readonly kind: 'loading' }
	| {
			readonly kind: 'ready';
			readonly items: readonly ExamActivity[];
			/** The server's clock less this window's, so countdowns follow the server. */
			readonly skew: number;
			/** More exams exist than were read. */
			readonly partial: boolean;
	  }
	| { readonly kind: 'failed'; readonly reason: Failure };

type Page = Extract<ExamActivityResponse, { kind: 'activity' }>;

/**
 * Every exam of the signed-in student, kept current: it follows the server's pages in order
 * while a page shows it, and stops reading when none does. Pages never read Activity
 * themselves.
 */
export class ActivityExams extends Disposable {
	private readonly changeEmitter = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this.changeEmitter.event;

	private readonly reads = this._register(new DisposableStore());
	private readonly pages: (Page | undefined)[] = [];
	private readonly subscriptions: (IDisposable | undefined)[] = [];
	private current: ActivityExamsState = { kind: 'loading' };
	private epoch = 0;
	private users = 0;

	constructor(
		readonly client: ExamActivityClient,
		private readonly now: () => number
	) {
		super();
	}

	get state(): ActivityExamsState {
		return this.current;
	}

	/** Reads while the returned handle is held; the last release stops reading. */
	use(): IDisposable {
		if (this.users++ === 0) this.start();
		let released = false;
		return {
			dispose: () => {
				if (released) return;
				released = true;
				if (--this.users === 0) this.stop();
			}
		};
	}

	/** Reads everything again, as Try again does. */
	retry(): void {
		this.stop();
		if (this.users > 0) this.start();
	}

	private start(): void {
		this.set({ kind: 'loading' });
		this.read(0, undefined);
	}

	private stop(): void {
		this.epoch++;
		this.reads.clear();
		this.pages.length = 0;
		this.subscriptions.length = 0;
	}

	private read(index: number, cursor: string | undefined): void {
		const epoch = this.epoch;
		const intent = { kind: 'activity' as const, ...(cursor === undefined ? {} : { cursor }) };
		const accept = (result: ExamActivityResponse): void => {
			if (epoch === this.epoch) this.accept(index, result);
		};
		if (this.client.observe) {
			const subscription = this.client.observe(intent, (result) =>
				accept(this.validate(result))
			);
			this.subscriptions[index] = subscription;
			this.reads.add(subscription);
			return;
		}
		void this.client.request(intent).then(
			(result) => accept(this.validate(result)),
			() => accept({ kind: 'error', reason: 'unavailable' })
		);
	}

	private validate(result: unknown): ExamActivityResponse {
		try {
			return validateExamActivityResponse(result);
		} catch {
			return { kind: 'error', reason: 'unavailable' };
		}
	}

	private accept(index: number, result: ExamActivityResponse): void {
		if (result.kind === 'error' && result.reason === 'invalidCursor') {
			// The list moved under the cursor: read it again from the start.
			this.retry();
			return;
		}
		if (result.kind !== 'activity') {
			this.set({
				kind: 'failed',
				reason: result.kind === 'error' ? result.reason : 'unavailable'
			});
			return;
		}
		const previous = this.pages[index];
		this.pages[index] = result;
		if (previous?.nextCursor !== result.nextCursor) {
			// A changed boundary makes every following page stale.
			for (let later = index + 1; later < this.subscriptions.length; later++) {
				const subscription = this.subscriptions[later];
				if (subscription) this.reads.delete(subscription);
			}
			this.pages.length = index + 1;
			this.subscriptions.length = index + 1;
			if (result.nextCursor !== undefined && index + 1 < MAX_PAGES)
				this.read(index + 1, result.nextCursor);
		}
		this.publish();
	}

	private publish(): void {
		const pages = this.pages;
		// Wait for every page in the chain before showing a list, so it never shrinks or reorders.
		if (pages.some((page) => page === undefined)) return;
		const last = pages.at(-1)!;
		if (last.nextCursor !== undefined && pages.length < MAX_PAGES) return;
		const items = [
			...new Map(
				pages.flatMap((page) => page!.items).map((item) => [item.sittingId, item])
			).values()
		];
		this.set({
			kind: 'ready',
			items,
			// Whole seconds: a countdown shows no finer, and the list stays equal between reads.
			skew: Math.round((Date.parse(pages[0]!.serverTime) - this.now()) / 1000) * 1000,
			partial: last.nextCursor !== undefined
		});
	}

	private set(state: ActivityExamsState): void {
		if (JSON.stringify(state) === JSON.stringify(this.current)) return;
		this.current = state;
		this.changeEmitter.fire();
	}

	override dispose(): void {
		this.stop();
		super.dispose();
	}
}
