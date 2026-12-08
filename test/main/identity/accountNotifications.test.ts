/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import {
	validateAccountIntent,
	type AccountIntent
} from '../../../src/shared/account/accountProtocol.js';
import { readAccountNotifications } from '../../../src/main/account/accountWire.js';
import { SessionApi } from '../../../src/main/serverApi/sessionApi.js';
import { createAccountService } from '../mainTestServices.js';

const id = 'y'.repeat(26);
const thisWindow = { principalId: id, sessionId: id };
const notificationId = 'n'.repeat(26);

const rawNotification = {
	id: notificationId,
	kind: 'onboarding_import.completed_with_errors',
	severity: 'attention',
	title: 'Import finished with errors',
	body: 'Your import finished, but 3 rows could not be imported.',
	params: { count: 3 },
	subject: { type: 'onboarding_import', id: 'i'.repeat(26) },
	created_at: '2026-12-07T09:47:00Z',
	updated_at: '2026-12-07T09:48:00Z'
};

void test('an inbox page is read with what the panel shows, never the params', () => {
	const data = readAccountNotifications({
		items: [
			rawNotification,
			{
				...rawNotification,
				id: 'm'.repeat(26),
				kind: 'execution_host.unreachable',
				severity: 'failure',
				subject: { type: 'execution_host', id: 'exec-02' },
				read_at: '2026-12-07T10:00:00Z',
				resolved_at: '2026-12-07T10:05:00Z'
			}
		],
		unread_count: 4,
		sync_cursor: 1207,
		next_cursor: 'older'
	});

	assert.deepEqual(data, {
		section: 'notifications',
		items: [
			{
				id: notificationId,
				kind: 'onboarding_import.completed_with_errors',
				severity: 'attention',
				title: 'Import finished with errors',
				body: 'Your import finished, but 3 rows could not be imported.',
				createdAt: Date.parse('2026-12-07T09:47:00Z'),
				updatedAt: Date.parse('2026-12-07T09:48:00Z'),
				read: false,
				resolved: false,
				subject: { type: 'onboarding_import', id: 'i'.repeat(26) }
			},
			{
				id: 'm'.repeat(26),
				kind: 'execution_host.unreachable',
				severity: 'failure',
				title: 'Import finished with errors',
				body: 'Your import finished, but 3 rows could not be imported.',
				createdAt: Date.parse('2026-12-07T09:47:00Z'),
				updatedAt: Date.parse('2026-12-07T09:48:00Z'),
				read: true,
				resolved: true,
				subject: { type: 'execution_host', id: 'exec-02' }
			}
		],
		unreadCount: 4,
		syncCursor: 1207,
		cursor: 'older'
	});
});

void test('a kind, subject type or severity the Desktop does not know yet still shows its text', () => {
	const data = readAccountNotifications({
		items: [
			{
				...rawNotification,
				kind: 'exam.result_released',
				severity: 'urgent',
				subject: { type: 'submission', id: 'x' }
			}
		],
		unread_count: 1,
		sync_cursor: 2
	});
	assert.equal(data.section, 'notifications');
	const [item] = data.section === 'notifications' ? data.items : [];
	assert.equal(item?.kind, 'exam.result_released');
	assert.equal(item?.severity, 'info');
	assert.equal(item?.subject, undefined);
	assert.equal(item?.title, 'Import finished with errors');
});

void test('inbox pages the server could not have sent are refused', () => {
	const page = (items: unknown[], extra: Record<string, unknown> = {}) => ({
		items,
		unread_count: 0,
		sync_cursor: 1,
		...extra
	});

	for (const [what, value] of [
		['no items', { unread_count: 0, sync_cursor: 1 }],
		['no unread count', { items: [], sync_cursor: 1 }],
		['a negative cursor', page([], { sync_cursor: -1 })],
		['a date in words', page([{ ...rawNotification, created_at: 'yesterday' }])],
		['no title', page([{ ...rawNotification, title: undefined }])],
		['an oversized body', page([{ ...rawNotification, body: 'x'.repeat(1025) }])],
		['an id with a path', page([{ ...rawNotification, id: '../dismiss' }])],
		['the same item twice', page([rawNotification, rawNotification])],
		['more than a page', page(Array(101).fill(rawNotification))],
		['a cursor with spaces', page([], { next_cursor: 'a b' })]
	] as const) { assert.throws(() => readAccountNotifications(value), what); }
});

void test('notification intents are exact and bounded', () => {
	for (const intent of [
		{ kind: 'readNotifications' },
		{ kind: 'readNotifications', cursor: 'older' },
		{ kind: 'markNotificationRead', id: notificationId },
		{ kind: 'markNotificationsRead', upTo: 1207 },
		{ kind: 'dismissNotification', id: notificationId }
	]) { assert.deepEqual(validateAccountIntent(intent), intent, intent.kind); }

	for (const value of [
		{ kind: 'readNotifications', cursor: '' },
		{ kind: 'readNotifications', limit: 500 },
		{ kind: 'markNotificationRead', id: '../all' },
		{ kind: 'markNotificationsRead', upTo: -1 },
		{ kind: 'markNotificationsRead', upTo: '1207' },
		{ kind: 'dismissNotification', id: notificationId, everywhere: true }
	]) { assert.throws(() => validateAccountIntent(value), JSON.stringify(value)); }
});

interface Inbox {
	readonly requests: { method: string; url: string; body: unknown }[];
	send(intent: AccountIntent): Promise<unknown>;
}

/** An Account service on this window's Session whose server answers each request with `answer`. */
function inbox(t: TestContext, answer: (path: string) => unknown): Inbox {
	const requests: Inbox['requests'] = [];
	const api = new SessionApi({
		binding: thisWindow,
		origin: 'https://example.edu',
		execute: async (request) => {
			const url = new URL(request.url);
			requests.push({
				method: request.method,
				url: `${url.pathname}${url.search}`,
				body: request.body === undefined ? undefined : JSON.parse(String(request.body))
			});

			if (url.pathname.endsWith('/dismiss')) { return { status: 204, headers: { 'content-type': 'application/json' }, bytes: new Uint8Array() }; }

			return {
				status: 200,
				headers: { 'content-type': 'application/json' },
				bytes: new TextEncoder().encode(JSON.stringify(answer(url.pathname)))
			};
		}
	});
	t.after(() => api.dispose());
	const service = createAccountService({ apiForSession: () => api } as never);

	return { requests, send: (intent) => service.account(thisWindow, intent) };
}

void test('the inbox is read a page at a time, continuing from a cursor', async (t) => {
	const server = inbox(t, () => ({ items: [rawNotification], unread_count: 1, sync_cursor: 9 }));

	const answer = await server.send({ kind: 'readNotifications', cursor: 'older' });

	assert.equal((answer as { kind: string }).kind, 'data');
	assert.deepEqual(server.requests, [
		{
			method: 'GET',
			url: '/api/v1/users/me/notifications?limit=30&cursor=older',
			body: undefined
		}
	]);
});

void test('reading, reading everything shown and dismissing each send one exact request', async (t) => {
	const server = inbox(t, (path) =>
		path.endsWith('/notifications/read')
			? { sync_cursor: 1207, unread_count: 0 }
			: { ...rawNotification, read_at: '2026-12-07T10:00:00Z' }
	);

	for (const intent of [
		{ kind: 'markNotificationRead', id: notificationId },
		{ kind: 'markNotificationsRead', upTo: 1207 },
		{ kind: 'dismissNotification', id: notificationId }
	] as const) { assert.deepEqual(await server.send(intent), { kind: 'success' }, intent.kind); }

	assert.deepEqual(server.requests, [
		{
			method: 'POST',
			url: `/api/v1/users/me/notifications/${notificationId}/read`,
			body: undefined
		},
		{ method: 'POST', url: '/api/v1/users/me/notifications/read', body: { up_to: 1207 } },
		{
			method: 'POST',
			url: `/api/v1/users/me/notifications/${notificationId}/dismiss`,
			body: undefined
		}
	]);
});
