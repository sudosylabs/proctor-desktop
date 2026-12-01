/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { operationContract, resolveSchema } from '../../../src/main/serverApi/serverContract.js';
import { encodeRequest } from '../../../src/main/serverApi/requestEncoding.js';

const origin = 'https://institution.test';
const id = 'y'.repeat(26);

void test('operation inputs reject unknown routes/parameters, traversal and renderer-supplied authentication', () => {
	const request = encodeRequest(origin, 'getUserProfilePicture', { path: { user_id: id } });
	assert.equal(request.url, `${origin}/api/v1/users/${id}/profile-picture`);

	for (const value of ['..', '../me', 'l'.repeat(26)]) {
		assert.throws(() =>
			encodeRequest(origin, 'getUserProfilePicture', { path: { user_id: value } })
		);
	}

	assert.throws(() =>
		encodeRequest(origin, 'getUserProfilePicture', {
			path: { user_id: id },
			query: { token: 'secret' }
		})
	);
	assert.throws(() =>
		encodeRequest(origin, 'exchangeDesktopAuthorizationCode', {
			header: { DPoP: 'secret' }
		})
	);
});

const workspaceHeader = {
	'X-Proctor-Attempt-Credential': 'a'.repeat(43),
	'X-Proctor-Attempt-Connection-ID': id,
	'Idempotency-Key': 'upload-1'
};

function createdFile(path: string, size: number) {
	return { operation: 'create_file', path, media_type: 'text/plain', size, sha256: 'a'.repeat(64) };
}

/** A workspace batch creating two files, so two content parts follow the manifest. */
function workspaceUpload() {
	const upload = encodeRequest(origin, 'applyCandidateExamWorkspaceBatch', {
		path: { exam_attempt_id: id },
		header: workspaceHeader,
		body: {
			content: [new Uint8Array([0, 255]), new Uint8Array([7])],
			manifest: {
				participation_id: id,
				generation: 1,
				mutations: [createdFile('main.ts', 2), createdFile('notes.txt', 1)]
			}
		}
	});
	assert.ok(upload.body instanceof FormData);

	return { upload, body: upload.body };
}

async function wire(request: ReturnType<typeof encodeRequest>): Promise<string> {
	return new Request(request.url, { method: request.method, body: request.body }).text();
}

void test('a workspace batch with an invalid manifest is refused before any request', () => {
	assert.throws(() =>
		encodeRequest(origin, 'applyCandidateExamWorkspaceBatch', {
			path: { exam_attempt_id: id },
			header: workspaceHeader,
			body: { content: [new Uint8Array([0, 255])], manifest: {} }
		})
	);
});

void test('workspace content is an ordered list of parts, never one bare body', () => {
	const operation = operationContract('applyCandidateExamWorkspaceBatch');
	assert.ok(resolveSchema(operation.requestBody!.content['multipart/form-data'].schema!).properties?.content);

	assert.throws(() =>
		encodeRequest(origin, operation.id, {
			path: { exam_attempt_id: id },
			header: workspaceHeader,
			body: {
				content: new Uint8Array([0, 255]),
				manifest: { participation_id: id, generation: 1, mutations: [] }
			}
		})
	);
});

void test('a workspace batch sends its manifest first, then each content part in order', () => {
	assert.deepEqual([...workspaceUpload().body.keys()], ['manifest', 'content', 'content']);
});

void test('workspace content parts keep their bytes exactly', async () => {
	const [first, second] = workspaceUpload().body.getAll('content');
	assert.ok(first instanceof Blob && second instanceof Blob);

	assert.deepEqual(new Uint8Array(await first.arrayBuffer()), new Uint8Array([0, 255]), 'first');
	assert.deepEqual(new Uint8Array(await second.arrayBuffer()), new Uint8Array([7]), 'second');
});

void test('the workspace manifest is sent as JSON describing each part', async () => {
	const { upload, body } = workspaceUpload();
	const manifest = body.get('manifest');
	assert.ok(manifest instanceof Blob);

	assert.equal(JSON.parse(await manifest.text()).mutations[0].size, 2, 'the manifest');
	assert.match(await wire(upload), /name="manifest"\r\nContent-Type: application\/json/u, 'its type');
});

void test('a correction resource sends its metadata as JSON beside its content', async () => {
	const correction = encodeRequest(origin, 'stageExamSittingCorrectionResourceContent', {
		path: { exam_id: id, exam_sitting_id: id },
		header: { 'Idempotency-Key': 'stage-1' },
		body: {
			metadata: {
				base_revision_id: id,
				target_kind: 'addition',
				media_type: 'text/plain',
				size: 2,
				sha256: 'a'.repeat(64)
			},
			content: new Uint8Array([1, 2])
		}
	});

	const sent = await wire(correction);

	assert.match(sent, /name="metadata"\r\nContent-Type: application\/json/u);
	assert.ok(sent.includes('"target_kind":"addition"'));
});

void test('a profile photo is sent as its bytes with its media type', () => {
	const photo = encodeRequest(origin, 'uploadUserProfilePicture', {
		path: { user_id: id },
		header: { 'If-Match': `"${'a'.repeat(64)}"` },
		mediaType: 'image/png',
		body: new Uint8Array([1, 2, 3])
	});

	assert.deepEqual(photo.body, new Uint8Array([1, 2, 3]));
	assert.equal(photo.headers?.['Content-Type'], 'image/png');
});

void test('a repeated query parameter is sent as every value it was given, in order', () => {
	const url = new URL(
		encodeRequest(origin, 'listCurrentUserAuditEvents', {
			query: { limit: 10, event: ['session.revoked', 'sign_in.succeeded'] }
		}).url
	);
	assert.deepEqual(url.searchParams.getAll('event'), ['session.revoked', 'sign_in.succeeded']);
	assert.equal(url.searchParams.get('limit'), '10');
	const single = new URL(
		encodeRequest(origin, 'listCurrentUserAuditEvents', {
			query: { event: ['session.revoked'] }
		}).url
	);
	assert.deepEqual(single.searchParams.getAll('event'), ['session.revoked']);
});
