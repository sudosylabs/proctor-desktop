/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	AdministrationClient,
	AdministrationIntent,
	AdministrationResponse
} from '../../../src/shared/administration/administrationProtocol.ts';
import { BOARD_PERMISSION_AREAS, BOARD_PERMISSIONS } from './boardPermissions.ts';
import {
	BOARD_SETTINGS_REVISIONS,
	BOARD_SETTINGS_SCHEMA,
	BOARD_SETTINGS_VALUES
} from './boardSettings.ts';


/*
 * The server as the design boards draw it: Northbridge University, the people and records the
 * Administration and Account boards show, so a page renders the boards' own content.
 */

/** The moment the boards are drawn at: Monday 9 November 2026, midday. */
export const BOARD_NOW = Date.UTC(2026, 10, 9, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

export function boardId(seed: number): string {
	return `b${String(seed).padStart(25, '0')}`;
}

interface Person {
	readonly name: string;
	readonly email: string;
	readonly kind: 'staff' | 'student';
	readonly unit: string;
	readonly roles: readonly string[];
	readonly lastActive?: number;
	readonly status: 'active' | 'invited' | 'disabled';
}

/** The Users board's ten people, sorted by name. */
const PEOPLE: readonly Person[] = [
	{
		name: 'Ahmed Farouk',
		email: 'a.farouk',
		kind: 'staff',
		unit: 'Computer Science',
		roles: ['Teacher', 'Exam manager'],
		lastActive: Date.UTC(2026, 9, 27, 10),
		status: 'active'
	},
	{
		name: 'Daniel Mensah',
		email: 'd.mensah',
		kind: 'student',
		unit: 'BSc Computing · Year 2',
		roles: ['Teaching assistant'],
		lastActive: Date.UTC(2026, 10, 9, 9, 12),
		status: 'active'
	},
	{
		name: 'Grace Adeyemi',
		email: 'g.adeyemi',
		kind: 'staff',
		unit: 'Faculty of Science',
		roles: ['Institution administrator'],
		lastActive: Date.UTC(2026, 9, 20, 10),
		status: 'active'
	},
	{
		name: 'Hannah Lee',
		email: 'h.lee',
		kind: 'student',
		unit: 'BA History · Year 1',
		roles: [],
		lastActive: Date.UTC(2026, 10, 3, 10),
		status: 'active'
	},
	{
		name: 'Kwame Boateng',
		email: 'k.boateng',
		kind: 'staff',
		unit: 'Registry',
		roles: ['Records officer'],
		lastActive: Date.UTC(2026, 10, 2, 10),
		status: 'active'
	},
	{
		name: 'Lucas Moreau',
		email: 'l.moreau',
		kind: 'student',
		unit: 'BSc Mathematics · Year 2',
		roles: [],
		lastActive: Date.UTC(2026, 9, 21, 10),
		status: 'active'
	},
	{
		name: 'Mei Chen',
		email: 'm.chen',
		kind: 'student',
		unit: 'MSc Data Science',
		roles: [],
		status: 'invited'
	},
	{
		name: 'Priya Raman',
		email: 'p.raman',
		kind: 'staff',
		unit: 'Computer Science',
		roles: ['Exam manager'],
		lastActive: Date.UTC(2026, 10, 9, 8, 47),
		status: 'active'
	},
	{
		name: 'Sofia Novak',
		email: 's.novak',
		kind: 'student',
		unit: 'BSc Computing · Year 3',
		roles: [],
		lastActive: Date.UTC(2026, 9, 28, 10),
		status: 'disabled'
	},
	{
		name: 'Tomás Ortega',
		email: 't.ortega',
		kind: 'staff',
		unit: 'Mathematics',
		roles: ['Teacher'],
		lastActive: Date.UTC(2026, 10, 8, 17, 30),
		status: 'active'
	}
];
/** How many people the Users board counts in all. */
const PEOPLE_TOTAL = 1284;

function userEntry(person: Person, index: number) {
	const [first = '', ...rest] = person.name.split(' ');

	return {
		id: boardId(index + 1),
		username: person.email.replace('.', ''),
		displayName: person.name,
		firstName: first,
		lastName: rest.join(' '),
		email: `${person.email}@northbridge.example`,
		emailVerified: person.status !== 'invited',
		photoKind: 'default' as const,
		createdAt: BOARD_NOW - 200 * DAY,
		...(person.status === 'disabled' ? { disabledAt: BOARD_NOW - 5 * DAY } : {}),
		...(person.lastActive === undefined
			? {}
			: { lastActivityAt: person.lastActive, lastLoginAt: person.lastActive }),
		summary: {
			affiliations: [
				{
					kind: person.kind,
					units: [{ id: boardId(500 + index), name: person.unit }],
					unitsMore: 0
				}
			],
			affiliationsMore: 0,
			roles: person.roles.map((role, roleIndex) => ({
				roleId: boardId(700 + roleIndex),
				displayName: role,
				scopeType: 'institution' as const,
				scopeName: 'Northbridge University'
			})),
			rolesMore: 0
		}
	};
}

/** The Invitations board's rows: invitee, role, where, invited by, expiry day, bounced. */
const INVITATIONS: readonly (readonly [
	string,
	string | undefined,
	string,
	string,
	number,
	boolean
])[] = [
		['m.chen@northbridge.example', undefined, 'Data Mining (DS501)', 'Priya Raman', 12, false],
		['j.okoro@northbridge.example', 'Teacher', 'Computer Science', 'Grace Adeyemi', 14, false],
		['r.silva@northbridge-alumni.example', undefined, 'Databases (CS204)', 'Priya Raman', 15, true],
		[
			'a.kowalski@northbridge.example',
			'Records officer',
			'Northbridge University',
			'You',
			16,
			false
		],
		[
			'f.haddad@northbridge.example',
			undefined,
			'Linear Algebra (MA101)',
			'Tomás Ortega',
			18,
			false
		],
		['e.walsh@northbridge.example', undefined, 'Linear Algebra (MA101)', 'Tomás Ortega', 18, false],
		['n.ibrahim@northbridge.example', 'Teacher', 'Mathematics', 'Grace Adeyemi', 19, false],
		['k.tanaka@northbridge.example', undefined, 'Databases (CS204)', 'Priya Raman', 20, false],
		['l.osei@northbridge.example', undefined, 'Databases (CS204)', 'Priya Raman', 20, false],
		['m.rossi@northbridge.example', 'Teacher', 'Physics', 'Grace Adeyemi', 21, false]
	];

function invitation(
	[email, role, scope, by, day, bounced]: (typeof INVITATIONS)[number],
	index: number
) {
	return {
		id: boardId(100 + index),
		purpose:
			role === undefined
				? 'student_class'
				: role === 'Teacher'
					? 'teacher_academic_unit'
					: 'institution_role',
		state: 'pending',
		email,
		revision: 1,
		inviterId: by === 'You' ? 'p'.repeat(26) : boardId(800 + index),
		...(by === 'You' ? {} : { inviterName: by }),
		...(role === undefined || role === 'Teacher' ? {} : { roleName: role }),
		scopeName: scope,
		createdAt: BOARD_NOW - 3 * DAY,
		expiresAt: Date.UTC(2026, 10, day, 12),
		startAt: BOARD_NOW - 3 * DAY,
		...(bounced
			? {
				delivery: {
					state: 'failed',
					recipient: 'r***@northbridge-alumni.example',
					failureCode: 'mail.bounced',
					updatedAt: BOARD_NOW - DAY
				}
			}
			: {})
	};
}

/** The Imports board's files: name, mode, rows, uploaded, state, rows that didn't import. */
const IMPORTS: readonly (readonly [string, string, number, number, string, number, string?])[] = [
	[
		'spring-onboarding.csv',
		'student_class',
		412,
		Date.UTC(2026, 10, 9, 9, 20),
		'preview_ready',
		6
	],
	['new-teachers.csv', 'teacher_academic_unit', 14, Date.UTC(2026, 10, 9, 8, 2), 'parsing', 0],
	['autumn-late-joiners.csv', 'student_class', 37, Date.UTC(2026, 10, 5, 10), 'completed', 0],
	['registry-staff.csv', 'institution', 6, Date.UTC(2026, 10, 2, 10), 'completed_with_errors', 2],
	[
		'roster-final.xlsx.csv',
		'student_class',
		0,
		Date.UTC(2026, 10, 1, 10),
		'failed',
		0,
		'onboarding_import.file_invalid'
	],
	['test-upload.csv', 'student_class', 3, Date.UTC(2026, 9, 28, 10), 'canceled', 0]
];

function onboardingImport(
	[fileName, mode, rows, at, state, missed, failureCode]: (typeof IMPORTS)[number],
	index: number
) {
	return {
		id: boardId(400 + index),
		mode,
		fileName,
		scopeType: 'institution',
		scopeId: boardId(900),
		state,
		revision: 2,
		totalRows: rows,
		validRows: rows - missed,
		invalidRows: state === 'completed_with_errors' ? 0 : missed,
		succeededRows: state.startsWith('completed') ? rows - missed : 0,
		failedRows: state === 'completed_with_errors' ? missed : 0,
		// The spring import's one row for someone already in the class.
		skippedRows: state === 'preview_ready' ? 1 : 0,
		noOpRows: 0,
		...(failureCode === undefined ? {} : { failureCode }),
		createdAt: at,
		updatedAt: at + 60 * 1000,
		expiresAt: at + 30 * DAY
	};
}

/** The Structure board's units: name, parent (by index), and Computer Science's contents. */
type UnitKind = 'faculty' | 'school' | 'department' | 'office' | 'other';
/** The Structure board's tree: name, parent, kind, and its people as members, students and staff. */
const UNITS: readonly (readonly [string, number | undefined, UnitKind, number, number, number])[] = [
	['Northbridge University', undefined, 'other', 6812, 6290, 522],
	['Faculty of Arts', 0, 'faculty', 1940, 1802, 138],
	['Faculty of Science', 0, 'faculty', 2380, 2196, 184],
	['Computer Science', 2, 'department', 412, 376, 36],
	['Software Engineering', 3, 'department', 96, 88, 8],
	['Mathematics', 2, 'department', 318, 291, 27],
	['Physics', 2, 'department', 204, 186, 18],
	['Registry', 0, 'office', 22, 0, 22]
];
const unitId = (index: number): string => boardId(1000 + index);
const PERIOD = boardId(1100);
/** Name, description, then its years, classes and students, as the Structure board. */
const PROGRAMMES = [
	['BSc Computing', 'Undergraduate · Years 1 to 3', 3, 11, 318],
	['MSc Data Science', 'Postgraduate · Year 1', 1, 3, 58]
] as const;
const LEVELS = [
	['Year 1', 0],
	['Year 2', 0],
	['Year 3', 0],
	['Year 1', 1]
] as const;
const CLASSES = [
	['Algorithms (CS201)', 1, 71],
	['Data Mining (DS501)', 3, 28],
	['Databases (CS204)', 1, 64]
] as const;
/** Name, unit, whether it is in the coming period, and its students, as the New progression boards. */
const PROGRESSION_CLASSES = [
	['Year 1 Computing', 3, false, 32],
	['Year 2 Computing', 3, false, 29],
	['Year 3 Computing', 3, false, 27],
	['Year 2 Computing', 3, true, 0],
	['Year 3 Computing', 3, true, 0],
	['Year 1 Mathematics', 5, false, 24],
	['Year 2 Mathematics', 5, true, 0],
	['Year 1 Physics', 6, false, 21],
	['Year 2 Physics', 6, false, 19],
	['Year 2 Physics', 6, true, 0]
] as const;
const MEMBERS = [
	['Priya Raman', 'p.raman', ['Exam manager'], Date.UTC(2019, 8, 1)],
	['Ahmed Farouk', 'a.farouk', ['Teacher', 'Exam manager'], Date.UTC(2021, 8, 1)],
	['Wei Zhang', 'w.zhang', ['Teacher'], Date.UTC(2023, 0, 1)],
	['Samuel Osei', 's.osei', ['Teaching assistant'], Date.UTC(2025, 8, 15)],
	['Laura Kim', 'l.kim', [], Date.UTC(2026, 10, 3)]
] as const;
const structured = (id: string, displayName: string, description = '') => ({
	id,
	name: displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
	displayName,
	description,
	revision: 1
});

function job(index: number, type: string, at: number) {
	return {
		id: boardId(200 + index),
		type,
		status: 'failed',
		revision: 3,
		attempts: 3,
		maximumAttempts: 3,
		createdAt: at,
		updatedAt: at,
		availableAt: at,
		completedAt: at,
		errorCode: 'job.failed'
	};
}

function audit(
	index: number,
	summary: string,
	at: number,
	reason?: string,
	client = 'web',
	failed = false
) {
	return {
		id: boardId(600 + index),
		action: 'change',
		status: failed ? 'failure' : 'success',
		client,
		ipAddress: `81.2.69.${150 + index}`,
		summary,
		createdAt: at,
		resourceType: 'user',
		resourceId: boardId(index),
		check: false,
		...(reason === undefined ? {} : { reason })
	};
}

function data(resource: string, value: unknown): AdministrationResponse {
	return { kind: 'data', data: { resource, value } as never };
}

const GIB = 2 ** 30;

/** The Server status boards' servers, changes and setup, for one board. */
function boardSettingsStatus(board: string): unknown {
	const today = (hours: number, minutes: number) => Date.UTC(2026, 10, 9, hours, minutes);
	const key = '7c1e9a04d2b8f63e5a1c0b7d9e3f40a2';
	const node = (n: number, extra: object = {}) => ({
		hostname: `app-${n}`,
		address: `10.0.1.1${n}:8065`,
		state: 'online',
		settingsKeyId: key,
		startedAt: today(6, n === 1 ? 2 : 4),
		lastSeenAt: BOARD_NOW,
		pendingRestarts: [],
		failures: [],
		...extra
	});
	const setup = board === 'Setup';
	const nodes = setup
		? [node(1)]
		: [
			node(1),
			node(2, board === 'Keys'
				? { settingsKeyId: '92bd5f17c3e0a8d64b2c4a6e8f010e15' }
				: board === 'Attention'
					? { failures: [{ category: 'Mail', savedRevision: 15, appliedRevision: 14 }] }
					: {}),
			board === 'Offline' || board.startsWith('Remove') || board === 'NodeMenu'
				? node(3, { state: 'offline', lastSeenAt: today(8, 14) })
				: board === 'Stopped' || board === 'RemoveStopped'
					? node(3, { state: 'stopped', lastSeenAt: today(7, 30) })
					: node(3)
		];
	const checks = ['public_url', 'mail', 'sign_in', 'shared_file_storage', 'setup_secret'];

	return {
		checklist: checks.map((check, i) => ({ key: check, done: !setup || i < 1 })),
		nodes,
		pending: board === 'Waiting' || board === 'Cancel'
			? [{ id: boardId(7001), category: 'Execution', authorId: boardId(3), createdAt: today(10, 42) }]
			: []
	};
}

/** The Server status boards' execution hosts, for one board. */
function boardExecutionHosts(board: string): unknown[] {
	if (board === 'NoHosts' || board === 'Setup') { return []; }

	// The image boards: three usable hosts, one image on only two, one on a host that's stopped.
	if (board === 'Images') {
		const host = (name: string, usable: boolean, images: readonly string[]) => ({
			name,
			reachable: true,
			usable,
			images,
			networks: ['none'],
			free: { cpuMillis: 8000, memoryBytes: 16 * GIB, diskBytes: 200 * GIB },
			grantMax: { cpuMillis: 4000, memoryBytes: 8 * GIB, diskBytes: 0 }
		});
		const common = ['node22', 'node22-postgres', 'python3.13', 'jdk21'];

		return [
			host('exec-1', true, [...common, 'python3.13-data']),
			host('exec-2', true, [...common, 'python3.13-data']),
			host('exec-3', true, common),
			host('exec-4', false, ['dotnet9'])
		];
	}

	const resources = (cpus: number, memory: number, disk: number) => ({
		cpuMillis: cpus * 1000,
		memoryBytes: memory * GIB,
		diskBytes: disk * GIB
	});

	return [
		{
			name: 'exec-1',
			reachable: true,
			usable: true,
			images: ['python-3.13', 'node-22', 'temurin-21', 'go-1.25'],
			networks: ['allowlist', 'none'],
			free: resources(14, 48, 820),
			grantMax: resources(4, 8, 0)
		},
		board === 'HostDown'
			? { name: 'exec-2', reachable: false, usable: false, images: [], networks: [], free: resources(0, 0, 0), grantMax: resources(0, 0, 0) }
			: {
				name: 'exec-2',
				reachable: true,
				usable: board !== 'HostBusy',
				images: ['python-3.13', 'node-22', 'temurin-21', 'go-1.25'],
				networks: ['allowlist', 'none'],
				free: board === 'HostBusy' ? resources(0, 2, 610) : resources(9, 30, 610),
				grantMax: resources(4, 8, 20)
			}
	];
}

/** The units the Users board's two saved views filter on. */
export const BOARD_VIEW_UNITS = Object.freeze({
	computerScience: boardId(900),
	physics: boardId(901)
});

// The default picture the server draws for someone without their own, coloured by their name.
const PICTURE_PALETTES = {
	light: [
		['#EADDF8', '#7A45A8', '#9C72C6'],
		['#F8E2D8', '#A2513F', '#C47E6C'],
		['#DBEAF5', '#3D6E98', '#6A97BE'],
		['#E2F0DA', '#4D7A3A', '#78A266'],
		['#F5E2EB', '#9A3E68', '#BF6E93'],
		['#EFEAD9', '#7A6530', '#A38E58']
	],
	dark: [
		['#3A2A4E', '#C9A8F0', '#8E6BBE'],
		['#4A2E2A', '#F0B7A8', '#B9786A'],
		['#24384A', '#A8CDEB', '#6E98BE'],
		['#2E4030', '#B6DCA8', '#7DA470'],
		['#46283A', '#EBA8C9', '#B56E92'],
		['#3E3A2A', '#E3D3A0', '#AA9A66']
	]
} as const;

function defaultPicture(name: string, dark: boolean): string {
	const palettes = PICTURE_PALETTES[dark ? 'dark' : 'light'];
	const sum = [...name].reduce((total, character) => total + character.charCodeAt(0), 0);
	const [background, head, body] = palettes[sum % palettes.length]!;
	// Main accepts only the WebP the server renders, so the picture is drawn as one.
	const canvas = document.createElement('canvas');
	canvas.width = 112;
	canvas.height = 112;
	const context = canvas.getContext('2d')!;
	context.fillStyle = background;
	context.fillRect(0, 0, 112, 112);
	context.fillStyle = head;
	context.beginPath();
	context.arc(56, 43.7, 21.3, 0, Math.PI * 2);
	context.fill();
	context.fillStyle = body;
	context.beginPath();
	context.ellipse(56, 105.3, 40.3, 33.6, 0, 0, Math.PI * 2);
	context.fill();

	return canvas.toDataURL('image/jpeg');
}

/** Administration answering every read the boards draw; a change succeeds without doing anything. */
export class BoardAdministration implements AdministrationClient {
	constructor(
		private readonly dark = false,
		/** Which Server status board to draw, by its board name without "AdmSrvStatus". */
		private readonly status = ''
	) { }

	/** BulkRunning: enrolling 1,269 people in Databases (CS204), 512 of them done. */
	private bulk = {
		id: boardId(300),
		operation: 'class.enroll',
		state: 'executing',
		scopeType: 'class',
		scopeId: boardId(301),
		filter: {},
		revision: 4,
		totalRows: 1284,
		succeededRows: 512,
		failedRows: 0,
		skippedRows: 15,
		noOpRows: 0,
		toProcess: 1269,
		processedRows: 512,
		startedAt: BOARD_NOW - 60_000,
		startAt: Date.UTC(2026, 10, 12),
		previewJobId: boardId(302),
		createdAt: BOARD_NOW - 120_000,
		updatedAt: BOARD_NOW,
		expiresAt: BOARD_NOW + 7 * 86_400_000
	};

	/** BulkSeveral: granting Teaching assistant to 254 people, started after the enrolment. */
	private readonly grant = {
		...this.bulk,
		id: boardId(303),
		operation: 'role_binding.create',
		scopeType: 'institution',
		roleId: boardId(704),
		totalRows: 254,
		succeededRows: 80,
		skippedRows: 0,
		toProcess: 254,
		processedRows: 80,
		createdAt: BOARD_NOW - 60_000
	};

	/** How the enrolment ends on the boards that show its end: it reads as running, then ended. */
	private readonly ending: Readonly<Record<string, object>> = {
		BulkDone: { state: 'completed', processedRows: 1269, succeededRows: 1269 },
		BulkDoneFailed: {
			state: 'completed_with_errors',
			processedRows: 1269,
			succeededRows: 1264,
			failedRows: 5,
			summary: {
				willChange: 1269,
				noOp: 0,
				skipped: 15,
				skipReasons: [],
				failed: 5,
				failureReasons: [{ reason: 'class_member.student_affiliation_required', rows: 5 }]
			}
		},
		BulkFailed: { state: 'failed', failureCode: 'administration.unavailable' }
	};

	private readonly bulkListeners = new Set<(response: AdministrationResponse) => void>();

	observe(
		intent: AdministrationIntent,
		listener: (response: AdministrationResponse) => void
	): { dispose(): void } {
		if (intent.kind === 'academicPreview') { this.bulkListeners.add(listener); }
		void this.request(intent).then(listener);

		return { dispose: () => this.bulkListeners.delete(listener) };
	}

	/** Running changes on the Bulk boards; Stop leaves the enrolment stopped after two more rows. */
	private bulkChange(intent: AdministrationIntent): AdministrationResponse | undefined {
		const ending = this.ending[this.status];
		if (this.status !== 'BulkRunning' && this.status !== 'BulkSeveral' && ending === undefined) { return undefined; }
		const several = this.status === 'BulkSeveral';

		switch (intent.kind) {
			case 'academicPreviews': {
				const running = [this.bulk, ...(several ? [this.grant] : [])].filter(
					(item) => item.state === 'executing'
				);

				return data('academicPreviews', { items: running.reverse() });
			}

			case 'academicPreview':
				if (several && intent.id === this.grant.id) { return data('academicPreview', this.grant); }

				return data('academicPreview', ending === undefined ? this.bulk : { ...this.bulk, ...ending });
			case 'class':
				return intent.id === this.bulk.scopeId
					? data('class', { id: intent.id, name: 'cs204', displayName: 'Databases (CS204)' })
					: undefined;
			case 'cancelAcademicPreview':
				this.bulk = { ...this.bulk, state: 'canceled', processedRows: 514, succeededRows: 514 };
				queueMicrotask(() => {
					for (const listener of this.bulkListeners) { listener(data('academicPreview', this.bulk)); }
				});

				return { kind: 'success' };
			default:
				return undefined;
		}
	}

	async request(intent: AdministrationIntent): Promise<AdministrationResponse> {
		const bulk = this.bulkChange(intent);
		if (bulk !== undefined) { return bulk; }

		switch (intent.kind) {
			case 'userPhoto': {
				const person = PEOPLE.find((_, i) => boardId(i + 1) === intent.userId);
				if (person === undefined) { return { kind: 'error', reason: 'notFound' }; }

				return data('userPhoto', {
					dataUrl: defaultPicture(person.name, this.dark),
					etag: `"picture-${intent.userId}"`
				});
			}

			case 'userPhotos':
				return data('userPhotos', {
					items: PEOPLE.flatMap((person, i) => {
						const userId = boardId(i + 1);

						return intent.userIds.includes(userId) ? [{ userId, dataUrl: defaultPicture(person.name, this.dark) }] : [];
					})
				});

			case 'users': {
				const affiliation = intent.affiliation?.[0];

				return data('users', {
					institutionWide: true,
					items: PEOPLE.map(userEntry).slice(0, intent.limit),
					cursor: 'page-2',
					// Everyone, or the board's 1,201 students and 83 staff (some are both).
					total:
						intent.academicUnitId === BOARD_VIEW_UNITS.physics
							? 24
							: intent.academicUnitId === BOARD_VIEW_UNITS.computerScience
								? 37
								: affiliation === 'student'
									? 1201
									: affiliation === 'staff'
										? 113
										: PEOPLE_TOTAL,
					totalAtLeast: false
				});
			}

			case 'user': {
				const index = PEOPLE.findIndex((_, i) => boardId(i + 1) === intent.id);
				const person = PEOPLE[index];
				if (person === undefined) { return { kind: 'error', reason: 'notFound' }; }
				const { summary: _summary, ...user } = userEntry(person, index);

				return data('user', {
					...user,
					locale: 'en-GB',
					timezone: 'Europe/London',
					mfa: { enabled: true, enabledAt: Date.UTC(2025, 8, 2), method: 'authenticator_app' }
				});
			}

			case 'affiliations':
				return data('affiliations', {
					items: [
						{
							id: boardId(1800),
							kind: 'student',
							startAt: Date.UTC(2025, 8, 1)
						},
						{
							id: boardId(1801),
							kind: 'staff',
							startAt: Date.UTC(2024, 8, 1),
							endAt: Date.UTC(2025, 7, 31, 12)
						}
					]
				});
			case 'userMemberships':
				return data('userMemberships', {
					items: [
						{
							id: boardId(1820),
							kind: 'class',
							startAt: Date.UTC(2025, 8, 1),
							className: 'BSc Computing, Year 2',
							programmeName: 'BSc Computing',
							levelName: 'Year 2',
							periodName: '2025–26'
						}
					]
				});
			case 'roleBindings':
				return data('roleBindings', {
					items: [
						{
							id: boardId(1810),
							roleId: boardId(703),
							userId: intent.userId ?? boardId(2),
							scopeType: 'class',
							scopeId: boardId(1402),
							startAt: Date.UTC(2026, 8, 22)
						}
					]
				});
			case 'userSessions':
				return data('userSessions', {
					items: [
						{
							id: boardId(1830),
							client: 'desktop',
							method: 'external',
							strength: 'mfa',
							platform: 'macos',
							createdAt: Date.UTC(2026, 10, 9, 9, 12),
							lastActivityAt: Date.UTC(2026, 10, 9, 9, 12),
							expiresAt: BOARD_NOW + DAY
						},
						{
							id: boardId(1831),
							client: 'web',
							method: 'external',
							strength: 'mfa',
							createdAt: Date.UTC(2026, 10, 8, 18, 20),
							lastActivityAt: BOARD_NOW - 2 * HOUR,
							expiresAt: BOARD_NOW + DAY
						}
					]
				});
			case 'invitations':
				return data('invitations', {
					items: INVITATIONS.map(invitation).slice(0, intent.limit),
					cursor: 'page-2',
					total: 18,
					totalAtLeast: false
				});

			case 'plugins':
				return data('plugins', {
					items: [
						{
							id: 'export.zip',
							name: 'Zip export',
							enabled: true,
							enabledByDefault: true,
							required: true,
							revision: 0,
							settings: {},
							state: 'active'
						}
					],
					total: 1,
					totalAtLeast: false
				});

			case 'settingsSchema':
				return data('settingsSchema', BOARD_SETTINGS_SCHEMA);

			case 'settings':
				return data('settings', {
					categories: Object.entries(BOARD_SETTINGS_VALUES).map(([category, value]) => ({
						category,
						revision: BOARD_SETTINGS_REVISIONS[category] ?? 1,
						value: JSON.stringify(value),
						updatedAt: BOARD_NOW - 20 * 24 * HOUR
					}))
				});

			case 'settingsStatus':
				return this.status === 'Error'
					? { kind: 'error', reason: 'unavailable' }
					: this.status === 'Loading'
						? new Promise(() => undefined)
						: data('settingsStatus', boardSettingsStatus(this.status));

			case 'systemVersion':
				return data('systemVersion', { version: 'Proctor 1.6.2', commit: '3f1c9a2e8b7d', builtAt: '2026-08-20T09:12:00Z' });

			case 'systemActivity':
				return data('systemActivity', this.status === 'Setup'
					? { openSittings: 0, activeAttempts: 0, liveEnvironments: 0 }
					: { openSittings: 3, activeAttempts: 214, liveEnvironments: 9 });

			case 'executionHosts':
				return data('executionHosts', { items: boardExecutionHosts(this.status) });

			// The server's lists, as the Parts boards draw them; ListsEmpty and ListsFailed for their states.
			case 'systemLocales':
				if (this.status === 'ListsFailed') { return { kind: 'error', reason: 'unavailable' }; }

				return data('systemLocales', {
					items: this.status === 'ListsEmpty' ? [] : ['de', 'en-GB', 'en-US', 'es', 'fr-CA', 'fr-FR', 'it', 'nl']
				});

			case 'systemTimezones':
				if (this.status === 'ListsFailed') { return { kind: 'error', reason: 'unavailable' }; }

				return data('systemTimezones', {
					items: this.status === 'ListsEmpty'
						? []
						: ['Africa/Accra', 'Africa/Lagos', 'America/New_York', 'Asia/Kolkata', 'Europe/Berlin', 'Europe/Lisbon', 'Europe/London', 'Europe/Paris']
				});

			case 'assistantProviders':
				return data('assistantProviders', {
					items: this.status === 'ListsEmpty'
						? []
						: [
							{ name: 'anthropic', displayName: 'Anthropic', kind: 'anthropic' },
							{ name: 'northbridge-local', displayName: 'Northbridge models', kind: 'openai_compatible' }
						]
				});

			case 'assistantModels':
				if (this.status === 'ListsFailed') { return { kind: 'error', reason: 'unavailable' }; }

				return data('assistantModels', {
					items: this.status === 'ListsEmpty'
						? []
						: [
							{ id: 'claude-opus-5-5', displayName: 'Claude Opus 5.5' },
							{ id: 'claude-sonnet-5-5', displayName: 'Claude Sonnet 5.5' },
							{ id: 'claude-haiku-5-5', displayName: 'Claude Haiku 5.5' },
							{ id: 'claude-fable-5-2', displayName: 'Claude Fable 5.2' }
						]
				});

			case 'forgetSettingsNode':
				return this.status === 'RemoveOnline' ? { kind: 'error', reason: 'nodeOnline' } : { kind: 'success' };

			case 'cancelPendingSettings':
				return { kind: 'success' };

			case 'settingsHistory': {
				const current = BOARD_SETTINGS_REVISIONS[intent.category] ?? 1;
				// Grace Adeyemi and Kwame Boateng saved them, as the boards say.
				const items =
					intent.category === 'Mail'
						? [
							{ revision: 14, createdAt: BOARD_NOW - 38 * 24 * HOUR, authorKind: 'user', authorId: boardId(5), changedPaths: ['Mail.SMTP.Address', 'Mail.SMTP.Password'] },
							{ revision: 13, createdAt: BOARD_NOW - 52 * 24 * HOUR, authorKind: 'user', authorId: boardId(3), changedPaths: ['Mail.FromName', 'Mail.SupportAddress'] },
							{ revision: 12, createdAt: BOARD_NOW - 69 * 24 * HOUR, authorKind: 'operator', changedPaths: ['Mail.SecretSealing.EncryptionKey', 'Mail.SecretSealing.DecryptionKeys'] }
						]
						: [{ revision: current, createdAt: BOARD_NOW - 20 * 24 * HOUR, authorKind: 'user', authorId: boardId(3), changedPaths: [] }];

				return data('settingsHistory', { items });
			}

			// As the Review boards: Code execution reaches exams, the Application server could lock
			// people out after a restart, and the rest applies at once.
			case 'previewSettings': {
				const exams = intent.category === 'Execution' || intent.category === 'Server';

				return data('settingsPreview', {
					changes:
						intent.category === 'Server'
							? [
								{
									path: 'Server.PublicURL',
									apply: 'restart',
									affectsExams: true,
									lockoutRisk: true,
									reauthenticate: true,
									notifyAdministrators: true
								}
							]
							: [],
					errors: [],
					affectsExams: exams,
					lockoutRisk: intent.category === 'Server',
					reauthenticate: true,
					...(exams ? { activity: { openSittings: 3, activeAttempts: 142, liveEnvironments: 38 } } : {})
				});
			}

			case 'testSettings':
				return data('settingsTest', {
					testedOn: 'app-1',
					checks: [{ code: 'validation', passed: true, message: 'The settings are valid.' }]
				});

			case 'mailKeys':
				return data('mailKeys', {
					primaryKeyId: '8d41a7c3e5f20b6d9a18c4e7f03bc02f',
					keys: [
						{ keyId: '8d41a7c3e5f20b6d9a18c4e7f03bc02f', references: 3410 },
						{ keyId: '51aa0c9e7b3d42f6a8e15d2c94a7e9b0', references: 12 }
					]
				});

			case 'mfaKeys':
				return data('mfaKeys', {
					primaryKeyId: '4be1f09a3c7d52e8b6a41d0e9c5f77a0',
					keys: [
						{ keyId: '4be1f09a3c7d52e8b6a41d0e9c5f77a0', configured: true, credentials: 0 },
						{ keyId: '0f9c2d8e6a1b47c3f5e90a7d1b843e21', configured: true, credentials: 1184 }
					]
				});

			case 'jobs':
				{
					const person = (name: string) => ({
						createdById: boardId(PEOPLE.findIndex((entry) => entry.name === name) + 1),
						createdByName: name
					});
					const at = (hour: number, minute: number) => Date.UTC(2026, 10, 9, hour, minute);
					const items = [
						job(1, 'retention.purge', at(9, 12)),
						{
							...job(2, 'mfa.rekey', at(8, 55)),
							...person('Grace Adeyemi'),
							status: 'running',
							attempts: 1,
							progress: { stage: 'rekey', current: 480, total: 1184 }
						},
						{
							...job(3, 'student_progression.preview', at(8, 30)),
							...person('Kwame Boateng'),
							status: 'cancel_requested',
							attempts: 1
						},
						{
							...job(4, 'onboarding_import.parse', at(8, 2)),
							...person('Ama Mensah'),
							status: 'queued',
							attempts: 0
						},
						{
							...job(5, 'mail.deliver', at(8, 1)),
							status: 'queued',
							attempts: 2,
							maximumAttempts: 5,
							availableAt: at(12, 16)
						}
					].filter((item) => intent.status === undefined || intent.status.includes(item.status as never));

					return data('jobs', { items, total: items.length, totalAtLeast: false });
				}

			case 'mailDeliveries': {
				const delivery = (
					index: number,
					recipient: string,
					template: string,
					updatedAt: number,
					invitation: boolean
				) => ({
					id: boardId(300 + index),
					state: 'failed' as const,
					recipient,
					...(invitation ? {} : { targetUserId: boardId(index + 1) }),
					template,
					attempts: 3,
					createdAt: updatedAt - HOUR,
					updatedAt,
					deadline: BOARD_NOW + DAY,
					failedAt: updatedAt,
					failureCode: 'mail.delivery.failed'
				});

				return data('mailDeliveries', {
					items: [
						delivery(0, 'r***@northbridge-alumni.example', 'access.student_class_invitation', Date.UTC(2026, 10, 9, 9, 20), true),
						delivery(1, 'j***@northbridge-alumni.example', 'access.student_class_invitation', Date.UTC(2026, 10, 9, 9, 20), true),
						delivery(2, 'p***@northbridge.example', 'exam.sitting_scheduled', Date.UTC(2026, 10, 9, 9, 19), false),
						delivery(3, 'a***@northbridge.example', 'identity.account_disabled', Date.UTC(2026, 10, 8, 17, 2), false)
					],
					total: 4,
					totalAtLeast: false
				});
			}

			case 'mailMetrics':
				return data('mailMetrics', {
					health: 'mail.healthy',
					queues: [
						{ state: 'queued', count: 3, oldestAgeMs: 12_000, health: 'mail.healthy', truncated: false },
						{ state: 'sending', count: 1, oldestAgeMs: 2_000, health: 'mail.healthy', truncated: false }
					],
					deliveries: [
						{ state: 'accepted', count: 17940, outcome: '' },
						{ state: 'failed', count: 31, outcome: 'mail.delivery.failed' },
						{ state: 'suppressed', count: 12, outcome: 'mail.delivery.suppressed_disabled' }
					]
				});

			case 'retentionPolicy':
				return data('retentionPolicy', {
					revision: 9,
					auditDays: 2555,
					browserActivityDays: 90,
					deletionGraceDays: 14,
					exportDays: 7,
					integrityDays: 365,
					securityOperationalDays: 365,
					submissionDays: 2190,
					candidateNotices: true,
					automaticDeletion: false,
					updatedAt: Date.UTC(2026, 10, 2, 10)
				});
			case 'createRetentionPreview':
				return { kind: 'created', id: boardId(1500) };

			case 'retentionPreview': {
				const counts = (eligible: number, awaitingDeadline: number, held: number, total: number) => ({
					total,
					eligible,
					held,
					awaitingDeadline,
					unconfigured: 0
				});

				return data('retentionPreview', {
					id: boardId(1500),
					policyRevision: 9,
					createdAt: Date.UTC(2026, 10, 9, 10, 24),
					expiresAt: Date.UTC(2026, 10, 9, 10, 54),
					work: counts(2146, 18_698, 71, 23_641),
					integrity: counts(212, 10_838, 71, 11_531),
					browserActivity: counts(4880, 14_770, 71, 22_447),
					securityOperational: counts(4880, 14_770, 71, 22_447),
					audit: counts(0, 1_824_402, 0, 1_824_814),
					receipts: counts(0, 9712, 0, 9715)
				});
			}

			case 'retentionRecords':
				return data('retentionRecords', {
					// Records of 38 exams, all due since 2 Nov.
					items: Array.from({ length: 38 }, (_, index) => ({
						submissionId: boardId(1000 + index),
						examId: boardId(1100 + index),
						sittingId: boardId(1200 + index),
						category: 'work',
						blocker: '',
						held: false,
						eligibleAt: Date.UTC(2026, 10, 2, 0)
					})).slice(0, intent.limit),
					asOf: BOARD_NOW,
					policyRevision: 4
				});
			case 'accessPolicy':
				return data('accessPolicy', {
					revision: 14,
					localLogin: true,
					publicRegistration: false,
					invitationAdmission: true,
					invitationLocalCredential: false,
					desktopAuthorization: true,
					durableMail: true,
					roleHolderMfaRequired: false,
					roleHolderMfaEnforced: true,
					sessionIdleDefault: 720,
					sessionIdleMaximum: 1440,
					sessionAbsoluteMinutes: 20160,
					sessionAbsoluteDefault: 43200,
					sessionAbsoluteMaximum: 43200,
					providers: [
						{ id: 'microsoft', displayName: 'Microsoft', type: 'oidc' },
						{ id: 'campus-cas', displayName: 'Campus sign-in', type: 'cas' }
					],
					providerAdmissions: [{ providerId: 'microsoft', mode: 'auto_provision' }],
					history: [
						{
							fromRevision: 12,
							toRevision: 13,
							changedAt: Date.UTC(2026, 8, 4, 10, 2),
							actorId: boardId(PEOPLE.findIndex((person) => person.name === 'Grace Adeyemi') + 1),
							changedFields: ['session_idle_minutes']
						},
						{
							fromRevision: 13,
							toRevision: 14,
							changedAt: Date.UTC(2026, 9, 27, 11, 15),
							actorId: 'p'.repeat(26),
							changedFields: ['local_login_enabled', 'invitation_local_credential_enabled']
						}
					],
					updatedAt: Date.UTC(2026, 9, 27, 11, 15)
				});
			case 'preflightAccessPolicy':
				return data('accessPolicyPreflight', {
					blockers:
						intent.localLogin ||
							intent.providerAdmissions.some((admission) => admission.mode !== 'linked_only')
							? []
							: [{ code: 'last_system_administrator_path' }],
					roleHoldersWithoutMfa: 14,
					singleFactorSessions: 41
				});
			case 'desktopCompatibility':
				return data('desktopCompatibility', {
					revision: 6,
					availability: 'ready',
					minimumRelease: '1.6.0',
					message: '',
					revokedBuilds: [
						{
							buildId: '1.5.1-win32-x64',
							reason: 'Screen recording could be paused from the tray.',
							release: '1.5.1',
							platform: 'win32',
							architecture: 'x64',
							revokedAt: Date.UTC(2026, 9, 16, 10)
						},
						{
							buildId: '2026.11.03-dev',
							reason: 'Internal test build seen on a student laptop.',
							revokedAt: Date.UTC(2026, 10, 4, 15)
						}
					],
					updatedAt: Date.UTC(2026, 9, 16, 10)
				});

			case 'assistantProfiles': {
				const budgets = {
					turns: 200,
					toolCalls: 400,
					commands: 100,
					commandSeconds: 1800,
					commandTimeoutSeconds: 60,
					inputTokens: 2_000_000,
					outputTokens: 400_000
				};
				const profiles = [
					['Tutor and reviewer', 'tutor-reviewer', 'anthropic', 'claude-sonnet-5-5', 'reviewer', 'zero_retention', undefined],
					['Pair for capstones', 'capstone-pair', 'anthropic', 'claude-opus-5-5', 'pair', 'zero_retention', undefined],
					['Campus model', 'campus-agent', 'campus-vllm', 'qwen-coder-32b', 'agent', 'self_hosted', undefined],
					['Tutor (spring)', 'tutor-spring', 'anthropic', 'claude-sonnet-5', 'tutor', 'zero_retention', Date.UTC(2026, 8, 1)]
				] as const;

				return data('assistantProfiles', {
					items: profiles
						.map(([displayName, name, provider, model, maxLevel, dataHandling, retiredAt], i) => ({
							id: boardId(1300 + i),
							name,
							displayName,
							provider,
							model,
							maxLevel,
							dataHandling,
							pseudonymize: true,
							budgets,
							createdAt: Date.UTC(2026, 7, 20 + i),
							...(retiredAt === undefined ? {} : { retiredAt }),
							revision: 1
						}))
						.filter((profile) => intent.includeRetired === true || profile.retiredAt === undefined)
				});
			}

			case 'environmentProfiles': {
				const GiB = 1024 ** 3;
				const environments = [
					['python-313', 'python-3.13', 1000, 2, 5, 'none', 3, 15, Date.UTC(2026, 8, 1), undefined],
					['node22-postgres', 'node-22', 2000, 4, 10, 'allowlist', 4, 30, Date.UTC(2026, 8, 12), undefined],
					['java21-maven', 'temurin-21', 2000, 4, 10, 'allowlist', 3, 30, Date.UTC(2026, 8, 12), undefined],
					['go-125', 'go-1.25', 1000, 2, 5, 'none', 2, 15, Date.UTC(2026, 9, 2), undefined],
					['python-311', 'python-3.11', 1000, 2, 5, 'none', 3, 15, Date.UTC(2026, 0, 4), Date.UTC(2026, 8, 1)]
				] as const;

				return data('environmentProfiles', {
					items: environments
						.map(([name, image, cpuMillis, memory, disk, network, maxTerminals, idle, createdAt, retiredAt], i) => ({
							id: boardId(1400 + i),
							name,
							image,
							cpuMillis,
							memoryBytes: memory * GiB,
							diskBytes: disk * GiB,
							idleWindowSeconds: idle * 60,
							maxTerminals,
							network,
							createdAt,
							...(retiredAt === undefined ? {} : { retiredAt })
						}))
						.filter((environment) => intent.includeRetired === true || environment.retiredAt === undefined)
				});
			}

			case 'assistantUsage':
				return data('assistantUsage', {
					attempts: 412,
					turns: 9840,
					toolCalls: 15_220,
					commands: 3110,
					commandMilliseconds: 5_400_000,
					inputTokens: 182_000_000,
					outputTokens: 21_500_000
				});

			case 'desktopReleases': {
				const builds = [
					['1.6.2', 'darwin', 'arm64', Date.UTC(2026, 10, 18), true],
					['1.6.2', 'darwin', 'x64', Date.UTC(2026, 10, 18), true],
					['1.6.2', 'win32', 'x64', Date.UTC(2026, 10, 18), true],
					['1.6.2', 'linux', 'x64', Date.UTC(2026, 10, 18), true],
					['1.6.1', 'win32', 'x64', Date.UTC(2026, 10, 2), false],
					['1.5.1', 'win32', 'x64', Date.UTC(2026, 9, 14), false]
				] as const;

				const wanted = intent.q?.toLowerCase();

				return data('desktopReleases', {
					items: (this.status === 'ListsEmpty' ? [] : builds)
						.map(([release, platform, architecture, releasedAt, newest]) => ({
							buildId: `${release}-${platform}-${architecture}`,
							release,
							platform,
							architecture,
							newest,
							blocked: release === '1.5.1',
							releasedAt
						}))
						.filter(
							(build) =>
								wanted === undefined ||
								build.release.startsWith(wanted) ||
								build.buildId.toLowerCase().includes(wanted) ||
								build.platform === wanted
						)
				});
			}

			case 'retentionControl':
				return data('retentionControl', {
					revision: 3,
					state: 'disabled',
					updatedAt: Date.UTC(2026, 10, 2, 10)
				});

			case 'onboardingImports': {
				const states = intent.state;

				return data('onboardingImports', {
					items: IMPORTS.map(onboardingImport).filter(
						(item) => states === undefined || states.includes(item.state as never)
					)
				});
			}

			case 'onboardingImport': {
				const index = IMPORTS.findIndex((_, i) => boardId(400 + i) === intent.id);
				const entry = IMPORTS[index];
				if (entry === undefined) { return { kind: 'error', reason: 'notFound' }; }
				const summary = onboardingImport(entry, index);
				const ready = summary.state === 'preview_ready';

				return data('onboardingImport', {
					...summary,
					...(ready
						? {
							validRows: 405,
							invalidRows: 6,
							skippedRows: 1,
							previewDigest: 'a'.repeat(64)
						}
						: {}),
					rows: ready
						? [
							[
								18,
								'j.okoro@northbridge.example',
								'invalid',
								'invitation.conflict'
							],
							[47, 'b.harris@northbridge', 'invalid', 'invitation.invalid'],
							[
								63,
								'l.fischer@northbridge.example',
								'invalid',
								'resource.not_found'
							],
							[102, 'o.saleh@northbridge.example', 'no_op', undefined]
						].map(([row, reference, status, code]) => ({
							row,
							reference,
							operation: 'create',
							status,
							...(code === undefined ? {} : { code })
						}))
						: summary.failedRows > 0
							? [
								[211, 'o.hughes@northbridge.example'],
								[388, 'n.petrova@northbridge.example']
							].map(([row, reference]) => ({
								row,
								reference,
								operation: 'create',
								status: 'failed',
								code: 'invitation.class_period_conflict'
							}))
							: [],
					moreRows: false
				});
			}

			case 'audits':
				return data('audits', {
					items: [
						audit(1, 'Grace Adeyemi gave Priya Raman the role Exam author at Computer Science', Date.UTC(2026, 10, 9, 8, 40)),
						audit(2, 'Sign-in to Lucas Moreau (failed)', Date.UTC(2026, 10, 9, 8, 12), 'Wrong password', 'web', true),
						audit(3, 'Priya Raman published a revision of Databases midterm', Date.UTC(2026, 10, 8, 17, 2), undefined, 'desktop'),
						audit(4, 'Ahmed Farouk rescheduled or canceled Algorithms final', Date.UTC(2026, 10, 8, 14, 20), 'Moved to the spring term', 'desktop'),
						audit(5, 'Kwame Boateng managed an onboarding batch at Linear Algebra (MA101)', Date.UTC(2026, 10, 5, 10, 5)),
						audit(6, 'Kwame Boateng reset two-step verification for Hannah Lee', Date.UTC(2026, 10, 5, 9, 41), 'Lost the phone with the authenticator app'),
						audit(7, 'Tomás Ortega released review results for Linear Algebra quiz 2', Date.UTC(2026, 10, 4, 16, 30)),
						audit(8, 'Priya Raman resent or revoked an invitation at Databases (CS204)', Date.UTC(2026, 10, 4, 12, 10))
					]
				});
			case 'counts':
				return data('counts', {
					pendingInvitations: { count: 18, atLeast: false },
					failedJobs: { count: 1, atLeast: false },
					failedMailDeliveries: { count: 0, atLeast: false },
					openImports: { count: 1, atLeast: false }
				});
			case 'institution':
				return data('institution', {
					id: boardId(900),
					name: 'northbridge',
					displayName: 'Northbridge University',
					description: 'Est. 1891 · Manchester',
					examCapacity: {
						resourceMaximumCount: 10,
						resourceMaximumBytes: 10 * 1024 * 1024,
						workspaceMaximumEntries: 500,
						workspaceMaximumFileBytes: 10 * 1024 * 1024,
						workspaceMaximumTotalBytes: 50 * 1024 * 1024
					}
				});
			case 'academicUnits':

			case 'unitChildren': {
				const parentIndex =
					intent.kind === 'unitChildren'
						? UNITS.findIndex((_, index) => unitId(index) === intent.unitId)
						: undefined;

				return data(intent.kind, {
					items: UNITS.flatMap(([name, parent, kind, members, students, staff], index) =>
						parent === parentIndex
							? [
								{
									...structured(unitId(index), name),
									...(parent === undefined
										? {}
										: { parentId: unitId(parent) }),
									kind,
									people: {
										members,
										membersAtLeast: false,
										students,
										studentsAtLeast: false,
										teachers: 0,
										teachersAtLeast: false,
										staff,
										staffAtLeast: false
									},
									// Computer Science names its two administrators, as the board.
									...(index === 3
										? {
											administrators: {
												first: [
													{ id: boardId(1650), displayName: 'Priya Raman' },
													{ id: boardId(1651), displayName: 'Ahmed Farouk' }
												],
												more: 0
											}
										}
										: {})
								}
							]
							: []
					)
				});
			}

			case 'unitProgrammes':
				return data('unitProgrammes', {
					items:
						intent.unitId === unitId(3)
							? PROGRAMMES.map(([name, description, years, classes, students], index) => ({
								...structured(boardId(1200 + index), name, description),
								unitId: unitId(3),
								levelCount: years,
								levelCountAtLeast: false,
								classCount: classes,
								classCountAtLeast: false,
								studentCount: students,
								studentCountAtLeast: false
							}))
							: [],
					total: intent.unitId === unitId(3) ? PROGRAMMES.length : 0,
					totalAtLeast: false
				});
			case 'programmeLevels':
				return data('programmeLevels', {
					items: LEVELS.flatMap(([name, programme], index) =>
						boardId(1200 + programme) === intent.programmeId
							? [
								{
									...structured(boardId(1300 + index), name),
									programmeId: intent.programmeId
								}
							]
							: []
					)
				});
			case 'unitClasses':
				// The New progression boards: classes in three units over two periods.
				if (this.status === 'ListsFailed') { return { kind: 'error', reason: 'unavailable' }; }
				if (this.status === 'ListsEmpty') { return data('unitClasses', { items: [] }); }

				if (this.status === 'Classes') {
					const unitIndex = UNITS.findIndex((_, index) => unitId(index) === intent.unitId);

					return data('unitClasses', {
						items: PROGRESSION_CLASSES.filter(([, unit]) => unit === unitIndex).map(
							([name, , later, students], index) => ({
								...structured(boardId(1700 + unitIndex * 10 + index), name),
								levelId: boardId(1300),
								academicPeriodId: later ? PERIOD : boardId(1105),
								studentCount: students
							})
						)
					});
				}

				return data('unitClasses', {
					items:
						intent.unitId === unitId(3)
							? CLASSES.map(([name, level, students], index) => ({
								...structured(boardId(1400 + index), name),
								levelId: boardId(1300 + level),
								academicPeriodId: PERIOD,
								studentCount: students
							}))
							: [],
					...(intent.unitId === unitId(3)
						? { cursor: 'page-2', total: 14, totalAtLeast: false }
						: {})
				});
			case 'unitMembers':
				return data('unitMembers', {
					items: MEMBERS.map(([name, email, roles, since], index) => ({
						id: boardId(1500 + index),
						userId: boardId(1600 + index),
						unitId: intent.unitId,
						startAt: since,
						user: { displayName: name, email: `${email}@northbridge.example` },
						rolesHere: roles.map((role, roleIndex) => ({
							roleId: boardId(700 + roleIndex),
							displayName: role
						}))
					})),
					cursor: 'page-2',
					total: 36,
					totalAtLeast: false
				});

			case 'studentProgressions': {
				// Autumn 2025, Autumn 2026 and Spring 2027, as the periods case names them.
				const [lastAutumn, autumn, spring] = [boardId(1105), PERIOD, boardId(1101)];

				return data('studentProgressions', {
					items: (
						[
							['Programming 1', 'Programming 2', autumn, spring, Date.UTC(2027, 0, 11), 131, 'preview_ready', 0],
							['Calculus 1', 'Calculus 2', autumn, spring, Date.UTC(2027, 0, 11), 88, 'parsing', 0],
							['Databases', 'Distributed Systems', lastAutumn, autumn, Date.UTC(2026, 8, 1), 124, 'completed', 0],
							['Modern History 1', 'Modern History 2', lastAutumn, autumn, Date.UTC(2026, 8, 1), 57, 'canceled', 0],
							['Physics 1', 'Physics 2', lastAutumn, autumn, Date.UTC(2026, 8, 1), 64, 'completed_with_errors', 2],
							['Statistics 1', 'Statistics 2', lastAutumn, autumn, Date.UTC(2026, 8, 1), 0, 'failed', 0]
						] as const
					).map(
						([source, destination, from, to, effectiveAt, students, state, failed], index) => ({
							...onboardingImport(IMPORTS[0]!, index),
							id: boardId(1700 + index),
							mode: 'student_progression',
							fileName: undefined,
							state,
							totalRows: students,
							invalidRows: 0,
							failedRows: failed,
							sourceClassName: source,
							destinationClassName: destination,
							sourcePeriodId: from,
							destinationPeriodId: to,
							effectiveAt
						})
					)
				});
			}

			case 'academicPeriods':
				return data('academicPeriods', {
					items: (
						[
							['Autumn 2026', -1, Date.UTC(2026, 8, 15), Date.UTC(2026, 11, 12), 212],
							['Spring 2027', -1, Date.UTC(2027, 0, 11), Date.UTC(2027, 3, 2), 198],
							['Summer 2027', -1, Date.UTC(2027, 3, 26), Date.UTC(2027, 5, 18), 0],
							[
								'MSc Data Science 2026–27',
								3,
								Date.UTC(2026, 8, 21),
								Date.UTC(2027, 8, 10),
								3
							],
							['Resit period 2027', 2, Date.UTC(2027, 7, 16), Date.UTC(2027, 7, 27), 0],
							// Last year's autumn, which the older progressions move from.
							['Autumn 2025', -1, Date.UTC(2025, 8, 15), Date.UTC(2025, 11, 12), 204]
						] as const
					)
						.map((period, index) => [period, index] as const)
						// A year chosen on the Periods page keeps only the periods inside it.
						.filter(
							([[, , startAt, endAt]]) =>
								(intent.overlapsFrom === undefined || endAt > intent.overlapsFrom) &&
								(intent.overlapsUntil === undefined || startAt < intent.overlapsUntil)
						)
						.map(([[name, owner, startAt, endAt, classes], index]) => ({
							...structured(index === 0 ? PERIOD : boardId(1100 + index), name),
							ownerType: owner < 0 ? 'institution' : 'academic_unit',
							ownerId: owner < 0 ? boardId(900) : unitId(owner),
							startAt,
							endAt,
							classCount: classes,
							classCountAtLeast: false
						}))
				});

			case 'permissions':
				// The server's catalogue as the Roles board names it, in its area order.
				return data('permissions', {
					permissions: BOARD_PERMISSIONS.map(([area, name, title, description]) => ({
						name,
						title,
						description,
						area: area as never,
						// An override is the administrator path, granted only at the institution.
						scopeTypes: name.endsWith('.override')
							? ['institution']
							: ['institution', 'academic_unit', 'class'],
						...(name.endsWith('.override')
							? { overrideOf: name.slice(0, -'.override'.length) }
							: {})
					})),
					areas: BOARD_PERMISSION_AREAS.map(([area, title]) => ({
						area: area as never,
						title
					}))
				});

			case 'roles': {
				// The Roles board's five: System Administrator is the one built in.
				const role = (
					index: number,
					displayName: string,
					name: string,
					description: string,
					users: number,
					[bindings, scopes]: readonly [number, number],
					permissions: readonly string[]
				) => ({
					id: boardId(700 + index),
					name,
					displayName,
					description,
					builtIn: index === 0,
					permissions,
					grantableScopeTypes:
						index === 0 ? ['institution'] : ['institution', 'academic_unit', 'class'],
					updatedAt: Date.UTC(2026, 9, 3, 11),
					...(index === 0
						? {}
						: { updatedBy: { id: boardId(1650), displayName: 'Priya Raman' } }),
					holders: {
						bindings,
						bindingsIsLowerBound: false,
						users,
						usersIsLowerBound: false,
						scopes,
						scopesIsLowerBound: false
					}
				});

				return data('roles', {
					items: [
						role(
							0,
							'System Administrator',
							'system_admin',
							'Protected administrator role for this Proctor installation.',
							3,
							[3, 1],
							BOARD_PERMISSIONS.map(([, name]) => name)
						),
						role(
							1,
							'Exam author',
							'exam_author',
							'Writes and publishes exams for the units they’re granted in.',
							41,
							[44, 7],
							[
								'exam.create',
								'exam.view',
								'exam.manage',
								'exam.publish',
								'exam.sitting.create',
								'exam.sitting.view',
								'exam.sitting.manage'
							]
						),
						role(
							2,
							'Head of department',
							'head_of_department',
							'Runs a unit’s classes, people and records.',
							9,
							[9, 9],
							['academic_unit.view', 'academic_unit.members.view', 'class.view']
						),
						role(
							3,
							'Records officer',
							'records_officer',
							'Completes, holds and exports exam records.',
							3,
							[3, 1],
							['exam.records.complete', 'exam.records.export', 'exam.records.hold']
						),
						role(
							4,
							'Teaching assistant',
							'teaching_assistant',
							'Helps a teacher supervise sittings and review submissions, without publishing anything.',
							23,
							[31, 6],
							[
								'exam.view',
								'exam.sitting.view',
								'exam.sitting.manage',
								'exam.attempt.browser_activity.view',
								'submission.view',
								'submission.review',
								'class.view',
								'class.members.view'
							]
						)
					]
				});
			}

			default:
				return { kind: 'error', reason: 'unavailable' };
		}
	}
}

export { HOUR };
