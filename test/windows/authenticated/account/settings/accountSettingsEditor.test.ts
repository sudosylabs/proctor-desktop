/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { SETTINGS_SAVE_DELAY_MS } from '../../../../../src/shared/account/settingsPresentation.js';
import type { IUserSettingsService } from '../../../../../src/shared/settings/settingsRendererClient.js';
import type {
	UserSettingsCommitIntent,
	UserSettingsCommitResponse,
	UserSettingsProjection
} from '../../../../../src/shared/settings/settingsRendererProtocol.js';
import { AccountSettingsEditor } from '../../../../../src/windows/authenticated/account/settings/accountSettingsEditor.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../vs/base/common/upstream/upstreamTestUtils.ts';

const store = ensureNoDisposablesAreLeakedInTestSuite();

function projection(source: string, revision: string): UserSettingsProjection {
	return {
		source,
		revision,
		availability: 'available',
		writable: true,
		presentation: {
			windowTheme: 'system',
			highContrast: false,
			zoomPercent: 100,
			reducedMotion: false,
			appFont: 'ibm-plex-sans'
		}
	};
}

const settle = async (): Promise<void> => {
	for (let i = 0; i < 10; i++) { await new Promise((resolve) => setImmediate(resolve)); }
};

/** The account's settings document on the server, answering each save as scripted. */
function server(answers: UserSettingsCommitResponse[] = []) {
	const commits: UserSettingsCommitIntent[] = [];
	const client: IUserSettingsService = {
		_serviceBrand: undefined,
		projection: async () => projection('{}', 'r1'),
		preview: async () => undefined,
		cancelPreview: async () => undefined,
		async commit(intent) {
			commits.push(intent);

			return answers.shift() ?? { kind: 'success', projection: projection(intent.source, `r${commits.length + 1}`) };
		},
		onDidChange: () => () => undefined
	};

	return { client, commits };
}

async function editorOver(t: TestContext, client: IUserSettingsService): Promise<AccountSettingsEditor> {
	t.mock.timers.enable({ apis: ['setTimeout'] });
	const editor = store.add(new AccountSettingsEditor(client));
	await settle();

	return editor;
}

async function waitForSave(t: TestContext): Promise<void> {
	t.mock.timers.tick(SETTINGS_SAVE_DELAY_MS);
	await settle();
}

void test('an edit is saved after a short pause, against the revision it was made on', async (t) => {
	const { client, commits } = server();
	const editor = await editorOver(t, client);
	await editor.change('editor.fontSize', 16);
	assert.equal(commits.length, 0, 'nothing is sent while the person may still be editing');
	await waitForSave(t);
	assert.equal(commits.length, 1, 'one save follows the pause');
	assert.equal(commits[0]!.expectedRevision, 'r1', 'the save names the revision the edit was made on');
	assert.match(commits[0]!.source, /"editor\.fontSize": 16/u, 'the saved document holds the edit');
	assert.equal(editor.status, 'saved', 'the editor says it saved');
	assert.deepEqual(editor.pendingSettings(), [], 'nothing is left to save');
});

void test('an edit whose save fails stays on this computer until it is saved', async (t) => {
	const { client } = server([{ kind: 'unavailable' }]);
	const editor = await editorOver(t, client);
	await editor.change('editor.fontSize', 16);
	await waitForSave(t);
	assert.equal(editor.status, 'failed', 'the editor says the save failed');
	assert.deepEqual(editor.pendingSettings(), ['editor.fontSize'], 'the edit is still waiting to be saved');
	assert.match(editor.source, /"editor\.fontSize": 16/u, 'the edit still applies here');
});

void test('a retry after an uncertain save sends the same document and key again', async (t) => {
	const { client, commits } = server([{ kind: 'ambiguous' }]);
	const editor = await editorOver(t, client);
	await editor.change('editor.fontSize', 16);
	await waitForSave(t);
	editor.retry();
	await settle();
	assert.equal(commits.length, 2, 'the retry sends one more save');
	assert.deepEqual(commits[1], commits[0], 'the server can recognise the retry as the same write');
	assert.equal(editor.status, 'saved', 'the retry saves the edit');
});

void test('a save that meets a newer document keeps the edit on top of it', async (t) => {
	const newer = projection('{\n\t"editor.tabSize": 2\n}', 'r7');
	const { client, commits } = server([{ kind: 'conflict', projection: newer }]);
	const editor = await editorOver(t, client);
	await editor.change('editor.fontSize', 16);
	await waitForSave(t);
	await waitForSave(t);
	assert.equal(commits.length, 2, 'the edit is saved again after the conflict');
	assert.equal(commits[1]!.expectedRevision, 'r7', 'the second save is made on the newer revision');
	assert.match(commits[1]!.source, /"editor\.tabSize": 2/u, 'the newer document is kept');
	assert.match(commits[1]!.source, /"editor\.fontSize": 16/u, 'the edit is applied on top of it');
});

void test('an editor that has been disposed sends nothing more', async (t) => {
	const { client, commits } = server();
	const editor = await editorOver(t, client);
	await editor.change('editor.fontSize', 16);
	editor.dispose();
	await waitForSave(t);
	assert.equal(commits.length, 0, 'the pending save is dropped with the editor');
});
