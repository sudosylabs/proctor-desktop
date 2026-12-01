/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from 'node:test';
import {
	NOTIFICATION_STATE_LIMIT,
	NotificationCenter,
	type NotificationPost,
	type NotificationStateStorage
} from '../../../src/shared/notificationCenter/notificationCenter.ts';

function memoryStorage(): NotificationStateStorage & { readonly items: Map<string, string> } {
	const items = new Map<string, string>();

	return {
		items,
		getItem: (key) => items.get(key) ?? null,
		setItem: (key, value) => void items.set(key, value)
	};
}

const result = (id = 'exam.result:a1', at = 1_000): NotificationPost => ({
	id,
	icon: 'activity.results',
	title: 'Your quiz 4 result is out',
	detail: 'Programming 1',
	at,
	target: { area: 'activity', view: 'results' }
});

function withCenter(
	run: (center: NotificationCenter, storage: ReturnType<typeof memoryStorage>) => void,
	storage = memoryStorage(),
	now = () => 5_000
): void {
	const center = new NotificationCenter(storage, 'key', now);

	try {
		run(center, storage);
	} finally {
		center.dispose();
	}
}

void test('a posted notification is listed unread, newest first, and counted', () => {
	withCenter((center) => {
		let changes = 0;
		const listener = center.onDidChange(() => changes++);
		center.post(result('a', 1_000));
		center.post(result('b', 2_000));
		assert.deepStrictEqual(
			center.entries.map((entry) => [entry.id, entry.unread]),
			[
				['b', true],
				['a', true]
			]
		);
		assert.strictEqual(center.unreadCount, 2);
		assert.strictEqual(changes, 2);
		listener.dispose();
	});
});

void test('posting the same news again changes nothing; new content updates it in place', () => {
	withCenter((center) => {
		let changes = 0;
		const listener = center.onDidChange(() => changes++);
		center.post(result());
		center.post(result());
		assert.strictEqual(changes, 1);
		center.markRead('exam.result:a1');
		center.post({ ...result(), title: 'Your quiz 4 result changed' });
		assert.strictEqual(center.entries.length, 1);
		assert.strictEqual(center.entries[0]?.title, 'Your quiz 4 result changed');
		assert.strictEqual(center.entries[0]?.unread, false, 'read stays read');
		listener.dispose();
	});
});

void test('a notification without a time takes the time it was first heard of', () => {
	let now = 7_000;
	withCenter(
		(center) => {
			center.post({ id: 'toast:1', icon: 'status.success', title: 'Photo updated' });
			now = 9_000;
			center.post({ id: 'toast:1', icon: 'status.success', title: 'Photo updated again' });
			assert.strictEqual(center.entries[0]?.at, 7_000);
		},
		memoryStorage(),
		() => now
	);
});

void test('a success toast arrives read; a failure arrives unread and marked as a failure', () => {
	withCenter((center) => {
		center.post({ id: 'ok', icon: 'status.success', title: 'Saved', read: true });
		center.post({ id: 'bad', icon: 'status.attention', title: 'Not saved', failure: true });
		const [bad, ok] = [
			center.entries.find((e) => e.id === 'bad'),
			center.entries.find((e) => e.id === 'ok')
		];
		assert.strictEqual(ok?.unread, false);
		assert.strictEqual(bad?.unread, true);
		assert.strictEqual(bad?.failure, true);
		assert.strictEqual(center.unreadCount, 1);
	});
});

void test('mark all as read clears the count; dismiss removes one for good', () => {
	withCenter((center) => {
		center.post(result('a'));
		center.post(result('b'));
		center.markAllRead();
		assert.strictEqual(center.unreadCount, 0);
		center.dismiss('a');
		center.post(result('a'));
		assert.deepStrictEqual(
			center.entries.map((entry) => entry.id),
			['b']
		);
	});
});

void test('withdrawn news leaves the list but keeps its read state if it comes back', () => {
	withCenter((center) => {
		center.post(result('a'));
		center.markRead('a');
		center.withdraw('a');
		assert.strictEqual(center.entries.length, 0);
		center.post(result('a'));
		assert.strictEqual(center.entries[0]?.unread, false);
	});
});

void test('read and dismissed state survive a new window; content does not', () => {
	const storage = memoryStorage();
	withCenter((center) => {
		center.post(result('a'));
		center.post(result('b'));
		center.post(result('c'));
		center.markRead('a');
		center.dismiss('b');
	}, storage);
	const stored = storage.items.get('key') ?? '';
	assert.ok(!stored.includes('quiz'), 'titles are not stored');
	withCenter((center) => {
		assert.strictEqual(center.entries.length, 0, 'nothing is listed until a source posts it');
		center.post(result('a'));
		center.post(result('b'));
		center.post(result('c'));
		assert.deepStrictEqual(center.entries.map((entry) => [entry.id, entry.unread]).sort(), [
			['a', false],
			['c', true]
		]);
	}, storage);
});

void test('unreadable or malformed storage starts afresh', () => {
	const storage = memoryStorage();
	storage.items.set('key', '{not json');
	withCenter((center) => {
		center.post(result('a'));
		assert.strictEqual(center.unreadCount, 1);
	}, storage);
	storage.items.set(
		'key',
		JSON.stringify([
			['a', 'x', 1],
			[42, 1, 1],
			['b', 1, 9]
		])
	);
	withCenter((center) => {
		center.post(result('a'));
		assert.strictEqual(center.unreadCount, 1);
	}, storage);
	const failing: NotificationStateStorage = {
		getItem: () => {
			throw new Error('blocked');
		},
		setItem: () => {
			throw new Error('blocked');
		}
	};
	const center = new NotificationCenter(failing, 'key', () => 1);
	center.post(result('a'));
	center.markRead('a');
	assert.strictEqual(center.unreadCount, 0);
	center.dispose();
});

void test('remembered state is bounded to the newest ids', () => {
	const storage = memoryStorage();
	withCenter((center) => {
		for (let index = 0; index < NOTIFICATION_STATE_LIMIT + 20; index++) { center.post(result(`n${index}`, index)); }
	}, storage);
	const stored = JSON.parse(storage.items.get('key') ?? '[]') as [string, number, number][];
	assert.strictEqual(stored.length, NOTIFICATION_STATE_LIMIT);
	assert.strictEqual(stored[0]?.[0], 'n20');
});
