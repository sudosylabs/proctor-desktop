/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import type { ExamActivityClient } from '../../../platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamTab,
	ManagedExam,
	ManagedSitting,
	SittingWindow,
	SubmissionToReview
} from '../../../platform/examActivity/common/examManagementProtocol.js';
import { ExamList } from './examList.js';

const page = (cursor: string | undefined): { readonly cursor?: string } =>
	cursor === undefined ? {} : { cursor };

/** The exams one Exams tab lists. */
export function createExamsList(
	client: ExamActivityClient,
	tab: ExamTab,
	now: () => number
): ExamList<ManagedExam> {
	return new ExamList<ManagedExam>(
		client,
		{
			intent: (cursor) => ({ kind: 'exams', tab, ...page(cursor) }),
			page: (response) =>
				response.kind === 'exams'
					? {
							items: response.items,
							...(response.nextCursor === undefined
								? {}
								: { nextCursor: response.nextCursor }),
							...(response.total === null ? {} : { total: response.total.count })
						}
					: undefined,
			key: (exam) => exam.id
		},
		now
	);
}

/** The sittings running now, or coming up, across every exam the person manages. */
export function createSittingsList(
	client: ExamActivityClient,
	window: SittingWindow,
	now: () => number
): ExamList<ManagedSitting> {
	return new ExamList<ManagedSitting>(
		client,
		{
			intent: (cursor) => ({ kind: 'sittings', window, ...page(cursor) }),
			page: (response) =>
				response.kind === 'sittings'
					? {
							items: response.items,
							serverTime: response.serverTime,
							...(response.nextCursor === undefined
								? {}
								: { nextCursor: response.nextCursor })
						}
					: undefined,
			key: (sitting) => sitting.id
		},
		now
	);
}

/** The submissions waiting for a review. */
export function createReviewList(
	client: ExamActivityClient,
	now: () => number
): ExamList<SubmissionToReview> {
	return new ExamList<SubmissionToReview>(
		client,
		{
			intent: (cursor) => ({ kind: 'submissions', ...page(cursor) }),
			page: (response) =>
				response.kind === 'submissions'
					? {
							items: response.items,
							...(response.nextCursor === undefined
								? {}
								: { nextCursor: response.nextCursor }),
							...(response.total === null ? {} : { total: response.total })
						}
					: undefined,
			key: (submission) => submission.id
		},
		now
	);
}

/** Every list the Exams area reads, made once per pane so its pages and counts share reads. */
export class ManagementLists {
	readonly exams: Readonly<Record<ExamTab, ExamList<ManagedExam>>>;
	readonly live: ExamList<ManagedSitting>;
	readonly upcoming: ExamList<ManagedSitting>;
	readonly review: ExamList<SubmissionToReview>;

	constructor(client: ExamActivityClient, now: () => number) {
		this.exams = {
			active: createExamsList(client, 'active', now),
			notScheduled: createExamsList(client, 'notScheduled', now),
			archived: createExamsList(client, 'archived', now)
		};
		this.live = createSittingsList(client, 'live', now);
		this.upcoming = createSittingsList(client, 'upcoming', now);
		this.review = createReviewList(client, now);
	}

	dispose(): void {
		for (const list of [...Object.values(this.exams), this.live, this.upcoming, this.review])
			list.dispose();
	}
}
