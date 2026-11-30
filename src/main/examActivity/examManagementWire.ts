/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	validateExamManagementResponse,
	type ExamManagementIntent,
	type ExamManagementResponse
} from '../../vs/platform/examActivity/common/examManagementProtocol.js';

function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value))
		throw new TypeError('Expected an object');
	return value as Record<string, unknown>;
}
const items = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const name = (value: unknown): unknown =>
	value === undefined || value === null ? null : (object(value).display_name ?? null);
const bounded = (count: unknown, atLeast: unknown): unknown =>
	count === undefined || count === null ? null : { count, atLeast: atLeast === true };
const sum = (...values: unknown[]): number =>
	values.reduce<number>((total, value) => total + (typeof value === 'number' ? value : 0), 0);

/** The server's operation and query for one Exams read. */
export function examManagementRequest(
	intent: Exclude<ExamManagementIntent, { kind: 'exam' | 'sitting' | 'review' | 'units' }>,
	limit: number
):
	| { readonly operation: 'listExams'; readonly query: Record<string, unknown> }
	| { readonly operation: 'listExamSittingsAcrossExams'; readonly query: Record<string, unknown> }
	| { readonly operation: 'listSubmissions'; readonly query: Record<string, unknown> } {
	const page = { limit, ...(intent.cursor === undefined ? {} : { cursor: intent.cursor }) };
	switch (intent.kind) {
		case 'exams':
			return {
				operation: 'listExams',
				query: {
					...page,
					archive_state: intent.tab === 'archived' ? 'archived' : 'active',
					...(intent.tab === 'archived' ? {} : { has_sittings: intent.tab === 'active' }),
					...(intent.find === undefined ? {} : { q: intent.find }),
					...(intent.sittings === undefined
						? {}
						: {
								sitting_state:
									intent.sittings === 'live'
										? ['open', 'paused', 'closing']
										: intent.sittings === 'upcoming'
											? ['scheduled']
											: ['closed']
							})
				}
			};
		case 'sittings':
			return {
				operation: 'listExamSittingsAcrossExams',
				query: {
					...page,
					state: intent.window === 'live' ? ['open', 'paused', 'closing'] : ['scheduled']
				}
			};
		case 'submissions':
			return {
				operation: 'listSubmissions',
				query: { ...page, review_state: ['none', 'draft'], sort: 'submitted' }
			};
	}
}

/** Select only what the Exams pages show; never forward raw server objects to the renderer. */
export function readExamManagementWire(
	intent: Exclude<ExamManagementIntent, { kind: 'exam' | 'sitting' | 'review' | 'units' }>,
	value: unknown
): ExamManagementResponse {
	const v = object(value);
	switch (intent.kind) {
		case 'exams':
			return validateExamManagementResponse({
				kind: 'exams',
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const sitting =
						e.sitting_summary === null || e.sitting_summary === undefined
							? null
							: object(e.sitting_summary);
					return {
						id: e.id,
						title: e.title,
						unit: e.academic_unit_display_name,
						sittingCount: e.sitting_count,
						sitting:
							sitting === null
								? null
								: {
										id: sitting.id,
										className: sitting.class_display_name,
										state: sitting.state,
										startsAt: sitting.scheduled_start_at,
										endsAt: sitting.scheduled_end_at
									},
						needsAttention: bounded(
							e.needs_attention_count,
							e.needs_attention_count_is_lower_bound
						),
						toReview: bounded(
							e.pending_review_count,
							e.pending_review_count_is_lower_bound
						),
						updatedAt: e.updated_at,
						owner: name(e.owner)
					};
				}),
				total: bounded(v.total, v.total_is_lower_bound),
				nextCursor: v.next_cursor ?? undefined
			});
		case 'sittings':
			return validateExamManagementResponse({
				kind: 'sittings',
				serverTime: v.server_time,
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const counts =
						e.counts === undefined || e.counts === null ? null : object(e.counts);
					const presence = counts === null ? null : object(counts.by_presence_state);
					return {
						id: e.id,
						examId: object(e.exam).id,
						examTitle: object(e.exam).display_name,
						className: object(e.class).display_name,
						state: e.state,
						startsAt: e.scheduled_start_at,
						endsAt: e.scheduled_end_at,
						needsAttention: e.needs_attention_count ?? null,
						candidates:
							counts === null || presence === null
								? null
								: {
										total: counts.total,
										working: sum(presence.connected, presence.reconnecting),
										notStarted: sum(presence.not_started, presence.ready),
										submitted: sum(presence.submitted),
										stopped: sum(presence.suspended, presence.lease_expired)
									}
					};
				}),
				nextCursor: v.next_cursor ?? undefined
			});
		case 'submissions':
			return validateExamManagementResponse({
				kind: 'submissions',
				items: items(v.items).map((entry) => {
					const e = object(entry);
					const candidate = object(e.candidate);
					const review =
						e.review === undefined || e.review === null ? null : object(e.review);
					return {
						id: e.submission_id,
						examId: e.exam_id,
						examTitle: name(e.exam) ?? '',
						sittingId: e.exam_sitting_id,
						attemptId: e.exam_attempt_id,
						candidate: {
							name: candidate.display_name ?? candidate.username ?? '',
							username: candidate.username ?? null
						},
						submittedAt: e.submitted_at,
						flagCount: e.flag_count,
						review: review?.state ?? 'none',
						release: review?.release_state ?? 'withheld'
					};
				}),
				total: v.counts === undefined || v.counts === null ? null : object(v.counts).total,
				nextCursor: v.next_cursor ?? undefined
			});
	}
}

/** What the server returns for one exam's page, read in parallel. */
export interface ExamDetailWire {
	readonly exam: unknown;
	readonly sittings: unknown;
	readonly classes: unknown;
	readonly revisions: unknown;
	readonly managers: unknown;
	readonly resources: unknown;
	readonly starter: unknown;
}

/** One exam's page from its server reads; only the fields the page shows. */
export function readExamDetailWire(wire: ExamDetailWire): ExamManagementResponse {
	const exam = object(object(wire.exam).exam);
	const draft = object(object(wire.exam).draft);
	const policy = object(draft.policy);
	const browser = object(draft.browser_policy);
	const focus = object(policy.focus_loss);
	const native = object(policy.native);
	const execution = object(policy.execution);
	const assistant = object(policy.assistant);
	const revisions = items(object(wire.revisions).items).map(object);
	const numberOf = new Map(revisions.map((revision) => [revision.id, revision.number]));
	const newest = revisions.reduce<Record<string, unknown> | undefined>(
		(best, revision) =>
			best === undefined || Number(revision.number) > Number(best.number) ? revision : best,
		undefined
	);
	// The exam's own sittings carry only a class id; the cross-exam list names the class.
	const classNames = new Map(
		items(object(wire.classes).items)
			.map(object)
			.map((sitting) => [sitting.id, object(sitting.class).display_name])
	);
	return validateExamManagementResponse({
		kind: 'exam',
		id: exam.id,
		title: draft.title,
		version: newest?.number ?? null,
		changedSinceVersion:
			newest !== undefined && Number(draft.revision) > Number(newest.source_draft_revision),
		updatedAt: draft.updated_at,
		instructions: draft.instructions_markdown,
		files: items(object(wire.resources).items).map((entry) => {
			const resource = object(entry);
			return {
				id: resource.id,
				name: resource.display_name,
				mediaType: resource.media_type,
				size: resource.size
			};
		}),
		starterFiles: items(object(wire.starter).items).map((entry) => {
			const file = object(entry);
			return {
				path: file.path,
				directory: file.kind === 'directory',
				size: file.kind === 'directory' ? null : (file.size ?? null)
			};
		}),
		rules: {
			browser: {
				enabled: browser.enabled,
				sites: items(browser.rules).map((entry) => {
					const rule = object(entry);
					return {
						label: rule.label ?? null,
						address: `${String(rule.origin)}${String(rule.path_prefix ?? '')}`,
						followRedirects: rule.allow_redirects,
						flagWhenBlocked: rule.blocked_navigation_outcome === 'integrity_evidence'
					};
				})
			},
			focus: {
				enabled: focus.enabled,
				minimumSeconds: Math.round(Number(focus.minimum_duration_milliseconds) / 1000),
				count: focus.incident_count,
				windowMinutes: Math.round(Number(focus.window_milliseconds) / 60_000),
				outcome: focus.outcome
			},
			checks: items(native.families).map((entry) => {
				const family = object(entry);
				return { id: family.id, mode: family.mode, outcome: family.outcome ?? null };
			}),
			screenRecording: object(native.screen_recording).enabled,
			execution: { enabled: execution.enabled, terminals: execution.terminals },
			assistant: { level: assistant.enabled === true ? assistant.level : 'off' }
		},
		sittings: items(object(wire.sittings).items).map((entry) => {
			const sitting = object(entry);
			return {
				id: sitting.id,
				className: classNames.get(sitting.id) ?? null,
				state: sitting.state,
				startsAt: sitting.scheduled_start_at,
				endsAt: sitting.scheduled_end_at,
				candidates: sitting.candidate_count ?? null,
				version: numberOf.get(sitting.exam_revision_id) ?? null
			};
		}),
		versions: revisions.map((revision) => ({
			number: revision.number,
			publishedAt: revision.published_at,
			publishedBy: name(revision.published_by),
			correction: revision.publication_kind === 'live_correction'
		})),
		managers: items(object(wire.managers).items).map((entry) => {
			const manager = object(entry);
			const user = manager.user === undefined ? {} : object(manager.user);
			return {
				name: user.display_name ?? user.username ?? '',
				owner: manager.is_owner,
				creator: manager.is_creator,
				addedBy: name(manager.granted_by),
				addedAt: manager.granted_at
			};
		})
	});
}

/** What the server returns for one sitting's monitor, read in parallel. */
export interface SittingDetailWire {
	readonly sitting: unknown;
	readonly statuses: unknown;
	readonly exam: unknown;
	readonly classes: unknown;
	readonly revisions: unknown;
}

/** One sitting's monitor from its server reads; only what the page shows. */
export function readSittingDetailWire(wire: SittingDetailWire): ExamManagementResponse {
	const sitting = object(wire.sitting);
	const statuses = object(wire.statuses);
	const draft = object(object(wire.exam).draft);
	const join =
		sitting.join_window === undefined || sitting.join_window === null
			? {}
			: object(sitting.join_window);
	const className = items(object(wire.classes).items)
		.map(object)
		.find((entry) => entry.id === sitting.id);
	const revision = items(object(wire.revisions).items)
		.map(object)
		.find((entry) => entry.id === sitting.exam_revision_id);
	return validateExamManagementResponse({
		kind: 'sitting',
		id: sitting.id,
		examId: sitting.exam_id,
		examTitle: draft.title,
		className: className === undefined ? null : object(className.class).display_name,
		state: statuses.sitting_state ?? sitting.state,
		startsAt: sitting.scheduled_start_at,
		endsAt: sitting.scheduled_end_at,
		joinOpensAt: join.opens_at ?? null,
		joinClosesAt: join.closes_at ?? null,
		pausedAt: sitting.paused_at ?? null,
		version: revision?.number ?? null,
		revision: statuses.sitting_revision ?? sitting.revision,
		serverTime: statuses.server_time,
		candidates: items(statuses.items).map((entry) => {
			const c = object(entry);
			const person = object(c.candidate);
			const presence = object(c.presence);
			const native = c.native_security === undefined ? {} : object(c.native_security);
			const suspension =
				c.suspension === null || c.suspension === undefined ? null : object(c.suspension);
			const setup = c.desktop_setup === undefined ? null : object(c.desktop_setup);
			return {
				name: person.display_name ?? person.username ?? '',
				username: person.username ?? null,
				presence: presence.state,
				seenAt: presence.last_lease_renewed_at ?? null,
				lookAt: c.integrity_attention_count,
				blocked: native.contained === true,
				suspension: suspension?.candidate_reason ?? null,
				setup: setup?.state ?? null,
				attempt:
					c.attempt === null || c.attempt === undefined
						? null
						: { id: object(c.attempt).id, revision: object(c.attempt).revision },
				suspensionId: suspension?.id ?? null,
				reallowAvailable: suspension?.reallow_available === true
			};
		}),
		partial: statuses.next_cursor !== undefined && statuses.next_cursor !== null
	});
}

/** One submission's review from its server reads; private rationales stay with their flags. */
export function readReviewDetailWire(
	review: unknown,
	flags: unknown,
	submission: unknown
): ExamManagementResponse {
	const r = object(review);
	const current = r.review === undefined || r.review === null ? null : object(r.review);
	const decisions = new Map(
		items(r.decisions)
			.map(object)
			.map((decision) => [decision.integrity_flag_id, decision])
	);
	const sealed = submission === null ? null : object(submission);
	const evidence = r.attempt_evidence === undefined ? {} : object(r.attempt_evidence);
	return validateExamManagementResponse({
		kind: 'review',
		submissionId: r.submission_id,
		examId: r.exam_id,
		sittingId: r.exam_sitting_id,
		attemptId: r.exam_attempt_id,
		receiptCode: sealed?.receipt_code ?? null,
		submittedAt: sealed?.submitted_at ?? null,
		files:
			sealed === null
				? null
				: { count: sealed.manifest_entry_count, bytes: sealed.manifest_total_file_bytes },
		gaps: typeof evidence.gaps === 'number' ? evidence.gaps : 0,
		deliveryRevision:
			typeof r.delivery_inventory_revision === 'number' ? r.delivery_inventory_revision : 0,
		review:
			current === null
				? null
				: {
						id: current.id,
						revision: current.revision,
						state: current.state,
						release: current.release_state,
						notes: current.manager_notes,
						remarks: current.student_remarks_markdown,
						finalizedAt: current.finalized_at ?? null,
						releasedAt: current.released_at ?? null
					},
		flags: items(object(flags).items).map((entry) => {
			const flag = object(entry);
			const decision = decisions.get(flag.id);
			return {
				id: flag.id,
				summary: flag.summary,
				source: flag.policy_kind,
				at: flag.created_at,
				evidence: flag.evidence_count,
				decision:
					decision === undefined
						? null
						: {
								outcome: decision.outcome,
								revision: decision.revision,
								rationale: decision.private_rationale
							}
			};
		})
	});
}
