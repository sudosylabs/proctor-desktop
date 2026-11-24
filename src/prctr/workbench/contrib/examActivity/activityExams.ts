/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import type {
	ExamActivity,
	ExamActivityClient
} from '../../../platform/examActivity/common/examActivityProtocol.js';
import { ExamList } from './examList.js';

/** Every exam of the signed-in student, kept current while an Activity page shows it. */
export type ActivityExams = ExamList<ExamActivity>;

export function createActivityExams(client: ExamActivityClient, now: () => number): ActivityExams {
	return new ExamList<ExamActivity>(
		client,
		{
			intent: (cursor) => ({ kind: 'activity', ...(cursor === undefined ? {} : { cursor }) }),
			page: (response) =>
				response.kind === 'activity'
					? {
							items: response.items,
							serverTime: response.serverTime,
							...(response.nextCursor === undefined
								? {}
								: { nextCursor: response.nextCursor })
						}
					: undefined,
			key: (exam) => exam.sittingId
		},
		now
	);
}
