/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import {
	Disposable,
	DisposableStore,
	type IDisposable
} from '../../../vs/base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivityClient,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../../shared/examActivity/examActivityProtocol.js';

/** Pages read at most; a list longer than this is shown as partial. */
const MAX_PAGES = 5;

export type ExamListFailure = Extract<ExamActivityResponse, { kind: 'error' }>['reason'];

export type ExamListState<T> =
	| { readonly kind: 'loading' }
	| {
		readonly kind: 'ready';
		readonly items: readonly T[];
		/** The server's clock less this window's, whole seconds; 0 when it gives none. */
		readonly skew: number;
		/** More items exist than were read. */
		readonly partial: boolean;
		/** How many items the server counts in all, when it counts them. */
		readonly total: number | undefined;
	}
	| { readonly kind: 'failed'; readonly reason: ExamListFailure };

/** One page of a list, as the list's own response kind gives it. */
export interface ExamListPage<T> {
	readonly items: readonly T[];
	readonly nextCursor?: string;
	readonly serverTime?: string;
	readonly total?: number;
}

/** What one list reads, and how its pages read. */
export interface ExamListSource<T> {
	intent(cursor: string | undefined): ExamActivityIntent;
	/** The page in a response, or undefined when the response is not this list's. */
	page(response: ExamActivityResponse): ExamListPage<T> | undefined;
	/** Identifies an item, so one repeated across pages is shown once. */
	key(item: T): string;
}

/**
 * One server list, kept current while a page shows it: it follows the server's pages in order,
 * publishes them only once the chain is complete so the list never shrinks or reorders, and
 * stops reading when no page holds it. Pages never read the exam capability themselves.
 */
export class ExamList<T> extends Disposable {
	private readonly changeEmitter = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this.changeEmitter.event;

	private readonly reads = this._register(new DisposableStore());
	private readonly pages: (ExamListPage<T> | undefined)[] = [];
	private readonly subscriptions: (IDisposable | undefined)[] = [];
	private current: ExamListState<T> = { kind: 'loading' };
	private epoch = 0;
	private users = 0;

	constructor(
		readonly client: ExamActivityClient,
		private readonly source: ExamListSource<T>,
		private readonly now: () => number
	) {
		super();
	}

	get state(): ExamListState<T> {
		return this.current;
	}

	/** Reads while the returned handle is held; the last release stops reading. */
	use(): IDisposable {
		if (this.users++ === 0) { this.start(); }
		let released = false;

		return {
			dispose: () => {
				if (released) { return; }
				released = true;
				if (--this.users === 0) { this.stop(); }
			}
		};
	}

	/** Reads everything again, as Try again does. */
	retry(): void {
		this.stop();
		if (this.users > 0) { this.start(); }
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
		const intent = this.source.intent(cursor);

		const accept = (result: ExamActivityResponse): void => {
			if (epoch === this.epoch) { this.accept(index, result); }
		};

		if (this.client.observe) {
			const subscription = this.client.observe(intent, (result) => accept(validate(result)));
			this.subscriptions[index] = subscription;
			this.reads.add(subscription);

			return;
		}

		void this.client.request(intent).then(
			(result) => accept(validate(result)),
			() => accept({ kind: 'error', reason: 'unavailable' })
		);
	}

	private accept(index: number, result: ExamActivityResponse): void {
		if (result.kind === 'error' && result.reason === 'invalidCursor') {
			// The list moved under the cursor: read it again from the start.
			this.retry();

			return;
		}

		const page = this.source.page(result);

		if (page === undefined) {
			this.set({
				kind: 'failed',
				reason: result.kind === 'error' ? result.reason : 'unavailable'
			});

			return;
		}

		const previous = this.pages[index];
		this.pages[index] = page;

		if (previous === undefined || previous.nextCursor !== page.nextCursor) {
			// A changed boundary makes every following page stale.
			for (let later = index + 1; later < this.subscriptions.length; later++) {
				const subscription = this.subscriptions[later];
				if (subscription) { this.reads.delete(subscription); }
			}

			this.pages.length = index + 1;
			this.subscriptions.length = index + 1;

			if (page.nextCursor !== undefined && index + 1 < MAX_PAGES) { this.read(index + 1, page.nextCursor); }
		}

		this.publish();
	}

	private publish(): void {
		const pages = this.pages;
		if (pages.some((page) => page === undefined)) { return; }
		const last = pages.at(-1)!;
		if (last.nextCursor !== undefined && pages.length < MAX_PAGES) { return; }
		const items = [
			...new Map(
				pages.flatMap((page) => page!.items).map((item) => [this.source.key(item), item])
			).values()
		];
		const serverTime = pages[0]!.serverTime;
		this.set({
			kind: 'ready',
			items,
			// Whole seconds: a countdown shows no finer, and the list stays equal between reads.
			skew:
				serverTime === undefined
					? 0
					: Math.round((Date.parse(serverTime) - this.now()) / 1000) * 1000,
			partial: last.nextCursor !== undefined,
			total: pages[0]!.total
		});
	}

	private set(state: ExamListState<T>): void {
		if (JSON.stringify(state) === JSON.stringify(this.current)) { return; }
		this.current = state;
		this.changeEmitter.fire();
	}

	override dispose(): void {
		this.stop();
		super.dispose();
	}
}

function validate(result: unknown): ExamActivityResponse {
	try {
		return validateExamActivityResponse(result);
	} catch {
		return { kind: 'error', reason: 'unavailable' };
	}
}
