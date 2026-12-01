/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import type { SavedFileHost } from '../../shared/files/savedFiles.js';
import type {
	ExamActivityIntent,
	ExamActivityResponse
} from '../../shared/examActivity/examActivityProtocol.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';

export const IExamActivityMainService = createDecorator<IExamActivityMainService>('examActivityMainService');

/** Exams, sittings and records for the signed-in person: reads, changes and observations. */
export interface IExamActivityMainService {
	readonly _serviceBrand: undefined;

	observeExamActivity(
		binding: SessionBinding,
		intent: ExamActivityIntent,
		listener: (response: ExamActivityResponse) => void
	): IDisposable;
	setApiFocused(binding: SessionBinding, focused: boolean): void;
	examActivity(
		binding: SessionBinding,
		intent: ExamActivityIntent,
		files?: SavedFileHost
	): Promise<ExamActivityResponse>;
}
