/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import type { IpcMainInvokeEvent } from 'electron/main';
import { StoredServerOrigin } from '../../../src/main/identity/serverOriginStore.js';
import { StoredSystemNotificationPreference } from '../../../src/main/notifications/systemNotificationPreference.js';
import { FileStorageMainService, MAX_STORED_PEOPLE } from '../../../src/main/storage/fileStorageMainService.js';
import { StorageIpcBridge } from '../../../src/main/storage/storageIpc.js';
import { StoredWindowAppearance } from '../../../src/main/windows/windowAppearanceStore.js';
import { STORAGE_CHANNEL } from '../../../src/shared/storage/storageProtocol.js';
import type { AuthenticatedWindowDescriptor } from '../../../src/shared/windows/windowProtocol.js';

const ada = { institutionOrigin: 'https://exams.example.edu', principalId: 'a'.repeat(26) };
/** One notification's remembered state, as the notification center keeps it. */
const read = (at: number) => JSON.stringify([['n', at, 1]]);
const grace = { institutionOrigin: 'https://exams.example.edu', principalId: 'g'.repeat(26) };

async function withDirectory(run: (path: string) => Promise<void>): Promise<void> {
	const directory = await mkdtemp(join(tmpdir(), 'prctr-storage-'));

	try {
		await run(join(directory, 'nested', 'storage.json'));
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

void test('values for the computer and for each person survive a restart, and the file names nobody', () =>
	withDirectory(async (path) => {
		const first = await FileStorageMainService.open(path);
		first.set('browser.presentation.zoom', '125');
		first.set('notificationCenter.state', read(1), ada);
		first.set('notificationCenter.state', read(2), grace);
		await first.flush();

		const second = await FileStorageMainService.open(path);
		assert.equal(second.get('browser.presentation.zoom'), '125');
		assert.equal(second.get('notificationCenter.state', ada), read(1));
		assert.equal(second.get('notificationCenter.state', grace), read(2));

		const written = await readFile(path, 'utf8');
		assert.equal(written.includes('example.edu'), false);
		assert.equal(written.includes(ada.principalId), false);

		second.set('browser.presentation.zoom', undefined);
		await second.flush();
		assert.equal((await FileStorageMainService.open(path)).get('browser.presentation.zoom'), undefined);
	}));

void test('a damaged file, an unknown key or a refused value is left out when the file is read', () =>
	withDirectory(async (path) => {
		await mkdir(dirname(path), { recursive: true });

		for (const content of ['not json', '[]', 'null', '{"device":[]}']) {
			await writeFile(path, content);
			assert.deepEqual((await FileStorageMainService.open(path)).snapshot('authenticated'), { device: {}, person: {} }, content);
		}

		await writeFile(path, JSON.stringify({
			device: { 'browser.presentation.zoom': '500', 'authenticated.sidebar.closedSections': '["activity"]', unknown: 'x', 'notificationCenter.state': '[]' },
			people: { 'not-a-hash': { 'notificationCenter.state': '[]' }, ['a'.repeat(64)]: { 'notificationCenter.state': '[["n",1,5]]' } }
		}));
		const storage = await FileStorageMainService.open(path);
		assert.deepEqual(storage.snapshot('authenticated'), { device: { 'authenticated.sidebar.closedSections': '["activity"]' }, person: {} });
	}));

void test('only declared keys and the values they accept can be kept', () =>
	withDirectory(async (path) => {
		const storage = await FileStorageMainService.open(path);

		assert.throws(() => storage.set('unknown', 'x'), TypeError);
		assert.throws(() => storage.set('browser.presentation.zoom', '79'), TypeError);
		assert.throws(() => storage.set('browser.presentation.zoom', '12.5'), TypeError);
		assert.throws(() => storage.set('notifications.position', 'middle'), TypeError);
		assert.throws(() => storage.set('notificationCenter.state', '[]'), TypeError, 'a person-scoped key needs a person');
		assert.throws(() => storage.set('notificationCenter.state', '[1]', ada), TypeError);
		assert.throws(() => storage.set('notifications.perSourceDoNotDisturbMode', '[{"id":"x"}]'), TypeError);
		assert.throws(() => storage.set('launch.serverOrigin', 'https://exams.example.edu/path'), TypeError);
	}));

void test('a window reads only the keys its kind may read, and only its own person', () =>
	withDirectory(async (path) => {
		const storage = await FileStorageMainService.open(path);
		storage.set('window.colorScheme', 'dark');
		storage.set('notifications.position', 'top-right');
		storage.set('authenticated.sidebar.visible', 'false');
		storage.set('notificationCenter.state', read(1), ada);

		assert.deepEqual(storage.snapshot('launch'), { device: {}, person: {} });
		assert.deepEqual(storage.snapshot('authenticated', grace), {
			device: { 'notifications.position': 'top-right', 'authenticated.sidebar.visible': 'false' },
			person: {}
		});
		assert.deepEqual(storage.snapshot('authenticated', ada).person, { 'notificationCenter.state': read(1) });
		await storage.flush();
	}));

void test('people beyond the limit are forgotten, least recently changed first', () =>
	withDirectory(async (path) => {
		const storage = await FileStorageMainService.open(path);
		const person = (index: number) => ({ institutionOrigin: 'https://exams.example.edu', principalId: String(index).padStart(26, '0') });

		for (let index = 0; index <= MAX_STORED_PEOPLE; index++) { storage.set('notificationCenter.state', read(index), person(index)); }

		assert.equal(storage.get('notificationCenter.state', person(0)), undefined);
		assert.equal(storage.get('notificationCenter.state', person(1)), read(1));
		assert.equal(storage.get('notificationCenter.state', person(MAX_STORED_PEOPLE)), read(MAX_STORED_PEOPLE));
		await storage.flush();
	}));

void test("main's own choices default sensibly and round-trip through storage", () =>
	withDirectory(async (path) => {
		const storage = await FileStorageMainService.open(path);
		const appearance = new StoredWindowAppearance(storage);
		const server = new StoredServerOrigin(storage);
		const banners = new StoredSystemNotificationPreference(storage);

		assert.equal(appearance.read(), 'system');
		assert.equal(server.read(), undefined);
		assert.equal(banners.isEnabled(), true);

		appearance.write('dark');
		server.write('https://exams.example.edu');
		banners.setEnabled(false);
		await storage.flush();

		const reopened = await FileStorageMainService.open(path);
		assert.equal(new StoredWindowAppearance(reopened).read(), 'dark');
		assert.equal(new StoredServerOrigin(reopened).read(), 'https://exams.example.edu');
		assert.equal(new StoredSystemNotificationPreference(reopened).isEnabled(), false);

		appearance.write('system');
		server.clear();
		banners.setEnabled(true);
		assert.deepEqual(storage.snapshot('launch'), { device: {}, person: {} });
		await storage.flush();
	}));

void test('the window capability reads and changes only what its kind may, as the person it is signed in as', () =>
	withDirectory(async (path) => {
		const storage = await FileStorageMainService.open(path);
		const handlers = new Map<string, (event: IpcMainInvokeEvent, ...args: unknown[]) => unknown>();
		const ipc = { handle: (channel: string, handler: never) => { handlers.set(channel, handler); }, removeHandler: (channel: string) => { handlers.delete(channel); } };
		const trusted = {} as IpcMainInvokeEvent;
		const descriptor = { kind: 'authenticated', ...ada } as AuthenticatedWindowDescriptor;
		const bridge = new StorageIpcBridge(ipc as never, descriptor, (event) => { assert.equal(event, trusted); }, storage);
		const handler = handlers.get(STORAGE_CHANNEL)!;

		handler(trusted, { kind: 'write', key: 'notificationCenter.state', value: read(7) });
		handler(trusted, { kind: 'write', key: 'browser.presentation.zoom', value: '150' });
		assert.equal(storage.get('notificationCenter.state', ada), read(7));
		assert.deepEqual(handler(trusted, { kind: 'read' }), {
			device: { 'browser.presentation.zoom': '150' },
			person: { 'notificationCenter.state': read(7) }
		});

		for (const refused of [
			[],
			[{ kind: 'write', key: 'window.colorScheme', value: 'dark' }],
			[{ kind: 'write', key: 'browser.presentation.zoom', value: '20' }],
			[{ kind: 'write', key: 'unknown', value: 'x' }],
			[{ kind: 'read', extra: true }],
			[{ kind: 'read' }, { kind: 'read' }]
		]) {
			assert.throws(() => handler(trusted, ...refused), TypeError, JSON.stringify(refused));
		}

		bridge.dispose();
		assert.equal(handlers.has(STORAGE_CHANNEL), false);
		await storage.flush();
	}));
