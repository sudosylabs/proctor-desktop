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
	combinedDisposable,
	type IDisposable
} from '../../../vs/base/common/lifecycle.js';
import { autorun } from '../../../vs/base/common/observable.js';
import {
	IServerDataService,
	type IQueryObservation,
	type ServerDataCapabilities,
	type ServerDataCapability,
	type ServerDataValue
} from '../../../shared/serverData/serverData.js';
import type { SignInStanding } from '../../../shared/identity/signInStanding.js';
import type { PageReadSource, PageReadState } from './pageRead.js';

type Failure<C extends ServerDataCapability> = ServerDataCapabilities[C]['failure'];
type Response<C extends ServerDataCapability> = ServerDataCapabilities[C]['response'];

/**
 * A page read's source on the one data path: `observe` follows the shared observation and hands
 * each answer, or each failure as an error reply, to the page; `request` reads once now.
 */
export function serverDataSource<C extends ServerDataCapability>(
	serverData: IServerDataService,
	capability: C,
	intent: ServerDataCapabilities[C]['intent']
): Omit<PageReadSource<Response<C>>, 'observe'> & {
	observe(listener: (response: Response<C>) => void): IDisposable;
} {
	return {
		request: () => serverData.read(capability, intent),
		observe: (listener): IDisposable => {
			const observation = serverData.observe(capability, intent);
			const reaction = autorun((reader) => {
				const state = observation.state.read(reader);
				const data = observation.data.read(reader);

				if (state.kind === 'failed' || state.kind === 'stale') { listener({ kind: 'error', reason: state.reason } as Response<C>); }
				else if (data !== undefined) { listener(data as Response<C>); }
			});

			return combinedDisposable(reaction, observation);
		}
	};
}

/**
 * One server read as a page shows it, through the one data path: it observes while the page is
 * visible, and reports the page states (loading, slow, ready, stale, failed) and the data each
 * time either changes. `interpret` picks the page's value out of the answer, or says the answer
 * isn't the one asked for.
 */
export class ServerRead<C extends ServerDataCapability, D> extends Disposable {
	private readonly observation = this._register(
		new MutableDisposable<IQueryObservation<ServerDataValue<C>, Failure<C>>>()
	);

	private readonly reaction = this._register(new MutableDisposable());
	private readonly changeEmitter = this._register(new Emitter<void>());
	/** The state or the data changed. */
	readonly onDidChange: Event<void> = this.changeEmitter.event;
	private current: PageReadState<Failure<C> | 'invalid'> = { kind: 'loading' };
	private value: D | undefined;

	constructor(
		private readonly capability: C,
		private readonly intent: ServerDataCapabilities[C]['intent'],
		private readonly interpret: (answer: ServerDataValue<C>) => D | undefined,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
	}

	get state(): PageReadState<Failure<C> | 'invalid'> {
		return this.current;
	}

	get data(): D | undefined {
		return this.value;
	}

	/** Observes while the page is visible; a hidden page lets the observation go. */
	setActive(active: boolean): void {
		if (!active) {
			this.reaction.clear();
			this.observation.clear();

			return;
		}

		if (this.observation.value !== undefined) { return; }
		const observation = this.serverData.observe(this.capability, this.intent);
		this.observation.value = observation;
		this.reaction.value = autorun((reader) => {
			const state = observation.state.read(reader);
			const answer = observation.data.read(reader);
			const value = answer === undefined ? undefined : this.interpret(answer);
			this.value = value;
			this.current =
				answer !== undefined && value === undefined
					? { kind: 'failed', reason: 'invalid' }
					: state.kind === 'refreshing'
						? { kind: 'ready' }
						: state.kind === 'loading'
							? { kind: 'loading', slow: state.slow }
							: state;
			this.changeEmitter.fire();
		});
	}

	refresh(): Promise<void> {
		return this.observation.value?.refresh() ?? Promise.resolve();
	}
}

/** How the current sign-in stands, read once; undefined when it can't be read now. */
export async function readSignIn(
	serverData: IServerDataService
): Promise<SignInStanding | undefined> {
	const result = await serverData.read('account', { kind: 'read', section: 'signIn' });

	return result.kind === 'data' && result.data.section === 'signIn'
		? result.data.signIn
		: undefined;
}
