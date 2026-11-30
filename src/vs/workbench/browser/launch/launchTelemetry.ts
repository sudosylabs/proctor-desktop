/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../base/common/lifecycle.js';
import type {
	LaunchIdentityProjection,
	LaunchState
} from '../../../platform/identity/common/launchIdentity.js';
import { IProctorTelemetryService } from '../../../platform/telemetry/browser/proctorTelemetry.js';
import { ILaunchIdentityService } from './launchIdentityService.js';

/** What the person asked the LaunchWindow to do. */
export type LaunchIntent =
	'continue' | 'retry' | 'signIn' | 'cancel' | 'changeServer' | 'reopenBrowser' | 'quit';

/** What started a readiness check: an intent, or the window opening on the remembered server. */
type CheckTrigger = 'continue' | 'retry' | 'signIn' | 'opened';

type SignInOutcome =
	'completed' | 'abandoned' | NonNullable<LaunchIdentityProjection['authorizationFailure']>;

type ReadinessCheckedEvent = {
	trigger: CheckTrigger;
	outcome: LaunchState;
	compatibilityReason: NonNullable<LaunchIdentityProjection['compatibilityReason']> | 'none';
	attempt: number;
	durationMs: number;
};
type ReadinessCheckedClassification = {
	owner: 'launch';
	comment: 'How long the server readiness check takes, what it ends in, and whether trying again helps.';
	trigger: {
		classification: 'SystemMetaData';
		purpose: 'FeatureInsight';
		comment: 'What started the check: submitting an address, Try again, Sign in, or opening on the remembered server.';
	};
	outcome: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'The state the check ended in, such as ready, unreachable or maintenance.';
	};
	compatibilityReason: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'Why the server refused this build, or none.';
	};
	attempt: {
		classification: 'SystemMetaData';
		purpose: 'FeatureInsight';
		comment: 'Which check this is for the same server: 1 for the first, more after Try again.';
		isMeasurement: true;
	};
	durationMs: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'Milliseconds from the start of the check to its result.';
		isMeasurement: true;
	};
};

type AddressRejectedEvent = { attempt: number };
type AddressRejectedClassification = {
	owner: 'launch';
	comment: 'How often a typed server address is not a valid address, so the field help can be judged.';
	attempt: {
		classification: 'SystemMetaData';
		purpose: 'FeatureInsight';
		comment: 'How many addresses in a row were not valid, counting this one.';
		isMeasurement: true;
	};
};

type SignInEndedEvent = { outcome: SignInOutcome; reopened: number; durationMs: number };
type SignInEndedClassification = {
	owner: 'launch';
	comment: 'How browser sign-in ends and how long it takes.';
	outcome: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'Completed; abandoned by changing server; or the closed reason it failed, such as cancelled or timedOut.';
	};
	reopened: {
		classification: 'SystemMetaData';
		purpose: 'FeatureInsight';
		comment: 'How many times the sign-in page was opened again.';
		isMeasurement: true;
	};
	durationMs: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'Milliseconds from opening the sign-in page to its result.';
		isMeasurement: true;
	};
};

type ActionFailedEvent = { intent: LaunchIntent | 'unknown'; state: LaunchState | 'unknown' };
type ActionFailedClassification = {
	owner: 'launch';
	comment: 'An action the LaunchWindow could not deliver to the main process.';
	intent: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'The action that failed.';
	};
	state: {
		classification: 'SystemMetaData';
		purpose: 'PerformanceAndHealth';
		comment: 'The state the window showed when it failed.';
	};
};

/**
 * Turns the LaunchWindow's projection changes and the person's intents into declared product
 * events. Only closed values, counts and durations are sent: never the address, the
 * Institution, its message or anything the person typed.
 */
export class LaunchTelemetry extends Disposable {
	private state: LaunchState | undefined;
	private lastIntent: LaunchIntent | undefined;
	private checkStartedAt: number | undefined;
	private checkTrigger: CheckTrigger = 'opened';
	private checks = 0;
	private invalidAddresses = 0;
	private signInStartedAt: number | undefined;
	private reopened = 0;

	constructor(
		private readonly now: () => number,
		@ILaunchIdentityService identity: ILaunchIdentityService,
		@IProctorTelemetryService private readonly telemetry: IProctorTelemetryService
	) {
		super();
		this.state = identity.projection?.state;
		// The window can open while main is already checking the remembered server.
		if (this.state === 'checking') {
			this.checkStartedAt = now();
			this.checks = 1;
		}
		if (this.state === 'authorizing') this.signInStartedAt = now();
		this._register(identity.onDidChange((projection) => this.accept(projection)));
		this._register(
			identity.onDidFailAction(() => {
				this.telemetry.publicLog2<ActionFailedEvent, ActionFailedClassification>(
					'launch/actionFailed',
					{ intent: this.lastIntent ?? 'unknown', state: this.state ?? 'unknown' }
				);
			})
		);
	}

	/** Records what the person asked for, so the result can be traced to it. */
	intent(intent: LaunchIntent): void {
		this.lastIntent = intent;
		if (intent === 'reopenBrowser' && this.state === 'authorizing') this.reopened++;
		if (intent === 'changeServer') {
			this.checks = 0;
			this.invalidAddresses = 0;
		}
	}

	private accept(projection: LaunchIdentityProjection): void {
		const previous = this.state;
		const state = projection.state;
		// Each projection is a new result, so the same wrong address submitted twice counts twice.
		if (state === 'invalidServer') {
			this.invalidAddresses++;
			this.telemetry.publicLog2<AddressRejectedEvent, AddressRejectedClassification>(
				'launch/addressRejected',
				{ attempt: this.invalidAddresses }
			);
		}
		if (state === previous) return;
		this.state = state;
		const time = this.now();

		if (state === 'checking') {
			const trigger = this.lastIntent;
			this.checkTrigger =
				trigger === 'continue' || trigger === 'retry' || trigger === 'signIn'
					? trigger
					: 'opened';
			// A new address starts the count again; Try again and Sign in check the same server.
			if (this.checkTrigger === 'continue' || this.checkTrigger === 'opened') {
				this.checks = 0;
				this.invalidAddresses = 0;
			}
			this.checks++;
			this.checkStartedAt = time;
			return;
		}

		if (previous === 'checking' && this.checkStartedAt !== undefined) {
			// Back to server selection means the check was cancelled, not that it ended.
			if (state !== 'selectingServer') {
				this.telemetry.publicLog2<ReadinessCheckedEvent, ReadinessCheckedClassification>(
					'launch/readinessChecked',
					{
						trigger: this.checkTrigger,
						// Sign in checks first; a ready server goes straight on to the browser.
						outcome: state === 'authorizing' ? 'ready' : state,
						compatibilityReason: projection.compatibilityReason ?? 'none',
						attempt: this.checks,
						durationMs: Math.round(time - this.checkStartedAt)
					}
				);
			}
			this.checkStartedAt = undefined;
		}

		if (state === 'authorizing') {
			this.signInStartedAt = time;
			this.reopened = 0;
			return;
		}

		if (previous === 'authorizing' && this.signInStartedAt !== undefined) {
			this.telemetry.publicLog2<SignInEndedEvent, SignInEndedClassification>(
				'launch/signInEnded',
				{
					outcome: signInOutcome(projection),
					reopened: this.reopened,
					durationMs: Math.round(time - this.signInStartedAt)
				}
			);
			this.signInStartedAt = undefined;
		}
	}
}

function signInOutcome(projection: LaunchIdentityProjection): SignInOutcome {
	if (projection.state === 'authorizationFailed') {
		return projection.authorizationFailure ?? 'unavailable';
	}
	// Main reports the checked server as ready again once the browser sign-in is accepted.
	return projection.state === 'ready' ? 'completed' : 'abandoned';
}
