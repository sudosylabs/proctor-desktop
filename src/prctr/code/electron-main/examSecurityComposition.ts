/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IpcMain, WebContents } from 'electron/main';
import {
	ExamSecurityIpcBridge,
	type ExamSecurityIpcModel
} from '../../workbench/services/examSecurity/electron-main/examSecurityIpc.js';

/** Electron main exposes only the fail-closed sanitized projection supplied by the utility-owned coordinator. */
export function createExamSecurityProjectionComposition(
	ipcMain: IpcMain,
	candidateContents: WebContents,
	model: ExamSecurityIpcModel
): ExamSecurityIpcBridge {
	return new ExamSecurityIpcBridge(ipcMain, candidateContents, model);
}
