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

const LAYOUT_KEYS = ['authenticated.sidebar.visible', 'authenticated.sidebar.width'] as const;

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
	const rail = shell.part('navigation');
	const sidebar = shell.part('sidebar');
	const content = shell.part('content');
	const areas = () => [...rail.querySelectorAll<HTMLButtonElement>('.prctr-area-rail__area')];
	const photo = rail.querySelector<HTMLButtonElement>('.prctr-area-rail__account')!;
	const entry = (id: string) =>
		[...sidebar.querySelectorAll<HTMLButtonElement>('.prctr-area-sidebar__entry')].find(
			(button) => button.dataset.entry === id && button.closest('[hidden]') === null
		);
	const topButton = (action: string) =>
		content.querySelector<HTMLButtonElement>(
			`.prctr-content-top-bar__button[data-action="${action}"]`
		)!;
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
			rail.tagName === 'NAV' && rail.getAttribute('aria-label') === 'Areas',
			'Rail is a labelled navigation landmark'
		);
		check(
			sidebar.tagName === 'NAV' && !!sidebar.getAttribute('aria-labelledby'),
			'Sidebar is a labelled navigation landmark'
		);
		const visibleAreas = areas().filter((button) => !button.hidden);
		check(
			visibleAreas.map((button) => button.textContent).join() === 'Activity,Admin',
			'Rail lists only the areas the server makes available'
		);
		check(
			photo.textContent === 'AO' &&
			photo.getAttribute('aria-label') === 'Account: Amara Okafor',
			'Photo shows initials and names the account'
		);
		check(visibleAreas[0]!.getAttribute('aria-current') === 'page', 'Initial area is current');
		check(
			document.getElementById(sidebar.getAttribute('aria-labelledby')!)?.textContent ===
			'Activity',
			'Sidebar title follows the area'
		);
		check(
			entry('home')?.getAttribute('aria-current') === 'page',
			'Your exams is the current Activity page'
		);
		check(!!root.querySelector('.prctr-window-title'), 'Windows title bar names the product');
		check(
			!!content.querySelector('.prctr-unavailable-page:not([hidden])'),
			'Areas without pages say so'
		);

		await frameLayout();
		const bounds = root.getBoundingClientRect();
		const contentBounds = content.getBoundingClientRect();
		close(rail.getBoundingClientRect().width, 92, 'rail width');
		close(sidebar.getBoundingClientRect().width, 236, 'default sidebar width');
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
		check(topButton('showSidebar').hidden, 'Show sidebar is hidden while the sidebar is shown');
		check(topButton('back').disabled && topButton('forward').disabled, 'History starts empty');

		step('Rail keyboard: one tab stop, arrow keys move and wrap to the photo.');
		visibleAreas[0]!.focus();
		key(visibleAreas[0]!, 'ArrowDown');
		check(document.activeElement === visibleAreas[1], 'ArrowDown moves within the rail');
		key(visibleAreas[1]!, 'End');
		check(document.activeElement === photo, 'End reaches the account photo');
		check(
			areas().filter((button) => button.tabIndex === 0).length === 0 && photo.tabIndex === 0,
			'Rail keeps one tab stop'
		);

		step('Navigation and history.');
		entry('exams')!.click();
		check(nav().activityView === 'exams', 'Sidebar page selects the Activity view');
		photo.click();
		check(
			nav().current === 'account' && photo.getAttribute('aria-current') === 'page',
			'Photo opens Account'
		);
		check(
			['profile', 'security', 'sessions', 'tokens', 'settings'].every((id) => !!entry(id)) &&
			!!sidebar.querySelector('[data-action="signOut"]:not([hidden])'),
			'Account sidebar lists its pages and Sign out'
		);
		entry('sessions')!.click();
		check(nav().accountPage === 'sessions', 'Sessions and devices opens Sessions');
		entry('tokens')!.click();
		check(nav().accountPage === 'tokens', 'Access tokens opens its own page');
		entry('settings')!.click();
		check(nav().accountPage === 'settings', 'Settings opens its Account page');
		check(!topButton('back').disabled, 'Back becomes available');
		topButton('back').click();
		check(nav().accountPage === 'tokens', 'Back returns to the previous page');
		topButton('forward').click();
		check(nav().accountPage === 'settings', 'Forward retraces');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		await commands.executeCommand('prctr.authenticated.navigateBack');
		check(
			nav().current === 'activity' && nav().activityView === 'exams',
			'Back command crosses areas'
		);

		nav().select('administration');
		check(
			[...sidebar.querySelectorAll('.prctr-area-sidebar__section-title')]
				.filter((title) => !title.closest('[hidden]'))
				.map((title) => title.textContent)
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

		step('Sign out asks first, and a failure stays in the Account sidebar.');
		photo.click();
		const signOutEntry = sidebar.querySelector<HTMLButtonElement>('[data-action="signOut"]')!;
		const confirmation = (): HTMLElement | null =>
			sidebar.ownerDocument.querySelector<HTMLElement>('.prctr-overlay-host__surface');
		const dialogButton = (label: string): HTMLButtonElement =>
			[...confirmation()!.querySelectorAll<HTMLButtonElement>('button')].find(
				(button) => button.textContent?.trim() === label
			)!;
		signOutEntry.click();
		await eventually(
			() => confirmation()?.textContent?.includes('Sign out of Proctor?') === true,
			'Sign out asks for confirmation'
		);
		check(signOuts === 0, 'Nothing signs out before confirming');
		dialogButton('Cancel').click();
		check(confirmation() === null && signOuts === 0, 'Cancel keeps the session');

		step('While a change for many people runs, sign-out says it stops the change.');
		running = runningEnrolment();
		signOutEntry.click();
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

		signOutEntry.click();
		await eventually(() => confirmation() !== null, 'Sign out asks again');
		dialogButton('Sign out').click();
		await eventually(
			() =>
				sidebar.querySelector('.prctr-area-sidebar__feedback')?.textContent ===
				'Sign-out could not be completed.',
			'Sign-out failure is reported'
		);
		check(Number(signOuts) === 1, 'Sign out ran once');

		step('Hiding and showing the docked sidebar is remembered on the device.');
		const hide = sidebar.querySelector<HTMLButtonElement>('.prctr-area-sidebar__hide')!;
		hide.focus();
		hide.click();
		check(sidebar.hidden && presentation() === 'hidden', 'Hide sidebar hides it');
		check(document.activeElement === topButton('showSidebar'), 'Focus moves to Show sidebar');
		check(
			stored(LAYOUT_KEYS[0]) === 'false',
			'Hidden preference is saved'
		);
		await frameLayout();
		close(
			rtl
				? bounds.right - content.getBoundingClientRect().right
				: content.getBoundingClientRect().left - bounds.left,
			92,
			'hidden sidebar releases its column'
		);
		topButton('showSidebar').click();
		check(
			!sidebar.hidden && sidebar.contains(document.activeElement),
			'Show sidebar moves focus into it'
		);
		key(document.activeElement!, 'b', {
			code: 'KeyB',
			keyCode: 66,
			metaKey: isMacintosh,
			ctrlKey: !isMacintosh
		});
		await eventually(() => sidebar.hidden === true, 'Ctrl/Cmd+B hides the sidebar');
		await commands.executeCommand('prctr.authenticated.toggleSidebar');
		check(!sidebar.hidden, 'Toggle command shows the sidebar');

		step('Keyboard resizing stays within bounds and is remembered.');
		const sash = sidebar.querySelector<HTMLElement>('.prctr-sidebar-sash')!;
		check(
			sash.getAttribute('role') === 'separator' && sash.tabIndex === 0,
			'Sash is a focusable separator'
		);

		for (let index = 0; index < 20; index++) { key(sash, rtl ? 'ArrowLeft' : 'ArrowRight', { shiftKey: true }); }

		check(sash.getAttribute('aria-valuenow') === '320', 'Sidebar width stops at its maximum');
		await frameLayout();
		close(sidebar.getBoundingClientRect().width, 320, 'resized sidebar width');

		for (let index = 0; index < 20; index++) { key(sash, rtl ? 'ArrowRight' : 'ArrowLeft', { shiftKey: true }); }

		check(sash.getAttribute('aria-valuenow') === '200', 'Sidebar width stops at its minimum');
		check(
			stored(LAYOUT_KEYS[1]) === '200',
			'Width is saved'
		);
		key(sash, 'Home');
		check(sash.getAttribute('aria-valuenow') === '236', 'Home restores the default width');

		step(
			'Narrow windows hide the sidebar without overwriting the preference, then overlay it.'
		);
		frame.style.width = '800px';
		await eventually(
			() => presentation() === 'hidden',
			'Narrow window hides the sidebar',
			() =>
				`presentation ${presentation()}, shell ${root.clientWidth} of ${root.scrollWidth}, ` +
				`frame ${frame.getBoundingClientRect().width}, viewport ` +
				`${root.ownerDocument.documentElement.clientWidth}`,
			RESIZE_BUDGET
		);
		check(
			stored(LAYOUT_KEYS[0]) === 'true',
			'Responsive hiding keeps the preference'
		);
		topButton('showSidebar').click();
		check(presentation() === 'overlay', 'Narrow sidebar opens as an overlay');
		check(sash.hidden, 'Overlay cannot be resized');
		key(document.activeElement!, 'Escape');
		check(
			presentation() === 'hidden' && document.activeElement === topButton('showSidebar'),
			'Escape closes the overlay and restores focus'
		);
		topButton('showSidebar').click();
		entry('profile')!.click();
		check(
			presentation() === 'hidden' && nav().accountPage === 'profile',
			'Choosing a page closes the overlay'
		);
		frame.style.width = '1180px';
		await eventually(
			() => presentation() === 'docked',
			'Wide window docks the sidebar again',
			() => `presentation ${presentation()}, shell ${root.clientWidth}`,
			RESIZE_BUDGET
		);

		step('Areas follow fresh server context.');
		navigation.setProductAreas(['account']);
		check(
			areas().every((button) => button.hidden) && nav().current === 'account',
			'Losing every area leaves Account'
		);
		navigation.setProductStatus({ tone: 'info', title: 'No access assigned' });
		const notice = document.querySelector<HTMLButtonElement>('.prctr-area-rail__notice')!;
		check(
			!notice.hidden &&
			notice.getAttribute('aria-label') === 'No access assigned' &&
			!sidebar.textContent?.includes('No access assigned'),
			'An access fact sits in the rail above the account, not in the sidebar'
		);
		notice.click();
		const note = document.querySelector<HTMLElement>('.prctr-area-rail__note')!;
		check(
			!note.hidden &&
			notice.getAttribute('aria-expanded') === 'true' &&
			note.querySelector<HTMLElement>('.prctr-area-rail__note-retry')!.hidden,
			'Its note opens beside the rail, with nothing to press'
		);
		key(note, 'Escape');
		check(note.hidden && document.activeElement === notice, 'Escape closes the note');
		navigation.setProductStatus(undefined);
		for (const leaving of notice.getAnimations()) { leaving.finish(); }
		await Promise.resolve();
		await Promise.resolve();
		check(notice.hidden, 'The notice fades out with the fact');

		step('The bell counts unread notifications and opens them beside the rail.');
		const center = result.instantiationService.invokeFunction((accessor) =>
			accessor.get(INotificationCenterService)
		);
		const bell = rail.querySelector<HTMLButtonElement>('.prctr-area-rail__bell')!;
		const count = bell.querySelector<HTMLElement>('.prctr-area-rail__bell-count')!;
		const countText = (): string | null => count.textContent;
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
			'The bell shows and names the unread count'
		);
		check(bell.nextElementSibling === photo, 'The bell sits just above the account photo');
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
