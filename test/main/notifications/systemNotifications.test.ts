/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { IpcMainInvokeEvent } from 'electron/main';
import { toDisposable } from '../../../src/vs/base/common/lifecycle.js';
import { InstantiationService } from '../../../src/vs/platform/instantiation/common/instantiationService.js';
import { ServiceCollection } from '../../../src/vs/platform/instantiation/common/serviceCollection.js';
import type {
	AccountNotification,
	AccountResponse
} from '../../../src/shared/account/accountProtocol.js';
import { SYSTEM_NOTIFICATIONS_CHANNEL } from '../../../src/shared/notifications/systemNotifications.js';
import { IAccountMainService } from '../../../src/main/account/account.js';
import {
	FileSystemNotificationPreference,
	ISystemNotificationPreference
} from '../../../src/main/notifications/systemNotificationPreference.js';
import {
	SystemNotificationPresenter,
	SystemNotificationsIpcBridge
} from '../../../src/main/notifications/systemNotifications.js';
import { fakeAccountService } from '../mainServiceFakes.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../vs/base/common/upstream/upstreamTestUtils.ts';

const store = ensureNoDisposablesAreLeakedInTestSuite();

const id = 'y'.repeat(26);
const thisWindow = { principalId: id, sessionId: id };

function item(key: string, change: Partial<AccountNotification> = {}): AccountNotification {
	return {
		id: key.padEnd(26, 'x'),
		kind: 'job.failed',
		severity: 'failure',
		title: `Title ${key}`,
		body: 'Body',
		createdAt: 1,
		updatedAt: 1,
		read: false,
		resolved: false,
		...change
	};
}

function page(...items: AccountNotification[]): AccountResponse {
	return {
		kind: 'data',
		data: { section: 'notifications', items, unreadCount: items.length, syncCursor: 1 }
	};
}

function presenter(options: { enabled?: boolean; inFront?: boolean } = {}) {
	let send: (response: AccountResponse) => void = () => undefined;
	let enabled = options.enabled ?? true;
	let inFront = options.inFront ?? false;
	const shown: string[] = [];
	const closed: string[] = [];
	const services = new ServiceCollection(
		[
			IAccountMainService,
			fakeAccountService({
				observeAccount: (binding, intent, listener) => {
					assert.deepEqual(binding, thisWindow);
					assert.deepEqual(intent, { kind: 'readNotifications' });
					send = listener;

					return toDisposable(() => {
						send = () => undefined;
					});
				}
			})
		],
		[
			ISystemNotificationPreference,
			{
				_serviceBrand: undefined,
				isEnabled: () => enabled,
				setEnabled: (next: boolean) => {
					enabled = next;
				}
			}
		]
	);
	const instance = store.add(store.add(new InstantiationService(services, true)).createInstance(
		SystemNotificationPresenter,
		thisWindow,
		{
			isInFront: () => inFront,
			show: (title: string) => {
				shown.push(title);

				return toDisposable(() => closed.push(title));
			}
		}
	));

	return {
		instance,
		shown,
		closed,
		send: (response: AccountResponse) => send(response),
		setEnabled: (next: boolean) => {
			enabled = next;
		},
		setInFront: (next: boolean) => {
			inFront = next;
		}
	};
}

void test('what the inbox held when the window opened shows no banner', () => {
	const subject = presenter();
	subject.send(page(item('a'), item('b')));
	assert.deepEqual(subject.shown, []);
	subject.instance.dispose();
});

void test('a new unread attention or failure item shows its title alone', () => {
	const subject = presenter();
	subject.send(page(item('a')));
	subject.send(
		page(
			item('b', { severity: 'attention' }),
			item('c', { severity: 'info' }),
			item('d', { read: true }),
			item('e', { resolved: true }),
			item('a')
		)
	);
	assert.deepEqual(subject.shown, ['Title b']);
	subject.instance.dispose();
});

void test('an item that happens again shows again', () => {
	const subject = presenter();
	subject.send(page(item('a')));
	subject.send(page(item('a', { updatedAt: 2 })));
	assert.deepEqual(subject.shown, ['Title a']);
	subject.instance.dispose();
});

void test('nothing shows while the window is in front or the choice is off', () => {
	const subject = presenter({ inFront: true });
	subject.send(page());
	subject.send(page(item('a')));
	subject.setInFront(false);
	subject.setEnabled(false);
	subject.send(page(item('b'), item('a')));
	assert.deepEqual(subject.shown, []);
	// Seen while it could not show, it never shows later.
	subject.setEnabled(true);
	subject.send(page(item('b'), item('a')));
	assert.deepEqual(subject.shown, []);
	subject.instance.dispose();
});

void test('a burst shows three banners at most, and closing the window closes them', () => {
	const subject = presenter();
	subject.send(page());
	subject.send(page(item('a'), item('b'), item('c'), item('d')));
	assert.deepEqual(subject.shown, ['Title a', 'Title b', 'Title c']);
	subject.instance.dispose();
	assert.deepEqual(subject.closed, ['Title a', 'Title b', 'Title c']);
	subject.send(page(item('e')));
	assert.equal(subject.shown.length, 3);
});

void test('errors and other sections from the inbox are ignored', () => {
	const subject = presenter();
	subject.send({ kind: 'error', reason: 'unavailable' });
	subject.send(page(item('a')));
	assert.deepEqual(subject.shown, []);
	subject.instance.dispose();
});

void test('a window reads and changes the choice through its own authorized channel only', async () => {
	const handlers = new Map<string, (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown>();
	const ipc = {
		handle: (channel: string, handler: (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown) => {
			handlers.set(channel, handler);
		},
		removeHandler: (channel: string) => {
			handlers.delete(channel);
		}
	};
	let enabled = true;
	const services = new ServiceCollection([
		ISystemNotificationPreference,
		{
			_serviceBrand: undefined,
			isEnabled: () => enabled,
			setEnabled: (next: boolean) => {
				enabled = next;
			}
		}
	]);
	const trusted = {} as IpcMainInvokeEvent;
	const bridge = store.add(store.add(new InstantiationService(services, true)).createInstance(
		SystemNotificationsIpcBridge,
		ipc,
		(event: IpcMainInvokeEvent) => {
			if (event !== trusted) { throw new Error('Refused sender'); }
		}
	));
	const handler = handlers.get(SYSTEM_NOTIFICATIONS_CHANNEL)!;

	assert.equal(await handler(trusted, { kind: 'read' }), true);
	assert.equal(await handler(trusted, { kind: 'set', enabled: false }), undefined);
	assert.equal(enabled, false);
	assert.throws(() => handler({} as IpcMainInvokeEvent, { kind: 'read' }), /Refused sender/);

	for (const refused of [
		[],
		[{ kind: 'set', enabled: 'no' }],
		[{ kind: 'read', extra: 1 }],
		[{ kind: 'delete' }],
		[{ kind: 'read' }, { kind: 'read' }]
	]) {
		assert.throws(() => handler(trusted, ...refused), TypeError, JSON.stringify(refused));
	}

	bridge.dispose();
	assert.equal(handlers.has(SYSTEM_NOTIFICATIONS_CHANNEL), false);
});

void test('the choice survives a restart and is on unless it was turned off', async () => {
	const directory = await mkdtemp(join(tmpdir(), 'prctr-system-notifications-'));

	try {
		const path = join(directory, 'nested', 'system-notifications.json');
		const first = await FileSystemNotificationPreference.open(path);
		assert.equal(first.isEnabled(), true);
		first.setEnabled(false);
		await first.flush();
		assert.equal((await FileSystemNotificationPreference.open(path)).isEnabled(), false);
		assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { enabled: false });

		for (const content of ['not json', '{"enabled":"no"}', '[]', 'null']) {
			await writeFile(path, content);
			assert.equal((await FileSystemNotificationPreference.open(path)).isEnabled(), true, content);
		}
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
