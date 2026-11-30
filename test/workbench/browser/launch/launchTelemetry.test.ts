/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { suite, test } from '../../../base/common/upstream/testAdapter.ts';
import { Emitter } from '../../../../src/prctr/base/common/event.ts';
import type {
	LaunchIdentityProjection,
	LaunchState
} from '../../../../src/prctr/platform/identity/common/launchIdentity.ts';
import { AbstractLogger, LogLevel } from '../../../../src/prctr/platform/log/common/log.ts';
import type { ILogService } from '../../../../src/prctr/platform/log/common/log.ts';
import {
	LogOnlyTelemetryService,
	type IProctorTelemetryService
} from '../../../../src/prctr/platform/telemetry/browser/proctorTelemetry.ts';
import type { ILaunchIdentityService } from '../../../../src/prctr/workbench/browser/launch/launchIdentityService.ts';
import { LaunchTelemetry } from '../../../../src/prctr/workbench/browser/launch/launchTelemetry.ts';

type Sent = { readonly name: string; readonly data: Record<string, unknown> };

function harness(initial: LaunchState = 'selectingServer') {
	const changes = new Emitter<LaunchIdentityProjection>();
	const failures = new Emitter<void>();
	let revision = 0;
	let projection = make(initial, {});
	function make(
		state: LaunchState,
		extra: Partial<LaunchIdentityProjection>
	): LaunchIdentityProjection {
		return {
			revision: ++revision,
			state,
			developmentOrigin: false,
			canSignIn: false,
			authorizationAvailable: true,
			...extra
		};
	}
	const identity = {
		get projection() {
			return projection;
		},
		onDidChange: changes.event,
		onDidFailAction: failures.event
	} as unknown as ILaunchIdentityService;
	const sent: Sent[] = [];
	const telemetry = {
		publicLog2: (name: string, data?: Record<string, unknown>) =>
			sent.push({ name, data: { ...data } })
	} as unknown as IProctorTelemetryService;
	let time = 1000;
	const launch = new LaunchTelemetry(() => time, identity, telemetry);
	return {
		launch,
		sent,
		advance(ms: number) {
			time += ms;
		},
		show(state: LaunchState, extra: Partial<LaunchIdentityProjection> = {}) {
			projection = make(state, extra);
			changes.fire(projection);
		},
		fail() {
			failures.fire();
		},
		dispose() {
			launch.dispose();
			changes.dispose();
			failures.dispose();
		}
	};
}

suite('LaunchWindow telemetry', () => {
	test('a check reports what started it, how it ended and how long it took', () => {
		const h = harness();
		h.launch.intent('continue');
		h.show('checking');
		h.advance(840);
		h.show('unreachable');
		h.launch.intent('retry');
		h.show('checking');
		h.advance(300);
		h.show('ready', { canSignIn: true, origin: 'https://exams.example.edu' });
		assert.deepStrictEqual(h.sent, [
			{
				name: 'launch/readinessChecked',
				data: {
					trigger: 'continue',
					outcome: 'unreachable',
					compatibilityReason: 'none',
					attempt: 1,
					durationMs: 840
				}
			},
			{
				name: 'launch/readinessChecked',
				data: {
					trigger: 'retry',
					outcome: 'ready',
					compatibilityReason: 'none',
					attempt: 2,
					durationMs: 300
				}
			}
		]);
		h.dispose();
	});

	test('a check on the remembered server counts from one and reports the refusal reason', () => {
		const h = harness('checking');
		h.advance(120);
		h.show('updateRequired', { compatibilityReason: 'releaseTooOld' });
		assert.deepStrictEqual(h.sent[0]?.data, {
			trigger: 'opened',
			outcome: 'updateRequired',
			compatibilityReason: 'releaseTooOld',
			attempt: 1,
			durationMs: 120
		});
		h.dispose();
	});

	test('a cancelled check sends nothing', () => {
		const h = harness();
		h.launch.intent('continue');
		h.show('checking');
		h.launch.intent('cancel');
		h.show('selectingServer');
		assert.deepStrictEqual(h.sent, []);
		h.dispose();
	});

	test('sign-in reports its outcome, reopenings and duration', () => {
		const h = harness('ready');
		h.launch.intent('signIn');
		h.show('checking');
		h.advance(50);
		h.show('authorizing');
		h.launch.intent('reopenBrowser');
		h.launch.intent('reopenBrowser');
		h.advance(20_000);
		h.show('authorizationFailed', { authorizationFailure: 'timedOut' });
		h.launch.intent('signIn');
		h.show('checking');
		h.show('authorizing');
		h.advance(9_000);
		h.show('ready');
		assert.deepStrictEqual(
			h.sent.map(({ name, data }) => [name, data.outcome, data.reopened, data.durationMs]),
			[
				['launch/readinessChecked', 'ready', undefined, 50],
				['launch/signInEnded', 'timedOut', 2, 20_000],
				['launch/readinessChecked', 'ready', undefined, 0],
				['launch/signInEnded', 'completed', 0, 9_000]
			]
		);
		h.dispose();
	});

	test('changing server during sign-in is reported as abandoned', () => {
		const h = harness('authorizing');
		h.launch.intent('changeServer');
		h.show('selectingServer');
		assert.deepStrictEqual(h.sent[0]?.data.outcome, 'abandoned');
		h.dispose();
	});

	test('invalid addresses are counted in a row and reset by a check', () => {
		const h = harness();
		h.launch.intent('continue');
		h.show('invalidServer');
		h.launch.intent('continue');
		h.show('invalidServer');
		h.launch.intent('continue');
		h.show('checking');
		h.show('selectingServer');
		h.show('invalidServer');
		assert.deepStrictEqual(
			h.sent.map(({ data }) => data.attempt),
			[1, 2, 1]
		);
		h.dispose();
	});

	test('a failed action reports the action and the state it was tried in', () => {
		const h = harness('ready');
		h.launch.intent('signIn');
		h.fail();
		assert.deepStrictEqual(h.sent, [
			{ name: 'launch/actionFailed', data: { intent: 'signIn', state: 'ready' } }
		]);
		h.dispose();
	});

	test('the log keeps closed values and drops any other text', () => {
		const lines: string[] = [];
		class Recorder extends AbstractLogger {
			declare readonly _serviceBrand: undefined;
			constructor() {
				super();
				this.setLevel(LogLevel.Info);
			}
			trace(): void {}
			debug(): void {}
			info(message: string): void {
				lines.push(message);
			}
			warn(): void {}
			error(): void {}
			flush(): void {}
		}
		const service = new LogOnlyTelemetryService(new Recorder() as unknown as ILogService);
		(service.publicLog2 as (name: string, data: Record<string, unknown>) => void)(
			'launch/example',
			{
				outcome: 'timedOut',
				durationMs: 12,
				address: 'https://exams.example.edu',
				name: 'Ada Lovelace',
				id: 'user-42'
			}
		);
		assert.deepStrictEqual(lines, [
			'telemetry launch/example outcome=timedOut durationMs=12 address name id'
		]);
	});
});
