/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IpcMainInvokeEvent } from 'electron/main';
import { CapabilityObservationChannel } from '../../../src/main/capabilityObservation/capabilityObservationChannel.js';

void test('observations reauthorize every publication and fence stopped or synchronously rejected subscriptions', () => {
	let handler!: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown;
	let publish!: (value: number) => void;
	let allowed = true;
	let revokeDuringStart = false;
	let disposals = 0;
	let removed = false;
	const messages: unknown[] = [];
	const event = {
		senderFrame: { send: (_channel: string, value: unknown) => messages.push(value) }
	} as unknown as IpcMainInvokeEvent;
	const bridge = new CapabilityObservationChannel(
		{
			handle: (_channel, listener) => {
				handler = listener;
			},
			removeHandler: () => {
				removed = true;
			}
		},
		{
			channel: 'closed-capability:observe',
			validateIntent: (value) => {
				if (value !== 'read') { throw new TypeError('Invalid intent'); }

				return value;
			},
			validateResponse: (value) => {
				if (typeof value !== 'number') { throw new TypeError('Invalid response'); }

				return value;
			},
			authorize: () => {
				if (!allowed) { throw new Error('Unauthorized'); }
			},
			observe: (_intent, listener) => {
				publish = listener;

				if (revokeDuringStart) {
					allowed = false;
					publish(0);
				}

				return {
					dispose: () => {
						disposals++;
					}
				};
			}
		}
	);

	try {
		assert.throws(() => handler(event, { kind: 'start', id: 1, intent: 'arbitrary-route' }));
		handler(event, { kind: 'start', id: 1, intent: 'read' });
		publish(1);
		assert.equal(messages.length, 1);
		assert.throws(() => handler(event, { kind: 'stop', id: 1 }, 'extra'));
		handler(event, { kind: 'stop', id: 1 });
		publish(2);
		assert.equal(messages.length, 1);
		assert.equal(disposals, 1);
		handler(event, { kind: 'start', id: 2, intent: 'read' });
		allowed = false;
		publish(3);
		assert.equal(messages.length, 1);
		assert.equal(disposals, 2);
		allowed = true;
		revokeDuringStart = true;
		handler(event, { kind: 'start', id: 3, intent: 'read' });
		assert.equal(disposals, 3);
	} finally {
		bridge.dispose();
	}

	assert.equal(disposals, 3);
	assert.equal(removed, true);
});

void test('observations deliver to the frame that started them and turn undeliverable answers into the failure', () => {
	let handler!: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown;
	let publish!: (value: unknown) => void;
	const messages: unknown[] = [];
	const frame = { send: (_channel: string, value: unknown) => messages.push(value) };
	let lookups = 0;
	// Electron resolves senderFrame on each read; later reads may not return the same frame.
	const event = {
		sender: { id: 7 },
		get senderFrame() {
			return lookups++ === 0 ? frame : null;
		}
	} as unknown as IpcMainInvokeEvent;
	const authorized: unknown[] = [];
	const bridge = new CapabilityObservationChannel(
		{ handle: (_channel, listener) => void (handler = listener), removeHandler: () => { } },
		{
			channel: 'closed-capability:observe',
			validateIntent: (value) => value,
			validateResponse: (value) => {
				if (typeof value !== 'number') { throw new TypeError('Invalid response'); }

				return value;
			},
			authorize: (candidate) => {
				authorized.push(candidate.senderFrame);
			},
			observe: (_intent, listener) => {
				publish = listener as (value: unknown) => void;

				return { dispose: () => { } };
			},
			failure: -1
		}
	);

	try {
		handler(event, { kind: 'start', id: 1, intent: 'read' });
		publish(5);
		publish('not a number');
		assert.deepEqual(messages, [
			{ id: 1, response: 5 },
			{ id: 1, response: -1 }
		]);
		assert.ok(authorized.slice(1).every((value) => value === frame));
	} finally {
		bridge.dispose();
	}
});

void test('a destroyed window ends every observation it started', () => {
	let handler!: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown;
	let destroyed!: () => void;
	let disposals = 0;
	const event = {
		sender: {
			once: (name: string, listener: () => void) => {
				assert.equal(name, 'destroyed');
				destroyed = listener;
			}
		},
		senderFrame: { send: () => { } }
	} as unknown as IpcMainInvokeEvent;
	const channel = new CapabilityObservationChannel(
		{ handle: (_channel, listener) => void (handler = listener), removeHandler: () => { } },
		{
			channel: 'closed-capability:observe',
			validateIntent: (value) => value,
			validateResponse: (value) => value,
			authorize: () => { },
			observe: () => ({ dispose: () => void disposals++ })
		}
	);

	try {
		handler(event, { kind: 'start', id: 1, intent: 'a' });
		handler(event, { kind: 'start', id: 2, intent: 'b' });
		destroyed();
		assert.equal(disposals, 2);
	} finally {
		channel.dispose();
	}

	assert.equal(disposals, 2);
});
