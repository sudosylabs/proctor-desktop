/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, DisposableMap } from '../../../vs/base/common/lifecycle.js';
import {
	autorun,
	observableValue,
	type IObservable
} from '../../../vs/base/common/observable.js';
import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import type {
	AdministrationResponse,
	AdministrationValue
} from '../../../shared/administration/administrationProtocol.js';
import { IServerDataService } from '../../../shared/serverData/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from './administrationFormat.js';
import { readOnce, readPages } from './widgets/adminReads.js';

type Preview = AdministrationValue<'academicPreview'>;

/** A change for many people that the person started, as far as it has come. */
export interface RunningChange {
	readonly id: string;
	readonly operation: Preview['operation'];
	readonly state: Preview['state'];
	/** The rows the commit admitted to run. */
	readonly count: number;
	/** The rows that have run, in any outcome. */
	readonly processed: number;
	readonly failed: number;
	/** The class or role it is for, by name, when it has one and it could be read. */
	readonly where: string | undefined;
	/** When an enrolment starts, as the preview froze it. */
	readonly startAt: number | undefined;
	/** Why rows failed, by code; empty until the server counts them. */
	readonly failureReasons: readonly { readonly reason: string; readonly rows: number }[];
}

/** What a change is called in each place that names it. */
export interface RunningChangeWords {
	readonly running: string;
	readonly runningBody: string;
	readonly stopTitle: string;
	readonly stopBody: string;
	readonly stoppedTitle: string;
	readonly stoppedBody: string;
	/** Finished with every row changed. */
	readonly doneTitle: string;
	readonly doneBody: string | undefined;
	/** Finished with some rows not changed: how many were, and why the others weren't. */
	readonly partTitle: string;
	readonly partBody: string;
	/** The server job running it failed partway. */
	readonly brokeTitle: string;
	/** Asks before signing out, which stops the change. */
	readonly signOutTitle: string;
}

export const IRunningChangesService =
	createDecorator<IRunningChangesService>('runningChangesService');

/**
 * The changes for many people the person started and the server is still running. The server
 * owns each change: it keeps going when the window closes or goes offline, and stops when the
 * person signs out or asks it to.
 */
export interface IRunningChangesService {
	readonly _serviceBrand: undefined;
	/** The changes still running, newest first. */
	readonly running: IObservable<readonly RunningChange[]>;
	/** A change reached its end: finished, stopped or failed. */
	readonly onDidFinish: Event<RunningChange>;
	/** Follows a change just committed; `where` names its class or role. */
	follow(id: string, where: string | undefined): void;
	/** Asks the server which changes are still running, as after a relaunch or before signing out. */
	refresh(): Promise<void>;
	/** Stops a running change; the rows already run stay changed. */
	stop(id: string): Promise<AdministrationResponse>;
	describe(change: RunningChange): RunningChangeWords;
}

/** States after which a change does no more. */
const FINAL: ReadonlySet<Preview['state']> = new Set([
	'completed',
	'completed_with_errors',
	'canceled',
	'failed'
]);
/** A person enrolled while a student who stopped being one before their row ran. */
const AFFILIATION_ENDED = 'class_member.student_affiliation_required';
/** How many running changes are brought back at most. */
const RESTORED = 25;

type Verb = 'Enrol' | 'Grant' | 'SignOut' | 'Disable' | 'Enable' | 'Other';

function verb(change: RunningChange): Verb {
	switch (change.operation) {
		case 'class.enroll':
			return change.where === undefined ? 'Other' : 'Enrol';
		case 'role_binding.create':
			return change.where === undefined ? 'Other' : 'Grant';
		case 'user_sessions.revoke':
			return 'SignOut';
		case 'user.disable':
			return 'Disable';
		case 'user.enable':
			return 'Enable';
		default:
			return 'Other';
	}
}

export class RunningChangesService extends Disposable implements IRunningChangesService {
	declare readonly _serviceBrand: undefined;
	private readonly changes = observableValue<readonly RunningChange[]>(this, []);
	readonly running: IObservable<readonly RunningChange[]> = this.changes;
	private readonly finished = this._register(new Emitter<RunningChange>());
	readonly onDidFinish: Event<RunningChange> = this.finished.event;
	private readonly followed = this._register(new DisposableMap<string>());
	private refreshing: Promise<void> | undefined;

	constructor(
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService
	) {
		super();
	}

	follow(id: string, where: string | undefined): void {
		if (this.followed.has(id) || this._store.isDisposed) { return; }
		const observation = this.serverData.observe('administration', {
			kind: 'academicPreview',
			id
		});
		const store = autorun((reader) => {
			const answer = observation.data.read(reader);
			if (answer?.kind !== 'data' || answer.data.resource !== 'academicPreview') { return; }
			this.update(answer.data.value, where);
		});
		this.followed.set(id, {
			dispose: () => {
				store.dispose();
				observation.dispose();
			}
		});
	}

	refresh(): Promise<void> {
		this.refreshing ??= this.readRunning().finally(() => {
			this.refreshing = undefined;
		});

		return this.refreshing;
	}

	stop(id: string): Promise<AdministrationResponse> {
		return this.serverData.change('administration', { kind: 'cancelAcademicPreview', id });
	}

	describe(change: RunningChange): RunningChangeWords {
		const name = verb(change);
		const done = Math.max(0, change.processed - change.failed);
		const count = this.format.count(change.count);
		const changed = {
			done: this.format.count(done),
			rest: this.format.count(Math.max(0, change.count - done))
		};
		// Only enrolling and granting name their class or role.
		const where: Record<string, string> =
			name === 'Enrol' || name === 'Grant' ? { where: change.where ?? '' } : {};
		const text = (key: string, values: Record<string, string>) =>
			this.format.text(`${key}${name}` as AdministrationText, values);

		return {
			running: text('changeRunning', { count, ...where }),
			runningBody: this.format.text('changeRunningBody', {
				done: this.format.count(change.processed),
				count
			}),
			stopTitle: text('changeStopTitle', where),
			stopBody: text('changeStopBody', changed),
			stoppedTitle: text('changeStoppedTitle', where),
			stoppedBody: text('changeStoppedBody', { ...changed, count }),
			doneTitle: text('changeDoneAllTitle', { count, ...where }),
			doneBody:
				name === 'Enrol' && change.startAt !== undefined
					? this.format.text('changeDoneBodyEnrol', {
						date: this.format.shortDate(change.startAt)
					})
					: undefined,
			partTitle: text('changeDoneTitle', { done: changed.done, count, ...where }),
			partBody: this.partBody(change, name),
			brokeTitle: text('changeBrokeTitle', where),
			signOutTitle: text('changeSignOut', where)
		};
	}

	/** How many weren't changed, and why when one reason the person can act on explains them all. */
	private partBody(change: RunningChange, name: Verb): string {
		const failed = this.format.count(change.failed);
		const reasons = change.failureReasons.filter((item) => item.rows > 0);

		if (name === 'Enrol' && reasons.length === 1 && reasons[0]?.reason === AFFILIATION_ENDED) {
			return this.format.text('changeFailedAffiliationEnded', { failed });
		}

		return this.format.text(`changeFailedBody${name}`, { failed });
	}

	private async readRunning(): Promise<void> {
		const page = await readOnce(this.serverData, {
			kind: 'academicPreviews',
			state: ['executing'],
			limit: RESTORED
		});
		if (page.kind === 'failure' || this._store.isDisposed) { return; }

		// The server lists newest first; taking the oldest first keeps the newest first here too.
		for (const preview of [...page.value.items].reverse()) {
			if (this.followed.has(preview.id)) { continue; }
			const where = await this.name(preview);
			if (this._store.isDisposed) { return; }
			if (this.followed.has(preview.id)) { continue; }
			// Known at once, so a question asked now names it; following keeps it current.
			this.update(preview, where);
			this.follow(preview.id, where);
		}
	}

	/** The class or role a change is for, by name; the change was started elsewhere or earlier. */
	private async name(preview: Preview): Promise<string | undefined> {
		if (preview.operation === 'class.enroll') {
			const klass = await readOnce(this.serverData, { kind: 'class', id: preview.scopeId });

			return klass.kind === 'data' ? klass.value.displayName : undefined;
		}

		if (preview.operation === 'role_binding.create' && preview.roleId !== undefined) {
			const roles = await readPages(this.serverData, 'roles', {});

			return roles.kind === 'data'
				? roles.value.items.find((role) => role.id === preview.roleId)?.displayName
				: undefined;
		}

		return undefined;
	}

	private update(preview: Preview, where: string | undefined): void {
		const change: RunningChange = {
			id: preview.id,
			operation: preview.operation,
			state: preview.state,
			count: preview.toProcess,
			processed: preview.processedRows,
			failed: preview.failedRows,
			where,
			startAt: preview.startAt,
			failureReasons: preview.summary?.failureReasons ?? []
		};
		const others = this.changes.get().filter((known) => known.id !== change.id);

		if (FINAL.has(change.state)) {
			this.followed.deleteAndDispose(change.id);
			this.changes.set(others, undefined);
			this.finished.fire(change);

			return;
		}

		if (change.state !== 'executing') { return; }
		// Newest first: a change keeps its place as it moves on.
		const known = this.changes.get().some((item) => item.id === change.id);
		this.changes.set(
			known
				? this.changes.get().map((item) => (item.id === change.id ? change : item))
				: [change, ...others],
			undefined
		);
	}
}
