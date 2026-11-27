import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ServerApiError } from '../../../../src/prctr/platform/serverApi/common/serverApi.js';
import { SessionApi } from '../../../../src/prctr/platform/serverApi/node/sessionApi.js';
import type { EncodedApiRequest } from '../../../../src/prctr/platform/serverApi/node/requestEncoding.js';
import type { HttpResponse } from '../../../../src/prctr/platform/serverApi/node/serverHttpTransport.js';
import { ExamActivityService } from '../../../../src/prctr/platform/examActivity/electron-main/examActivityService.js';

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
	const service = new ExamActivityService({
		apiForSession(value) {
			if (value.sessionId !== binding.sessionId) throw new ServerApiError('sessionEnded');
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
		if (calls === 1)
			return {
				status: 503,
				headers: { 'content-type': 'text/plain' },
				bytes: new Uint8Array()
			};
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
