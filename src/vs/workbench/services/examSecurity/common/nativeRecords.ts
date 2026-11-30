/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	Fact,
	Gap,
	Policy,
	RuleStatus
} from '../../../../platform/native/common/nativeAgentProtocol.generated.js';
import type { components } from '../../../../platform/serverApi/common/serverApi.generated.js';

export type NativeRecord = components['schemas']['NativeRecord'];

/**
 * The agent's monotonic clock in wall time. The agent stamps facts with monotonic milliseconds;
 * every heartbeat pairs one monotonic reading with the wall time it arrived, and the latest pair
 * converts later readings. Before the first heartbeat a reading is taken as arriving now.
 */
export class AgentClock {
	private offset: number | undefined;

	public constructor(private readonly now: () => number = Date.now) {}

	public heartbeat(monotonicMs: number): void {
		this.offset = this.now() - monotonicMs;
	}

	public wall(monotonicMs: number): number {
		return this.offset === undefined ? this.now() : monotonicMs + this.offset;
	}
}

function iso(ms: number): string {
	return new Date(ms).toISOString();
}

type FactBody = components['schemas']['NativeCapabilityFact']['state'];

/**
 * A fact's state or summary. The server's schema leaves both free-form here and checks them
 * against the registry's fact schemas, so only their object shape is checked on this side.
 */
function object(value: unknown): FactBody {
	if (typeof value !== 'object' || value === null || Array.isArray(value))
		throw new TypeError('a native fact state or summary is not an object');
	return value as FactBody;
}

const GAP_REASON = { source_loss: 'source_loss', flow_control: 'overflow' } as const;

/**
 * Turns the agent's notifications into the server's native delivery records for one
 * Participation. Rule statuses are sent only for participation rules, only once participation is
 * confirmed, and only when a rule's status or the containment it causes changes.
 */
export class NativeRecordMapper {
	private readonly participationRules: ReadonlySet<string>;
	private readonly sent = new Map<string, string>();
	/** The last fact mapped on each capability: the stream a restart's reset ends. */
	private readonly streams = new Map<string, { instance: string; sequence: number }>();
	private confirmed = false;

	public constructor(
		policy: Policy,
		private readonly clock: AgentClock,
		private readonly now: () => number = Date.now
	) {
		this.participationRules = new Set(
			policy.rules.filter((rule) => rule.phase !== 'readiness').map((rule) => rule.rule_id)
		);
	}

	public fact(fact: Fact): Extract<NativeRecord, { kind: 'capability_fact' }> {
		this.streams.set(fact.capability, {
			instance: fact.source_instance_id,
			sequence: fact.sequence
		});
		return {
			kind: 'capability_fact',
			observed_at: iso(this.clock.wall(fact.captured_at_ms)),
			capability: fact.capability,
			source_instance_id: fact.source_instance_id,
			sequence: fact.sequence,
			permission: fact.envelope.permission,
			health: fact.envelope.health,
			certainty: fact.envelope.certainty,
			state: object(fact.state),
			summary: object(fact.summary)
		};
	}

	public gap(gap: Gap): NativeRecord {
		return {
			kind: 'source_gap',
			capability: gap.capability,
			source_instance_id: gap.source_instance_id,
			first_missing_sequence: gap.first_sequence,
			last_missing_sequence: gap.last_sequence,
			reason: GAP_REASON[gap.reason],
			occurred_at: iso(this.now())
		};
	}

	/**
	 * The agent restarted with fresh source instances. Each capability already reported on an
	 * older instance is reset from the last fact mapped on it, then its first fresh fact follows.
	 * `resetId` names each reset uniquely within the stream.
	 */
	public restarted(facts: readonly Fact[], resetId: () => string): NativeRecord[] {
		const records: NativeRecord[] = [];
		for (const fact of facts) {
			const previous = this.streams.get(fact.capability);
			if (previous !== undefined && previous.instance !== fact.source_instance_id)
				records.push({
					kind: 'source_reset',
					reset_id: resetId(),
					capability: fact.capability,
					previous_source_instance_id: previous.instance,
					previous_final_sequence: previous.sequence,
					new_source_instance_id: fact.source_instance_id,
					reason: 'restart',
					occurred_at: iso(this.now())
				});
			records.push(this.fact(fact));
		}
		return records;
	}

	/** Participation is confirmed; from here on participation rules are reported. */
	public participationConfirmed(): NativeRecord {
		this.confirmed = true;
		return { kind: 'participation_confirmed', observed_at: iso(this.now()) };
	}

	public rules(statuses: readonly RuleStatus[], contained: boolean): readonly NativeRecord[] {
		if (!this.confirmed) return [];
		const records: NativeRecord[] = [];
		for (const status of statuses) {
			if (!this.participationRules.has(status.rule_id)) continue;
			const cause =
				status.status === 'unknown' ? (status.unknown_cause ?? undefined) : undefined;
			const key = `${status.status}|${cause ?? ''}|${contained ? 1 : 0}`;
			if (this.sent.get(status.rule_id) === key) continue;
			this.sent.set(status.rule_id, key);
			records.push({
				kind: 'rule_status',
				rule_id: status.rule_id,
				status: status.status,
				...(cause === undefined ? {} : { unknown_cause: cause }),
				contained,
				observed_at: iso(this.now())
			});
		}
		return records;
	}
}
