/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { CancellationToken } from '../../../src/vs/base/common/cancellation.js';
import { SessionApi } from '../../../src/main/serverApi/sessionApi.js';

import type { HttpResponse } from '../../../src/main/serverApi/serverHttpTransport.js';
import {
	ServerWorkspaceAuthority,
	digest,
	workspaceLimitsFromCapacity
} from '../../../src/main/attemptWorkspace/serverWorkspaceAuthority.js';
import {
	WORKSPACE_V1_DEFAULT_LIMITS,
	type WorkspaceEntryReference
} from '../../../src/shared/attemptWorkspace/attemptWorkspace.js';
import { workspacePath } from '../../../src/shared/attemptWorkspace/path.js';
import { createWorkspaceFoundation } from '../../../src/main/attemptWorkspace/workspaceFoundation.js';
import { Emitter } from '../../../src/vs/base/common/event.js';
import { encodeAttemptConfiguration } from '../../../src/main/settings/attemptConfigurationWire.js';
import { deriveAttemptConfiguration } from '../../../src/shared/settings/attemptConfiguration.js';
import { EffectiveSettings } from '../../../src/shared/settings/settingsResolution.js';
import { parseSettingsDocument } from '../../../src/shared/settings/settingsDocument.js';
import { canonicalContractDigest } from '../../../src/main/serverApi/canonicalContract.js';
import { ServerApiError } from '../../../src/shared/serverApi/serverApi.js';

const testBinding = { principalId: 'p'.repeat(26), sessionId: 's'.repeat(26) };
const id = 'y'.repeat(26);
const entryId = 'z'.repeat(26);
const access = {
	read: true,
	createDirectory: true,
	createFile: true,
	replaceContent: true,
	move: true,
	delete: true
};
const binding = {
	attemptId: id,
	workspaceId: id,
	participationId: id,
	generation: 1,
	connectionId: id,
	credential: 'a'.repeat(43),
	epoch: 1,
	access
};
const json = (value: unknown, status = 200): HttpResponse => ({
	status,
	headers: { 'content-type': 'application/json' },
	bytes: new TextEncoder().encode(JSON.stringify(value))
});
const content = new TextEncoder().encode('answer');
const file = {
	id: entryId,
	path: 'answer.txt',
	kind: 'file',
	media_type: 'text/plain',
	size: content.length,
	sha256: digest(content),
	content_version: 'a'.repeat(26)
};
const manifest = { workspace_id: id, workspace_cursor: 1, items: [file], refresh_required: false };
const created = {
	cursor: 1,
	changed_at: '2026-11-22T00:00:00.000Z',
	author: { kind: 'candidate', ref: id },
	entry_id: entryId,
	kind: 'file',
	operation: 'create_file',
	new_path: 'answer.txt',
	content_version: 'a'.repeat(26)
};
const batch = (change: { readonly cursor: number; readonly [key: string]: unknown }) => ({
	workspace_id: id,
	first_workspace_cursor: change.cursor,
	workspace_cursor: change.cursor,
	changes: [change]
});
void test('server workspace validates frozen limits and verified current file reads', async () => {
	const limits = workspaceLimitsFromCapacity({
		resource_maximum_count: 20,
		resource_maximum_bytes: 1000,
		workspace_maximum_entries: 42,
		workspace_maximum_file_bytes: 1024,
		workspace_maximum_total_bytes: 4096
	});
	assert.equal(limits.effectiveEntries, 42);
	assert.throws(() =>
		workspaceLimitsFromCapacity({
			resource_maximum_count: 1,
			resource_maximum_bytes: 1,
			workspace_maximum_entries: 0,
			workspace_maximum_file_bytes: 1,
			workspace_maximum_total_bytes: 1
		})
	);
	let corrupt = false;
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async (request) =>
			request.url.endsWith('/content')
				? {
					status: 200,
					headers: {
						'content-type': 'application/octet-stream',
						etag: `"${'a'.repeat(26)}"`
					},
					bytes: corrupt ? new Uint8Array(content.length) : content
				}
				: json(manifest)
	});
	const authority = new ServerWorkspaceAuthority({ api, current: () => binding, limits });

	try {
		await authority.getSnapshot();
		assert.deepEqual(
			(await authority.readCurrent(entryId as WorkspaceEntryReference)).content,
			content
		);
		corrupt = true;
		await assert.rejects(authority.readCurrent(entryId as WorkspaceEntryReference));
	} finally {
		authority.dispose();
		api.dispose();
	}
});
void test('mutation uses exact metadata and retains acknowledgement independent of newer snapshot', async () => {
	let metadata: unknown;
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async (request) => {
			if (request.method === 'POST') {
				assert.ok(request.body instanceof FormData);
				assert.ok(request.url.endsWith(`/exam-attempts/${id}/workspace/batches`));
				const part = request.body.get('manifest');
				assert.ok(part instanceof Blob);
				metadata = JSON.parse(await part.text());
				const bodies = request.body.getAll('content');
				assert.equal(bodies.length, 1);
				assert.ok(bodies[0] instanceof Blob);
				assert.deepEqual(new Uint8Array(await bodies[0].arrayBuffer()), content);

				return json(batch(created));
			}

			return json({
				...manifest,
				workspace_cursor: 2,
				items: [{ ...file, content_version: 'b'.repeat(26) }]
			});
		}
	});
	const authority = new ServerWorkspaceAuthority({
		api,
		current: () => binding,
		limits: WORKSPACE_V1_DEFAULT_LIMITS
	});

	try {
		const result = await authority.dispatch(
			{
				kind: 'createFile',
				path: workspacePath('answer.txt'),
				content,
				mediaType: 'text/plain',
				localReference: 'local-one' as WorkspaceEntryReference,
				idempotencyKey: 'command-one',
				expectDestinationAbsent: true
			},
			CancellationToken.None
		);
		assert.equal(result.kind, 'acknowledged');
		if (result.kind !== 'acknowledged') { return; }
		assert.equal(result.acknowledgedEntry?.contentVersion, 'a'.repeat(26));
		assert.equal(result.snapshot.entries[0]?.contentVersion, 'b'.repeat(26));
		assert.equal(result.acknowledgedEntry?.sha256, digest(content));
		assert.deepEqual(result.referenceMappings, { 'local-one': entryId });
		assert.deepEqual(metadata, {
			participation_id: id,
			generation: 1,
			mutations: [
				{
					operation: 'create_file',
					path: 'answer.txt',
					media_type: 'text/plain',
					size: content.length,
					sha256: digest(content)
				}
			]
		});
	} finally {
		authority.dispose();
		api.dispose();
	}
});
void test('in-progress and unknown conflicts preserve uncertain outcome, including replay', async () => {
	let requests = 0;
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async () => {
			requests++;
			throw new ServerApiError('server', {
				status: 409,
				problem: {
					code: 'idempotency.in_progress',
					status: 409,
					title: 'In progress',
					type: 'about:blank'
				}
			});
		}
	});
	const authority = new ServerWorkspaceAuthority({
		api,
		current: () => binding,
		limits: WORKSPACE_V1_DEFAULT_LIMITS
	});
	const command = {
		kind: 'createDirectory' as const,
		path: workspacePath('src'),
		localReference: 'local-one' as WorkspaceEntryReference,
		idempotencyKey: 'command-one',
		expectDestinationAbsent: true as const,
		replayUntil: Date.now() + 60000
	};

	try {
		assert.equal(
			(await authority.dispatch(command, CancellationToken.None)).kind,
			'outcomeUnknown'
		);
		assert.equal(
			(await authority.lookupResult(command.idempotencyKey, command))?.kind,
			'outcomeUnknown'
		);
		const count = requests;
		assert.equal(
			(await authority.lookupResult(command.idempotencyKey, { ...command, replayUntil: 1 }))
				?.kind,
			'outcomeUnknown'
		);
		assert.equal(requests, count);
	} finally {
		authority.dispose();
		api.dispose();
	}
});
interface ComposedFoundation {
	readonly foundation: Awaited<ReturnType<typeof createWorkspaceFoundation>>;
	/** Moves the admission to a new epoch, as a re-entry does. */
	readmit(): void;
}

/** The real workspace foundation over a server that serves one file and in-memory recovery. */
async function composedFoundation(t: TestContext): Promise<ComposedFoundation> {
	const configuration = encodeAttemptConfiguration(
		deriveAttemptConfiguration(
			new EffectiveSettings(parseSettingsDocument('{}'), { window: 'candidate' }),
			{
				registryFingerprint: `fnv1a64:${'1'.repeat(16)}`,
				desktopBuild: '1',
				desktopTarget: 'darwin-arm64',
				userSettingsRevision: id
			},
			[],
			[]
		)
	);
	let current = { ...binding };
	const gate = new Emitter<void>();
	const records = new Map<string, Uint8Array>();
	const recovery = {
		read: async (key: string) => records.get(key),
		write: async (key: string, bytes: Uint8Array) => {
			records.set(key, new Uint8Array(bytes));
		},
		delete: async (key: string) => {
			records.delete(key);
		},
		list: async () => [...records.keys()],
		dispose: () => { }
	};
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async (request) =>
			request.url.endsWith('/content')
				? {
					status: 200,
					headers: {
						'content-type': 'application/octet-stream',
						etag: `"${'a'.repeat(26)}"`
					},
					bytes: content
				}
				: json(manifest)
	});
	const foundation = await createWorkspaceFoundation({
		api,
		recovery,
		current: () => current,
		onDidChangeAccess: gate.event,
		revisionIsCurrent: () => true,
		presentation: {
			attempt_id: id,
			exam_sitting_id: id,
			title: 'Exam',
			instructions_markdown: '',
			resources: [],
			live_corrections: [],
			browser_policy: null,
			capacity: {
				resource_maximum_count: 20,
				resource_maximum_bytes: 1000,
				workspace_maximum_entries: 42,
				workspace_maximum_file_bytes: 1024,
				workspace_maximum_total_bytes: 4096
			},
			candidate_runtime_capabilities: {
				schema_version: 1,
				server_time: '2026-09-12T00:00:00.000Z',
				interaction_state: 'interactive',
				attempt_configuration: {
					presentation: configuration.presentation,
					approved_commands: [],
					approved_keybindings: [],
					attempt_configuration_revision: id,
					digest: canonicalContractDigest(configuration)
				},
				focus_loss_collection_enabled: false,
				pending_correction_capabilities: [],
				workspace_mutation_allowed: true,
				submission_allowed: true,
				browser: { state: 'disabled' },
				exam_revision: {
					admission_revision_id: id,
					current_revision_id: id,
					acknowledgement_required: false
				},
				departure: { allowed: false, reason: 'attempt_in_progress' },
				help: { enabled: false, last_answer: null, limit: 0, used: 0, waiting: null }
			}
		}
	});
	t.after(() => {
		foundation.dispose();
		gate.dispose();
		api.dispose();
	});

	return {
		foundation,
		readmit() {
			current = { ...current, epoch: 2 };
			gate.fire();
		}
	};
}

void test('the workspace foundation reads a file through the server', async (t) => {
	const { foundation } = await composedFoundation(t);

	const read = await foundation.session.read({ reference: entryId as WorkspaceEntryReference });

	assert.deepEqual(read.content, content);
});

void test('a new admission epoch closes reading the workspace it was opened for', async (t) => {
	const { foundation, readmit } = await composedFoundation(t);

	readmit();

	assert.equal(foundation.session.observe().current.access.read, false, 'access');
	await assert.rejects(foundation.session.read({ reference: entryId as WorkspaceEntryReference }), 'a read');
});

void test('a committed mutation remains uncertain if refreshing its snapshot is denied', async () => {
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async (request) => {
			if (request.method === 'POST') { return json(batch(created)); }
			throw new ServerApiError('server', { status: 403 });
		}
	});
	const authority = new ServerWorkspaceAuthority({
		api,
		current: () => binding,
		limits: WORKSPACE_V1_DEFAULT_LIMITS
	});

	try {
		const result = await authority.dispatch(
			{
				kind: 'createFile',
				path: workspacePath('answer.txt'),
				content,
				mediaType: 'text/plain',
				localReference: 'local-one' as WorkspaceEntryReference,
				idempotencyKey: 'command-one',
				expectDestinationAbsent: true
			},
			CancellationToken.None
		);
		assert.equal(result.kind, 'outcomeUnknown');
	} finally {
		authority.dispose();
		api.dispose();
	}
});

interface Mutating {
	readonly authority: ServerWorkspaceAuthority;
	/** The manifest of each batch sent, in order. */
	readonly manifests: unknown[];
}

/** An authority whose server answers each batch with `reply`; batches carry no content. */
function mutating(t: TestContext, reply: () => HttpResponse): Mutating {
	const manifests: unknown[] = [];
	const api = new SessionApi({
		binding: testBinding,
		origin: 'https://institution.test',
		execute: async (request) => {
			if (request.method !== 'POST') { return json({ ...manifest, workspace_cursor: 3 }); }
			assert.ok(request.body instanceof FormData);
			assert.deepEqual(request.body.getAll('content'), []);
			manifests.push(JSON.parse(await (request.body.get('manifest') as Blob).text()));

			return reply();
		}
	});
	const authority = new ServerWorkspaceAuthority({
		api,
		current: () => binding,
		limits: WORKSPACE_V1_DEFAULT_LIMITS
	});
	t.after(() => {
		authority.dispose();
		api.dispose();
	});

	return { authority, manifests };
}

const move = {
	kind: 'move' as const,
	reference: entryId as WorkspaceEntryReference,
	currentPath: workspacePath('answer.txt'),
	destination: workspacePath('final.txt'),
	expectDestinationAbsent: true as const,
	idempotencyKey: 'move-one'
};
const moved = {
	...created,
	cursor: 2,
	operation: 'move_entry',
	old_path: 'answer.txt',
	new_path: 'final.txt'
};
const deleteSource = {
	kind: 'delete' as const,
	reference: entryId as WorkspaceEntryReference,
	expectedPath: workspacePath('src'),
	recursive: true,
	expectedWorkspaceCursor: 2 as never,
	idempotencyKey: 'delete-one'
};
const deletedSource = batch({
	...created,
	cursor: 3,
	operation: 'delete_entry',
	kind: 'directory',
	old_path: 'src',
	new_path: undefined,
	content_version: undefined,
	recursive: true
});

void test('a move acknowledged for its destination reports the entry at its new path', async (t) => {
	const { authority } = mutating(t, () => json(batch(moved)));

	const result = await authority.dispatch(move, CancellationToken.None);

	assert.ok(result.kind === 'acknowledged');
	assert.equal(result.acknowledgedEntry?.path, 'final.txt');
});

// A change for a different path than the one requested is not an acknowledgement.
void test('a move answered with a change to another path has an unknown outcome', async (t) => {
	const { authority } = mutating(t, () => json(batch({ ...moved, new_path: 'other.txt' })));

	assert.equal((await authority.dispatch(move, CancellationToken.None)).kind, 'outcomeUnknown');
});

void test('a recursive delete answered with its change is acknowledged', async (t) => {
	const { authority } = mutating(t, () => json(deletedSource));

	assert.equal((await authority.dispatch(deleteSource, CancellationToken.None)).kind, 'acknowledged');
});

void test('a delete is sent as one mutation with its expected path and workspace cursor', async (t) => {
	const { authority, manifests } = mutating(t, () => json(deletedSource));

	await authority.dispatch(deleteSource, CancellationToken.None);

	assert.deepEqual(manifests, [
		{
			participation_id: id,
			generation: 1,
			expected_workspace_cursor: 2,
			mutations: [
				{ operation: 'delete_entry', entry_id: entryId, expected_path: 'src', recursive: true }
			]
		}
	]);
});

void test('a mutation the server refuses as too fast is not dispatched', async (t) => {
	const { authority } = mutating(t, () => {
		throw new ServerApiError('server', {
			status: 429,
			problem: {
				code: 'exam.attempt.workspace.rate_limited',
				status: 429,
				title: 'Too fast',
				type: 'about:blank'
			}
		});
	});

	assert.equal((await authority.dispatch(move, CancellationToken.None)).kind, 'notDispatched');
});
