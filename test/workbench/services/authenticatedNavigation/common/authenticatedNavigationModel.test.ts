/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from 'node:test';

import {
	AuthenticatedNavigationModel,
	type AuthenticatedLocation
} from '../../../../../src/prctr/workbench/services/authenticatedNavigation/common/authenticatedNavigationModel.ts';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../../../../base/common/upstream/upstreamTestUtils.ts';

const store = ensureNoDisposablesAreLeakedInTestSuite();

function model(areas: readonly string[], initial: string): AuthenticatedNavigationModel {
	return store.add(new AuthenticatedNavigationModel(areas, initial));
}

void test('only server-listed product areas become destinations, in rail order', () => {
	const navigation = model(
		['administration', 'account', 'student_activity', 'settings'],
		'administration'
	);
	assert.deepStrictEqual(navigation.destinations, ['activity', 'administration']);
	assert.strictEqual(navigation.location.destination, 'administration');
	assert.ok(navigation.isAvailable('account'));
	assert.ok(!navigation.isAvailable('management'));
});

void test('an unavailable initial destination falls back to the first area, then Account', () => {
	assert.strictEqual(model(['exam_management'], 'activity').location.destination, 'management');
	assert.strictEqual(model([], 'activity').location.destination, 'account');
	assert.strictEqual(model(['student_activity'], 'account').location.destination, 'account');
});

void test('a window opened at Settings starts on the Account Settings page', () => {
	assert.deepStrictEqual(model(['exam_management'], 'settings').location, {
		destination: 'account',
		activityView: 'home',
		activitySubject: undefined,
		managementView: 'exams',
		managementSubject: undefined,
		managementList: 'exams',
		accountPage: 'settings',
		administrationPage: 'overview',
		administrationSubject: undefined
	});
});

void test('navigation records history and back and forward retrace it', () => {
	const navigation = model(['student_activity', 'exam_management'], 'activity');
	const changes: AuthenticatedLocation[] = [];
	store.add(navigation.onDidChange(({ current }) => changes.push(current)));
	assert.ok(!navigation.canGoBack && !navigation.canGoForward);
	assert.ok(navigation.navigate({ activityView: 'exams' }));
	assert.ok(navigation.navigate({ destination: 'account', accountPage: 'sessions' }));
	assert.ok(!navigation.navigate({ destination: 'account', accountPage: 'sessions' }));
	assert.ok(navigation.back());
	assert.deepStrictEqual(navigation.location, {
		destination: 'activity',
		activityView: 'exams',
		activitySubject: undefined,
		managementView: 'exams',
		managementSubject: undefined,
		managementList: 'exams',
		accountPage: 'profile',
		administrationPage: 'overview',
		administrationSubject: undefined
	});
	assert.ok(navigation.canGoForward);
	assert.ok(navigation.forward());
	assert.strictEqual(navigation.location.accountPage, 'sessions');
	assert.ok(navigation.back() && navigation.navigate({ destination: 'management' }));
	assert.ok(!navigation.canGoForward, 'a new place clears forward history');
	assert.strictEqual(changes.length, 6);
});

void test('losing an area moves away from it and history skips it', () => {
	const navigation = model(['student_activity', 'administration'], 'activity');
	navigation.navigate({ destination: 'administration' });
	navigation.navigate({ destination: 'account' });
	navigation.setAreas(['administration']);
	assert.deepStrictEqual(navigation.destinations, ['administration']);
	assert.ok(navigation.back());
	assert.strictEqual(navigation.location.destination, 'administration');
	assert.ok(!navigation.canGoBack, 'the removed Activity area is skipped');
	navigation.setAreas([]);
	assert.strictEqual(navigation.location.destination, 'account');
});

void test('an Administration record page keeps its record and back returns to the list', () => {
	const navigation = model(['administration'], 'administration');
	assert.ok(navigation.navigate({ administrationPage: 'users' }));
	assert.ok(
		navigation.navigate({ administrationPage: 'user', administrationSubject: 'u'.repeat(26) })
	);
	assert.deepStrictEqual(
		[navigation.location.administrationPage, navigation.location.administrationSubject],
		['user', 'u'.repeat(26)]
	);
	assert.ok(
		navigation.navigate({ administrationPage: 'user', administrationSubject: 'v'.repeat(26) }),
		'another record is another place'
	);
	assert.ok(navigation.back());
	assert.strictEqual(navigation.location.administrationSubject, 'u'.repeat(26));
	assert.ok(navigation.navigate({ destination: 'account' }));
	assert.ok(navigation.back());
	assert.strictEqual(
		navigation.location.administrationSubject,
		'u'.repeat(26),
		'returning to the area returns to the record'
	);
});

void test('a record page without its record opens the list it belongs to', () => {
	const navigation = model(['administration'], 'administration');
	navigation.navigate({ administrationPage: 'class' });
	assert.deepStrictEqual(
		[navigation.location.administrationPage, navigation.location.administrationSubject],
		['structure', undefined]
	);
	navigation.navigate({ administrationPage: 'roles', administrationSubject: 'x'.repeat(26) });
	assert.strictEqual(
		navigation.location.administrationSubject,
		undefined,
		'a list page carries no record'
	);
	// Users alone keeps one, the role "See who has it" opens it narrowed to.
	navigation.navigate({ administrationPage: 'users', administrationSubject: 'role:abc' });
	assert.strictEqual(navigation.location.administrationSubject, 'role:abc');
});

void test('a sitting marks the Exams list it was opened from, or the one it belongs to', () => {
	const navigation = model(['student_activity', 'exam_management'], 'management');
	const sitting = `${'e'.repeat(26)}/${'s'.repeat(26)}`;
	navigation.navigate({ managementView: 'schedule' });
	navigation.navigate({ managementView: 'sitting', managementSubject: sitting });
	assert.strictEqual(navigation.location.managementList, 'schedule');
	navigation.navigate({ managementView: 'exams' });
	navigation.navigate({ managementView: 'exam', managementSubject: 'e'.repeat(26) });
	navigation.navigate({ managementView: 'sitting', managementSubject: sitting });
	assert.strictEqual(navigation.location.managementList, 'exams');
	navigation.navigate({ destination: 'activity' });
	navigation.navigate({
		destination: 'management',
		managementView: 'sitting',
		managementSubject: sitting
	});
	assert.strictEqual(navigation.location.managementList, 'live');
});
