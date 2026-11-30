/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ObservableCapability } from '../capabilityObservation/capabilityObservation.js';
import { productAreas, type ProductArea } from '../identity/authenticatedIdentity.js';
import {
	isExamChangeIntent,
	isExamManagementKind,
	validateExamChangeIntent,
	validateExamManagementIntent,
	type ExamChangeIntent,
	validateExamManagementResponse,
	type ExamManagementIntent,
	type ExamManagementResponse
} from './examManagementProtocol.js';
import {
	isExamRecordsChangeKind,
	isExamRecordsReadKind,
	isExamRecordsResponseKind,
	validateExamRecordsChangeIntent,
	validateExamRecordsReadIntent,
	validateExamRecordsResponse,
	type ExamRecordsChangeIntent,
	type ExamRecordsReadIntent,
	type ExamRecordsResponse
} from './examRecordsProtocol.js';
/** Session-bound read capability. Routing context is never action authorization. */
export const EXAM_ACTIVITY_CHANNEL = 'prctr:authenticated:exam-activity';
export const activityStates = [
	'upcoming',
	'available',
	'in_progress',
	'submitted',
	'results_available',
	'past'
] as const;
export const accessStates = [
	'not_open',
	'waiting',
	'joinable',
	'join_closed',
	'resumable',
	'sitting_paused',
	'await_reallow',
	'blocked_by_other_attempt',
	'not_eligible',
	'submitted',
	'result_available',
	'ended'
] as const;
export const sittingStates = [
	'scheduled',
	'open',
	'paused',
	'closing',
	'closed',
	'canceled'
] as const;
export const attemptStates = ['ready', 'active', 'suspended', 'submitted'] as const;
export const suspensionReasons = [
	'secure_connectivity_lost',
	'focus_policy_review_required',
	'native_policy_review_required',
	'manager_suspended'
] as const;
export const submissionProvenances = [
	'candidate_submitted',
	'manager_ended_attempt',
	'sitting_closed'
] as const;
export interface ProductContext {
	readonly areas: readonly ProductArea[];
	readonly noAffiliation: boolean;
	readonly noAccess: boolean;
	readonly scopes: readonly {
		readonly id: string;
		readonly name: string;
		readonly kind: 'institution' | 'academic_unit';
	}[];
	readonly moreScopes: boolean;
}
export interface ExamActivity {
	readonly sittingId: string;
	readonly title: string;
	readonly academicUnit: string;
	readonly className: string;
	readonly startsAt: string;
	readonly endsAt: string;
	readonly sitting: (typeof sittingStates)[number];
	/** When candidates may join early, and when first entry closes; null for no bound. */
	readonly joinOpensAt: string | null;
	readonly joinClosesAt: string | null;
	readonly activity: (typeof activityStates)[number];
	readonly access: (typeof accessStates)[number];
	readonly actions: readonly ('enter' | 'resume' | 'view_result')[];
	readonly attemptId: string | null;
	readonly attempt: {
		readonly state: (typeof attemptStates)[number];
		readonly savedAt: string | null;
		readonly suspendedAt: string | null;
		readonly reallowedAt: string | null;
		readonly suspensionReason: (typeof suspensionReasons)[number] | null;
	} | null;
	readonly submittedAt: string | null;
	/** The submission's receipt, as "7K2P-…", which identifies exactly what was sealed. */
	readonly receiptCode: string | null;
	readonly handedIn: (typeof submissionProvenances)[number] | null;
	readonly resultReleasedAt: string | null;
}
export type ExamActivityIntent =
	| { readonly kind: 'context' }
	| { readonly kind: 'activity'; readonly cursor?: string }
	| { readonly kind: 'result'; readonly attemptId: string }
	| ExamManagementIntent
	| ExamChangeIntent
	| ExamRecordsReadIntent
	| ExamRecordsChangeIntent;
export type ExamActivityResponse =
	| ExamManagementResponse
	| ExamRecordsResponse
	| { readonly kind: 'changed' }
	/** A change made a record, such as a new exam; its page opens next. */
	| { readonly kind: 'created'; readonly id: string }
	| { readonly kind: 'context'; readonly context: ProductContext }
	| {
		readonly kind: 'activity';
		readonly serverTime: string;
		readonly items: readonly ExamActivity[];
		readonly nextCursor?: string;
	}
	| {
		readonly kind: 'result';
		readonly attemptId: string;
		readonly releasedAt: string;
		readonly remarks: string;
	}
	| {
		readonly kind: 'error';
		readonly reason:
		| 'unavailable'
		| 'restricted'
		| 'sessionEnded'
		| 'notFound'
		| 'invalidCursor'
		/** A change met a newer revision, or a state that no longer allows it. */
		| 'conflict'
		| 'invalid'
		/** A change's reply was lost; whether it happened is not known. */
		| 'unconfirmed'
		| 'cancelled';
	};
export interface ExamActivityClient extends ObservableCapability<
	ExamActivityIntent,
	ExamActivityResponse
> {
	request(intent: ExamActivityIntent): Promise<ExamActivityResponse>;
}

export function object(value: unknown): Record<string, unknown> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) { throw new TypeError('Expected an object'); }

	return value as Record<string, unknown>;
}

export function text(value: unknown, max = 2048): string {
	if (
		typeof value !== 'string' ||
		value.length > max ||
		/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(value)
	) { throw new TypeError('Invalid text'); }

	return value;
}

export function id(value: unknown): string {
	if (typeof value !== 'string' || !/^[ybndrfg8ejkmcpqxot1uwisza345h769]{26}$/u.test(value)) { throw new TypeError('Invalid ID'); }

	return value;
}

export function date(value: unknown): string {
	const result = text(value, 64);

	if (!/^\d{4}-\d\d-\d\dT/u.test(result) || !Number.isFinite(Date.parse(result))) { throw new TypeError('Invalid date'); }

	return result;
}

export function member<const T extends string>(value: unknown, values: readonly T[]): T {
	if (!values.includes(value as T)) { throw new TypeError('Invalid enum'); }

	return value as T;
}

export function list<T>(value: unknown, max: number, parse: (entry: unknown) => T): readonly T[] {
	if (!Array.isArray(value) || value.length > max) { throw new TypeError('Invalid collection'); }

	return Object.freeze(value.map(parse));
}

function receipt(value: unknown): string {
	if (
		typeof value !== 'string' ||
		!/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/u.test(value)
	) { throw new TypeError('Invalid receipt'); }

	return value;
}

function bool(value: unknown): boolean {
	if (typeof value !== 'boolean') { throw new TypeError('Invalid boolean'); }

	return value;
}

export function validateExamActivityIntent(value: unknown): ExamActivityIntent {
	const v = object(value);
	if (isExamManagementKind(v.kind)) { return validateExamManagementIntent(v); }

	if (typeof v.kind === 'string' && isExamChangeIntent({ kind: v.kind })) { return validateExamChangeIntent(v); }

	if (isExamRecordsReadKind(v.kind)) { return validateExamRecordsReadIntent(v); }
	if (isExamRecordsChangeKind(v.kind)) { return validateExamRecordsChangeIntent(v); }
	const kind = member(v.kind, ['context', 'activity', 'result']);
	const keys =
		kind === 'context'
			? ['kind']
			: kind === 'activity'
				? ['kind', 'cursor']
				: ['kind', 'attemptId'];

	if (Object.keys(v).some((key) => !keys.includes(key))) { throw new TypeError('Unexpected intent field'); }

	if (kind === 'context') { return { kind }; }
	if (kind === 'result') { return { kind, attemptId: id(v.attemptId) }; }
	const cursor = v.cursor === undefined ? undefined : text(v.cursor);
	if (cursor === '') { throw new TypeError('Empty cursor'); }

	return { kind, ...(cursor === undefined ? {} : { cursor }) };
}

export function validateExamActivityResponse(value: unknown): ExamActivityResponse {
	const v = object(value);
	if (isExamManagementKind(v.kind)) { return validateExamManagementResponse(v); }
	if (isExamRecordsResponseKind(v.kind)) { return validateExamRecordsResponse(v); }

	if (v.kind === 'changed') {
		if (Object.keys(v).length !== 1) { throw new TypeError('Unexpected response field'); }

		return { kind: 'changed' };
	}

	if (v.kind === 'created') {
		if (Object.keys(v).sort().join() !== 'id,kind') { throw new TypeError('Unexpected response field'); }

		return { kind: 'created', id: id(v.id) };
	}

	switch (v.kind) {
		case 'context': {
			const c = object(v.context);

			return {
				kind: 'context',
				context: Object.freeze({
					areas: list(c.areas, 5, (area) => member(area, productAreas)),
					noAffiliation: bool(c.noAffiliation),
					noAccess: bool(c.noAccess),
					scopes: list(c.scopes, 20, (value) => {
						const s = object(value);

						return Object.freeze({
							id: id(s.id),
							name: text(s.name),
							kind: member(s.kind, ['institution', 'academic_unit'])
						});
					}),
					moreScopes: bool(c.moreScopes)
				})
			};
		}

		case 'activity':
			return {
				kind: 'activity',
				serverTime: date(v.serverTime),
				items: list(v.items, 20, (value) => {
					const e = object(value);
					const actions = list(e.actions, 1, (action) =>
						member(action, ['enter', 'resume', 'view_result'])
					);
					const attemptId = e.attemptId === null ? null : id(e.attemptId);

					if (actions.some((action) => action !== 'enter') && !attemptId) { throw new TypeError('Missing attempt'); }

					const optionalDate = (value: unknown): string | null =>
						value === null ? null : date(value);
					const attempt = e.attempt === null ? null : object(e.attempt);

					if ((attempt === null) !== (attemptId === null)) { throw new TypeError('Attempt mismatch'); }

					return Object.freeze({
						sittingId: id(e.sittingId),
						title: text(e.title, 200),
						academicUnit: text(e.academicUnit),
						className: text(e.className),
						startsAt: date(e.startsAt),
						endsAt: date(e.endsAt),
						sitting: member(e.sitting, sittingStates),
						joinOpensAt: optionalDate(e.joinOpensAt),
						joinClosesAt: optionalDate(e.joinClosesAt),
						activity: member(e.activity, activityStates),
						access: member(e.access, accessStates),
						actions,
						attemptId,
						attempt:
							attempt === null
								? null
								: Object.freeze({
									state: member(attempt.state, attemptStates),
									savedAt: optionalDate(attempt.savedAt),
									suspendedAt: optionalDate(attempt.suspendedAt),
									reallowedAt: optionalDate(attempt.reallowedAt),
									suspensionReason:
										attempt.suspensionReason === null
											? null
											: member(
												attempt.suspensionReason,
												suspensionReasons
											)
								}),
						submittedAt: optionalDate(e.submittedAt),
						receiptCode: e.receiptCode === null ? null : receipt(e.receiptCode),
						handedIn:
							e.handedIn === null ? null : member(e.handedIn, submissionProvenances),
						resultReleasedAt: optionalDate(e.resultReleasedAt)
					});
				}),
				...(v.nextCursor === undefined ? {} : { nextCursor: text(v.nextCursor) })
			};
		case 'result':
			return {
				kind: 'result',
				attemptId: id(v.attemptId),
				releasedAt: date(v.releasedAt),
				remarks: text(v.remarks, 8192)
			};
		case 'error':
			return {
				kind: 'error',
				reason: member(v.reason, [
					'unavailable',
					'restricted',
					'sessionEnded',
					'notFound',
					'invalidCursor',
					'conflict',
					'invalid',
					'unconfirmed',
					'cancelled'
				])
			};
		default:
			throw new TypeError('Unexpected response');
	}
}
