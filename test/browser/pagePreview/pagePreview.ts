/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { AccountClient } from '../../../src/shared/account/accountProtocol.ts';
import type { ExamActivityClient } from '../../../src/shared/examActivity/examActivityProtocol.ts';
import type { ProductArea } from '../../../src/shared/identity/authenticatedIdentity.ts';
import type { UserSettingsProjection } from '../../../src/shared/settings/settingsRendererProtocol.ts';
import { BoardAccount } from './boardAccount.ts';
import { BoardActivity } from './boardActivity.ts';
import { BoardAdministration, BOARD_NOW, BOARD_VIEW_UNITS } from './boardData.ts';

/*
 * The real AuthenticatedWindow with the design boards' data instead of a server. The shot names
 * the area, the page, the theme (light, dark, hcLight or hcDark) and optionally a board's data, as
 * `administration/users,dark` or `administration/serverStatus,light,Keys`; once the page has its data
 * it marks the document ready for its capture.
 */
const [place = 'administration/users', theme = 'light', board = ''] = (
	new URLSearchParams(location.search).get('shot') ?? ''
).split(',');
const [area = 'administration', target = 'users'] = place.split('/');
// "imports>registry-staff.csv" opens the row with that text from the Imports list.
const [page = 'users', ...rows] = target.split('>');

// The boards are drawn at one moment, so every date and relative time matches them.
const realNow = Date.now;
const offset = BOARD_NOW - realNow();
Date.now = () => realNow() + offset;

const account: AccountClient = new BoardAccount();
const areas: readonly ProductArea[] =
	area === 'activity'
		? ['account', 'settings', 'student_activity']
		: ['account', 'settings', 'student_activity', 'exam_management', 'administration'];
const examActivity: ExamActivityClient = new BoardActivity(areas);
// The Users board's two saved views; ViewsFull keeps the most there can be.
const boardViews = [
	{
		name: 'New in Computer Science',
		filter: { academicUnitId: BOARD_VIEW_UNITS.computerScience, lastActive: 'never' }
	},
	{
		name: 'Teachers in Physics',
		filter: { affiliation: ['teacher'], academicUnitId: BOARD_VIEW_UNITS.physics }
	}
];
const fullViews = [
	...boardViews,
	{ name: 'Never signed in', filter: { lastActive: 'never' } },
	{ name: 'Exam managers', filter: { q: 'exam' } },
	{ name: 'Disabled', filter: { status: 'disabled' } },
	{ name: 'Registry', filter: { affiliation: ['staff'] } },
	{ name: 'History students', filter: { affiliation: ['student'] } },
	{ name: 'Inactive staff', filter: { affiliation: ['staff'], lastActive: 'idle' } }
];
const boardSettings = {
	'administration.lists': { userViews: board === 'ViewsFull' ? fullViews : boardViews }
};
const projection: UserSettingsProjection = {
	source: JSON.stringify(boardSettings, undefined, '\t'),
	revision: 'revision:preview',
	availability: 'available',
	writable: true,
	presentation: {
		windowTheme: theme === 'dark' || theme === 'hcDark' ? 'dark' : 'light',
		// `hcLight` and `hcDark` are the window theme with high contrast turned on.
		highContrast: theme === 'hcLight' || theme === 'hcDark',
		zoomPercent: 100,
		reducedMotion: true,
		appFont: 'ibm-plex-sans'
	}
};

const refuse = async (): Promise<never> => {
	throw new Error('Not part of the preview');
};

(globalThis as unknown as { proctorAuthenticated: unknown }).proctorAuthenticated = {
	async bootstrap() {
		return {
			kind: 'authenticated',
			windowId: 'window:preview',
			institutionOrigin: 'https://northbridge.example',
			principalId: 'p'.repeat(26),
			sessionId: 's'.repeat(26),
			initialDestination: area,
			identity: {
				principalId: 'p'.repeat(26),
				sessionId: 's'.repeat(26),
				institutionOrigin: 'https://northbridge.example',
				institutionName: 'Northbridge University',
				displayName: 'Amara Okafor',
				availableProductAreas: areas,
				noCurrentAffiliation: false,
				noAssignedAccess: false
			}
		};
	},
	signOut: refuse,
	close: refuse,
	windowChrome: {
		async configuration() {
			return {
				platform: 'darwin',
				mode: 'nativeTrafficLights',
				controlsLocation: 'left',
				titlebarHeight: 28,
				fullscreen: false,
				material: 'none'
			};
		},
		setColorScheme: async (scheme: 'light' | 'dark' | 'system') =>
			scheme !== 'system'
				? scheme
				: matchMedia('(prefers-color-scheme: dark)').matches
					? 'dark'
					: 'light',
		onDidChangeMaterial: () => ({ dispose() { } }),
		onDidChangeFullscreen: () => ({ dispose() { } }),
		zoomFactor: () => 1,
		async update() { }
	},
	settings: {
		projection: async () => projection,
		async preview() { },
		async cancelPreview() { },
		async commit() {
			return { kind: 'unavailable' as const };
		},
		onDidChange: () => () => undefined
	},
	settingsNative: {
		clipboard: {
			readText: refuse,
			writeText: refuse,
			readFindText: refuse,
			writeFindText: refuse,
			readImage: refuse,
			readResources: refuse,
			writeResources: refuse,
			hasResources: refuse,
			paste: refuse
		}
	},
	account,
	systemNotifications: {
		isEnabled: async () => true,
		async setEnabled() { }
	},
	log() { },
	administration: new BoardAdministration(theme === 'dark' || theme === 'hcDark', board),
	examActivity
};

await import('../../../src/windows/authenticated/authenticated.main.ts');

const settle = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The control whose own label reads `text`, ignoring a count drawn beside it. */
const byText = (
	selector: string,
	text: string,
	within: HTMLElement = document.body
): HTMLElement | undefined => {
	const walker = document.createTreeWalker(within, NodeFilter.SHOW_TEXT);

	for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
		if (node.textContent?.trim() === text) {
			const control = node.parentElement?.closest<HTMLElement>(selector);
			if (control !== null && control !== undefined) { return control; }
		}
	}

	// A control with no visible words, such as a row's ⋯ menu, by its accessible name.
	return (
		[...document.querySelectorAll<HTMLElement>(selector)].find(
			(element) => element.getAttribute('aria-label') === text
		) ?? undefined
	);
};

/** The sidebar section that holds each area's pages; Account's are in the name's menu. */
const AREA_SECTIONS: Readonly<Record<string, string>> = {
	administration: 'administration',
	activity: 'activity',
	exams: 'management'
};
const PAGE_LABELS: Readonly<Record<string, string>> = {
	overview: 'Overview',
	users: 'Users',
	serverStatus: 'Status',
	invitations: 'Invitations',
	imports: 'Imports',
	institution: 'Institution',
	desktop: 'Proctor Desktop',
	structure: 'Structure',
	periods: 'Academic periods',
	progression: 'Progression',
	roles: 'Roles',
	policy: 'Access policy',
	audits: 'Audits',
	retention: 'Data retention',
	jobs: 'Jobs',
	mail: 'Mail',
	keys: 'Keys',
	serverSettings: 'Settings',
	assistants: 'Assistant',
	environments: 'Code environments',
	integrations: 'Plugins',
	profile: 'Profile',
	security: 'Sign-in and security',
	sessions: 'Sessions and devices',
	tokens: 'Access tokens',
	history: 'Account history',
	settings: 'Settings',
	home: 'Your exams',
	exams: 'All exams',
	results: 'Results'
};
await settle(400);
const section = document.querySelector<HTMLElement>(
	`.prctr-expanded-sidebar__section[data-destination="${AREA_SECTIONS[area] ?? area}"]`
);

if (area === 'account') {
	document.querySelector<HTMLElement>('.prctr-expanded-sidebar__account')?.click();
	await settle(300);
	byText('[role^="menuitem"]', PAGE_LABELS[page] ?? page)?.click();
} else { byText('button, a, [role="treeitem"]', PAGE_LABELS[page] ?? page, section ?? document.body)?.click(); }

await settle(1200);

for (const row of rows) {
	// "~Heading" scrolls the page until that text is at the top, as a person reading on would.
	if (row.startsWith('~')) {
		byText('*', row.slice(1))?.scrollIntoView({ block: 'start' });
		await settle(300);
		continue;
	}

	// "!bell" opens the notification panel, whose bell's name changes with the unread count.
	if (row === '!bell') {
		document.querySelector<HTMLElement>('.prctr-expanded-sidebar__bell')?.click();
		await settle(1200);
		continue;
	}

	// "!collapse" collapses the sidebar to icons, and "!expand" expands it from them.
	if (row === '!collapse' || row === '!expand') {
		document
			.querySelector<HTMLElement>(
				row === '!collapse'
					? '.prctr-expanded-sidebar__icon-button[data-action="collapse"]'
					: '.prctr-collapsed-sidebar__expand'
			)
			?.click();
		await settle(600);
		continue;
	}

	// "!menu" opens the account menu from the sidebar the window shows; "!group:Name" opens an
	// Administration group's menu from the icons.
	if (row === '!menu') {
		[...document.querySelectorAll<HTMLElement>('.prctr-expanded-sidebar__account, .prctr-collapsed-sidebar__account')]
			.find((button) => button.closest('[hidden]') === null)
			?.click();
		await settle(600);
		continue;
	}

	if (row.startsWith('!group:')) {
		[...document.querySelectorAll<HTMLElement>('.prctr-collapsed-sidebar__item')]
			.find((button) => button.getAttribute('aria-label')?.startsWith(row.slice(7)))
			?.click();
		await settle(600);
		continue;
	}

	// "^Name" selects the tab with that name, where the same words also name other controls.
	if (row.startsWith('^')) {
		[...document.querySelectorAll<HTMLElement>('[role="tab"]')]
			.find((tab) => tab.textContent?.trim() === row.slice(1))
			?.click();
		await settle(1200);
		continue;
	}

	// "%Name" opens the filter pill with that name.
	if (row.startsWith('%')) {
		[...document.querySelectorAll<HTMLElement>('.prctr-filter-pill__button')]
			.find((pill) => pill.querySelector('.prctr-filter-pill__label')?.textContent === row.slice(1))
			?.click();
		await settle(800);
		continue;
	}

	// "+text" types into the focused field, as a person finding something would.
	if (row.startsWith('+')) {
		const field = document.activeElement;

		if (field instanceof HTMLInputElement) {
			field.value = row.slice(1);
			field.dispatchEvent(new Event('input', { bubbles: true }));
		}

		await settle(1200);
		continue;
	}

	// "@Name" presses the control whose accessible name starts with Name, such as a setting's switch.
	if (row.startsWith('@')) {
		document.querySelector<HTMLElement>(`[aria-label^="${CSS.escape(row.slice(1))}"]`)?.click();
		await settle(1200);
		continue;
	}

	// A choice in the find list just opened is picked as a pointer picks it, on press.
	const option = byText('.prctr-menu [role="option"]', row);

	if (option !== undefined) {
		option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await settle(1200);
		continue;
	}

	// A choice in the menu just opened comes first, before the same words on the page.
	(
		byText('.prctr-menu [role="menuitemcheckbox"], .prctr-menu [role="menuitem"]', row) ??
		byText('button, a, [role="link"], [role="treeitem"], [role="menuitem"], [role="tab"], [tabindex]', row)
	)?.click();
	await settle(1200);
}

// A popover's field keeps focus, as it does while a person types in it.
if (document.activeElement?.closest('.prctr-menu') === null || document.activeElement?.closest('.prctr-menu') === undefined) {
	(document.activeElement as HTMLElement | null)?.blur();
}

document.documentElement.dataset.previewReady = 'true';
