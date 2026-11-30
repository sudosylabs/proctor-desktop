/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { combinedDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import { randomBytes } from 'node:crypto';
import { isLostReply, ServerApiError } from '../../shared/serverApi/serverApi.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { SessionApi } from '../serverApi/sessionApi.js';
import type { ReadPolicy } from '../serverApi/sessionReads.js';
import {
	validateExamActivityIntent,
	validateExamActivityResponse,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../shared/examActivity/examActivityProtocol.js';
import {
	isExamChangeIntent,
	isExamManagementIntent,
	MANAGEMENT_PAGE_SIZE,
	UNITS_MAX,
	type ExamChangeIntent
} from '../../shared/examActivity/examManagementProtocol.js';
import { readExamActivityWire } from './examActivityWire.js';
import {
	isExamRecordsChangeKind,
	isExamRecordsReadKind,
	type ExamRecordsChangeIntent
} from '../../shared/examActivity/examRecordsProtocol.js';
import type { SavedFileHost } from '../../shared/files/savedFiles.js';
import { changeExamRecords, readExamRecords } from './examRecordsService.js';
import {
	examManagementRequest,
	readExamDetailWire,
	readExamManagementWire,
	readReviewDetailWire,
	readSittingDetailWire
} from './examManagementWire.js';

/** Every intent that reads; changes go through their own routine. */
type ReadIntent = Exclude<ExamActivityIntent, ExamChangeIntent | ExamRecordsChangeIntent>;
const isReadIntent = (intent: ExamActivityIntent): intent is ReadIntent =>
	!isExamChangeIntent(intent) && !isExamRecordsChangeKind(intent.kind);

export type ExamActivityApi = Pick<SessionApi, 'request' | 'reads' | 'events' | 'setFocused'>;

/** What the Session owner lends Exam Activity. Credentials and refresh never leave it. */
export interface ExamActivitySessionPort {
	/** The typed client of the bound Session; throws `sessionEnded` once it is not current. */
	apiForSession(binding: SessionBinding): ExamActivityApi;
	/** The Desktop registration the bound Session signed in with. */
	currentRegistration(binding: SessionBinding): string;
}

const PAGE_SIZE = 20;

/**
 * The read-only Exam Activity capability of an authenticated Session: navigation context,
 * the candidate's activity and released results, each a whitelist projection.
 */
export class ExamActivityService {
	constructor(private readonly session: ExamActivitySessionPort) { }

	async examActivity(
		binding: SessionBinding,
		raw: ExamActivityIntent,
		files?: SavedFileHost
	): Promise<ExamActivityResponse> {
		const intent = validateExamActivityIntent(raw);
		if (isExamChangeIntent(intent)) { return this.change(binding, intent); }

		if (!isReadIntent(intent)) { return this.recordsChange(binding, intent as ExamRecordsChangeIntent, files); }

		try {
			return await this.session
				.apiForSession(binding)
				.reads.read(
					['examActivity', intent],
					(signal) => this.read(binding, intent, signal),
					policy(intent)
				);
		} catch (error) {
			return failure(error, intent);
		}
	}

	observeExamActivity(
		binding: SessionBinding,
		raw: ExamActivityIntent,
		listener: (response: ExamActivityResponse) => void
	): IDisposable {
		const intent = validateExamActivityIntent(raw);
		if (!isReadIntent(intent)) { throw new TypeError('A change is sent, not observed'); }
		const api = this.session.apiForSession(binding);
		const key = ['examActivity', intent] as const;
		const observation = api.reads.observe(
			key,
			(signal) => this.read(binding, intent, signal),
			(state) => {
				if (state.error) { listener(failure(state.error, intent)); }
				else if (state.value) { listener(state.value); }
			},
			// Events are best-effort after commit, so a live read is still re-read now and then.
			{ ...policy(intent), pollIntervalMs: pollInterval(intent) }
		);

		// The Exams area's lists have no change event: they are read again on a timer.
		if (isExamManagementIntent(intent) || isExamRecordsReadKind(intent.kind)) { return observation; }

		const changes = api.events.on(
			intent.kind === 'context'
				? 'current_user.context.changed'
				: 'candidate.exam_activity.changed',
			undefined,
			() => api.reads.refresh(key)
		);

		return combinedDisposable(observation, changes);
	}

	/**
	 * Sends one change to a sitting or an attempt. Each carries a fresh idempotency key, reused
	 * by the single retry after a lost reply, and the revision it was decided on; every exam
	 * read is then refreshed.
	 */
	private async change(
		binding: SessionBinding,
		intent: ExamChangeIntent
	): Promise<ExamActivityResponse> {
		const key = randomBytes(32).toString('base64url');
		let created: string | undefined;

		const send = async (): Promise<void> => {
			const api = this.session.apiForSession(binding);
			const header = { 'Idempotency-Key': key };

			if (intent.kind === 'createExam') {
				const body = { academic_unit_id: intent.unitId, title: intent.title };
				const response =
					intent.copyFrom === undefined
						? await api.request('createExam', { header, body })
						: await api.request('copyExam', {
							path: { exam_id: intent.copyFrom },
							header,
							body
						});
				// The reply is the new exam with its draft; the page opens the exam by its id.
				created = (response.value as unknown as { readonly exam: { readonly id: string } })
					.exam.id;

				return;
			}

			if (intent.kind === 'sittingChange') {
				const path = { exam_id: intent.examId, exam_sitting_id: intent.sittingId };
				const base = { expected_revision: intent.expectedRevision, reason: intent.reason };

				switch (intent.action) {
					case 'pause':
						await api.request('pauseExamSitting', { path, header, body: base });

						return;
					case 'resume':
						await api.request('resumeExamSitting', { path, header, body: base });

						return;
					case 'close':
						await api.request('closeExamSitting', { path, header, body: base });

						return;
					case 'extend':
						await api.request('extendExamSitting', {
							path,
							header,
							body: { ...base, scheduled_end_at: intent.endsAt! }
						});

						return;
				}
			}

			if (intent.kind === 'reviewChange') {
				const path = { submission_id: intent.submissionId };
				const review =
					intent.reviewId === undefined ? {} : { submission_review_id: intent.reviewId };

				switch (intent.action) {
					case 'decide':
						await api.request('saveExamIntegrityDecision', {
							path: { ...path, integrity_flag_id: intent.flagId },
							header,
							body: {
								...review,
								expected_review_revision: intent.expectedReviewRevision,
								expected_revision: intent.expectedRevision,
								outcome: intent.outcome,
								private_rationale: intent.rationale
							}
						});

						return;
					case 'notes':
						await api.request('updateExamIntegrityReview', {
							path,
							header,
							body: {
								...review,
								expected_revision: intent.expectedReviewRevision,
								manager_notes: intent.notes,
								student_remarks_markdown: intent.remarks
							}
						});

						return;
					case 'finalize':
					case 'release':
						await api.request(
							intent.action === 'finalize'
								? 'finalizeExamIntegrityReview'
								: 'releaseStudentExamResult',
							{
								path,
								header,
								body: {
									submission_review_id: intent.reviewId!,
									expected_revision: intent.expectedReviewRevision
								}
							}
						);

						return;
				}
			}

			const path = {
				exam_id: intent.examId,
				exam_sitting_id: intent.sittingId,
				exam_attempt_id: intent.attemptId
			};
			const base = { expected_revision: intent.expectedRevision, reason: intent.reason };

			switch (intent.action) {
				case 'suspend':
					await api.request('suspendExamAttempt', { path, header, body: base });

					return;
				case 'end':
					await api.request('endExamAttemptByManager', { path, header, body: base });

					return;
				case 'reallow':
					await api.request('reallowExamAttempt', {
						path,
						header,
						body: { ...base, suspension_id: intent.suspensionId! }
					});

					return;
			}
		};

		try {
			try {
				await send();
			} catch (error) {
				if (!isLostReply(error)) { throw error; }
				await send();
			}
		} catch (error) {
			return changeFailure(error);
		}

		try {
			this.session.apiForSession(binding).reads.refresh(['examActivity']);
		} catch {
			// The Session ended after the change landed; nothing is left to refresh.
		}

		return created === undefined
			? { kind: 'changed' }
			: validateExamActivityResponse({ kind: 'created', id: created });
	}

	/**
	 * Waives a review, exports a submission or saves an export. A waiver and an export carry a
	 * fresh idempotency key, reused by the single retry after a lost reply.
	 */
	private async recordsChange(
		binding: SessionBinding,
		intent: ExamRecordsChangeIntent,
		files: SavedFileHost | undefined
	): Promise<ExamActivityResponse> {
		const key = randomBytes(32).toString('base64url');
		const send = () =>
			changeExamRecords(this.session.apiForSession(binding), intent, key, files);
		let result: Awaited<ReturnType<typeof send>>;

		try {
			try {
				result = await send();
			} catch (error) {
				if (intent.kind === 'saveSubmissionExport' || !isLostReply(error)) { throw error; }
				result = await send();
			}
		} catch (error) {
			return changeFailure(error);
		}

		if (result.kind === 'done' || result.kind === 'created') {
			try {
				this.session.apiForSession(binding).reads.refresh(['examActivity']);
			} catch {
				// The Session ended after the change landed; nothing is left to refresh.
			}
		}

		if (result.kind === 'done') { return { kind: 'changed' }; }

		return validateExamActivityResponse(result);
	}

	setApiFocused(binding: SessionBinding, focused: boolean): void {
		this.session.apiForSession(binding).setFocused(focused);
	}

	private async read(
		binding: SessionBinding,
		intent: ReadIntent,
		signal: AbortSignal
	): Promise<ExamActivityResponse> {
		const api = this.session.apiForSession(binding);

		if (
			intent.kind === 'reviewUse' ||
			intent.kind === 'transcript' ||
			intent.kind === 'timeline' ||
			intent.kind === 'submissionExport'
		) { return readExamRecords(api, intent, signal); }

		if (intent.kind === 'review') {
			const path = { submission_id: intent.submissionId };
			const options = { signal };
			const [review, flags] = await Promise.all([
				api.request('getExamIntegrityReview', { path }, options),
				api.request('listExamIntegrityFlags', { path, query: { limit: 200 } }, options)
			]);
			const ids = review.value as {
				exam_id: string;
				exam_sitting_id: string;
				exam_attempt_id: string;
			};
			// The sealed submission names its receipt and size; the review carries its ids.
			const submission = await api
				.request(
					'getExamSubmission',
					{
						path: {
							exam_id: ids.exam_id,
							exam_sitting_id: ids.exam_sitting_id,
							exam_attempt_id: ids.exam_attempt_id,
							submission_id: intent.submissionId
						}
					},
					options
				)
				.then(
					(result) => result.value,
					() => null
				);

			return readReviewDetailWire(review.value, flags.value, submission);
		}

		if (intent.kind === 'sitting') {
			const path = { exam_id: intent.examId, exam_sitting_id: intent.sittingId };
			const options = { signal };
			const [sitting, statuses, exam, revisions] = await Promise.all([
				api.request('getExamSitting', { path }, options),
				api.request(
					'listExamSittingCandidateStatuses',
					{ path, query: { limit: 200 } },
					options
				),
				api.request('getExam', { path: { exam_id: intent.examId } }, options),
				api.request(
					'listExamRevisions',
					{ path: { exam_id: intent.examId }, query: { limit: 200 } },
					options
				)
			]);
			const own = sitting.value as { scheduled_start_at: string; scheduled_end_at: string };
			const classes = (
				await api.request(
					'listExamSittingsAcrossExams',
					{
						query: {
							limit: 200,
							// Sittings overlapping this one's time; the server wants the
							// span's start before its end.
							ends_after: own.scheduled_start_at,
							starts_before: own.scheduled_end_at
						}
					},
					options
				)
			).value;

			return readSittingDetailWire({
				sitting: sitting.value,
				statuses: statuses.value,
				exam: exam.value,
				classes,
				revisions: revisions.value
			});
		}

		if (intent.kind === 'exam') {
			const path = { exam_id: intent.examId };
			const query = { limit: 200 };
			const options = { signal };
			const [exam, sittings, revisions, managers, resources, starter] = await Promise.all([
				api.request('getExam', { path }, options),
				api.request('listExamSittings', { path, query }, options),
				api.request('listExamRevisions', { path, query }, options),
				api.request('listExamManagers', { path, query }, options),
				api.request('listExamDraftResources', { path, query }, options),
				api.request('listExamDraftStarterWorkspace', { path, query }, options)
			]);
			const own = 'items' in sittings.value ? sittings.value.items : [];
			// The exam's own sittings name only a class id; the cross-exam list over the same
			// span of time names the class.
			const classes =
				own.length === 0
					? { items: [] }
					: (
						await api.request(
							'listExamSittingsAcrossExams',
							{
								query: {
									limit: 200,
									// Sittings overlapping the span from the first start to
									// the last end, which holds every one of the exam's own.
									ends_after: own.map((s) => s.scheduled_start_at).sort()[0]!,
									starts_before: own
										.map((s) => s.scheduled_end_at)
										.sort()
										.at(-1)!
								}
							},
							options
						)
					).value;

			return readExamDetailWire({
				exam: exam.value,
				sittings: sittings.value,
				classes,
				revisions: revisions.value,
				managers: managers.value,
				resources: resources.value,
				starter: starter.value
			});
		}

		if (intent.kind === 'units') {
			// Every unit a person managing the Institution can own exams in: the top level, then
			// each level's children, up to three levels and the dialog's limit.
			type Unit = { id: string; name: string; display_name?: string };
			const named = (unit: Unit) => ({ id: unit.id, name: unit.display_name || unit.name });
			const top = await api.request(
				'listAcademicUnits',
				{ query: { limit: UNITS_MAX } },
				{ signal }
			);
			const found = ((top.value as { items?: Unit[] }).items ?? []).map(named);
			let level = found;

			for (
				let depth = 1;
				depth < 3 && level.length > 0 && found.length < UNITS_MAX;
				depth++
			) {
				const children = await Promise.all(
					level.map((unit) =>
						api
							.request(
								'listAcademicUnitChildren',
								{
									path: { academic_unit_id: unit.id },
									query: { limit: UNITS_MAX }
								},
								{ signal }
							)
							.then((page) =>
								((page.value as { items?: Unit[] }).items ?? []).map(named)
							)
					)
				);
				level = children.flat().slice(0, UNITS_MAX - found.length);
				found.push(...level);
			}

			return validateExamActivityResponse({ kind: 'units', items: found });
		}

		if (isExamManagementIntent(intent)) {
			const request = examManagementRequest(intent, MANAGEMENT_PAGE_SIZE);
			// The query is built per operation above; the contract's runtime check validates it.
			const response = await api.request(
				request.operation,
				{ query: request.query } as never,
				{
					signal
				}
			);

			return readExamManagementWire(intent, response.value);
		}

		const result =
			intent.kind === 'context'
				? await api.request('getCurrentUserContext', {}, { signal })
				: intent.kind === 'result'
					? await api.request(
						'getStudentExamResult',
						{ path: { exam_attempt_id: intent.attemptId } },
						{ signal }
					)
					: await api.request(
						'listCandidateExamActivity',
						{
							query: {
								limit: PAGE_SIZE,
								...(intent.cursor ? { cursor: intent.cursor } : {})
							}
						},
						{ signal }
					);

		return readExamActivityWire(
			intent,
			result.value,
			binding.principalId,
			this.session.currentRegistration(binding)
		);
	}
}

function policy(intent: ExamActivityIntent): ReadPolicy {
	// An export being prepared is followed from the server each time it is read.
	return {
		staleTime: intent.kind === 'context' || intent.kind === 'submissionExport' ? 0 : 30_000
	};
}

/** Live sittings change by the minute; other lists rarely while one looks at them. */
function pollInterval(intent: ExamActivityIntent): number {
	if ((intent.kind === 'sittings' && intent.window === 'live') || intent.kind === 'sitting') { return 15_000; }

	return isExamManagementIntent(intent) ? 60_000 : 300_000;
}

/** The closed reason for a failure. The Session signer already ended a refused Session. */
function failure(error: unknown, intent: ExamActivityIntent): ExamActivityResponse {
	const reason = (): Extract<ExamActivityResponse, { kind: 'error' }>['reason'] => {
		if (!(error instanceof ServerApiError)) { return 'unavailable'; }
		if (error.kind === 'sessionEnded') { return 'sessionEnded'; }
		if (error.kind !== 'server') { return 'unavailable'; }
		if (error.status === 401) { return 'sessionEnded'; }
		if (error.status === 403) { return 'restricted'; }
		if (error.status === 404 && intent.kind === 'result') { return 'notFound'; }

		if (error.status === 400 && 'cursor' in intent && intent.cursor !== undefined) { return 'invalidCursor'; }

		return 'unavailable';
	};

	return { kind: 'error', reason: reason() };
}

/** The closed reason for a change that did not go through. */
function changeFailure(error: unknown): ExamActivityResponse {
	const reason = (): Extract<ExamActivityResponse, { kind: 'error' }>['reason'] => {
		if (!(error instanceof ServerApiError)) { return 'unconfirmed'; }
		if (error.kind === 'sessionEnded') { return 'sessionEnded'; }
		if (error.kind === 'invalidRequest') { return 'invalid'; }
		if (error.kind !== 'server') { return 'unconfirmed'; }
		const status = error.status ?? 0;
		if (status === 401) { return 'sessionEnded'; }
		if (status === 403) { return 'restricted'; }
		if (status === 404) { return 'notFound'; }
		if (status === 409 || status === 412) { return 'conflict'; }
		if (status === 400 || status === 422) { return 'invalid'; }

		return isLostReply(error) ? 'unconfirmed' : 'unavailable';
	};

	return { kind: 'error', reason: reason() };
}
