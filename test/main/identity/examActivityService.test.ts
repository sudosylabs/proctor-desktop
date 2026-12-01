/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { ServerApiError } from '../../../src/shared/serverApi/serverApi.js';
import { SessionApi } from '../../../src/main/serverApi/sessionApi.js';
import type { EncodedApiRequest } from '../../../src/main/serverApi/requestEncoding.js';
import type { HttpResponse } from '../../../src/main/serverApi/serverHttpTransport.js';
import { createExamActivityService } from '../mainTestServices.js';

const id = 'y'.repeat(26);
const binding = Object.freeze({ principalId: id, sessionId: 's'.repeat(26) });
const problem = (status: number): HttpResponse => ({
	status,
	headers: { 'content-type': 'application/problem+json' },
	bytes: new TextEncoder().encode(
		JSON.stringify({ type: 'about:blank', title: 'Refused', status, code: 'refused' })
	)
});

function harness(answer: (request: EncodedApiRequest) => HttpResponse) {
	const requests: EncodedApiRequest[] = [];
	const api = new SessionApi({
		binding,
		origin: 'https://example.test',
		execute: async (request) => {
			requests.push(request);

			return answer(request);
		}
	});
	const service = createExamActivityService({
		apiForSession(value) {
			if (value.sessionId !== binding.sessionId) { throw new ServerApiError('sessionEnded'); }

			return api;
		},
		currentRegistration: () => id
	});

	return { service, requests, dispose: () => api.dispose() };
}

void test('exam activity failures become closed reasons for the intent that failed', async () => {
	const statuses = new Map([
		['/result', 404],
		['/exam-activity', 400],
		['/context', 403]
	]);
	const h = harness((request) => {
		const path = new URL(request.url).pathname;
		const match = [...statuses].find(([suffix]) => path.endsWith(suffix));

		return problem(match?.[1] ?? 500);
	});

	try {
		assert.deepEqual(await h.service.examActivity(binding, { kind: 'result', attemptId: id }), {
			kind: 'error',
			reason: 'notFound'
		});
		assert.deepEqual(
			await h.service.examActivity(binding, { kind: 'activity', cursor: 'next' }),
			{ kind: 'error', reason: 'invalidCursor' }
		);
		assert.deepEqual(await h.service.examActivity(binding, { kind: 'activity' }), {
			kind: 'error',
			reason: 'unavailable'
		});
		assert.deepEqual(await h.service.examActivity(binding, { kind: 'context' }), {
			kind: 'error',
			reason: 'restricted'
		});
		assert.ok(
			h.requests.every((request) => request.method === 'GET'),
			'Exam Activity only reads'
		);
	} finally {
		h.dispose();
	}
});

void test('exam activity is bound to its Session and sends nothing for another one', async () => {
	const h = harness(() => assert.fail('Nothing is sent for a foreign Session'));

	try {
		assert.deepEqual(
			await h.service.examActivity(
				{ ...binding, sessionId: 'f'.repeat(26) },
				{ kind: 'context' }
			),
			{ kind: 'error', reason: 'sessionEnded' }
		);
		assert.equal(h.requests.length, 0);
	} finally {
		h.dispose();
	}
});

void test('a sitting change sends its revision and reason once, and reuses its key after a lost reply', async () => {
	let calls = 0;
	const h = harness((request) => {
		calls++;

		if (calls === 1) {
			return {
				status: 503,
				headers: { 'content-type': 'text/plain' },
				bytes: new Uint8Array()
			};
		}

		return {
			status: 200,
			headers: { 'content-type': 'application/json' },
			bytes: new TextEncoder().encode(JSON.stringify({ id, state: 'paused', revision: 6 }))
		};
	});

	try {
		const result = await h.service.examActivity(binding, {
			kind: 'sittingChange',
			examId: id,
			sittingId: 'b'.repeat(26),
			action: 'pause',
			expectedRevision: 5,
			reason: '  Fire alarm  '
		});
		assert.equal(h.requests.length, 2, 'one retry after the lost reply');
		const first = h.requests[0]!;
		const second = h.requests[1]!;
		assert.ok(first.url.endsWith(`/exams/${id}/sittings/${'b'.repeat(26)}/pause`));
		assert.equal(first.headers?.['Idempotency-Key'], second.headers?.['Idempotency-Key']);
		assert.ok((first.headers?.['Idempotency-Key'] ?? '').length >= 32);
		assert.deepEqual(
			JSON.parse(
				typeof first.body === 'string'
					? first.body
					: new TextDecoder().decode(first.body as Uint8Array)
			),
			{
				expected_revision: 5,
				reason: 'Fire alarm'
			}
		);
		assert.ok(result.kind === 'changed' || result.kind === 'error');
	} finally {
		h.dispose();
	}
});

void test('New exam sends a blank exam to createExam and a copy to copyExam, with a key', async () => {
	const h = harness(() => problem(403));

	try {
		const blank = await h.service.examActivity(binding, {
			kind: 'createExam',
			title: '  Databases final  ',
			unitId: 'u'.repeat(26)
		});
		const copy = await h.service.examActivity(binding, {
			kind: 'createExam',
			title: 'Databases final',
			unitId: 'u'.repeat(26),
			copyFrom: id
		});
		assert.deepEqual(blank, { kind: 'error', reason: 'restricted' });
		assert.deepEqual(copy, { kind: 'error', reason: 'restricted' });
		const [first, second] = h.requests;
		assert.ok(first!.url.endsWith('/api/v1/exams'));
		assert.ok(second!.url.endsWith(`/api/v1/exams/${id}/copy`));
		assert.ok((first!.headers?.['Idempotency-Key'] ?? '').length >= 32);
		assert.deepEqual(
			JSON.parse(
				typeof first!.body === 'string'
					? first!.body
					: new TextDecoder().decode(first!.body as Uint8Array)
			),
			{ academic_unit_id: 'u'.repeat(26), title: 'Databases final' }
		);
	} finally {
		h.dispose();
	}
});

void test('a refused change gives its closed reason', async () => {
	const h = harness(() => problem(409));

	try {
		assert.deepEqual(
			await h.service.examActivity(binding, {
				kind: 'attemptChange',
				examId: id,
				sittingId: id,
				attemptId: id,
				action: 'end',
				expectedRevision: 2,
				reason: 'Left the room'
			}),
			{ kind: 'error', reason: 'conflict' }
		);
	} finally {
		h.dispose();
	}

	assert.throws(() =>
		h.service.observeExamActivity(
			binding,
			{
				kind: 'attemptChange',
				examId: id,
				sittingId: id,
				attemptId: id,
				action: 'reallow',
				expectedRevision: 2,
				reason: 'x'
			},
			() => undefined
		)
	);
});

const json = (value: unknown): HttpResponse => ({
	status: 200,
	headers: { 'content-type': 'application/json' },
	bytes: new TextEncoder().encode(JSON.stringify(value))
});
const sittingId = 'e'.repeat(26);
const submissionId = 'u'.repeat(26);
const scope = { examId: id, sittingId, submissionId };

/** A submission whose review reads assistant use, preview use and one late record, but no waiver. */
function reviewAnswer(request: EncodedApiRequest): HttpResponse {
	const path = new URL(request.url).pathname;

	if (path.endsWith('/assistant-usage')) {
		return json({
			approved: 3,
			commands: 3,
			declined: 0,
			edits_applied: 0,
			edits_proposed: 1,
			estimated: false,
			expired: 0,
			gaps: 1,
			input_tokens: 40000,
			output_tokens: 8200,
			messages: 14,
			output_replaced: 0,
			output_rewritten: 0,
			replies: 14,
			session_inputs: 0,
			session_seconds: 0,
			sessions: 0,
			tools: { run_command: 3 }
		});
	}

	if (path.endsWith('/preview-usage')) {
		return json({
			submission_id: submissionId,
			ports: [
				{
					port: 3000,
					connections: 6,
					bytes_in: 400,
					bytes_out: 1000,
					first_used_at: '2026-11-28T10:12:00Z',
					last_used_at: '2026-11-28T10:41:00Z'
				}
			]
		});
	}

	if (path.endsWith('/integrity-discrepancies')) {
		return json({
			items: [
				{
					id,
					kind: 'browser_activity_gap',
					exam_attempt_id: id,
					participation_id: id,
					generation: 1,
					received_at: '2026-11-28T11:02:00Z',
					unresolved_count: 3,
					gap_reason: 'delivery_incomplete'
				}
			]
		});
	}

	// The waiver is the records manager's; another reviewer is refused it.
	return problem(403);
}

async function readReviewUse(t: TestContext) {
	const h = harness(reviewAnswer);
	t.after(h.dispose);
	const use = await h.service.examActivity(binding, { kind: 'reviewUse', ...scope });
	assert.ok(use.kind === 'reviewUse');

	return use;
}

void test('a review totals the assistant’s use and its tokens', async (t) => {
	assert.deepEqual((await readReviewUse(t)).assistant, {
		messages: 14,
		replies: 14,
		commands: 3,
		approved: 3,
		declined: 0,
		editsProposed: 1,
		editsApplied: 0,
		gaps: 1,
		tokens: 48200
	});
});

void test('a review totals the bytes each preview port carried', async (t) => {
	assert.equal((await readReviewUse(t)).previews?.[0]?.bytes, 1400);
});

void test('a review lists late records with how many are missing', async (t) => {
	assert.deepEqual(
		(await readReviewUse(t)).lateRecords?.map((record) => [record.kind, record.missing]),
		[['browser_activity_gap', 3]]
	);
});

void test('a review the waiver is refused to shows no waiver', async (t) => {
	assert.equal((await readReviewUse(t)).waiver, null);
});

void test('a waiver sends the inventory it was decided on, with a key', async () => {
	const h = harness((request) => {
		assert.equal(request.method, 'POST');
		assert.ok(new URL(request.url).pathname.endsWith('/review-waiver'));
		assert.match(request.headers?.['Idempotency-Key'] ?? '', /^[A-Za-z0-9_-]{43}$/u);
		assert.deepEqual(JSON.parse(String(request.body)), {
			expected_revision: 0,
			expected_review_revision: 2,
			expected_delivery_inventory_revision: 1,
			expected_discrepancy_count: 2,
			reason_code: 'review_not_required',
			private_reason: 'Withdrew from the module.'
		});

		return json({ waiver: null });
	});

	try {
		assert.deepEqual(
			await h.service.examActivity(binding, {
				kind: 'waiveReview',
				...scope,
				expectedRevision: 0,
				expectedReviewRevision: 2,
				expectedDeliveryInventoryRevision: 1,
				expectedLateRecords: 2,
				reason: 'review_not_required',
				privateReason: ' Withdrew from the module. '
			}),
			{ kind: 'changed' }
		);
	} finally {
		h.dispose();
	}
});

void test('an export is saved where the person chose only when its bytes match the hash', async () => {
	const zip = new TextEncoder().encode('PK zip');
	const { createHash } = await import('node:crypto');
	const ready = (sha: string) =>
		json({
			id,
			state: 'ready',
			archive_sha256: sha,
			archive_size_bytes: zip.byteLength,
			categories: ['work'],
			construction_deadline: '2026-11-29T10:00:00Z',
			created_at: '2026-11-28T10:00:00Z',
			exam_id: id,
			exam_sitting_id: sittingId,
			expires_at: '2026-12-05T10:00:00Z',
			file_count: 6,
			policy_revision: 1,
			ready_at: '2026-11-28T10:01:00Z',
			source_bytes: 100,
			submission_count: 1
		});
	let sha = createHash('sha256').update(zip).digest('hex');
	const h = harness((request) =>
		new URL(request.url).pathname.endsWith('/content')
			? {
				status: 200,
				headers: { 'content-type': 'application/zip', etag: `"${sha}"` },
				bytes: zip
			}
			: ready(sha)
	);
	const written: Uint8Array[] = [];
	const files = {
		chooseSavePath: async (name: string) => `/Downloads/${name}`,
		writeFile: async (_path: string, bytes: Uint8Array) => void written.push(bytes),
		revealLastSaved: () => true
	};

	try {
		const save = () =>
			h.service.examActivity(
				binding,
				{ kind: 'saveSubmissionExport', ...scope, exportId: id, fileName: 'dmensah' },
				files
			);
		assert.deepEqual(await save(), {
			kind: 'saved',
			fileName: 'dmensah.zip',
			folder: 'Downloads'
		});
		assert.equal(written.length, 1);
		sha = '0'.repeat(64);
		assert.deepEqual(await save(), { kind: 'error', reason: 'unavailable' });
		assert.equal(written.length, 1);
		// Browser Activity is exported only on its own.
		await assert.rejects(
			h.service.examActivity(binding, {
				kind: 'exportSubmission',
				...scope,
				categories: ['work', 'browser_activity']
			})
		);
	} finally {
		h.dispose();
	}
});
