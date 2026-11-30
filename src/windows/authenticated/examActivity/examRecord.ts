/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../vs/base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivityClient,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../../shared/examActivity/examActivityProtocol.js';
import type { ExamListFailure } from './examList.js';

export type ExamRecordState<T> =
	| { readonly kind: 'loading' }
	| { readonly kind: 'ready'; readonly value: T }
	| { readonly kind: 'failed'; readonly reason: ExamListFailure };

/**
 * One server record, such as an exam or a sitting, kept current while a page shows it; the
 * counterpart of {@link ExamList} for a single read.
 */
export class ExamRecord<T> extends Disposable {
	private readonly changeEmitter = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this.changeEmitter.event;
	private readonly read = this._register(new MutableDisposable());
	private current: ExamRecordState<T> = { kind: 'loading' };
	private epoch = 0;
	private users = 0;

	constructor(
		readonly client: ExamActivityClient,
		private readonly intent: ExamActivityIntent,
		private readonly select: (response: ExamActivityResponse) => T | undefined
	) {
		super();
	}

	get state(): ExamRecordState<T> {
		return this.current;
	}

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

	retry(): void {
		this.stop();
		if (this.users > 0) { this.start(); }
	}

	private start(): void {
		const epoch = ++this.epoch;
		this.set({ kind: 'loading' });

		const accept = (result: unknown): void => {
			if (epoch !== this.epoch) { return; }
			let response: ExamActivityResponse;

			try {
				response = validateExamActivityResponse(result);
			} catch {
				response = { kind: 'error', reason: 'unavailable' };
			}

			const value = this.select(response);
			this.set(
				value !== undefined
					? { kind: 'ready', value }
					: {
						kind: 'failed',
						reason: response.kind === 'error' ? response.reason : 'unavailable'
					}
			);
		};

		if (this.client.observe) {
			this.read.value = this.client.observe(this.intent, accept);

			return;
		}

		void this.client
			.request(this.intent)
			.then(accept, () => accept({ kind: 'error', reason: 'unavailable' }));
	}

	private stop(): void {
		this.epoch++;
		this.read.clear();
	}

	private set(state: ExamRecordState<T>): void {
		if (JSON.stringify(state) === JSON.stringify(this.current)) { return; }
		this.current = state;
		this.changeEmitter.fire();
	}
}
