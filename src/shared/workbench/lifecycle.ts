/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import {
	lifecyclePhaseOrdinal,
	type WorkbenchContributionDescriptor,
	type WorkbenchLifecyclePhase
} from './composition.js';

export const IWorkbenchLifecycleService = createDecorator<IWorkbenchLifecycleService>(
	'workbenchLifecycleService'
);
/** The window's lifecycle phase. */
export interface IWorkbenchLifecycleService {
	readonly _serviceBrand: undefined;

	readonly onDidAdvancePhase: Event<WorkbenchLifecyclePhase>;
	readonly phase: WorkbenchLifecyclePhase | undefined;

	advance(phase: WorkbenchLifecyclePhase): void;
}

export interface WorkbenchContribution extends WorkbenchContributionDescriptor {
	activate(): void | Promise<void>;
}

export interface ContributionActivationResult {
	readonly id: string;
	readonly state: 'activated' | 'failed' | 'skipped';
	readonly error?: unknown;
}

export class WorkbenchLifecycleService extends Disposable implements IWorkbenchLifecycleService {
	declare readonly _serviceBrand: undefined;
	private readonly phaseEmitter = this._register(new Emitter<WorkbenchLifecyclePhase>());
	readonly onDidAdvancePhase: Event<WorkbenchLifecyclePhase> = this.phaseEmitter.event;
	private _phase: WorkbenchLifecyclePhase | undefined;
	get phase(): WorkbenchLifecyclePhase | undefined {
		return this._phase;
	}

	advance(phase: WorkbenchLifecyclePhase): void {
		if (
			this._phase !== undefined &&
			lifecyclePhaseOrdinal(phase) <= lifecyclePhaseOrdinal(this._phase)
		) { throw new Error(`Lifecycle cannot move from ${this._phase} to ${phase}`); }

		this._phase = phase;
		this.phaseEmitter.fire(phase);
	}
}

export class WorkbenchContributionActivator {
	private readonly contributions: ReadonlyMap<string, WorkbenchContribution>;
	private readonly _results = new Map<string, ContributionActivationResult>();
	private readonly earlyBlockerAllowlist: ReadonlySet<string>;
	constructor(
		contributions: readonly WorkbenchContribution[],
		earlyBlockerAllowlist: ReadonlySet<string>
	) {
		this.earlyBlockerAllowlist = earlyBlockerAllowlist;
		this.contributions = new Map(contributions.map((value) => [value.id, value]));

		if (this.contributions.size !== contributions.length) { throw new Error('Contribution implementations must have unique ids'); }

		for (const contribution of contributions) {
			if (contribution.blocksPhase && !this.earlyBlockerAllowlist.has(contribution.id)) {
				throw new Error(
					`Contribution ${contribution.id} is not allowed to block an early phase`
				);
			}

			for (const dependency of contribution.dependencies ?? []) {
				if (!this.contributions.has(dependency)) {
					throw new Error(
						`Contribution implementation ${contribution.id} depends on missing ${dependency}`
					);
				}
			}
		}
	}

	get results(): readonly ContributionActivationResult[] {
		return Object.freeze([...this._results.values()]);
	}

	async activateThrough(
		phase: WorkbenchLifecyclePhase
	): Promise<readonly ContributionActivationResult[]> {
		for (const contribution of this.contributions.values()) {
			if (lifecyclePhaseOrdinal(contribution.phase) <= lifecyclePhaseOrdinal(phase)) { await this.activate(contribution.id, new Set()); }
		}

		return this.results;
	}

	private async activate(id: string, visiting: Set<string>): Promise<ContributionActivationResult> {
		const prior = this._results.get(id);
		if (prior !== undefined) { return prior; }

		if (visiting.has(id)) { throw new Error(`Contribution activation dependency cycle includes ${id}`); }

		const contribution = this.contributions.get(id);
		if (contribution === undefined) { throw new Error(`Unknown contribution ${id}`); }
		visiting.add(id);

		for (const dependency of contribution.dependencies ?? []) {
			const result = await this.activate(dependency, visiting);

			if (result.state !== 'activated') {
				const skipped = Object.freeze({
					id,
					state: 'skipped' as const,
					error: new Error(`Dependency ${dependency} did not activate`)
				});
				this._results.set(id, skipped);
				visiting.delete(id);

				return skipped;
			}
		}

		try {
			await contribution.activate();
			const result = Object.freeze({ id, state: 'activated' as const });
			this._results.set(id, result);
			visiting.delete(id);

			return result;
		} catch (error) {
			const result = Object.freeze({ id, state: 'failed' as const, error });
			this._results.set(id, result);
			visiting.delete(id);

			return result;
		}
	}
}
