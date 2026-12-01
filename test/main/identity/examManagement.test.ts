/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateExamActivityIntent } from '../../../src/shared/examActivity/examActivityProtocol.js';
import {
	examManagementRequest,
	readExamDetailWire,
	readExamManagementWire
} from '../../../src/main/examActivity/examManagementWire.js';
import { encodeRequest } from '../../../src/main/serverApi/requestEncoding.js';

const id = 'y'.repeat(26);
const other = 'b'.repeat(26);
const date = '2026-11-24T09:00:00Z';
const origin = 'https://northbridge.example';

void test('Exams reads accept only their closed intents', () => {
	assert.deepEqual(validateExamActivityIntent({ kind: 'exams', tab: 'archived' }), {
		kind: 'exams',
		tab: 'archived'
	});
	assert.deepEqual(
		validateExamActivityIntent({
			kind: 'exams',
			tab: 'active',
			find: ' midterm ',
			sittings: 'ended'
		}),
		{ kind: 'exams', tab: 'active', find: 'midterm', sittings: 'ended' }
	);

	for (const value of [
		{ kind: 'exams', tab: 'everything' },
		{ kind: 'exams', tab: 'active', academicUnitId: id },
		{ kind: 'exams', tab: 'active', find: '   ' },
		{ kind: 'units', limit: 5 },
		{ kind: 'exams', tab: 'active', find: 'x'.repeat(101) },
		{ kind: 'exams', tab: 'active', sittings: 'cancelled' },
		{ kind: 'sittings', window: 'past' },
		{ kind: 'submissions', cursor: '' },
		{ kind: 'submissions', sort: 'name' }
	]) { assert.throws(() => validateExamActivityIntent(value)); }
});

void test('Exams reads ask the server for exactly their list', () => {
	const url = (intent: Parameters<typeof examManagementRequest>[0]): string => {
		const request = examManagementRequest(intent, 50);

		return encodeRequest(origin, request.operation, { query: request.query } as never).url;
	};

	assert.equal(
		url({ kind: 'exams', tab: 'notScheduled' }),
		`${origin}/api/v1/exams?archive_state=active&has_sittings=false&limit=50`
	);
	assert.equal(
		url({ kind: 'exams', tab: 'archived', cursor: 'c/1' }),
		`${origin}/api/v1/exams?archive_state=archived&limit=50&cursor=c%2F1`
	);
	assert.equal(
		url({ kind: 'exams', tab: 'active', find: 'Databases', sittings: 'live' }),
		`${origin}/api/v1/exams?q=Databases&archive_state=active&has_sittings=true&sitting_state=open&sitting_state=paused&sitting_state=closing&limit=50`
	);
	assert.equal(
		url({ kind: 'sittings', window: 'live' }),
		`${origin}/api/v1/exam-sittings?state=open&state=paused&state=closing&limit=50`
	);
	assert.equal(
		url({ kind: 'submissions' }),
		`${origin}/api/v1/submissions?review_state=none&review_state=draft&sort=submitted&limit=50`
	);
});

function readExams() {
	const exams = readExamManagementWire(
		{ kind: 'exams', tab: 'active' },
		{
			items: [
				{
					id,
					title: 'Databases midterm',
					academic_unit_id: other,
					academic_unit_display_name: 'Computer Science',
					creator_user_id: other,
					owner_user_id: other,
					owner: { id: other, display_name: 'Amara Okafor', username: 'aokafor' },
					updated_at: date,
					revision: 3,
					manager_count: 2,
					sitting_count: 3,
					matching_sitting_count: 3,
					needs_attention_count: 2,
					pending_review_count: 50,
					pending_review_count_is_lower_bound: true,
					sitting_summary: {
						id: other,
						exam_revision_id: other,
						class_id: other,
						class_display_name: 'Databases (CS204)',
						scheduled_start_at: date,
						scheduled_end_at: date,
						state: 'open',
						revision: 1
					},
					private_notes: 'secret'
				}
			],
			total: 1,
			next_cursor: 'n1'
		}
	);
	assert.ok(exams.kind === 'exams');

	return exams;
}

const sittingDto = {
	id,
	exam: { id: other, display_name: 'Databases midterm' },
	academic_unit_id: other,
	class: { id: other, display_name: 'Databases (CS204)' },
	state: 'open',
	revision: 1,
	scheduled_start_at: date,
	scheduled_end_at: date,
	needs_attention_count: 2,
	counts: {
		total: 62,
		with_failed_checks: 0,
		with_attention: 2,
		by_presence_state: {
			not_started: 2,
			ready: 1,
			connected: 55,
			reconnecting: 2,
			lease_expired: 0,
			suspended: 0,
			submitted: 2
		}
	}
};

function readSubmissions() {
	const submissions = readExamManagementWire(
		{ kind: 'submissions' },
		{
			items: [
				{
					submission_id: id,
					exam_id: other,
					exam: { id: other, display_name: 'Programming 1 quiz 4' },
					exam_sitting_id: other,
					exam_attempt_id: other,
					candidate: { id: other, display_name: 'Hiro Tanaka', username: 'htanaka' },
					submitted_at: date,
					receipt_code: '7K2P-9QXR-M4TA-61BD',
					flag_count: 2,
					unresolved_integrity_count: 0,
					integrity_state: 'settled'
				}
			],
			counts: { total: 31, flagged_submissions: 12, flags: 20 }
		}
	);
	assert.ok(submissions.kind === 'submissions');

	return submissions;
}

void test('an exam row leaves out what the page does not show: private notes and usernames', () => {
	const exams = JSON.stringify(readExams());

	assert.ok(!exams.includes('secret'), 'private notes');
	assert.ok(!exams.includes('aokafor'), 'usernames');
});

void test('an exam row says how many submissions await review and whether that is a lower bound', () => {
	assert.deepEqual(readExams().items[0]!.toReview, { count: 50, atLeast: true });
});

void test('an exam row names the class of its next sitting', () => {
	assert.equal(readExams().items[0]!.sitting?.className, 'Databases (CS204)');
});

void test('the exams list carries its next cursor', () => {
	assert.equal(readExams().nextCursor, 'n1');
});

void test('a sitting groups its candidates by what they are doing', () => {
	const sittings = readExamManagementWire(
		{ kind: 'sittings', window: 'live' },
		{ server_time: date, items: [sittingDto] }
	);

	assert.ok(sittings.kind === 'sittings');
	assert.deepEqual(sittings.items[0]!.candidates, {
		total: 62,
		working: 57,
		notStarted: 3,
		submitted: 2,
		stopped: 0
	});
});

void test('a sitting whose id is a path is refused', () => {
	assert.throws(() =>
		readExamManagementWire(
			{ kind: 'sittings', window: 'live' },
			{ server_time: date, items: [{ id: '../x' }] }
		)
	);
});

void test('a submission no one has reviewed reads as not reviewed', () => {
	assert.equal(readSubmissions().items[0]!.review, 'none');
});

void test('the submissions list carries its total', () => {
	assert.equal(readSubmissions().total, 31);
});

void test('a submission row leaves its receipt to the review page', () => {
	assert.ok(!JSON.stringify(readSubmissions()).includes('7K2P'));
});

function examRevision(number: number, revisionId: string) {
	return {
		id: revisionId,
		number,
		source_draft_revision: number * 2,
		published_at: date,
		published_by: { id: other, display_name: 'Priya Raman' },
		publication_kind: 'standard',
		policy_digest: 'secret-digest'
	};
}

/** An exam whose draft 7 came after version 3, which was published from draft 6. */
function readExamPage() {
	const detail = readExamDetailWire({
		exam: {
			exam: { id, academic_unit_id: other },
			draft: {
				title: 'Databases midterm',
				revision: 7,
				updated_at: date,
				instructions_markdown: '# Hello',
				policy: {
					focus_loss: {
						enabled: true,
						minimum_duration_milliseconds: 3000,
						incident_count: 3,
						window_milliseconds: 600000,
						outcome: 'flag_and_warn'
					},
					native: {
						registry_digest: 'secret-digest',
						families: [{ id: 'printing', mode: 'enforce', outcome: 'flag' }],
						screen_recording: { enabled: true }
					},
					execution: { enabled: false, terminals: 2 },
					assistant: { enabled: false, level: 'tutor' }
				},
				browser_policy: {
					enabled: true,
					rules: [
						{
							rule_id: 'r1',
							label: 'Docs',
							origin: 'https://docs.example',
							path_prefix: '/v1/',
							allow_redirects: false,
							blocked_navigation_outcome: 'integrity_evidence'
						}
					]
				}
			}
		},
		sittings: {
			items: [
				{
					id: other,
					exam_revision_id: 'n'.repeat(26),
					scheduled_start_at: date,
					scheduled_end_at: date,
					state: 'scheduled',
					candidate_count: 18
				}
			]
		},
		classes: { items: [{ id: other, class: { id, display_name: 'Databases (CS204)' } }] },
		revisions: { items: [examRevision(2, 'm'.repeat(26)), examRevision(3, 'n'.repeat(26))] },
		managers: {
			items: [
				{
					user: { id: other, display_name: 'Priya Raman' },
					is_owner: true,
					is_creator: true,
					granted_at: date
				}
			]
		},
		resources: { items: [{ id, display_name: 'Schema', media_type: 'image/png', size: 10 }] },
		starter: { items: [{ id, kind: 'directory', path: 'src' }] }
	});
	assert.ok(detail.kind === 'exam');

	return detail;
}

void test('an exam page shows its latest version', () => {
	assert.equal(readExamPage().version, 3);
});

void test('an exam page says its draft changed after the latest version', () => {
	assert.equal(readExamPage().changedSinceVersion, true);
});

void test('an exam page’s sitting names its class and the version it runs', () => {
	const [sitting] = readExamPage().sittings;

	assert.equal(sitting!.className, 'Databases (CS204)');
	assert.equal(sitting!.version, 3);
});

void test('a disabled assistant reads as off', () => {
	assert.equal(readExamPage().rules.assistant.level, 'off');
});

void test('the focus rule’s window is shown in minutes', () => {
	assert.equal(readExamPage().rules.focus.windowMinutes, 10);
});

void test('an allowed site is one address that flags blocked navigation', () => {
	const [site] = readExamPage().rules.browser.sites;

	assert.equal(site!.address, 'https://docs.example/v1/');
	assert.equal(site!.flagWhenBlocked, true);
});

void test('a starter folder has no size', () => {
	assert.equal(readExamPage().starterFiles[0]!.size, null);
});

void test('an exam page leaves out policy digests', () => {
	assert.ok(!JSON.stringify(readExamPage()).includes('secret-digest'));
});
