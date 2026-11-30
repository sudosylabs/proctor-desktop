/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ExamActivityClient } from '../../../vs/platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamSittingFilter,
	ExamTab,
	ManagedExam,
	ManagedSitting,
	SittingWindow,
	SubmissionToReview
} from '../../../vs/platform/examActivity/common/examManagementProtocol.js';
import { ExamList } from './examList.js';

const page = (cursor: string | undefined): { readonly cursor?: string } =>
	cursor === undefined ? {} : { cursor };

/** The exams one Exams tab lists. */
/** What the Exams list is narrowed to: text in the title, and when its sittings run. */
export interface ExamListFilters {
	readonly find?: string;
	readonly sittings?: ExamSittingFilter;
}

export function createExamsList(
	client: ExamActivityClient,
	tab: ExamTab,
	now: () => number,
	filters: () => ExamListFilters = () => ({})
): ExamList<ManagedExam> {
	return new ExamList<ManagedExam>(
		client,
		{
			intent: (cursor) => ({ kind: 'exams', tab, ...filters(), ...page(cursor) }),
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
	private filters: ExamListFilters = {};

	constructor(client: ExamActivityClient, now: () => number) {
		const filters = (): ExamListFilters => this.filters;
		this.exams = {
			active: createExamsList(client, 'active', now, filters),
			notScheduled: createExamsList(client, 'notScheduled', now, filters),
			archived: createExamsList(client, 'archived', now, filters)
		};
		this.live = createSittingsList(client, 'live', now);
		this.upcoming = createSittingsList(client, 'upcoming', now);
		this.review = createReviewList(client, now);
	}

	get examFilters(): ExamListFilters {
		return this.filters;
	}

	/** Narrows the Exams list's three tabs, reading each again from its first page. */
	setExamFilters(filters: ExamListFilters): void {
		if (filters.find === this.filters.find && filters.sittings === this.filters.sittings)
			return;
		this.filters = Object.freeze({
			...(filters.find === undefined ? {} : { find: filters.find }),
			...(filters.sittings === undefined ? {} : { sittings: filters.sittings })
		});
		for (const list of Object.values(this.exams)) list.retry();
	}

	dispose(): void {
		for (const list of [...Object.values(this.exams), this.live, this.upcoming, this.review])
			list.dispose();
	}
}
