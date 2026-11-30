/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from '../../../../base/common/upstream/testAdapter.ts';
import {
	readPluginSchema,
	refusedSetting,
	settingText,
	settingValue
} from '../../../../../src/prctr/workbench/contrib/administration/common/pluginSettings.ts';

void test('a flat schema becomes a form in its order; anything deeper is edited as JSON', () => {
	const settings = readPluginSchema(
		JSON.stringify({
			type: 'object',
			properties: {
				issuer: { type: 'string', title: 'Issuer', description: 'The provider.' },
				client_id: { type: 'string' },
				match: { enum: ['email', 'subject'] },
				pkce: { type: 'boolean' },
				timeout: { type: 'integer' },
				scopes: { type: 'array', items: { type: 'string' } }
			}
		})
	);
	assert.deepEqual(
		settings?.map((setting) => [setting.key, setting.kind, setting.title]),
		[
			['issuer', 'text', 'Issuer'],
			['client_id', 'text', 'Client id'],
			['match', 'choice', 'Match'],
			['pkce', 'flag', 'Pkce'],
			['timeout', 'integer', 'Timeout'],
			['scopes', 'list', 'Scopes']
		]
	);
	assert.deepEqual(readPluginSchema(undefined), []);
	assert.equal(readPluginSchema('{"properties":{"nested":{"type":"object"}}}'), undefined);
	assert.equal(readPluginSchema('not json'), undefined);
});

void test('setting values round-trip through their fields, and refused fields find their setting', () => {
	const [list, number] = readPluginSchema(
		'{"properties":{"scopes":{"type":"array","items":{"type":"string"}},"limit":{"type":"integer"}}}'
	)!;
	assert.equal(settingText(list!, ['openid', 'email']), 'openid, email');
	assert.deepEqual(settingValue(list!, ' openid , email ,'), ['openid', 'email']);
	assert.equal(settingValue(number!, '12'), 12);
	assert.equal(settingValue(number!, '1.5'), undefined);
	assert.equal(settingValue(number!, ''), null);
	assert.equal(refusedSetting('settings.limit', [list!, number!]), 'limit');
	assert.equal(refusedSetting('settings[scopes][0]', [list!, number!]), 'scopes');
	assert.equal(refusedSetting('other', [list!, number!]), undefined);
});
