/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** Content-free fact emitted by Electron main after denying a print intent. */
export type CandidatePrintCommandOrigin =
	'candidate_window' | 'integrated_browser' | 'pdf_viewer' | 'keyboard_command';

export type CandidatePrintCommandDenied = {
	readonly sequence: number;
	readonly origin: CandidatePrintCommandOrigin;
};
