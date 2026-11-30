/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** Bounded reasons only: never attach network responses, codes, proofs, or credentials. */
export class DesktopAuthorizationError extends Error {
	constructor(
		readonly reason:
			| 'cancelled'
			| 'timedOut'
			| 'callbackInvalid'
			| 'unavailable'
			| 'rejected'
			| 'verificationRequired'
			| 'storageUnavailable'
			/** The institution requires two-step verification and the person has none yet. */
			| 'twoStepSetupRequired'
	) {
		super(`Desktop authorization ${reason}`);
		this.name = 'DesktopAuthorizationError';
	}
}
