/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	ExamActivity,
	ExamActivityClient
} from '../../../vs/platform/examActivity/common/examActivityProtocol.js';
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
