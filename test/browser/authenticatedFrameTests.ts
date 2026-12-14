/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { bootstrapWorkbench } from '../../src/windows/workbench/bootstrap.js';
import { authenticatedComposition } from '../../src/windows/authenticated/authenticatedManifest.js';
import { commonWorkbenchContributions } from '../../src/windows/workbench/workbench.common.main.js';
import { createDesktopWorkbenchContribution } from '../../src/windows/workbench/workbench.desktop.main.js';
import { authenticatedFrameContribution } from '../../src/windows/authenticated/authenticated.contribution.js';
import { IAuthenticatedNavigationService } from '../../src/shared/authenticatedNavigation/authenticatedNavigation.js';
import { ICommandService } from '../../src/vs/platform/commands/common/commands.js';
import { IStorageService, StorageScope } from '../../src/vs/platform/storage/common/storage.js';
import { isMacintosh } from '../../src/vs/base/common/platform.js';
import { settingsContribution } from '../../src/windows/authenticated/settings/settings.contribution.js';
import type { UserSettingsProjection } from '../../src/shared/settings/settingsRendererProtocol.js';
import { IBrowserThemeService } from '../../src/windows/workbench/theme/themeService.js';
import { memorySystemNotifications } from './accountTestServices.ts';
import { authenticatedWindowServices } from '../../src/windows/authenticated/authenticatedServices.js';
import { INotificationCenterService } from '../../src/shared/notificationCenter/notificationCenter.js';
import type {
	AccountClient,
	AccountIntent,
	AccountNotification,
	AccountResponse
} from '../../src/shared/account/accountProtocol.js';
import { inertContribution, unusedClipboard } from './authenticatedTestServices.js';
import { administrationMessages } from '../../src/windows/authenticated/administration/administrationMessages.js';
import type { MessageDescriptor } from '../../src/shared/localization.js';
import type {
	AdministrationClient,
	AdministrationValue
} from '../../src/shared/administration/administrationProtocol.js';

type Preview = AdministrationValue<'academicPreview'>;

/** A change for 1,269 people that has run 512 rows, as the boards draw it. */
function runningEnrolment(): Preview {
	const at = Date.parse('2026-12-12T09:00:00Z');

	return {
		id: 'p'.repeat(26),
		operation: 'class.enroll',
		state: 'executing',
		scopeType: 'class',
		scopeId: 'c'.repeat(26),
		filter: {},
		revision: 4,
		totalRows: 1284,
		succeededRows: 512,
		failedRows: 0,
		skippedRows: 15,
		noOpRows: 0,
		toProcess: 1269,
		processedRows: 512,
		startedAt: at,
		previewJobId: 'j'.repeat(26),
		createdAt: at,
		updatedAt: at,
		expiresAt: at
	};
}

/** Administration as far as sign-out asks it: which of your changes are still running. */
function runningChangesAdministration(running: () => Preview | undefined): AdministrationClient {
	return {
		async request(intent) {
			const change = running();

			if (intent.kind === 'academicPreviews') {
				return {
					kind: 'data',
					data: { resource: 'academicPreviews', value: { items: change ? [change] : [] } }
				};
			}

			if (intent.kind === 'academicPreview' && change !== undefined) {
				return { kind: 'data', data: { resource: 'academicPreview', value: change } };
			}

			if (intent.kind === 'class') {
				return {
					kind: 'data',
					data: {
						resource: 'class',
						value: { displayName: 'Databases (CS204)' } as AdministrationValue<'class'>
					}
				};
			}

			return { kind: 'error', reason: 'unavailable' };
		}
	};
}

function check(value: unknown, message: string): asserts value {
	if (!value) { throw new Error(`Authenticated frame: ${message}`); }
}

/**
 * A resize reaches the frame only through its resize observer, on the next rendering frame, and
 * a CI runner without a GPU took close to three seconds to draw that frame.
 */
const RESIZE_BUDGET = 10_000;

/** Waits for `predicate`, two seconds unless told otherwise; a timeout adds what `observed` reports. */
async function eventually(
	predicate: () => boolean,
	message: string,
	observed?: () => string,
	budget = 2000
): Promise<void> {
	const deadline = performance.now() + budget;

	while (!predicate()) {
		if (performance.now() > deadline) {
			const detail = observed === undefined ? '' : ` (${observed()})`;
			throw new Error(`Authenticated frame: ${message}${detail}`);
		}

		await new Promise((resolve) => setTimeout(resolve, 10));
	}
}

/** Name the running step in the harness, so a stalled fixture reports where it stopped. */
function step(name: string): void {
	document.body.dataset.currentSuite = `authenticated-frame: ${name}`;
}

function close(actual: number, expected: number, message: string): void {
	check(Math.abs(actual - expected) < 1.5, `${message}: ${actual} != ${expected}`);
}

function key(target: Element, key: string, init: KeyboardEventInit = {}): void {
	target.dispatchEvent(
		new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
	);
}

const LAYOUT_KEYS = ['authenticated.sidebar.visible', 'authenticated.sidebar.closedSections'] as const;

/** The production frame in a resizable window-sized frame, with no server or Settings runtime. */
export async function runAuthenticatedFrameTests(): Promise<void> {
	const frame = document.createElement('iframe');
	frame.style.cssText = 'position:fixed;inset:0;width:1180px;height:760px;border:0';
	document.body.append(frame);
	const child = frame.contentDocument!;

	for (const style of document.head.querySelectorAll('link[rel="stylesheet"], style')) { child.head.append(style.cloneNode(true)); }

	try {
		await exerciseFrame(child, frame);
	} finally {
		frame.remove();
	}
}

/** An inbox page as main sends it; its items are named by the letter their ids repeat. */
function inboxPage(
	items: readonly AccountNotification[],
	unreadCount: number,
	cursor?: string
): AccountResponse {
	return {
		kind: 'data',
		data: {
			section: 'notifications',
			items,
			unreadCount,
			syncCursor: 40,
			...(cursor === undefined ? {} : { cursor })
		}
	};
}

function serverNotification(
	letter: string,
	title: string,
	at: number,
	fields: Partial<AccountNotification> = {}
): AccountNotification {
	return {
		id: letter.repeat(26),
		kind: 'job.failed',
		severity: 'info',
		title,
		body: `${title}, in a sentence.`,
		createdAt: at,
		updatedAt: at,
		read: false,
		resolved: false,
		...fields
	};
}

/**
 * Account for the frame: the server inbox answers from `page` and pushes it again on `publish`;
 * every other read is unavailable. Changes are recorded and succeed.
 */
function inboxAccount() {
	let page = inboxPage([], 0);
	const listeners = new Set<(response: AccountResponse) => void>();
	const changes: AccountIntent[] = [];
	const older: AccountResponse[] = [];
	const client: AccountClient = {
		async request(intent) {
			if (intent.kind === 'readNotifications') { return intent.cursor === undefined ? page : (older.shift() ?? inboxPage([], 0)); }

			if (
				intent.kind === 'markNotificationRead' ||
				intent.kind === 'markNotificationsRead' ||
				intent.kind === 'dismissNotification'
			) {
				changes.push(intent);

				return { kind: 'success' };
			}

			return { kind: 'error', reason: 'unavailable' };
		},
		observe(intent, listener) {
			if (intent.kind !== 'readNotifications') {
				void Promise.resolve().then(() => listener({ kind: 'error', reason: 'unavailable' }));

				return { dispose() { } };
			}

			listeners.add(listener);
			void Promise.resolve().then(() => listener(page));

			return { dispose: () => listeners.delete(listener) };
		}
	};

	return {
		client,
		changes,
		older,
		publish(next: AccountResponse) {
			if (next.kind === 'data') { page = next; }
			for (const listener of listeners) { listener(next); }
		}
	};
}

async function exerciseFrame(document: Document, frame: HTMLIFrameElement): Promise<void> {
	let signOuts = 0;
	let running: Preview | undefined;
	const inbox = inboxAccount();
	const settingsListeners = new Set<(projection: UserSettingsProjection) => void>();
	let resolveSnapshot!: (projection: UserSettingsProjection) => void;
	const projection = (
		presented: Partial<UserSettingsProjection['presentation']>
	): UserSettingsProjection => ({
		source: '{}',
		revision: 'revision:one',
		availability: 'available',
		writable: true,
		presentation: {
			windowTheme: 'system',
			highContrast: false,
			zoomPercent: 100,
			reducedMotion: false,
			appFont: 'ibm-plex-sans',
			...presented
		}
	});
	const settingsClient = {
		projection: () =>
			new Promise<UserSettingsProjection>((resolve) => {
				resolveSnapshot = resolve;
			}),
		async preview() { },
		async cancelPreview() { },
		async commit() {
			return { kind: 'unavailable' as const };
		},
		onDidChange(listener: (projection: UserSettingsProjection) => void) {
			settingsListeners.add(listener);

			return () => settingsListeners.delete(listener);
		}
	};
	step('bootstrap');
	const result = await bootstrapWorkbench(
		document,
		authenticatedComposition,
		[
			...commonWorkbenchContributions,
			createDesktopWorkbenchContribution('authenticated', async () => ({
				kind: 'authenticated',
				windowId: 'window:frame-test',
				institutionOrigin: 'https://institution.example.test',
				principalId: 'y'.repeat(26),
				sessionId: 'b'.repeat(26),
				initialDestination: 'activity',
				identity: {
					principalId: 'y'.repeat(26),
					sessionId: 'b'.repeat(26),
					institutionOrigin: 'https://institution.example.test',
					institutionName: 'Northbridge University',
					displayName: 'Amara Okafor',
					availableProductAreas: [
						'account',
						'settings',
						'student_activity',
						'administration'
					],
					noCurrentAffiliation: false,
					noAssignedAccess: false
				}
			})),
			authenticatedFrameContribution,
			inertContribution('prctr.authenticated.exams', ['prctr.authenticated.navigation']),
			inertContribution('prctr.authenticated.account', ['prctr.authenticated.navigation']),
			// Administration's pages are left out, but sign-out still names its running changes.
			{
				...inertContribution('prctr.authenticated.administration', [
					'prctr.authenticated.navigation'
				]),
				messages: Object.freeze(Object.values(administrationMessages) as MessageDescriptor[])
			},
			settingsContribution
		],
		{
			windowChrome: {
				async configuration() {
					return {
						platform: 'win32',
						mode: 'nativeOverlay',
						controlsLocation: 'right',
						titlebarHeight: 32,
						fullscreen: false,
						material: 'none' as const
					};
				},
				setColorScheme: async (scheme) =>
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
			services: authenticatedWindowServices({
				log() { },
				async signOut() {
					signOuts++;
					throw new Error('sign-out unavailable');
				},
				account: inbox.client,
				administration: runningChangesAdministration(() => running),
				settings: settingsClient,
				clipboard: unusedClipboard,
				systemNotifications: memorySystemNotifications()
			})
		}
	);
	const [navigation, commands, themes, storage] = result.instantiationService.invokeFunction(
		(accessor) =>
			[
				accessor.get(IAuthenticatedNavigationService),
				accessor.get(ICommandService),
				accessor.get(IBrowserThemeService),
				accessor.get(IStorageService)
			] as const
	);
	const stored = (key: string) => storage.get(key, StorageScope.APPLICATION);
	const shell = result.shell;
	const root = shell.element;
	const column = shell.part('navigation');
	const sidebar = shell.part('sidebar');
	const content = shell.part('content');
	const sections = () =>
		[...sidebar.querySelectorAll<HTMLElement>('.prctr-expanded-sidebar__section')].filter(
			(section) => !section.hidden
		);
	const name = sidebar.querySelector<HTMLButtonElement>('.prctr-expanded-sidebar__account')!;
	const entry = (id: string, destination?: string) =>
		[...sidebar.querySelectorAll<HTMLButtonElement>('.prctr-expanded-sidebar__entry')].find(
			(button) =>
				button.dataset.entry === id &&
				button.closest('[hidden]') === null &&
				(destination === undefined ||
					button.closest<HTMLElement>('[data-destination]')?.dataset.destination ===
					destination)
		);
	const sidebarButton = (action: string) =>
		sidebar.querySelector<HTMLButtonElement>(
			`.prctr-expanded-sidebar__icon-button[data-action="${action}"]`
		)!;
	const topButton = (action: string) =>
		content.querySelector<HTMLButtonElement>(
			`.prctr-content-top-bar__button[data-action="${action}"]`
		)!;
	const expand = column.querySelector<HTMLButtonElement>('.prctr-collapsed-sidebar__expand')!;
	// A closed menu fades out before it leaves, so the newest one is the one open.
	const menu = (): HTMLElement | undefined =>
		[...root.querySelectorAll<HTMLElement>('.prctr-menu')].at(-1);
	const menuItem = (label: string): HTMLElement | undefined =>
		[...(menu()?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].find((item) =>
			item.textContent?.includes(label)
		);

	// A menu entry runs once the menu has closed, on the next turn.
	const pick = async (label: string): Promise<void> => {
		menuItem(label)!.click();
		await new Promise((resolve) => setTimeout(resolve, 0));
	};

	const nav = (): IAuthenticatedNavigationService => navigation;
	const presentation = (): string | undefined => root.dataset.sidebarPresentation;
	// A timer backs up the frame callback, which an unfocused window may not deliver promptly.
	const frameLayout = () =>
		new Promise<void>((resolve) => {
			requestAnimationFrame(() => resolve());
			setTimeout(resolve, 50);
		});

	try {
		check(!root.querySelector('[data-part="status"]'), 'AuthenticatedWindow has no status bar');
		check(
			!root.querySelector('[data-layout-action], [data-region="trigger"]'),
			'Removed titlebar controls are absent'
		);
		check(
			sidebar.tagName === 'NAV' && sidebar.getAttribute('aria-label') === 'Sidebar',
			'The sidebar is a labelled navigation landmark'
		);
		check(
			sections()
				.map((section) => section.dataset.destination)
				.join() === 'activity,administration',
			'The sidebar has a section for each area the server makes available'
		);
		check(
			sections().every(
				(section) =>
					!section.querySelector<HTMLElement>('.prctr-expanded-sidebar__head')!.hidden
			),
			'Several sections can each be closed from their heading'
		);
		check(
			name.textContent?.includes('Amara Okafor') &&
			name.querySelector('.prctr-account-photo')?.textContent === 'AO' &&
			name.getAttribute('aria-label') === 'Amara Okafor: account and settings' &&
			name.getAttribute('aria-haspopup') === 'menu',
			'The foot shows the person’s initials and name, which open the account menu'
		);
		check(
			entry('home', 'activity')?.getAttribute('aria-current') === 'page',
			'Your exams is the current Activity page'
		);
		check(column.hidden && presentation() === 'docked', 'Expanded, the icon column is gone');
		check(!!root.querySelector('.prctr-window-title'), 'Windows title bar names the product');
		check(
			!!content.querySelector('.prctr-unavailable-page:not([hidden])'),
			'Areas without pages say so'
		);

		await frameLayout();
		const bounds = root.getBoundingClientRect();
		const contentBounds = content.getBoundingClientRect();
		close(sidebar.getBoundingClientRect().width, 256, 'expanded sidebar width');
		const rtl = document.defaultView!.getComputedStyle(root).direction === 'rtl';
		const sidebarBounds = sidebar.getBoundingClientRect();
		close(
			rtl ? contentBounds.left - bounds.left : bounds.right - contentBounds.right,
			0,
			'content reaches the far edge'
		);
		close(bounds.bottom - contentBounds.bottom, 0, 'content reaches the bottom edge');
		close(
			rtl ? sidebarBounds.left : contentBounds.left,
			rtl ? contentBounds.right : sidebarBounds.right,
			'content follows the sidebar'
		);
		close(
			content.querySelector('.prctr-content-top-bar')!.getBoundingClientRect().height,
			52,
			'top bar height'
		);
		const pages = sidebar.querySelector<HTMLElement>('.prctr-expanded-sidebar__sections')!;
		check(
			pages.scrollHeight > pages.clientHeight,
			'Pages that do not fit leave the rest to scroll'
		);
		close(
			sidebar.querySelector('.prctr-expanded-sidebar__foot')!.getBoundingClientRect().bottom,
			sidebarBounds.bottom,
			'the foot stays at the bottom'
		);
		check(
			topButton('back').hidden && topButton('forward').hidden,
			'Back and Forward are in the sidebar, not the top bar, while it is expanded'
		);
		check(
			sidebarButton('back').disabled && sidebarButton('forward').disabled,
			'History starts empty'
		);

		step('Sidebar keyboard: one tab stop, arrow keys move between pages.');
		entry('home', 'activity')!.focus();
		key(entry('home', 'activity')!, 'ArrowDown');
		check(
			document.activeElement === entry('exams', 'activity'),
			'ArrowDown moves to the next page'
		);
		key(document.activeElement!, 'End');
		check(document.activeElement === entry('integrations'), 'End reaches the last page');
		check(
			[
				...sidebar.querySelectorAll<HTMLButtonElement>(
					'.prctr-expanded-sidebar__sections button'
				)
			].filter((button) => button.tabIndex === 0).length === 1,
			'The pages keep one tab stop'
		);

		step('Navigation and history.');
		entry('exams', 'activity')!.click();
		check(nav().activityView === 'exams', 'A page selects the Activity view');
		name.click();
		check(
			menu()?.getAttribute('aria-label') === 'Account and settings' &&
			name.getAttribute('aria-expanded') === 'true',
			'The name opens the account menu'
		);
		check(
			[
				'Profile',
				'Sign-in and security',
				'Sessions and devices',
				'Access tokens',
				'Account history',
				'Settings',
				'Sign out…'
			].every((label) => !!menuItem(label)) &&
			menu()?.textContent?.includes('Amara Okafor'),
			'The menu names the person and lists the Account pages, Settings and Sign out'
		);
		await pick('Sessions and devices');
		check(
			nav().accountPage === 'sessions' &&
			name.getAttribute('aria-expanded') === 'false' &&
			name.dataset.current === 'true',
			'Sessions and devices opens Sessions, and the name is marked'
		);
		name.click();
		check(
			menuItem('Sessions and devices')?.getAttribute('aria-label') ===
			'Sessions and devices, current page',
			'The page shown is checked in the menu'
		);
		await pick('Access tokens');
		check(nav().accountPage === 'tokens', 'Access tokens opens its own page');
		name.click();
		await pick('Settings');
		check(nav().accountPage === 'settings', 'Settings opens its Account page');
		check(!sidebarButton('back').disabled, 'Back becomes available');
		sidebarButton('back').click();
		check(nav().accountPage === 'tokens', 'Back returns to the previous page');
		sidebarButton('forward').click();
		check(nav().accountPage === 'settings', 'Forward retraces');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		check(
			nav().current === 'activity' && nav().activityView === 'exams',
			'Back command crosses areas'
		);

		nav().select('administration');
		const administration = sidebar.querySelector<HTMLElement>(
			'[data-destination="administration"]'
		)!;
		check(
			[...administration.querySelectorAll('.prctr-expanded-sidebar__group-label')]
				.map((label) => label.textContent)
				.join() === 'People,Organisation,Access,Exams,Records,Operations,Server',
			'Administration groups its pages under their headings'
		);
		entry('users')!.click();
		check(nav().administration.page === 'users', 'Users opens its Administration page');
		nav().selectAdministrationPage('user', 'u'.repeat(26));
		check(
			entry('users')?.getAttribute('aria-current') === 'page' &&
			nav().administration.subject === 'u'.repeat(26),
			'A user’s page keeps Users marked in the sidebar'
		);

		step('A section closes from its heading, and stays closed on this computer.');
		const activityHead = sidebar.querySelector<HTMLButtonElement>(
			'[data-destination="activity"] .prctr-expanded-sidebar__head'
		)!;
		activityHead.click();
		check(
			activityHead.getAttribute('aria-expanded') === 'false' &&
			entry('home', 'activity') === undefined &&
			stored(LAYOUT_KEYS[1]) === '["activity"]',
			'Closing Activity hides its pages and is saved'
		);
		activityHead.click();
		check(
			!!entry('home', 'activity') && stored(LAYOUT_KEYS[1]) === '[]',
			'Opening it again shows its pages'
		);

		step('Sign out asks first, and a failure says the person is still signed in.');
		const confirmation = (): HTMLElement | null =>
			sidebar.ownerDocument.querySelector<HTMLElement>('.prctr-overlay-host__surface');
		const dialogButton = (label: string): HTMLButtonElement =>
			[...confirmation()!.querySelectorAll<HTMLButtonElement>('button')].find(
				(button) => button.textContent?.trim() === label
			)!;

		const signOutFromMenu = async (): Promise<void> => {
			name.click();
			await pick('Sign out…');
		};

		await signOutFromMenu();
		await eventually(
			() => confirmation()?.textContent?.includes('Sign out of Proctor?') === true,
			'Sign out asks for confirmation'
		);
		check(signOuts === 0, 'Nothing signs out before confirming');
		dialogButton('Cancel').click();
		check(confirmation() === null && signOuts === 0, 'Cancel keeps the session');

		step('While a change for many people runs, sign-out says it stops the change.');
		running = runningEnrolment();
		await signOutFromMenu();
		await eventually(
			() =>
				confirmation()?.querySelector('.prctr-overlay-host__title')?.textContent ===
				'Sign out and stop enrolling people in Databases (CS204)?',
			'Sign-out names the running change',
			() => confirmation()?.textContent ?? 'no dialog'
		);
		check(
			confirmation()?.getAttribute('role') === 'alertdialog' &&
			confirmation()?.querySelector('.prctr-overlay-host__message')?.textContent ===
			'The 512 already enrolled stay enrolled. The other 757 aren’t enrolled.' &&
			confirmation()?.querySelector('.prctr-overlay-host__note')?.textContent ===
			'Quitting Proctor or going offline doesn’t stop it.',
			'It says what is kept and that only signing out stops it'
		);
		check(
			dialogButton('Sign out').dataset.variant === 'danger',
			'Sign out is red while a change runs'
		);
		dialogButton('Stay signed in').click();
		check(confirmation() === null && signOuts === 0, 'Stay signed in keeps the session');
		running = undefined;

		await signOutFromMenu();
		await eventually(() => confirmation() !== null, 'Sign out asks again');
		dialogButton('Sign out').click();
		await eventually(
			() =>
				confirmation()?.querySelector('.prctr-overlay-host__title')?.textContent ===
				'Still signed in' &&
				confirmation()?.querySelector('.prctr-overlay-host__message')?.textContent ===
				'Sign-out could not be completed.',
			'Sign-out failure is reported'
		);
		check(Number(signOuts) === 1, 'Sign out ran once');
		dialogButton('Cancel').click();

		step('Collapsing to icons and expanding again is remembered on the device.');
		const collapse = sidebarButton('collapse');
		collapse.focus();
		collapse.click();
		check(
			sidebar.hidden && !column.hidden && presentation() === 'hidden',
			'Collapse leaves the column of icons'
		);
		check(document.activeElement === expand, 'Focus moves to Expand');
		check(stored(LAYOUT_KEYS[0]) === 'false', 'Collapsed is saved');
		check(
			!topButton('back').hidden && !topButton('forward').hidden,
			'Collapsed, Back and Forward move to the top bar'
		);
		await frameLayout();
		close(column.getBoundingClientRect().width, 76, 'icon column width');
		close(
			rtl
				? bounds.right - content.getBoundingClientRect().right
				: content.getBoundingClientRect().left - bounds.left,
			76,
			'content follows the icon column'
		);
		const icons = () =>
			[...column.querySelectorAll<HTMLButtonElement>('.prctr-collapsed-sidebar__item')].filter(
				(button) => button.closest('[hidden]') === null
			);
		check(
			icons()
				.map((button) => button.getAttribute('aria-label'))
				.join() ===
			'Your exams,All exams,Results,Overview,People, current page,Organisation,Access,Exams,Records,Operations,Server',
			'The column has an icon per page, and one per Administration group'
		);
		const people = icons().find((button) =>
			button.getAttribute('aria-label')?.startsWith('People')
		)!;
		people.click();
		check(
			menu()?.getAttribute('aria-label') === 'People' &&
			people.getAttribute('aria-expanded') === 'true' &&
			!!menuItem('Invitations'),
			'A group icon opens its pages as a menu'
		);
		await pick('Invitations');
		check(
			nav().administration.page === 'invitations' &&
			people.dataset.current === 'true' &&
			people.getAttribute('aria-expanded') === 'false',
			'A page from the menu opens, and its group is marked'
		);
		expand.click();
		check(
			!sidebar.hidden && column.hidden && sidebar.contains(document.activeElement),
			'Expand opens the sidebar and moves focus into it'
		);
		key(document.activeElement!, 'b', {
			code: 'KeyB',
			keyCode: 66,
			metaKey: isMacintosh,
			ctrlKey: !isMacintosh
		});
		await eventually(() => sidebar.hidden === true, 'Ctrl/Cmd+B collapses the sidebar');
		await commands.executeCommand('prctr.authenticated.toggleSidebar');
		check(!sidebar.hidden && stored(LAYOUT_KEYS[0]) === 'true', 'Toggle command expands it');

		step('Narrow windows keep the icons without changing the preference, and expand over them.');
		frame.style.width = '800px';
		await eventually(
			() => presentation() === 'hidden',
			'Narrow window collapses the sidebar',
			() =>
				`presentation ${presentation()}, shell ${root.clientWidth} of ${root.scrollWidth}, ` +
				`frame ${frame.getBoundingClientRect().width}, viewport ` +
				`${root.ownerDocument.documentElement.clientWidth}`,
			RESIZE_BUDGET
		);
		check(stored(LAYOUT_KEYS[0]) === 'true', 'A narrow window keeps the preference');
		expand.click();
		check(
			presentation() === 'overlay' &&
			!column.hidden &&
			expand.getAttribute('aria-expanded') === 'true',
			'Narrow, the sidebar expands over the icons'
		);
		key(document.activeElement!, 'Escape');
		check(
			presentation() === 'hidden' && document.activeElement === expand,
			'Escape closes it and restores focus'
		);
		expand.click();
		entry('overview')!.click();
		check(
			presentation() === 'hidden' && nav().administration.page === 'overview',
			'Choosing a page closes it'
		);
		frame.style.width = '1180px';
		await eventually(
			() => presentation() === 'docked',
			'Wide window expands the sidebar again',
			() => `presentation ${presentation()}, shell ${root.clientWidth}`,
			RESIZE_BUDGET
		);

		step('Areas follow fresh server context.');
		navigation.setProductAreas(['account']);
		check(
			sections().length === 0 && nav().current === 'account',
			'Losing every area leaves Account'
		);
		navigation.setProductStatus({ tone: 'info', title: 'No access assigned' });
		const notice = sidebar.querySelector<HTMLButtonElement>(
			'.prctr-expanded-sidebar__notice'
		)!;
		check(
			!notice.hidden && notice.textContent === 'No access assigned',
			'An access fact sits just above the person’s name'
		);
		notice.click();
		const note = document.querySelector<HTMLElement>('.prctr-sidebar-note')!;
		check(
			!note.hidden &&
			notice.getAttribute('aria-expanded') === 'true' &&
			note.querySelector<HTMLElement>('.prctr-sidebar-note__retry')!.hidden,
			'Its note opens beside the sidebar, with nothing to press'
		);
		key(note, 'Escape');
		check(note.hidden && document.activeElement === notice, 'Escape closes the note');
		const iconNotice = column.querySelector<HTMLButtonElement>(
			'.prctr-collapsed-sidebar__notice'
		)!;
		check(
			!iconNotice.hidden && iconNotice.getAttribute('aria-label') === 'No access assigned',
			'Collapsed, the notice is an icon named by the fact'
		);
		navigation.setProductStatus(undefined);
		for (const leaving of [...notice.getAnimations(), ...iconNotice.getAnimations()]) { leaving.finish(); }
		await Promise.resolve();
		await Promise.resolve();
		check(notice.hidden && iconNotice.hidden, 'The notice fades out with the fact');

		step('The bell marks unread notifications and opens them beside the sidebar.');
		const center = result.instantiationService.invokeFunction((accessor) =>
			accessor.get(INotificationCenterService)
		);
		const bell = sidebar.querySelector<HTMLButtonElement>('.prctr-expanded-sidebar__bell')!;
		const count = bell.querySelector<HTMLElement>('.prctr-expanded-sidebar__bell-dot')!;
		const countText = (): string | undefined =>
			/(\d+) unread/u.exec(bell.getAttribute('aria-label') ?? '')?.[1];
		const run = Date.now();
		const now = Date.now();
		center.post({
			id: `test.result:${run}`,
			icon: 'activity.results',
			title: 'Your quiz 4 result is out',
			detail: 'Programming 1',
			at: now,
			target: { area: 'account', page: 'history' }
		});
		center.post({
			id: `test.opens:${run}`,
			icon: 'status.time',
			title: 'Databases midterm opens at 17:50',
			at: now - 1000
		});
		center.post({
			id: `test.toast:${run}`,
			icon: 'status.success',
			title: 'Photo updated',
			read: true,
			at: now - 3 * 86_400_000
		});
		check(
			!count.hidden &&
			countText() === '2' &&
			bell.getAttribute('aria-label') === 'Notifications, 2 unread',
			'The bell shows a dot and names the unread count'
		);
		check(bell.previousElementSibling === name, 'The bell sits beside the person’s name');
		bell.click();
		const panel = document.querySelector<HTMLElement>('.prctr-notification-center')!;
		check(
			!panel.hidden && bell.getAttribute('aria-expanded') === 'true',
			'The bell opens the panel'
		);
		check(
			document.activeElement?.getAttribute('role') === 'tab' &&
			document.activeElement.getAttribute('aria-selected') === 'true',
			'Focus starts on the chosen tab'
		);
		const rowTitles = () =>
			[...panel.querySelectorAll('.prctr-notification-center__row-title')].map(
				(element) => element.textContent
			);
		const labels = () =>
			[...panel.querySelectorAll('.prctr-notification-center__group-label')].map(
				(element) => element.textContent
			);
		check(
			rowTitles().join('|') ===
			'Your quiz 4 result is out|Databases midterm opens at 17:50|Photo updated' &&
			labels().join() === 'Today,Earlier',
			'Notifications are listed newest first under Today and Earlier'
		);
		const list = panel.querySelector<HTMLElement>('.prctr-notification-center__list')!;
		check(
			getComputedStyle(list).scrollbarWidth === 'none',
			'The list scrolls without a visible scrollbar'
		);
		panel.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1]!.click();
		check(
			rowTitles().join('|') === 'Your quiz 4 result is out|Databases midterm opens at 17:50',
			'Unread lists only unread notifications'
		);
		const row = (title: string) =>
			[...panel.querySelectorAll<HTMLElement>('.prctr-notification-center__row')].find(
				(element) => element.textContent?.includes(title)
			)!;
		row('Databases midterm')
			.querySelector<HTMLButtonElement>('[aria-label="Mark as read"]')!
			.click();
		check(
			countText() === '1' && rowTitles().join() === 'Your quiz 4 result is out',
			'Mark as read lowers the count and leaves Unread'
		);
		panel.querySelectorAll<HTMLButtonElement>('[role="tab"]')[0]!.click();
		row('Photo updated').querySelector<HTMLButtonElement>('[aria-label="Dismiss"]')!.click();
		check(!rowTitles().includes('Photo updated'), 'Dismiss removes a notification');
		row('Your quiz 4')
			.querySelector<HTMLButtonElement>('.prctr-notification-center__open')!
			.click();
		check(
			panel.inert && nav().current === 'account' && nav().accountPage === 'history',
			'A row opens what it is about and closes the panel'
		);
		await eventually(() => panel.hidden === true, 'A closed panel fades out, then hides');
		check(count.hidden, 'Opening the last unread notification clears the count');
		bell.click();
		check(
			!panel
				.querySelector<HTMLElement>('.prctr-notification-center__mark-all')!
				.checkVisibility(),
			'Mark all as read is offered only while something is unread'
		);
		key(document.activeElement as HTMLElement, 'Escape', { code: 'Escape' });
		check(
			panel.inert && document.activeElement === bell,
			'Escape closes the panel and returns focus to the bell'
		);
		center.post({ id: `test.more:${run}`, icon: 'status.time', title: 'Another', at: now });
		bell.click();
		panel.querySelector<HTMLButtonElement>('.prctr-notification-center__mark-all')!.click();
		check(center.unreadCount === 0 && count.hidden, 'Mark all as read clears the count');
		content.dispatchEvent(
			new PointerEvent('pointerdown', { button: 0, pointerId: 1, bubbles: true })
		);
		check(panel.inert, 'A click outside closes the panel');
		for (const id of ['result', 'opens', 'toast', 'more']) { center.dismiss(`test.${id}:${run}`); }

		step('The panel lists the server inbox with its severity, and changes it on the server.');
		const sent = inbox.changes.length;
		inbox.older.push(
			inboxPage(
				[
					serverNotification('d', 'Your access changed', now - 6 * 86_400_000, {
						read: true
					})
				],
				0
			)
		);
		inbox.publish(
			inboxPage(
				[
					serverNotification('a', 'Mail isn’t being delivered', now - 60_000, {
						kind: 'mail.delivery_failing',
						severity: 'failure',
						subject: { type: 'mail_deliveries', id: 'mail' }
					}),
					serverNotification('b', 'Import finished with errors', now - 120_000, {
						kind: 'onboarding_import.completed_with_errors',
						severity: 'attention'
					}),
					serverNotification('c', 'Execution host unreachable', now - 3 * 86_400_000, {
						kind: 'execution_host.unreachable',
						severity: 'failure',
						read: true,
						resolved: true
					})
				],
				2,
				'older'
			)
		);
		await eventually(() => countText() === '2', 'the server’s unread count');
		bell.click();
		const serverRow = (title: string) => row(title).dataset;
		check(
			rowTitles().join('|') ===
			'Mail isn’t being delivered|Import finished with errors|Execution host unreachable',
			'Server notifications are listed newest change first'
		);
		check(
			serverRow('Mail isn’t').severity === 'failure' &&
			serverRow('Import finished').severity === 'attention' &&
			serverRow('Execution host').resolved === 'true' &&
			row('Execution host').textContent!.includes('Resolved') &&
			!row('Execution host').querySelector('time'),
			'Severity colours the glyph, and a settled one says Resolved in place of its time'
		);
		const more = panel.querySelector<HTMLButtonElement>('.prctr-notification-center__more')!;
		check(more.checkVisibility(), 'Show more is offered while older notifications remain');
		more.click();
		await eventually(
			() => rowTitles().includes('Your access changed'),
			'an older page after Show more'
		);
		check(!more.checkVisibility(), 'Show more goes once the last page is shown');
		row('Import finished')
			.querySelector<HTMLButtonElement>('[aria-label="Dismiss"]')!
			.click();
		check(
			!rowTitles().includes('Import finished with errors') && countText() === '1',
			'Dismiss removes a server notification at once'
		);
		panel.querySelector<HTMLButtonElement>('.prctr-notification-center__mark-all')!.click();
		await eventually(
			() => inbox.changes.length === sent + 2,
			'the dismiss and read-all changes',
			() =>
				`${JSON.stringify(inbox.changes)}, mark all ${panel.querySelector<HTMLElement>('.prctr-notification-center__mark-all')!.hidden ? 'hidden' : 'shown'}`
		);
		check(
			JSON.stringify(inbox.changes.slice(sent)) ===
			JSON.stringify([
				{ kind: 'dismissNotification', id: 'b'.repeat(26) },
				{ kind: 'markNotificationsRead', upTo: 40 }
			]) && count.hidden,
			'Dismiss and Mark all as read are sent to the server, up to what was shown'
		);
		inbox.publish({ kind: 'error', reason: 'unavailable' });
		await eventually(
			() =>
				panel.querySelector<HTMLElement>('.prctr-notification-center__offline')!.checkVisibility(),
			'the offline notice'
		);
		check(
			rowTitles().includes('Mail isn’t being delivered') &&
			!row('Mail isn’t').querySelector('[aria-label="Dismiss"]'),
			'Offline, the last list stays and server notifications can’t be changed'
		);
		panel.querySelector<HTMLButtonElement>('[aria-label="Notification settings"]')!.click();
		check(
			panel.inert && nav().current === 'account' && nav().accountPage === 'settings',
			'The gear opens Settings'
		);
		inbox.publish(inboxPage([], 0));

		step('Cmd/Ctrl+K focuses search; a modal blocks frame shortcuts.');
		key(document.body, 'k', { code: 'KeyK', metaKey: isMacintosh, ctrlKey: !isMacintosh });
		check(
			document.activeElement?.classList.contains('prctr-content-top-bar__input'),
			'Shortcut focuses search'
		);
		const gate = shell.overlayHost.acquireExternalModal();
		const before = sidebar.hidden;
		await commands.executeCommand('prctr.authenticated.toggleSidebar').catch(() => undefined);
		check(sidebar.hidden === before, 'Layout changes are blocked behind a modal');
		gate.dispose();

		step('The window follows the settings it is shown, and Ctrl/Cmd+, opens Settings.');
		const motion = (): string => themes.presentationPreferences.motion;

		for (const listener of settingsListeners) { listener(projection({ windowTheme: 'dark', reducedMotion: true })); }

		// The first read resolves after a newer change and must not replace it.
		resolveSnapshot(projection({ windowTheme: 'light' }));
		await new Promise((resolve) => setTimeout(resolve, 0));
		check(
			themes.theme.isDark && !themes.theme.isHighContrast,
			'A dark window theme pins the dark theme, and a stale read does not replace it'
		);
		check(motion() === 'reduced', 'Reduced motion applies');

		for (const listener of settingsListeners) { listener(projection({ windowTheme: 'light', highContrast: true })); }

		check(
			!themes.theme.isDark && themes.theme.isHighContrast,
			'High contrast uses the high-contrast theme of the chosen scheme'
		);
		check(motion() === 'full', 'Full motion returns');
		const appFont = (): string =>
			document.documentElement.style.getPropertyValue('--prctr-typography-font-application');
		check(appFont().startsWith('"IBM Plex Sans"'), 'Pages start in IBM Plex Sans');

		for (const listener of settingsListeners) { listener(projection({ appFont: 'lexend' })); }

		check(appFont().startsWith('"Lexend"'), 'A chosen app font applies to the window');
		check(
			document.documentElement.style
				.getPropertyValue('--prctr-typography-font-monospace')
				.startsWith('"IBM Plex Mono"'),
			'Identifiers stay in IBM Plex Mono'
		);
		navigation.selectAccountPage('profile');
		key(document.body, ',', {
			code: 'Comma',
			keyCode: 188,
			metaKey: isMacintosh,
			ctrlKey: !isMacintosh
		});
		await eventually(
			() => nav().current === 'account' && nav().accountPage === 'settings',
			'Ctrl/Cmd+, opens Account Settings'
		);
		navigation.selectAccountPage('profile');
		await commands.executeCommand('prctr.authenticated.openSettings');
		check(nav().accountPage === 'settings', 'The Open Settings command opens Account Settings');
	} finally {
		result.disposables.dispose();
	}
}
