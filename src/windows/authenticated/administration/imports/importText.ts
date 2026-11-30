/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	importModes,
	importStates
} from '../../../../vs/platform/administration/common/administrationProtocol.js';
import type { AdministrationText } from '../administrationFormat.js';

type Mode = (typeof importModes)[number];
type State = (typeof importStates)[number];

export const IMPORT_STATE_TEXT: Readonly<Record<State, AdministrationText>> = {
	uploading: 'importStateUploading',
	parsing: 'importStateParsing',
	preview_ready: 'importStateReady',
	executing: 'importStateExecuting',
	completed: 'importStateCompleted',
	completed_with_errors: 'importStateCompletedWithErrors',
	canceled: 'importStateCanceled',
	failed: 'importStateFailed'
};

export const IMPORT_MODE_TEXT: Readonly<Record<Mode | 'student_progression', AdministrationText>> =
	{
		student_class: 'importsModeStudents',
		teacher_academic_unit: 'importsModeTeachers',
		institution: 'importsModeInstitution',
		academic_administration: 'importsModeAdministration',
		student_progression: 'importsModeProgression'
	};
