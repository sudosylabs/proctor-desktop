/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { mountExamActivityFixture, sampleExams } from './examActivityFixture.js';
import type {
	ExamActivityIntent,
	ExamActivityResponse
} from '../../src/shared/examActivity/examActivityProtocol.js';
import type {
	ManagedExam,
	ManagedExamDetail,
	ManagedSitting
} from '../../src/shared/examActivity/examManagementProtocol.js';
import type { ProductArea } from '../../src/shared/identity/authenticatedIdentity.js';

/** The filter pill named `label` in the list's bar. */
function filterPill(root: HTMLElement, label: string): HTMLButtonElement {
	const pill = [...root.querySelectorAll<HTMLButtonElement>('.prctr-filter-pill__button')].find(
		(button) => button.querySelector('.prctr-filter-pill__label')?.textContent === label
	);
	check(pill !== undefined, `The ${label} filter is in the bar`);

	return pill;
}

/** The menu just opened; one that is closing may still be fading out before it. */
function openMenu(root: HTMLElement): HTMLElement {
	const menu = [...root.ownerDocument.querySelectorAll<HTMLElement>('.prctr-menu')].at(-1);
	check(menu !== undefined, 'A menu is open');

	return menu;
}

/** The choices of the menu that is open. */
function menuChoices(root: HTMLElement): readonly string[] {
	return [...openMenu(root).querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].map(
		(item) => item.textContent?.trim() ?? ''
	);
}

/** Opens a filter's menu and chooses `choice`, as a person would. */
async function chooseFilter(root: HTMLElement, label: string, choice: string): Promise<void> {
	filterPill(root, label).click();
	const item = [...openMenu(root).querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')].find(
		(candidate) => candidate.textContent?.trim() === choice
	);
	check(item !== undefined, `The ${label} filter offers ${choice}`);
	item.click();
	await Promise.resolve();
	await Promise.resolve();
}

function check(value: unknown, message: string): asserts value {
	if (!value) { throw new Error(message); }
}

async function eventually(predicate: () => boolean): Promise<void> {
	const deadline = performance.now() + 10_000;

	while (!predicate()) {
		if (performance.now() > deadline) { throw new Error('Exam activity UI did not settle'); }
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
}

const managedExam: ManagedExam = {
	id: 'e'.repeat(26),
	title: 'Databases midterm',
	unit: 'Computer Science',
	sittingCount: 3,
	sitting: {
		id: 'f'.repeat(26),
		className: 'Databases (CS204)',
		state: 'open',
		startsAt: '2026-09-21T08:00:00Z',
		endsAt: '2026-09-21T10:00:00Z'
	},
	needsAttention: { count: 2, atLeast: false },
	toReview: null,
	updatedAt: '2026-09-20T08:00:00Z',
	owner: 'Amara Okafor'
};
const liveSitting: ManagedSitting = {
	id: 'f'.repeat(26),
	examId: 'e'.repeat(26),
	examTitle: 'Databases midterm',
	className: 'Databases (CS204)',
	state: 'open',
	startsAt: '2026-09-21T08:00:00Z',
	endsAt: '2026-09-21T10:00:00Z',
	needsAttention: 2,
	candidates: { total: 60, working: 40, notStarted: 2, submitted: 18, stopped: 0 }
};

const examDetail: ManagedExamDetail = {
	id: 'e'.repeat(26),
	title: 'Databases midterm',
	version: 3,
	changedSinceVersion: true,
	updatedAt: '2026-09-20T08:00:00Z',
	instructions:
		'# Databases midterm\n\n<script>window.leaked = true</script>Answer all four questions.',
	files: [{ id: 'g'.repeat(26), name: 'Schema diagram', mediaType: 'image/png', size: 184_000 }],
	starterFiles: [{ path: 'src/schema.sql', directory: false, size: 2_048 }],
	rules: {
		browser: { enabled: false, sites: [] },
		focus: { enabled: true, minimumSeconds: 3, count: 3, windowMinutes: 10, outcome: 'flag' },
		checks: [],
		screenRecording: false,
		execution: { enabled: false, terminals: 1 },
		assistant: { level: 'off' }
	},
	sittings: [
		{
			id: 'f'.repeat(26),
			className: 'Databases (CS204)',
			state: 'open',
			startsAt: '2026-09-21T08:00:00Z',
			endsAt: '2026-09-21T10:00:00Z',
			candidates: 60,
			version: 3
		}
	],
	versions: [
		{
			number: 3,
			publishedAt: '2026-09-01T08:00:00Z',
			publishedBy: 'Priya Raman',
			correction: false
		}
	],
	managers: [
		{
			name: 'Priya Raman',
			owner: true,
			creator: true,
			addedBy: null,
			addedAt: '2026-08-01T08:00:00Z'
		}
	]
};

import { INotificationCenterService } from '../../src/shared/notificationCenter/notificationCenter.js';

export async function exerciseExamActivity(document: Document): Promise<void> {
	let areas: readonly ProductArea[] = [
		'account',
		'settings',
		'student_activity',
		'exam_management',
		'administration'
	];
	let fail = false;
	let delayed: ((response: ExamActivityResponse) => void) | undefined;
	const requests: ExamActivityIntent[] = [];
	const changes: ExamActivityIntent[] = [];
	const result = await mountExamActivityFixture(document, {
		async request(intent) {
			requests.push(intent);

			if (intent.kind === 'context') {
				return {
					kind: 'context',
					context: {
						areas,
						scopes: [
							{
								id: 'i'.repeat(26),
								kind: 'institution',
								name: 'Northbridge University'
							}
						],
						moreScopes: false,
						noAccess: areas.length === 2,
						noAffiliation: false
					}
				};
			}

			if (intent.kind === 'result') {
				return {
					kind: 'result',
					attemptId: intent.attemptId,
					releasedAt: '2026-09-09T10:00:00Z',
					remarks:
						'**Released remarks**\n\n<script>window.leaked = true</script>\n\n![remote](https://example.test/private.png)'
				};
			}

			if (intent.kind === 'exams') {
				return {
					kind: 'exams',
					items: intent.tab === 'active' ? [managedExam] : [],
					total: { count: intent.tab === 'active' ? 1 : 0, atLeast: false }
				};
			}

			if (intent.kind === 'sittings') {
				return {
					kind: 'sittings',
					serverTime: '2026-09-21T08:10:00Z',
					items: intent.window === 'live' ? [liveSitting] : []
				};
			}

			if (intent.kind === 'submissions') {
				return {
					kind: 'submissions',
					items: [
						{
							id: 'n'.repeat(26),
							examId: 'e'.repeat(26),
							examTitle: 'Databases midterm',
							sittingId: 'f'.repeat(26),
							attemptId: 'j'.repeat(26),
							candidate: { name: 'Hiro Tanaka', username: 'htanaka' },
							submittedAt: '2026-09-21T09:58:00Z',
							flagCount: 1,
							review: 'none',
							release: 'withheld'
						}
					],
					total: 1
				};
			}

			if (intent.kind === 'review') {
				return {
					kind: 'review',
					submissionId: intent.submissionId,
					examId: 'e'.repeat(26),
					sittingId: 'f'.repeat(26),
					attemptId: 'j'.repeat(26),
					receiptCode: '7K2P-9QXR-M4TA-61BD',
					submittedAt: '2026-09-21T09:58:00Z',
					files: { count: 6, bytes: 11_000 },
					gaps: 0,
					deliveryRevision: 0,
					review: null,
					flags: [
						{
							id: 'm'.repeat(26),
							summary: 'A second display was connected',
							source: 'Computer checks',
							at: '2026-09-21T09:05:00Z',
							evidence: 2,
							decision: null
						}
					]
				};
			}

			if (intent.kind === 'createExam') {
				changes.push(intent);

				return { kind: 'created', id: 'n'.repeat(26) };
			}

			if (intent.kind === 'units') { return { kind: 'units', items: [{ id: 'u'.repeat(26), name: 'Computer Science' }] }; }

			if (
				intent.kind === 'sittingChange' ||
				intent.kind === 'attemptChange' ||
				intent.kind === 'reviewChange'
			) {
				changes.push(intent);

				return { kind: 'changed' };
			}

			if (intent.kind === 'exam') { return { kind: 'exam', ...examDetail, id: intent.examId }; }

			if (intent.kind === 'sitting') {
				return {
					kind: 'sitting',
					id: intent.sittingId,
					examId: intent.examId,
					examTitle: 'Databases midterm',
					className: 'Databases (CS204)',
					state: 'open',
					startsAt: '2026-09-21T08:00:00Z',
					endsAt: '2026-09-21T10:00:00Z',
					joinOpensAt: null,
					joinClosesAt: '2026-09-21T08:30:00Z',
					pausedAt: null,
					version: 3,
					revision: 5,
					serverTime: '2026-09-21T08:10:00Z',
					candidates: [
						{
							name: 'Ravi Patel',
							username: 'rpatel',
							presence: 'connected',
							seenAt: '2026-09-21T08:09:58Z',
							lookAt: 0,
							blocked: true,
							suspension: null,
							setup: 'ready',
							attempt: { id: 'h'.repeat(26), revision: 2 },
							suspensionId: null,
							reallowAvailable: false
						},
						{
							name: 'Aisha Bello',
							username: 'abello',
							presence: 'suspended',
							seenAt: '2026-09-21T08:01:00Z',
							lookAt: 0,
							blocked: false,
							suspension: 'focus_policy_review_required',
							setup: 'ready',
							attempt: { id: 'j'.repeat(26), revision: 3 },
							suspensionId: 'k'.repeat(26),
							reallowAvailable: true
						}
					],
					partial: false
				};
			}

			if (fail) {
				return new Promise((resolve) => {
					delayed = resolve;
				});
			}

			return {
				kind: 'activity',
				serverTime: '2026-09-21T08:10:00Z',
				items:
					'cursor' in intent && intent.cursor
						? [sampleExams[2]!]
						: sampleExams.slice(0, 2),
				...('cursor' in intent && intent.cursor ? {} : { nextCursor: 'page2' })
			};
		}
	});
	const root = result.shell.element;
	const rows = () => [...root.querySelectorAll<HTMLElement>('.prctr-page-table tbody tr')];
	const rowText = () => rows().map((row) => row.textContent ?? '');
	const hero = () => root.querySelector<HTMLElement>('.prctr-next-exam:not([hidden])');
	// Dialogs open over the window, outside the shell's root.
	const button = (label: string) =>
		[...document.querySelectorAll<HTMLButtonElement>('button')].find(
			(button) => button.querySelector('.prctr-button__label')?.textContent === label
		);
	const settled = () =>
		!!hero()?.querySelector('.prctr-next-exam__title') &&
		rowText().some((text) => text.includes('Introduction to programming'));

	try {
		await eventually(settled);
		check(
			root.querySelectorAll('.prctr-expanded-sidebar__section:not([hidden])').length === 3,
			'Mixed access must show three product areas'
		);
		const center = result.instantiationService.invokeFunction((accessor) =>
			accessor.get(INotificationCenterService)
		);
		await eventually(
			() =>
				!!root.querySelector('.prctr-expanded-sidebar__bell-dot:not([hidden])') &&
				root.querySelector('.prctr-expanded-sidebar__bell')?.getAttribute('aria-label')?.includes('1') === true
		);
		root.querySelector<HTMLButtonElement>('.prctr-expanded-sidebar__bell')!.click();
		const news = [...root.querySelectorAll('.prctr-notification-center__row')].map(
			(row) => row.textContent ?? ''
		);
		check(
			news.length === 1 &&
			news[0]!.includes('2 candidates need attention') &&
			news[0]!.includes('Databases midterm'),
			'A live sitting with candidates to look at is news; an old result and a later exam are not'
		);
		check(
			JSON.stringify(center.entries[0]?.target) ===
			JSON.stringify({
				area: 'management',
				view: 'sitting',
				subject: `${'e'.repeat(26)}/${'f'.repeat(26)}`
			}),
			'The news opens the sitting'
		);
		root.querySelector('.prctr-notification-center')!.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
		);
		check(
			requests.some((r) => r.kind === 'activity' && r.cursor === 'page2'),
			'Following pages are read through the opaque cursor'
		);
		check(
			hero()!.textContent?.includes('Algorithms and data structures') &&
			hero()!.dataset.state === 'open',
			'Home leads with the open exam'
		);
		check(
			/^01:(49|50):\d\d$/u.test(hero()!.querySelector('[role="timer"]')?.textContent ?? ''),
			'The clock counts down to the end of the open exam from the server’s time'
		);
		check(
			rowText().some(
				(text) => text.includes('Database systems') && text.includes('Scheduled')
			),
			'Coming up lists the scheduled exam with its word'
		);
		button('Start')!.click();
		await eventually(() => !!root.textContent?.includes('Taking exams isn’t available'));

		result.navigation.selectActivityView('exams');
		await eventually(() => !!root.querySelector('[role="tablist"]:not([hidden])'));
		const tabs = [
			...root.querySelectorAll<HTMLButtonElement>(
				'[role="tab"]:not(.prctr-notification-center__tab)'
			)
		];
		check(
			tabs.map((tab) => tab.textContent).join('|') === 'Coming up2|Done1',
			'All exams counts what is coming up and what is done'
		);
		check(
			root
				.querySelector('[data-destination="activity"] .prctr-expanded-sidebar__entry[data-entry="exams"]')
				?.getAttribute('aria-current') === 'page',
			'Sidebar selection follows the page'
		);
		tabs[1]!.click();
		await eventually(() =>
			rowText().some((text) => text.includes('Introduction to programming'))
		);
		check(rows().length === 1, 'Done shows only what is over');

		result.navigation.selectActivityView('results');
		await eventually(() => !!button('View'));
		button('View')!.click();
		await eventually(() => !!root.querySelector('.prctr-activity-exam__remarks strong'));
		check(
			result.navigation.activityView === 'exam' &&
			root.querySelector('h1')?.textContent === 'Introduction to programming',
			'View opens the exam’s own page, named by the exam'
		);
		check(
			!root.querySelector(
				'.prctr-activity-exam__remarks img, .prctr-activity-exam__remarks script'
			),
			'Remarks cannot inject scripts or fetch remote images'
		);
		check(
			root.textContent?.includes('7K2P-9QXR-M4TA-61BD') &&
			root.textContent.includes('You handed it in'),
			'The exam page shows the receipt and how the work was handed in'
		);
		check(
			root
				.querySelector('[data-destination="activity"] .prctr-expanded-sidebar__entry[data-entry="exams"]')
				?.getAttribute('aria-current') === 'page',
			'An exam’s page marks All exams in the sidebar'
		);

		result.navigation.select('management');
		await eventually(() =>
			rowText().some(
				(text) => text.includes('Databases midterm') && text.includes('2 to look at')
			)
		);
		check(
			root.querySelector(
				'[data-destination="management"] .prctr-expanded-sidebar__entry[data-entry="live"] .prctr-expanded-sidebar__count'
			)?.textContent === '1',
			'The Exams sidebar counts the sittings running now'
		);
		button('New exam')!.click();
		await eventually(() => !!button('Create and start writing'));
		let dialog = button('Create and start writing')!.closest<HTMLElement>(
			'dialog, [role="dialog"]'
		)!;
		const titleField = [...dialog.querySelectorAll<HTMLInputElement>('input')].find(
			(input) => input.type !== 'search' && input.type !== 'radio'
		)!;
		titleField.value = 'Databases final';
		titleField.dispatchEvent(new Event('input', { bubbles: true }));
		const copyList = (): HTMLElement | null =>
			dialog.querySelector<HTMLElement>('.prctr-page-form__choices');
		check(
			copyList()?.closest<HTMLElement>('.prctr-page-form')?.hidden === true &&
			dialog.textContent!.includes('Computer Science'),
			'New exam starts blank, in a unit the person manages'
		);
		// A blank exam needs no exam to copy: the hidden list is not required.
		button('Create and start writing')!.click();
		await eventually(() => changes.at(-1)?.kind === 'createExam');
		const blank = changes.at(-1);
		check(
			blank?.kind === 'createExam' &&
			blank.title === 'Databases final' &&
			blank.copyFrom === undefined,
			'A blank New exam is created without an exam to copy'
		);
		result.navigation.selectManagementView('exams');
		button('New exam')!.click();
		await eventually(() => !!button('Create and start writing'));
		dialog = button('Create and start writing')!.closest<HTMLElement>(
			'dialog, [role="dialog"]'
		)!;
		const againTitle = [...dialog.querySelectorAll<HTMLInputElement>('input')].find(
			(input) => input.type !== 'search' && input.type !== 'radio'
		)!;
		againTitle.value = 'Databases final';
		againTitle.dispatchEvent(new Event('input', { bubbles: true }));
		[...dialog.querySelectorAll<HTMLButtonElement>('button')]
			.find((choice) => choice.textContent?.trim() === 'A copy of another exam')!
			.click();
		await eventually(() => (copyList()?.querySelectorAll('input').length ?? 0) > 0);
		check(
			copyList()!.closest<HTMLElement>('.prctr-page-form')!.hidden === false &&
			dialog.textContent!.includes('No versions, sittings, submissions or managers'),
			'Copying shows the exams to copy and what a copy brings'
		);
		copyList()!.querySelector<HTMLInputElement>('input')!.click();
		button('Create and start writing')!.click();
		await eventually(() => root.querySelector('h1')?.textContent === 'Databases midterm');
		const created = changes.at(-1);
		check(
			created?.kind === 'createExam' &&
			created.title === 'Databases final' &&
			created.unitId === 'u'.repeat(26) &&
			created.copyFrom === managedExam.id,
			'Create sends the title, unit and the exam to copy, then opens the new exam'
		);
		result.navigation.selectManagementView('exams');
		result.navigation.selectManagementView('live');
		await eventually(() =>
			rowText().some(
				(text) => /01:(49|50):\d\d left/u.test(text) && text.includes('40 working')
			)
		);
		result.navigation.selectManagementView('review');
		await eventually(() => rowText().some((text) => text.includes('Hiro Tanaka')));
		await chooseFilter(root, 'Flags', 'Without flags');
		await eventually(() => root.textContent!.includes('No submissions match these filters'));
		await chooseFilter(root, 'Flags', 'With flags');
		await eventually(() => rowText().some((text) => text.includes('Hiro Tanaka')));
		filterPill(root, 'Exam').click();
		check(
			menuChoices(root).includes('Databases midterm'),
			'To review filters by flags, and offers the exams waiting'
		);
		openMenu(root).dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })
		);
		await chooseFilter(root, 'Flags', 'Any');
		button('Review')!.click();
		await eventually(() => root.querySelector('h1')?.textContent === 'Hiro Tanaka');
		check(
			!!root.textContent?.includes('1 flag has no decision yet'),
			'A review with an undecided flag says it cannot be finalized yet'
		);
		button('Decide')!.click();
		await eventually(() => !!document.querySelector('dialog[open] textarea'));
		const rationale = document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')!;
		rationale.value = 'Only the built-in display was in use; the second was a projector cable.';
		rationale.dispatchEvent(new Event('input', { bubbles: true }));
		button('Save decision')!.click();
		await eventually(() => changes.some((change) => change.kind === 'reviewChange'));
		const decision = changes.find((change) => change.kind === 'reviewChange')!;
		check(
			JSON.stringify(decision) ===
			JSON.stringify({
				kind: 'reviewChange',
				submissionId: 'n'.repeat(26),
				expectedReviewRevision: 0,
				action: 'decide',
				flagId: 'm'.repeat(26),
				expectedRevision: 0,
				outcome: 'dismissed',
				rationale:
					'Only the built-in display was in use; the second was a projector cable.'
			}),
			'The first decision creates the review and names the flag with its private reason'
		);
		result.navigation.selectManagementView('exams');
		result.navigation.selectManagementView('exam', 'e'.repeat(26));
		await eventually(() => root.querySelector('h1')?.textContent === 'Databases midterm');
		check(
			!!root.querySelector('.prctr-management-exam__prose h1') &&
			!root.querySelector('.prctr-management-exam__prose script'),
			'An exam page shows its instructions as sanitised prose'
		);
		check(
			root.textContent?.includes('Changed since version 3') === true,
			'An exam changed after its newest version says so'
		);
		[...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
			.find((tab) => tab.textContent?.startsWith('Sittings'))!
			.click();
		await eventually(() => rowText().some((text) => text.includes('Databases (CS204)')));
		result.navigation.selectManagementView('sitting', `${'e'.repeat(26)}/${'f'.repeat(26)}`);
		await eventually(() => rowText().some((text) => text.includes('Ravi Patel')));
		check(
			rowText()[0]!.includes('Blocked') &&
			rowText()[1]!.includes('Left the window too often'),
			'The sitting monitor puts blocked and suspended candidates first, saying why'
		);
		check(
			/^01:(49|50):\d\d$/u.test(
				root.querySelector('.prctr-management-clock__time')?.textContent ?? ''
			),
			'The sitting clock follows the server’s time'
		);
		check(
			root
				.querySelector('.prctr-expanded-sidebar__entry[aria-current="page"]')
				?.getAttribute('data-entry') === 'exams',
			'A sitting opened from its exam keeps Exams marked in the sidebar'
		);
		const findCandidate = root.querySelector<HTMLInputElement>(
			'input[aria-label="Find a candidate"]'
		)!;
		findCandidate.value = 'rpat';
		findCandidate.dispatchEvent(new Event('input', { bubbles: true }));
		await eventually(() => rows().length === 1);
		check(
			rowText()[0]!.includes('Ravi Patel'),
			'Find a candidate narrows the monitor by name or username'
		);
		findCandidate.value = '';
		findCandidate.dispatchEvent(new Event('input', { bubbles: true }));
		await chooseFilter(root, 'Status', 'Suspended');
		await eventually(() => rows().length === 1);
		check(
			rowText()[0]!.includes('Aisha Bello'),
			'The Status filter keeps candidates in that state'
		);
		await chooseFilter(root, 'Checks', 'All clear');
		await eventually(() => root.textContent!.includes('No candidates match these filters'));
		[...root.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.trim() === 'Clear filters')!
			.click();
		await eventually(() => rowText().some((text) => text.includes('Ravi Patel')));
		check(
			filterPill(root, 'Status').textContent?.includes('Any') === true &&
			filterPill(root, 'Checks').textContent?.includes('Any') === true,
			'Clear filters on the monitor shows everyone again'
		);
		document
			.querySelector<HTMLButtonElement>('[aria-label="Actions for Aisha Bello"]')!
			.click();
		await eventually(() =>
			[...document.querySelectorAll('[role="menuitem"]')].some((item) =>
				item.textContent?.includes('Let back in')
			)
		);
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((item) => item.textContent?.includes('Let back in'))!
			.click();
		await eventually(() => !!document.querySelector('dialog[open] textarea'));
		const reason = document.querySelector<HTMLTextAreaElement>('dialog[open] textarea')!;
		reason.value = 'Checked with the candidate in the room.';
		reason.dispatchEvent(new Event('input', { bubbles: true }));
		button('Let back in')!.click();
		await eventually(() => changes.some((change) => change.kind === 'attemptChange'));
		check(
			JSON.stringify(changes.find((change) => change.kind === 'attemptChange')) ===
			JSON.stringify({
				kind: 'attemptChange',
				examId: 'e'.repeat(26),
				sittingId: 'f'.repeat(26),
				attemptId: 'j'.repeat(26),
				action: 'reallow',
				expectedRevision: 3,
				reason: 'Checked with the candidate in the room.',
				suspensionId: 'k'.repeat(26)
			}),
			'Letting a candidate back in names the attempt, its revision, the suspension and the reason'
		);
		await eventually(() => !!root.textContent?.includes('Aisha Bello can go back in'));
		result.navigation.selectManagementView('exams');
		result.navigation.select('activity');
		result.navigation.selectActivityView('home');
		await eventually(settled);
		fail = true;
		result.navigation.select('account');
		await eventually(() => !!root.querySelector('[data-page="profile"]'));
		result.navigation.select('activity');
		await eventually(() => !!delayed);
		check(!hero()?.querySelector('.prctr-next-exam__title'), 'A new read shows no stale exam');
		result.navigation.select('account');
		delayed!({ kind: 'activity', serverTime: '2026-09-21T08:10:00Z', items: sampleExams });
		await eventually(() => !!root.querySelector('[data-page="profile"]'));
		check(rows().length === 0, 'A late response cannot revive a page that was left');
		result.navigation.select('activity');
		const priorDelayed = delayed;
		await eventually(() => delayed !== priorDelayed);
		delayed!({ kind: 'error', reason: 'restricted' });
		await eventually(() => !!root.textContent?.includes('You no longer have access'));
		const priorReads = requests.length;
		await new Promise((resolve) => setTimeout(resolve, 30));
		check(
			requests.length === priorReads && rows().length === 0,
			'Endpoint denial must not start a refetch loop'
		);
		fail = false;
		areas = ['account', 'settings'];
		document.defaultView!.dispatchEvent(new FocusEvent('focus'));
		await eventually(
			() => root.querySelectorAll('.prctr-expanded-sidebar__section:not([hidden])').length === 0
		);
		check(
			root.textContent?.includes('No exam or management access'),
			'No access must have a distinct explanation'
		);
	} finally {
		result.disposables.dispose();
	}
}

async function exerciseObservedExamActivity(document: Document): Promise<void> {
	const context: ExamActivityResponse = {
		kind: 'context',
		context: {
			areas: ['account', 'settings', 'student_activity'],
			scopes: [],
			moreScopes: false,
			noAccess: false,
			noAffiliation: false
		}
	};
	const listeners = new Map<string, (response: ExamActivityResponse) => void>();
	let first: ExamActivityResponse = {
		kind: 'activity',
		serverTime: '2026-09-21T08:10:00Z',
		items: sampleExams.slice(0, 2),
		nextCursor: 'page2'
	};
	const result = await mountExamActivityFixture(document, {
		async request(intent) {
			return intent.kind === 'context' ? context : first;
		},
		observe(intent, listener) {
			const key = intent.kind === 'activity' ? (intent.cursor ?? '') : intent.kind;
			listeners.set(key, listener);
			queueMicrotask(() => {
				if (listeners.get(key) !== listener) { return; }
				listener(
					intent.kind === 'context'
						? context
						: key === 'page2'
							? {
								kind: 'activity',
								serverTime: '2026-09-21T08:10:00Z',
								items: [sampleExams[2]!]
							}
							: first
				);
			});

			return {
				dispose: () => {
					if (listeners.get(key) === listener) { listeners.delete(key); }
				}
			};
		}
	});
	const root = result.shell.element;
	const recent = () =>
		[...root.querySelectorAll('.prctr-page-table tbody tr')].some((row) =>
			row.textContent?.includes('Introduction to programming')
		);
	const title = () => root.querySelector('.prctr-next-exam__title')?.textContent;

	try {
		await eventually(recent);
		check(listeners.has('page2'), 'Live pages follow the next page by itself');
		first = { kind: 'activity', serverTime: '2026-09-21T08:11:00Z', items: [sampleExams[1]!] };
		listeners.get('')!(first);
		await eventually(() => !recent() && title() === 'Database systems');
		check(!listeners.has('page2'), 'Changed pagination boundaries dispose stale later pages');
		result.navigation.select('account');
		await eventually(() => !!root.querySelector('[data-page="profile"]'));
		check(!listeners.has(''), 'Hidden pages release their data observation');
		result.navigation.select('activity');
		await eventually(() => title() === 'Database systems');
		check(listeners.has(''), 'Returning to a page restores its observation');
	} finally {
		result.disposables.dispose();
	}

	check(listeners.size === 0, 'Workbench teardown releases every observation');
}

export async function runExamActivityTests(): Promise<void> {
	const frame = document.createElement('iframe');
	frame.style.width = '1100px';
	frame.style.height = '800px';
	document.body.append(frame);
	const child = frame.contentDocument!;

	for (const style of document.head.querySelectorAll('link[rel="stylesheet"], style')) { child.head.append(style.cloneNode(true)); }

	try {
		await exerciseExamActivity(child);
		await exerciseObservedExamActivity(child);
	} finally {
		frame.remove();
	}
}
