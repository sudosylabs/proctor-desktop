/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	hostState,
	nodeSettings,
	serversWithDifferentKey,
	type ExecutionHost,
	type SettingsNode
} from '../../../src/shared/administration/serverStatus.js';

function server(hostname: string, extra: Partial<SettingsNode> = {}): SettingsNode {
	return {
		hostname,
		address: `${hostname}:8065`,
		state: 'online',
		settingsKeyId: 'shared',
		startedAt: 0,
		lastSeenAt: 0,
		pendingRestarts: [],
		failures: [],
		...extra
	};
}

void test('the servers whose key differs from the one most online servers share are named', () => {
	const nodes = [server('app-1'), server('app-2', { settingsKeyId: 'other' }), server('app-3')];

	assert.deepEqual([...serversWithDifferentKey(nodes)], ['app-2']);
});

void test('a stopped or offline server’s key is not compared', () => {
	const nodes = [server('app-1'), server('app-2', { settingsKeyId: 'other', state: 'offline' })];

	assert.equal(serversWithDifferentKey(nodes).size, 0);
});

void test('when no key is shared by most online servers, every online server is named', () => {
	const nodes = [server('app-1'), server('app-2', { settingsKeyId: 'other' })];

	assert.deepEqual([...serversWithDifferentKey(nodes)].sort(), ['app-1', 'app-2']);
});

void test('a server’s settings show the most serious need first', () => {
	const failing = server('app-2', {
		failures: [{ category: 'Mail' }],
		pendingRestarts: ['Execution']
	});

	assert.equal(nodeSettings(failing, new Set(['app-2'])).kind, 'differentKey');
	assert.equal(nodeSettings(failing, new Set()).kind, 'failed');
	assert.deepEqual(nodeSettings(server('app-1', { pendingRestarts: ['Execution'] }), new Set()), {
		kind: 'restart',
		categories: ['Execution']
	});
	assert.equal(nodeSettings(server('app-1'), new Set()).kind, 'upToDate');
});

void test('a host that didn’t answer is unreachable whatever else it last said', () => {
	const none = { cpuMillis: 0, memoryBytes: 0, diskBytes: 0 };
	const host = (reachable: boolean, usable: boolean): ExecutionHost => ({
		name: 'exec-1',
		reachable,
		usable,
		images: [],
		networks: [],
		free: none,
		grantMax: none
	});

	assert.equal(hostState(host(false, true)), 'unreachable');
	assert.equal(hostState(host(true, false)), 'notAccepting');
	assert.equal(hostState(host(true, true)), 'ready');
});
