/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	asideGroups,
	changedPaths,
	commonEffects,
	durationNanoseconds,
	durationText,
	helpWithoutUnit,
	isShown,
	itemFields,
	settingGroups,
	settingMeasure,
	settingValue,
	withSetting,
	type SettingField,
	type SettingsCategorySchema
} from '../../../src/shared/administration/serverSettings.js';

function field(path: string, extra: Partial<SettingField> = {}): SettingField {
	return {
		path,
		type: 'string',
		label: path,
		help: '',
		secret: false,
		apply: 'live',
		affectsExams: false,
		lockoutRisk: false,
		reauthenticate: false,
		notifyAdministrators: false,
		...extra
	};
}

const mail: SettingsCategorySchema = {
	category: 'Mail',
	label: 'Mail',
	help: '',
	editable: true,
	testable: true,
	fields: [
		field('Mail.FromName', { reauthenticate: true }),
		field('Mail.SMTP.Address', { reauthenticate: true, apply: 'restart' }),
		field('Mail.SMTP.Password', {
			reauthenticate: true,
			secret: true,
			visibleWhen: { path: 'Mail.SMTP.Authentication', values: ['plain', 'login'] }
		}),
		field('Mail.Targets', { type: 'object_list', reauthenticate: true }),
		field('Mail.Targets[].Name'),
		field('Mail.Targets[].TLS.Mode')
	]
};

void test('a field’s value is read and replaced by its path without touching the rest', () => {
	const document = { FromName: 'Exams', SMTP: { Address: 'a:25', Port: 1 } };
	const changed = withSetting(document, 'Mail.SMTP.Address', 'b:587');

	assert.equal(settingValue(changed, 'Mail.SMTP.Address'), 'b:587');
	assert.equal(settingValue(changed, 'Mail.SMTP.Port'), 1);
	assert.equal(settingValue(document, 'Mail.SMTP.Address'), 'a:25');
	assert.equal(settingValue(document, 'Mail.Nothing.Here'), undefined);
});

void test('fields group by the segment after the category, and list items stay out', () => {
	assert.deepEqual(
		settingGroups(mail).map((group) => [group.key, group.fields.map((f) => f.path)]),
		[
			['', ['Mail.FromName', 'Mail.Targets']],
			['SMTP', ['Mail.SMTP.Address', 'Mail.SMTP.Password']]
		]
	);
	assert.deepEqual(
		itemFields(mail.fields, mail.fields[3]!).map((f) => f.path),
		['Mail.Targets[].Name']
	);
});

void test('a field with a condition shows only while the other setting holds one of its values', () => {
	const password = mail.fields[2]!;

	assert.equal(isShown(password, { SMTP: { Authentication: 'plain' } }), true);
	assert.equal(isShown(password, { SMTP: { Authentication: 'none' } }), false);
});

void test('what every field shares is said once; a draft names the fields it changes', () => {
	assert.deepEqual(commonEffects(mail), ['reauthenticate']);
	assert.deepEqual(
		changedPaths(mail, { FromName: 'A', SMTP: { Address: 'x' } }, {
			FromName: 'B',
			SMTP: { Address: 'x' }
		}),
		['Mail.FromName']
	);
});

void test('the aside keeps Desktop’s groups and puts a category it doesn’t know last', () => {
	const groups = asideGroups({
		categories: [
			{ ...mail, category: 'Plugins' },
			mail,
			{ ...mail, category: 'Tracing' }
		]
	});

	assert.deepEqual(
		groups.map((group) => [group.group, group.categories.map((c) => c.category)]),
		[
			['messages', ['Mail']],
			['monitoring', ['Tracing']],
			['other', ['Plugins']]
		]
	);
});

void test('durations read as the server writes them, and nothing else', () => {
	assert.equal(durationNanoseconds('1h30m'), 5_400_000_000_000);
	assert.equal(durationNanoseconds('250ms'), 250_000_000);
	assert.equal(durationNanoseconds('0'), 0);
	assert.equal(durationNanoseconds('5 minutes'), undefined);
	assert.equal(durationNanoseconds('m5'), undefined);
});

void test('an integer named for its unit is offered as a size or days, others as a count', () => {
	const rotate = settingMeasure(field('Log.Targets[].MaxSizeMB', { type: 'integer', minimum: 1, maximum: 10240 }))!;
	assert.equal(rotate.scale, 'bytes');
	assert.deepEqual(rotate.range, { minimum: 1024 * 1024, maximum: 10240 * 1024 * 1024 });
	assert.equal(rotate.read(100), 100 * 1024 * 1024);
	assert.equal(rotate.write(2 * 1024 * 1024 * 1024), 2048);
	assert.equal(rotate.write(1.5 * 1024 * 1024 + 1), undefined, 'A size the setting can’t hold whole is refused');
	assert.equal(settingMeasure(field('Server.MaxBodyBytes', { type: 'integer' }))!.scale, 'bytes');
	assert.equal(settingMeasure(field('Log.Targets[].MaxAgeDays', { type: 'integer' }))!.scale, 'days');
	const queue = settingMeasure(field('Log.QueueSize', { type: 'integer', minimum: 1 }))!;
	assert.equal(queue.scale, 'count');
	assert.equal(queue.range.maximum, Number.POSITIVE_INFINITY);
	assert.equal(settingMeasure(field('Tracing.SampleRatio', { type: 'number' })), undefined);
});

void test('a duration is offered in seconds and written back as the server writes it', () => {
	const ttl = settingMeasure(
		field('Authentication.RecentAuthenticationTTL', { type: 'duration', minimumDuration: '1m', maximumDuration: '24h' })
	)!;
	assert.deepEqual(ttl.range, { minimum: 60, maximum: 86_400 });
	assert.equal(ttl.read('15m'), 900);
	assert.equal(ttl.read('soon'), undefined);
	assert.equal(durationText(5400), '1h30m');
	assert.equal(durationText(90), '1m30s');
	assert.equal(durationText(0.25), '250ms');
	assert.equal(durationText(0), '0s');
	assert.equal(durationNanoseconds(durationText(86_400)), 86_400 * 1e9);
});

void test('help that only named the unit goes; the rest of the sentence stays', () => {
	assert.equal(helpWithoutUnit('In bytes.'), undefined);
	assert.equal(helpWithoutUnit('In bytes. Your SMTP service may have a lower limit.'), 'Your SMTP service may have a lower limit.');
	assert.equal(helpWithoutUnit('In KiB, per check.'), 'Per check.');
	assert.equal(helpWithoutUnit('In days. 0 keeps them.'), '0 keeps them.');
	assert.equal(helpWithoutUnit('Then they’re deleted.'), 'Then they’re deleted.');
});
