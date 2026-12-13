/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken } from '../../src/vs/base/common/cancellation.ts';
import { Event as Events } from '../../src/vs/base/common/event.ts';
import { createLocalization } from '../../src/shared/localization.ts';
import type { AccountClient } from '../../src/shared/account/accountProtocol.ts';
import type {
	AdministrationClient,
	AdministrationIntent,
	AdministrationResponse,
	AdministrationValue
} from '../../src/shared/administration/administrationProtocol.ts';
import { pageMessages } from '../../src/windows/authenticated/pages/pageMessages.ts';
import { WorkbenchOverlayHost } from '../../src/windows/workbench/overlayHost.ts';
import { administrationMessages } from '../../src/windows/authenticated/administration/administrationMessages.ts';
import {
	AdministrationPane,
	type AdministrationModel
} from '../../src/windows/authenticated/administration/administrationPane.ts';
import type { AdministrationPage } from '../../src/shared/authenticatedNavigation/authenticatedNavigationModel.ts';
import { createAccountTestServices } from './accountTestServices.ts';
import { IRunningChangesService } from '../../src/windows/authenticated/administration/runningChanges.ts';
import type { SettingsRendererClient } from '../../src/shared/settings/settingsRendererClient.ts';
import type { UserSettingsProjection } from '../../src/shared/settings/settingsRendererProtocol.ts';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);
const DAY = 24 * 60 * 60 * 1000;
const id = (seed: number): string =>
	`u${String(seed).padStart(25, '0')}`.replaceAll('0', 'a').slice(0, 26);

function check(value: unknown, message: string): asserts value {
	if (!value) { throw new Error(`Administration: ${message}`); }
}

type User = AdministrationValue<'user'>;

function user(seed: number, extra: Partial<User> = {}): User {
	return {
		id: id(seed),
		username: `person-${seed}`,
		displayName: `Person ${seed}`,
		firstName: 'Person',
		lastName: String(seed),
		email: `person-${seed}@northfield.example`,
		emailVerified: true,
		photoKind: 'default',
		createdAt: NOW - 30 * DAY,
		lastActivityAt: NOW - DAY,
		...extra
	};
}

const liveEffect = {
	apply: 'live',
	affectsExams: false,
	lockoutRisk: false,
	reauthenticate: false,
	notifyAdministrators: false
} as const;

/** One category whose only setting applies at once, without a restart. */
const metricsSchema = {
	category: 'Metrics',
	label: 'Metrics',
	help: 'A Prometheus endpoint for monitoring this installation.',
	editable: true,
	testable: false,
	fields: [{ ...liveEffect, path: 'Metrics.Enabled', type: 'boolean', label: 'Metrics endpoint', secret: false }]
} as const;

/** Hosts with a token bound to each host's name and address, as the server binds it. */
const executionSchema = {
	category: 'Execution',
	label: 'Code execution',
	help: 'The hosts that run candidates’ code during exams.',
	editable: true,
	testable: false,
	fields: [
		{ ...liveEffect, path: 'Execution.Hosts', type: 'object_list', label: 'Hosts', secret: false },
		{ ...liveEffect, path: 'Execution.Hosts[].Name', type: 'string', label: 'Name', secret: false },
		{ ...liveEffect, path: 'Execution.Hosts[].Address', type: 'string', label: 'Address', secret: false },
		{
			...liveEffect,
			path: 'Execution.Hosts[].Token',
			type: 'string',
			label: 'Token',
			secret: true,
			destinationFields: ['Execution.Hosts[].Name', 'Execution.Hosts[].Address']
		}
	]
} as const;

/** The default language, chosen from the server's languages. */
const localizationSchema = {
	category: 'Localization',
	label: 'Language',
	help: 'The language Proctor uses when a person hasn’t chosen one.',
	editable: true,
	testable: false,
	fields: [
		{ ...liveEffect, path: 'Localization.DefaultLocale', type: 'string', label: 'Default language', secret: false }
	]
} as const;

const refuse: AccountClient = Object.freeze({
	async request() {
		return { kind: 'error' as const, reason: 'unavailable' as const };
	}
});

/** The server as the Administration pages see it: scripted reads and recorded changes. */
class FakeAdministration implements AdministrationClient {
	readonly intents: AdministrationIntent[] = [];
	people: readonly User[] = Array.from({ length: 14 }, (_, index) => user(index + 1));
	photo: Promise<AdministrationResponse> | undefined;
	/** The bounced-mail list, held back to show the rest of a page does not wait for it. */
	mail: Promise<AdministrationResponse> | undefined;
	refuseUsers = false;
	institutionWide = true;
	/** Two units with classes in two periods, for the class lists. */
	classes = false;

	/** The changes for many people the person started, as the server reports them, by id. */
	readonly previews = new Map<string, AdministrationValue<'academicPreview'>>();
	/** The class each change is for, by name. */
	readonly classNames = new Map<string, string>();
	private readonly previewListeners = new Map<string, Set<(response: AdministrationResponse) => void>>();

	/** Reports a change as the server's event-driven reads would, to every page following it. */
	pushPreview(id: string, change: Partial<AdministrationValue<'academicPreview'>>): void {
		const preview = { ...this.previews.get(id)!, ...change };
		this.previews.set(id, preview);
		const response = data('academicPreview', preview);
		for (const listener of this.previewListeners.get(id) ?? []) { listener(response); }
	}

	observe(
		intent: AdministrationIntent,
		listener: (response: AdministrationResponse) => void
	): { dispose(): void } {
		const listeners =
			intent.kind === 'academicPreview'
				? this.previewListeners.get(intent.id) ?? new Set()
				: undefined;

		if (intent.kind === 'academicPreview' && listeners !== undefined) {
			listeners.add(listener);
			this.previewListeners.set(intent.id, listeners);
		}

		void this.request(intent).then(listener);

		return { dispose: () => listeners?.delete(listener) };
	}

	async request(intent: AdministrationIntent): Promise<AdministrationResponse> {
		this.intents.push(intent);

		if (this.previews.size > 0) {
			if (intent.kind === 'academicPreviews') {
				return data('academicPreviews', {
					items: [...this.previews.values()].filter((item) => item.state === 'executing').reverse()
				});
			}

			if (intent.kind === 'academicPreview' && this.previews.has(intent.id)) {
				return data('academicPreview', this.previews.get(intent.id)!);
			}

			if (intent.kind === 'class' && this.classNames.has(intent.id)) {
				return data('class', {
					...({} as AdministrationValue<'class'>),
					id: intent.id,
					displayName: this.classNames.get(intent.id)!
				});
			}

			if (intent.kind === 'cancelAcademicPreview') { return { kind: 'success' }; }
		}

		switch (intent.kind) {
			case 'users': {
				if (this.refuseUsers) { return { kind: 'error', reason: 'noAccess' }; }
				const matching = this.people.filter(
					(person) => intent.q === undefined || person.displayName.includes(intent.q)
				);
				const start = intent.cursor === undefined ? 0 : Number(intent.cursor.slice(5));
				const items = matching.slice(start, start + intent.limit);
				const next =
					start + intent.limit < matching.length
						? `page-${start + intent.limit}`
						: undefined;

				return data('users', {
					institutionWide: this.institutionWide,
					items,
					...(next === undefined ? {} : { cursor: next }),
					// The server counts the first page only.
					...(start === 0 ? { total: matching.length } : {})
				});
			}

			case 'user': {
				const found = this.people.find((person) => person.id === intent.id);

				return found === undefined
					? { kind: 'error', reason: 'notFound' }
					: data('user', found);
			}

			case 'userPhotos':
				return this.photo ?? { kind: 'error', reason: 'notFound' };
			case 'mailDeliveries':
				return this.mail ?? { kind: 'error', reason: 'unavailable' };
			case 'affiliations':
				return data('affiliations', {
					items: [{ id: id(90), kind: 'student', startAt: NOW - 60 * DAY }]
				});
			case 'roleBindings':
				return data('roleBindings', { items: [] });
			case 'userSessions':
				return data('userSessions', { items: [] });
			case 'academicUnits':
				return data('academicUnits', {
					items: this.classes
						? [
							{ id: id(70), name: 'computing', displayName: 'Computing', description: '', revision: 1, kind: 'department' },
							{ id: id(71), name: 'physics', displayName: 'Physics', description: '', revision: 1, kind: 'department' }
						]
						: []
				});
			case 'academicPeriods':
				return data('academicPeriods', {
					items: this.classes
						? [
							{ id: id(80), name: 'y1', displayName: '2025–26', description: '', revision: 1, ownerType: 'institution', ownerId: id(99), startAt: NOW - 90 * DAY, endAt: NOW + 180 * DAY },
							{ id: id(81), name: 'y2', displayName: '2026–27', description: '', revision: 1, ownerType: 'institution', ownerId: id(99), startAt: NOW + 270 * DAY, endAt: NOW + 600 * DAY }
						]
						: []
				});

			case 'unitClasses': {
				const klass = (seed: number, displayName: string, period: number, studentCount: number) => ({
					id: id(seed), name: `c${seed}`, displayName, description: '', revision: 1, levelId: id(60), academicPeriodId: id(period), studentCount
				});

				return data('unitClasses', {
					items: intent.unitId === id(70)
						? [klass(72, 'Year 1 Computing', 80, 32), klass(73, 'Year 2 Computing', 81, 0)]
						: [klass(74, 'Year 1 Physics', 80, 21)]
				});
			}

			case 'roles':
			case 'unitChildren':
			case 'assistantProfiles':
				return data(intent.kind, { items: [] });
			case 'institution':
				return data('institution', {
					id: id(99),
					name: 'northfield',
					displayName: 'Northfield University',
					description: '',
					examCapacity: {
						resourceMaximumCount: 10,
						resourceMaximumBytes: 10 * 1024 * 1024,
						workspaceMaximumEntries: 500,
						workspaceMaximumFileBytes: 10 * 1024 * 1024,
						workspaceMaximumTotalBytes: 50 * 1024 * 1024
					}
				});
			case 'settingsSchema':
				return data('settingsSchema', { categories: [metricsSchema, executionSchema, localizationSchema] });
			case 'settings':
				return data('settings', {
					categories: [
						{ category: 'Metrics', revision: 4, value: '{"Enabled":false}', updatedAt: NOW - DAY },
						{ category: 'Localization', revision: 1, value: '{"DefaultLocale":"en"}', updatedAt: NOW - DAY },
						{
							category: 'Execution',
							revision: 2,
							value: '{"Hosts":[{"Name":"gpu-1","Address":"gpu-1.example:7443","Token":"********"}]}',
							updatedAt: NOW - DAY
						}
					]
				});
			case 'settingsStatus':
				return data('settingsStatus', { checklist: [], nodes: [], pending: [] });
			case 'systemLocales':
				return data('systemLocales', { items: ['en', 'fr-CA', 'fr-FR'] });
			case 'assistantProviders':
				return data('assistantProviders', {
					items: [{ name: 'anthropic', displayName: 'Anthropic', kind: 'anthropic' }]
				});
			case 'assistantModels':
				return intent.provider === 'anthropic'
					? data('assistantModels', { items: [{ id: 'model-a', displayName: 'Model A' }] })
					: { kind: 'error', reason: 'notFound' };
			case 'desktopCompatibility':
				return data('desktopCompatibility', {
					revision: 1,
					availability: 'ready',
					minimumRelease: '',
					message: '',
					revokedBuilds: [{ buildId: 'b-old', reason: 'Crashes on start.', release: '1.0.0', platform: 'win32', architecture: 'x64', revokedAt: NOW - DAY }],
					updatedAt: NOW - DAY
				});
			case 'desktopReleases':
				return data('desktopReleases', {
					items: [
						{ buildId: 'b-new', release: '1.1.0', platform: 'darwin', architecture: 'arm64', newest: true, blocked: false, releasedAt: NOW - DAY },
						{ buildId: 'b-old', release: '1.0.0', platform: 'win32', architecture: 'x64', newest: false, blocked: true, releasedAt: NOW - 9 * DAY }
					]
				});
			case 'previewSettings':
				return data('settingsPreview', {
					changes: [{ ...liveEffect, path: 'Metrics.Enabled' }],
					errors: [],
					affectsExams: false,
					lockoutRisk: false,
					reauthenticate: false
				});
			case 'disableUser':
				this.people = this.people.map((person) =>
					person.id === intent.id ? { ...person, disabledAt: NOW } : person
				);

				return { kind: 'success' };
			default:
				return { kind: 'error', reason: 'unavailable' };
		}
	}
}

function data<
	R extends
	| 'users'
	| 'user'
	| 'userPhotos'
	| 'mailDeliveries'
	| 'affiliations'
	| 'roleBindings'
	| 'userSessions'
	| 'roles'
	| 'academicUnits'
	| 'unitClasses'
	| 'unitChildren'
	| 'assistantProfiles'
	| 'academicPeriods'
	| 'institution'
	| 'settingsSchema'
	| 'settings'
	| 'settingsStatus'
	| 'settingsPreview'
	| 'systemLocales'
	| 'assistantProviders'
	| 'assistantModels'
	| 'desktopCompatibility'
	| 'desktopReleases'
	| 'academicPreviews'
	| 'academicPreview'
	| 'class'
>(resource: R, value: unknown): AdministrationResponse {
	return { kind: 'data', data: { resource, value } as never };
}

/** Administration pages against a scripted server: lists, paging, refusals and changes. */
export async function runAdministrationTests(document: Document): Promise<void> {
	const host = document.createElement('div');
	const background = document.createElement('div');
	host.style.cssText = 'position: relative; inline-size: 1100px; block-size: 760px;';
	document.body.append(host, background);
	const overlays = new WorkbenchOverlayHost(host, background);
	const administration = new FakeAdministration();
	const opened: string[] = [];
	// One saved view of Users, kept in the settings as the account would keep it.
	let settingsSource = JSON.stringify({
		'administration.lists': { userViews: [{ name: 'Active people', filter: { status: 'active' } }] }
	});
	let settingsRevision = 1;
	const settingsProjection = (): UserSettingsProjection => ({
		source: settingsSource,
		revision: `r${settingsRevision}`,
		availability: 'available',
		writable: true,
		presentation: {
			windowTheme: 'system',
			highContrast: false,
			zoomPercent: 100,
			reducedMotion: true,
			appFont: 'ibm-plex-sans'
		}
	});
	const settings: SettingsRendererClient = {
		projection: async () => settingsProjection(),
		preview: async () => { },
		cancelPreview: async () => { },
		commit: async (intent) => {
			settingsSource = intent.source;
			settingsRevision++;

			return { kind: 'success', projection: settingsProjection() };
		},
		onDidChange: () => () => { }
	};
	const services = createAccountTestServices({
		document,
		account: refuse,
		administration,
		settings,
		openAdministration: (page, subject) =>
			opened.push(subject === undefined ? page : `${page}/${subject}`),
		localization: createLocalization({
			requestedLocale: 'en',
			messages: [...Object.values(pageMessages), ...Object.values(administrationMessages)]
		}),
		binding: {
			kind: 'authenticated',
			windowId: 'test:administration',
			institutionOrigin: 'https://northfield.example',
			principalId: 'y'.repeat(26),
			sessionId: 'b'.repeat(26),
			initialDestination: 'administration',
			identity: {
				principalId: 'y'.repeat(26),
				sessionId: 'b'.repeat(26),
				institutionOrigin: 'https://northfield.example',
				institutionName: 'Northfield University',
				displayName: 'Amara Okafor',
				availableProductAreas: ['administration'],
				noCurrentAffiliation: false,
				noAssignedAccess: false
			}
		},
		overlays,
		now: () => NOW
	});
	const pane = services.instantiationService.createInstance(AdministrationPane, document);
	host.append(pane.element);
	const root = pane.element;

	const assign = (page: AdministrationPage, subject?: string): void => {
		const model: AdministrationModel = {
			page,
			subject,
			item: {
				typeId: 'prctr.authenticated.administration',
				logicalIdentity: subject === undefined ? page : `${page}/${subject}`,
				presentation: { title: page, accessibleLabel: page },
				closable: false,
				restorable: false,
				onDidChangePresentation: Events.None,
				matches() {
					return false;
				}
			},
			dispose() { }
		};
		pane.setItem(model, CancellationToken.None);
		pane.setVisible(true);
	};

	const wait = async (predicate: () => boolean, what: string): Promise<void> => {
		for (let i = 0; i < 80; i++) {
			if (predicate()) { return; }
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}

		throw new Error(`Administration page did not settle: ${what}\n${root.textContent ?? ''}`);
	};

	const rows = (): HTMLTableRowElement[] => [
		...root.querySelectorAll<HTMLTableRowElement>('tbody tr')
	];
	const visibleText = (selector: string): string[] =>
		[...root.querySelectorAll<HTMLElement>(selector)]
			.filter((element) => element.closest('[hidden]') === null)
			.map((element) => element.textContent ?? '');
	const button = (text: string, scope: ParentNode = root): HTMLButtonElement | undefined =>
		[...scope.querySelectorAll<HTMLButtonElement>('button')].find(
			(candidate) =>
				candidate.textContent?.trim() === text && candidate.closest('[hidden]') === null
		);

	try {
		// Users: ten rows a page, Next by the server's cursor, no empty notice beside rows.
		const photo = Promise.withResolvers<AdministrationResponse>();
		administration.photo = photo.promise;
		administration.people = [user(1, { photoKind: 'custom' }), user(2, { photoKind: 'custom' }), ...administration.people.slice(2)];
		assign('users');
		await wait(() => rows().length === 10, 'first page of users');
		check(
			visibleText('.prctr-page-section__state-text').length === 0,
			'A list with rows shows no empty notice'
		);
		check(rows()[0]?.textContent?.includes('Person 1'), 'Users are listed in order');
		check(!administration.intents.some((intent) => intent.kind === 'users' && intent.neverSignedIn), 'The directory supplies the filter permissions without a second lookup');
		const row = rows()[0]!;
		const control = row.querySelector<HTMLInputElement>('input')!;
		control.focus();
		const picture = document.createElement('canvas').toDataURL('image/jpeg');
		const drawn = `data:image/svg+xml;base64,${btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#E3EEF9"/></svg>')}`;
		photo.resolve(data('userPhotos', {
			items: [
				{ userId: id(1), dataUrl: picture },
				{ userId: id(2), dataUrl: picture },
				{ userId: id(3), dataUrl: drawn }
			]
		}));
		await wait(() => (row.querySelector('img')?.naturalWidth ?? 0) > 0, 'custom JPEG user image');
		check(rows()[0] === row && document.activeElement === control, 'Image arrival keeps the row and its focus');
		const pictureReads = administration.intents.filter((intent) => intent.kind === 'userPhotos');
		check(pictureReads.length === 1 && pictureReads[0]?.userIds.length === 10, 'One batch requests every picture on the page');
		check(!administration.intents.some((intent) => intent.kind === 'userPhoto'), 'The list never reads each avatar separately');
		check(rows()[2]?.querySelector('img')?.getAttribute('src') === drawn, 'A default picture shows as the server drew it');

		// The list changes on the server while it is open: a person joins, another leaves, and
		// the row menu's change reads the list again.
		const everyone = administration.people;
		administration.people = [user(15), ...everyone.filter((person) => person.id !== id(3))];
		rows()[3]!.querySelector<HTMLButtonElement>('.prctr-admin-list__more')!.click();
		await wait(() => document.querySelector('[role="menuitem"]') !== null, 'the row menu');
		[...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((item) => item.textContent?.includes('Disable account'))!
			.click();
		await wait(() => host.querySelector('dialog[open]') !== null, 'the row’s disable confirmation');
		button('Disable account', host.querySelector('dialog[open]')!)!.click();
		const note = (): string => visibleText('.prctr-admin-list__changed-text').join();
		await wait(() => note() === 'This list changed since you opened it.', 'the list-changed note');
		const held = rows()[2]!;
		check(
			rows().length === 10 &&
			rows()[0]?.textContent?.includes('Person 1') === true &&
			held.textContent?.includes('Person 3') === true,
			'The rows stay where they were'
		);
		check(
			held.dataset.held === 'true' && held.textContent?.includes('No longer in this list') === true,
			'The row that left stays, labelled'
		);
		check(held.querySelector<HTMLButtonElement>('.prctr-admin-list__more')?.disabled === true, 'A held row’s actions are off');
		check(rows()[3]?.textContent?.includes('Disabled') === true, 'A row that stays shows its new values');
		check(!rows().some((candidate) => candidate.textContent?.includes('Person 15')), 'A new row waits for Show changes');
		check(visibleText('.prctr-admin-list__range').join().includes('1–10 of 14'), 'The range counts the server’s rows, not the held one');
		button('Show changes')!.click();
		await wait(() => rows()[0]?.textContent?.includes('Person 15') === true, 'the list as the server has it');
		check(note() === '' && !rows().some((candidate) => candidate.dataset.held === 'true'), 'Show changes clears the note and the held row');
		administration.people = everyone;
		administration.intents.splice(0, administration.intents.length, ...administration.intents.filter((intent) => intent.kind !== 'disableUser'));
		button('Next')?.click();
		await wait(() => rows().length === 4, 'second page of users');
		const second = administration.intents.filter((intent) => intent.kind === 'users').at(-1);
		check(
			second?.kind === 'users' && second.cursor === 'page-10',
			'Next sends the server cursor'
		);
		check(
			rows()[0]?.textContent?.includes('Person 11'),
			'The second page starts after the first'
		);

		// A whole page chosen from a longer list offers everyone matching; nothing is sent.
		root.querySelector<HTMLInputElement>('thead .prctr-admin-list__select')!.click();
		const link = (): HTMLButtonElement | null =>
			root.querySelector<HTMLButtonElement>('.prctr-page-filters__link:not([hidden])');
		await wait(() => link() !== null, 'select all matching link');
		check(
			link()!.textContent === 'Select all 14 matching these filters',
			'The link names everyone the filters match'
		);
		const before = administration.intents.length;
		link()!.click();
		await wait(
			() => visibleText('.prctr-page-filters__count').join() === 'All 14 matching',
			'everyone chosen'
		);
		check(administration.intents.length === before, 'Choosing everyone sends nothing');
		button('Clear selection')!.click();
		await wait(() => link() === null, 'selection cleared');

		// Search reads from the first page with the query.
		const search = root.querySelector<HTMLInputElement>('input[type="search"]')!;
		search.value = 'Person 3';
		search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(() => rows().length === 1, 'search results');
		const searched = administration.intents.filter((intent) => intent.kind === 'users').at(-1);
		check(
			searched?.kind === 'users' &&
			searched.q === 'Person 3' &&
			searched.cursor === undefined,
			'A search starts from page one'
		);

		search.value = '';
		search.dispatchEvent(new Event('input', { bubbles: true }));
		check(button('Clear filters') === undefined, 'Erasing the search immediately clears the active search filter');
		await wait(() => rows().length === 10, 'first page after erasing the search');
		search.value = 'Person 3';
		search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(() => rows().length === 1, 'search after clearing');

		// A name opens that person beside the list; Open full page goes to their page.
		const side = (): HTMLElement | null =>
			root.querySelector<HTMLElement>('.prctr-page-pane__side:not([hidden])');
		root.querySelector<HTMLButtonElement>('.prctr-admin-list__open')!.click();
		await wait(
			() =>
				side()?.querySelector('.prctr-page-side-record__title')?.textContent === 'Person 3',
			'side panel'
		);
		check(opened.at(-1) !== `user/${id(3)}`, 'A name opens the side panel, not the page');
		button('Open full page', side()!)!.click();
		check(opened.at(-1) === `user/${id(3)}`, 'Open full page opens that person’s page');

		administration.institutionWide = false;
		assign('users');
		await wait(() => rows().length === 10, 'scoped directory');
		check(button('More filters') === undefined, 'Scoped viewers keep only the permitted filters');
		administration.institutionWide = true;

		// A refusal is calm: no rows, no retry.
		administration.refuseUsers = true;
		assign('users');
		await wait(
			() =>
				visibleText('.prctr-page-section__state-text').some((text) =>
					text.includes('don’t have access')
				),
			'refusal'
		);
		check(button('Try again') === undefined, 'A refusal offers no retry');
		administration.refuseUsers = false;

		// A default picture is read like a custom one: the server draws it.
		assign('user', id(3));
		await wait(() => root.querySelector('h1')?.textContent === 'Person 3', 'default-picture user heading');
		check(
			administration.intents.some((intent) => intent.kind === 'userPhoto' && intent.userId === id(3)),
			'A default picture is read too'
		);

		// One user: heading, trail, profile, and an affiliation row without an empty notice.
		assign('user', id(2));
		await wait(() => root.querySelector('h1')?.textContent === 'Person 2', 'user heading');
		check(
			visibleText('.prctr-page-pane__trail-step').join() === 'Users',
			'The trail leads back to Users'
		);
		check(
			visibleText('.prctr-page-pane__status').join() === '',
			'An active account shows no status word'
		);
		check(
			visibleText('.prctr-page-pane__record span').some((text) => text.startsWith('Since')),
			'The record line says since when'
		);
		await wait(
			() => visibleText('.prctr-page-row__title').includes('Student'),
			'affiliation row'
		);
		// A date opens a calendar inside the dialog, picks by keyboard, and can be typed.
		const addAffiliation = (): HTMLButtonElement | undefined =>
			[...root.querySelectorAll<HTMLButtonElement>('button')].find(
				(candidate) => candidate.textContent?.includes('Add affiliation') === true && candidate.closest('[hidden]') === null
			);
		await wait(() => addAffiliation() !== undefined, 'add affiliation button');
		addAffiliation()!.click();
		const affiliationForm = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => affiliationForm()?.querySelector('[aria-label^="From"]') !== null && affiliationForm() !== null, 'affiliation form');
		const starts = affiliationForm()!.querySelector<HTMLButtonElement>('[aria-label^="From"]')!;
		check(starts.textContent === 'Today · 7 Nov 2026', 'A date says when it is today');
		starts.click();
		await wait(() => document.querySelector('.prctr-calendar') !== null, 'the calendar');
		const focusedDay = (): HTMLElement => document.activeElement as HTMLElement;
		check(
			focusedDay().getAttribute('aria-current') === 'date' &&
			document.querySelector('.prctr-menu[data-kind="panel"]')?.getAttribute('role') === 'dialog' &&
			starts.getAttribute('aria-expanded') === 'true',
			'The calendar opens on today, with focus on it'
		);
		focusedDay().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
		focusedDay().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(() => document.querySelector('.prctr-calendar') === null, 'the calendar closes');
		const startsNow = affiliationForm()!.querySelector<HTMLButtonElement>('[aria-label^="From"]')!;
		check(
			startsNow.textContent === 'Sat 14 Nov 2026' && document.activeElement === startsNow,
			'A week on is picked by keyboard, and focus returns to the field'
		);
		const ends = affiliationForm()!.querySelector<HTMLButtonElement>('[aria-label^="Until"]')!;
		check(ends.textContent === 'No end date', 'An optional end starts open');
		ends.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
		const typedEnd = (): HTMLInputElement | null => affiliationForm()!.querySelector('.prctr-date-picker__input');
		await wait(() => typedEnd() !== null, 'the end typed in place');
		typedEnd()!.value = '31/02/2027';
		typedEnd()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(
			() => affiliationForm()!.textContent?.includes('February 2027 has 28 days.') === true,
			'a day February lacks'
		);
		typedEnd()!.value = '28/02/2027';
		typedEnd()!.dispatchEvent(new Event('input', { bubbles: true }));
		typedEnd()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(
			() => affiliationForm()!.querySelector('[aria-label^="Until"]')?.textContent === 'Sun 28 Feb 2027',
			'the typed end kept'
		);
		check(
			!affiliationForm()!.textContent!.includes('February 2027 has 28 days.'),
			'A right date clears what was said'
		);
		[...affiliationForm()!.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.trim() === 'Cancel')!
			.click();
		await wait(() => affiliationForm() === null, 'affiliation form closed');

		check(
			!visibleText('.prctr-page-section__state-text').includes('No affiliations yet.'),
			'An affiliation list with a row shows no empty notice'
		);

		// Disabling asks first, then sends the change and shows the new status.
		const more = root.querySelector<HTMLButtonElement>('.prctr-page-menu-button')!;
		more.click();
		const disable = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(
			(item) => item.textContent?.includes('Disable account')
		);
		check(disable, 'The user menu offers Disable account');
		disable.click();
		const dialog = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => dialog() !== null, 'disable confirmation');
		check(
			!administration.intents.some((intent) => intent.kind === 'disableUser'),
			'Nothing changes before confirming'
		);
		button('Disable account', dialog()!)!.click();
		await wait(
			() => visibleText('.prctr-page-pane__status').join() === 'Disabled',
			'disabled status'
		);
		check(
			administration.intents.some(
				(intent) => intent.kind === 'disableUser' && intent.id === id(2)
			),
			'The change names the person'
		);

		// The overview's figures do not wait for the bounced-mail figure, which is read on its own.
		const bounced = Promise.withResolvers<AdministrationResponse>();
		administration.mail = bounced.promise;
		assign('overview');
		const stat = (label: string): string | undefined =>
			[...root.querySelectorAll('.prctr-page-stats__stat')]
				.find((item) => item.querySelector('.prctr-page-stats__label')?.textContent === label)
				?.querySelector('.prctr-page-stats__value')?.textContent ?? undefined;
		await wait(() => (stat('People') ?? '') !== '', 'the people figure');
		check(stat('Email failed') === '', 'The bounced-mail figure is still a placeholder');
		bounced.resolve(data('mailDeliveries', { items: [], total: 3 }));
		await wait(() => stat('Email failed') === '3', 'the bounced-mail figure');
		administration.mail = undefined;

		// Every page opens and settles, even where the scripted server refuses its reads.
		for (const page of [
			'overview',
			'invitations',
			'imports',
			'structure',
			'periods',
			'roles',
			'policy',
			'audits',
			'retention',
			'jobs',
			'mail',
			'keys',
			'serverSettings'
		] as const) {
			assign(page);
			await new Promise<void>((resolve) => setTimeout(resolve, 30));
			check((root.querySelector('h1')?.textContent ?? '') !== '', `${page} has a heading`);
		}

		// A person filter opens a popover: Anyone first, then the people a search finds.
		assign('audits');
		const byPill = (): HTMLButtonElement | undefined =>
			[...root.querySelectorAll<HTMLButtonElement>('.prctr-filter-pill__button')].find(
				(pill) => pill.querySelector('.prctr-filter-pill__label')?.textContent === 'By'
			);
		await wait(() => byPill() !== undefined, 'the By filter');
		byPill()!.click();
		const findField = (): HTMLInputElement | null =>
			document.querySelector<HTMLInputElement>('.prctr-find-list__input');
		await wait(() => findField() !== null && document.activeElement === findField(), 'the person finder, focused');
		check(
			document.querySelector('.prctr-find-list [role="option"][aria-checked="true"]')?.textContent === 'Anyone',
			'Before typing, Anyone is ticked'
		);
		findField()!.value = 'Person 3';
		findField()!.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(
			() => document.querySelector('.prctr-find-list [role="option"]')?.textContent?.includes('Person 3') === true,
			'people found'
		);
		check(
			administration.intents.some((intent) => intent.kind === 'userPhotos' && intent.userIds.includes(id(3))),
			'A search asks for a default picture too'
		);
		findField()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		await wait(() => byPill()?.textContent?.includes('Person 3') === true, 'the pill names the person');
		const clearBy = root.querySelector<HTMLButtonElement>('[aria-label="Clear By"]');
		check(clearBy !== null && !clearBy.hidden, 'A chosen person can be cleared from the pill');
		check(button('Clear filters') !== undefined, 'The bar offers to clear its filters');
		clearBy.click();
		await wait(() => byPill()?.textContent?.includes('Anyone') === true, 'the person cleared');

		// A period can be a custom range, which narrows the list on both sides.
		const periodPill = [...root.querySelectorAll<HTMLButtonElement>('.prctr-filter-pill__button')].find(
			(pill) => pill.querySelector('.prctr-filter-pill__label')?.textContent === 'Period'
		);
		check(periodPill !== undefined, 'The Period filter is in the bar');
		periodPill.click();
		const customRange = [
			...[...document.querySelectorAll<HTMLElement>('.prctr-menu')].at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')
		].find((item) => item.textContent?.trim() === 'Custom range…');
		check(customRange !== undefined, 'The period offers a custom range');
		customRange.click();
		await wait(() => document.querySelectorAll('.prctr-calendar [role="grid"]').length === 2, 'the range chooser');
		const openDay = (index: number): HTMLButtonElement =>
			[...document.querySelectorAll<HTMLButtonElement>('.prctr-calendar__day:not([disabled])')][index]!;
		openDay(0).click();
		openDay(2).click();
		[...document.querySelectorAll<HTMLButtonElement>('.prctr-range-picker__footer button')]
			.find((candidate) => candidate.textContent?.trim() === 'Apply')!
			.click();
		await wait(() => periodPill.textContent?.includes('–') === true, 'the pill names the range');
		const ranged = administration.intents.filter((intent) => intent.kind === 'audits').at(-1);
		check(
			ranged?.kind === 'audits' && ranged.createdAfter !== undefined && ranged.createdBefore !== undefined,
			'A custom range sends both of its bounds'
		);

		// A saved view whose filters change says so, and its tab's menu keeps or removes it.
		assign('users');
		const viewTab = (): HTMLElement | undefined =>
			[...root.querySelectorAll<HTMLElement>('[role="tab"]')].find((tab) =>
				tab.textContent?.startsWith('Active people')
			);
		await wait(() => viewTab() !== undefined, 'the saved view’s tab');
		viewTab()!.click();
		const statusPill = (): HTMLButtonElement | undefined =>
			[...root.querySelectorAll<HTMLButtonElement>('.prctr-filter-pill__button')].find(
				(pill) => pill.querySelector('.prctr-filter-pill__label')?.textContent === 'Status'
			);
		await wait(() => statusPill()?.textContent?.includes('Active') === true, 'the view’s filters in the bar');
		check(button('Save changes') === undefined, 'A view as it was saved offers nothing to save');
		statusPill()!.click();
		const lastMenu = (): HTMLElement => [...document.querySelectorAll<HTMLElement>('.prctr-menu')].at(-1)!;
		[...lastMenu().querySelectorAll<HTMLElement>('[role="menuitemcheckbox"]')]
			.find((item) => item.textContent?.trim() === 'Any')!
			.click();
		await wait(() => button('Save changes') !== undefined, 'Reset and Save changes');
		check(
			viewTab()!.querySelector('[aria-label="Changed"]:not([hidden])') !== null,
			'The changed view’s tab carries a dot'
		);
		viewTab()!.click();
		const viewMenu = (): string[] =>
			[...lastMenu().querySelectorAll<HTMLElement>('[role="menuitem"]')].map((item) => item.textContent?.trim() ?? '');
		await wait(() => viewMenu().includes('Remove view'), 'the view’s menu');
		check(
			viewMenu().join('|') === 'Rename…|Save changes|Save as new view…|Remove view',
			'The view’s menu renames, saves and removes it'
		);
		[...lastMenu().querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((item) => item.textContent?.trim() === 'Remove view')!
			.click();
		await wait(() => viewTab() === undefined, 'the view removed');
		const undo = (): HTMLButtonElement | undefined =>
			[...host.querySelectorAll<HTMLButtonElement>('button')].find((candidate) => candidate.textContent?.trim() === 'Undo');
		await wait(() => undo() !== undefined, 'Undo in the toast');
		undo()!.click();
		await wait(() => viewTab()?.getAttribute('aria-selected') === 'true', 'the view back, and shown');

		// A host's token is typed hidden; changing the address it is bound to asks for it again.
		assign('serverSettings', 'Metrics');
		const executionLink = (): HTMLElement | undefined =>
			[...root.querySelectorAll<HTMLElement>('a, button')].find(
				(candidate) => candidate.textContent?.trim() === 'Code execution'
			);
		await wait(() => executionLink() !== undefined, 'the Code execution category');
		executionLink()!.click();
		const hostMenu = (): HTMLButtonElement | null =>
			root.querySelector<HTMLButtonElement>('[aria-label="Actions for gpu-1"]');
		await wait(() => hostMenu() !== null, 'the host’s row');
		hostMenu()!.click();
		[...[...document.querySelectorAll<HTMLElement>('.prctr-menu')].at(-1)!.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((item) => item.textContent?.trim() === 'Edit')!
			.click();
		const hostDialog = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => hostDialog()?.querySelector('input[type="password"]') !== null && hostDialog() !== null, 'the host dialog');
		const token = hostDialog()!.querySelector<HTMLInputElement>('input[type="password"]')!;
		check(token.placeholder === 'Kept as it is', 'A kept token says so, and is never filled in');
		const address = [...hostDialog()!.querySelectorAll<HTMLInputElement>('input')].find(
			(input) => input.value === 'gpu-1.example:7443'
		)!;
		address.value = 'gpu-9.example:7443';
		address.dispatchEvent(new Event('input', { bubbles: true }));
		button('Apply', hostDialog()!)!.click();
		await wait(
			() => hostDialog()?.textContent?.includes('The address changed, so type the token again.') === true,
			'the token asked again'
		);
		token.value = 'new-token';
		token.dispatchEvent(new Event('input', { bubbles: true }));
		const show = [...hostDialog()!.querySelectorAll<HTMLButtonElement>('button')].find(
			(candidate) => candidate.textContent === 'Show'
		);
		check(show !== undefined, 'A typed token can be shown');
		show.click();
		check(token.type === 'text' && show.textContent === 'Hide', 'Shown, it reads Hide');
		button('Apply', hostDialog()!)!.click();
		await wait(() => hostDialog() === null, 'the host changed in the draft');
		await wait(
			() => root.querySelector('tr[data-marked="true"]')?.textContent?.includes('Changed') === true,
			'the changed host marked until saved'
		);

		// The default language is chosen from the server's languages, found by name or tag.
		const languageLink = (): HTMLElement | undefined =>
			[...root.querySelectorAll<HTMLElement>('a, button')].find((candidate) => candidate.textContent?.trim() === 'Language');
		await wait(() => languageLink() !== undefined, 'the Language category');
		languageLink()!.click();
		const language = (): HTMLButtonElement | null =>
			root.querySelector<HTMLButtonElement>('.prctr-list-picker__trigger[aria-label^="Default language"]');
		await wait(() => language() !== null && !language()!.disabled, 'the default language, once the list is read');
		check(language()!.textContent?.includes('English'), 'The language reads by its name');
		language()!.click();
		const find = (): HTMLInputElement | null =>
			[...document.querySelectorAll('.prctr-menu')].at(-1)?.querySelector<HTMLInputElement>('.prctr-find-list__input') ?? null;
		await wait(() => find() !== null, 'the language list');
		find()!.value = 'fr';
		find()!.dispatchEvent(new Event('input', { bubbles: true }));
		const options = [...[...document.querySelectorAll('.prctr-menu')].at(-1)!.querySelectorAll<HTMLElement>('[role="option"]')];
		check(
			options.map((option) => option.querySelector('.prctr-find-list__hint')?.textContent).join(',') === 'fr-CA,fr-FR',
			'Typing a tag finds the languages it begins'
		);
		options[0]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await wait(() => language()?.textContent?.includes('Français (Canada)') === true, 'the language chosen');
		await wait(() => button('Review 1 change') !== undefined, 'the language waiting for review');
		button('Discard')!.click();
		await wait(() => button('Review 1 change') === undefined, 'the language change discarded');

		// A change that applies at once opens the review, which says so and offers to save it.
		assign('serverSettings', 'Metrics');
		const toggle = (): HTMLButtonElement | null =>
			root.querySelector<HTMLButtonElement>('[role="switch"][aria-label="Metrics endpoint"]');
		await wait(() => toggle() !== null, 'Metrics endpoint switch');
		toggle()!.click();
		await wait(() => button('Review 1 change') !== undefined, 'review button with one change');
		button('Review 1 change')!.click();
		const review = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => review() !== null, 'review of a live change');
		check(
			review()!.textContent?.includes('It applies at once on every server.'),
			'The review says a live change applies at once'
		);
		check(button('Save change', review()!) !== undefined, 'The review offers to save the change');
		check(
			administration.intents.some((intent) => intent.kind === 'previewSettings') &&
			!administration.intents.some((intent) => intent.kind === 'saveSettings'),
			'Reviewing asks the server what the change would do, and saves nothing'
		);
		button('Cancel', review()!)!.click();
		await wait(() => review() === null, 'review closed');

		// A build to block is chosen from the server's builds; one already blocked can't be chosen.
		assign('desktop');
		await wait(() => button('Block a build') !== undefined, 'Block a build');
		button('Block a build')!.click();
		const blockDialog = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		const buildField = (): HTMLButtonElement | null =>
			blockDialog()?.querySelector<HTMLButtonElement>('.prctr-list-picker__trigger') ?? null;
		await wait(() => buildField() !== null, 'the block dialog');
		check(button('Block build', blockDialog()!)?.disabled === true, 'Block build waits until a build is chosen');
		buildField()!.click();
		const buildList = (): readonly HTMLElement[] => [
			...([...document.querySelectorAll('.prctr-menu')].at(-1)?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])
		];
		await wait(() => buildList().length === 2, 'the server’s builds');
		check(buildList()[1]!.getAttribute('aria-disabled') === 'true', 'A blocked build is listed but can’t be chosen');
		buildList()[0]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await wait(() => buildField()?.textContent?.includes('b-new') === true, 'the build chosen');
		check(button('Block build', blockDialog()!)?.disabled === false, 'Once chosen, the build can be blocked');
		button('Cancel', blockDialog()!)!.click();
		await wait(() => blockDialog() === null, 'the block dialog closed');

		// An exam limit is chosen from suggested values, or typed and checked against the range.
		assign('institution');
		const trigger = (): HTMLButtonElement | null =>
			root.querySelector<HTMLButtonElement>(
				'[data-setting="resourceMaximumCount"] .prctr-value-picker__trigger'
			);
		await wait(() => trigger() !== null, 'files for candidates picker');
		check(trigger()!.textContent?.includes('10 files'), 'The limit reads in words');
		trigger()!.click();
		const menuItem = (text: string): HTMLElement | undefined =>
			[...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"], [role="menuitem"]')].find(
				(item) => item.textContent?.includes(text)
			);
		await wait(() => menuItem('Custom value…') !== undefined, 'limit menu');
		check(menuItem('100 files')?.textContent?.includes('Largest allowed'), 'The maximum is marked');
		menuItem('20 files')!.click();
		await wait(() => trigger()?.textContent?.includes('20 files') === true, 'chosen limit');
		check(button('Save changes') !== undefined && !button('Save changes')!.disabled, 'A chosen limit can be saved');

		trigger()!.click();
		await wait(() => menuItem('Custom value…') !== undefined, 'limit menu again');
		menuItem('Custom value…')!.click();
		const typed = (): HTMLInputElement | null =>
			root.querySelector<HTMLInputElement>('[data-setting="resourceMaximumCount"] .prctr-value-picker__field input');
		await wait(() => typed() !== null, 'custom value field');
		typed()!.value = '500';
		typed()!.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(
			() => visibleText('.prctr-page-settings__description').includes('Files for candidates can be at most 100 files.'),
			'too large error'
		);
		check(button('Save changes')!.disabled, 'An out-of-range limit can’t be saved');
		root.querySelector<HTMLInputElement>('[data-setting="resourceMaximumCount"] .prctr-value-picker__field input')!
			.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await wait(() => trigger()?.textContent?.includes('20 files') === true, 'typing cancelled');

		// The description grows in place, counts as it nears the most the server keeps, and refuses more.
		const description = (): HTMLTextAreaElement | null =>
			root.querySelector<HTMLTextAreaElement>('[data-setting="description"] textarea');
		const count = (): HTMLElement | null =>
			root.querySelector<HTMLElement>('[data-setting="description"] .prctr-text-area__count');
		check(
			root.querySelector('[data-setting="description"]')?.getAttribute('data-stacked') === 'true',
			'The description sits under its title'
		);
		check(count()?.hidden === true, 'A short description shows no count');
		description()!.focus();
		description()!.value = 'x'.repeat(1025);
		description()!.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(
			() => visibleText('.prctr-page-settings__description').includes('Description can be at most 1,024 characters.'),
			'description too long'
		);
		check(count()?.textContent === '1,025 / 1,024' && count()?.dataset.over === 'true', 'The count says it is over');
		check(document.activeElement === description(), 'Typing keeps focus in the description');
		check(button('Save changes')!.disabled, 'A description over the limit can’t be saved');

		// A value field in a dialog opens its menu inside the dialog and refuses an out-of-range value.
		assign('assistants');
		const newProfile = (): HTMLButtonElement | undefined =>
			[...root.querySelectorAll<HTMLButtonElement>('button')].find(
				(candidate) => candidate.textContent?.includes('New profile') === true && candidate.closest('[hidden]') === null
			);
		await wait(() => newProfile() !== undefined, 'new profile button');
		newProfile()!.click();
		const form = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => form()?.querySelector('[aria-label^="Turns"]') !== null && form() !== null, 'profile form');
		// A profile's model is chosen from its provider's list, once a provider is chosen.
		const pickers = (): readonly HTMLButtonElement[] => [
			...(form()?.querySelectorAll<HTMLButtonElement>('.prctr-list-picker__trigger') ?? [])
		];
		await wait(() => pickers().length === 2 && !pickers()[0]!.disabled, 'the server’s providers');
		check(pickers()[1]!.disabled, 'Model waits for a provider');
		const saveProfile = (): HTMLButtonElement | undefined =>
			[...form()!.querySelectorAll<HTMLButtonElement>('button')].find((candidate) =>
				candidate.textContent?.includes('Save profile'));
		check(saveProfile()?.disabled === true, 'A profile waits for its provider and model');
		const profileChoices = (): readonly HTMLElement[] => [
			...([...document.querySelectorAll('.prctr-menu')].at(-1)?.querySelectorAll<HTMLElement>('[role="option"], [role="menuitemcheckbox"]') ?? [])
		];
		pickers()[0]!.click();
		await wait(() => profileChoices().length === 1, 'the provider list');
		profileChoices()[0]!.click();
		await wait(() => pickers()[0]!.textContent?.includes('Anthropic') === true, 'the provider chosen');
		await wait(() => !pickers()[1]!.disabled, 'the provider’s models');
		check(
			administration.intents.some((intent) => intent.kind === 'assistantModels' && intent.provider === 'anthropic'),
			'The models are read for the chosen provider'
		);
		pickers()[1]!.click();
		await wait(() => profileChoices().length === 1, 'the model list');
		profileChoices()[0]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await wait(() => pickers()[1]!.textContent?.includes('Model A') === true, 'the model chosen');
		check(saveProfile()?.disabled === false, 'With a provider and model, the profile can be saved');

		check(
			[...form()!.querySelectorAll('.prctr-value-picker__value')]
				.slice(0, 5)
				.map((value) => value.textContent)
				.join(', ') === '40 turns, 200 tool calls, 400,000 tokens, 60,000 tokens, 20 commands',
			'Assistant limits say what each one counts'
		);
		form()!.querySelector<HTMLButtonElement>('[aria-label^="Turns"]')!.click();
		await wait(() => form()!.querySelector('.prctr-menu') !== null, 'menu inside the dialog');
		[...form()!.querySelectorAll<HTMLElement>('[role="menuitem"]')]
			.find((item) => item.textContent?.includes('Custom value…'))!
			.click();
		const turns = (): HTMLInputElement | null => form()!.querySelector('.prctr-value-picker__field input');
		await wait(() => turns() !== null, 'turns typed in place');
		turns()!.value = '5000';
		turns()!.dispatchEvent(new Event('input', { bubbles: true }));
		[...form()!.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.includes('Save profile'))!
			.click();
		await wait(
			() => form()!.textContent?.includes('Turns can be at most 2,000.') === true,
			'out-of-range turns refused'
		);
		check(
			!administration.intents.some((intent) => intent.kind === 'createAssistantProfile'),
			'An out-of-range limit sends nothing'
		);
		[...form()!.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.trim() === 'Cancel')!
			.click();
		await wait(() => form() === null, 'profile form closed');

		// The period's dates are one field: two months, the first click the start, the second the end.
		assign('periods');
		const newPeriod = (): HTMLButtonElement | undefined =>
			[...root.querySelectorAll<HTMLButtonElement>('button')].find(
				(candidate) => candidate.textContent?.includes('New period') === true && candidate.closest('[hidden]') === null
			);
		await wait(() => newPeriod() !== undefined, 'new period button');
		newPeriod()!.click();
		await wait(() => form()?.querySelector('[aria-label^="Dates"]') !== null && form() !== null, 'period form');
		const datesField = form()!.querySelector<HTMLButtonElement>('[aria-label^="Dates"]')!;
		check(datesField.textContent === 'Choose the first and last day', 'The dates start unchosen');
		datesField.click();
		await wait(() => document.querySelectorAll('.prctr-calendar [role="grid"]').length === 2, 'two months');
		const rangeText = (): string => document.querySelector('.prctr-range-picker__text')?.textContent ?? '';
		const day = (label: string): HTMLElement =>
			document.querySelector<HTMLElement>(`.prctr-calendar__day[aria-label="${label}"]`)!;
		day('14 November 2026').click();
		check(rangeText() === '14 Nov – choose the last day', 'The first click sets the start');
		day('18 December 2026').click();
		check(rangeText() === '14 Nov – 18 Dec 2026 · 5 weeks', 'The second sets the end, and the footer says how long');
		[...document.querySelectorAll<HTMLButtonElement>('.prctr-range-picker__footer button')]
			.find((candidate) => candidate.textContent?.trim() === 'Done')!
			.click();
		await wait(() => document.querySelector('.prctr-calendar') === null, 'the range chooser closes');
		check(
			form()!.querySelector('[aria-label^="Dates"]')?.textContent === '14 Nov – 18 Dec 2026',
			'The field names the range'
		);
		[...form()!.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.trim() === 'Cancel')!
			.click();
		await wait(() => form() === null, 'period form closed');

		// A progression's classes are found by class or unit and grouped by period; To leaves out From.
		administration.classes = true;
		assign('progression');
		await wait(() => button('New progression') !== undefined, 'New progression');
		button('New progression')!.click();
		const classPickers = (): readonly HTMLButtonElement[] => [
			...(form()?.querySelectorAll<HTMLButtonElement>('.prctr-list-picker__trigger') ?? [])
		];
		await wait(() => classPickers().length === 2 && !classPickers()[1]!.disabled, 'the classes');
		const classList = (): readonly string[] => [
			...([...document.querySelectorAll('.prctr-menu')].at(-1)?.querySelectorAll<HTMLElement>('.prctr-find-list__heading, [role="option"] .prctr-find-list__label') ?? [])
		].map((line) => line.textContent ?? '');
		classPickers()[0]!.click();
		await wait(() => classList().length > 0, 'the From list');
		check(
			classList().join(', ') === '2025–26, Year 1 Computing, Year 1 Physics, 2026–27, Year 2 Computing',
			`From lists every class by period, earliest first (${classList().join(', ')})`
		);
		const findClass = (): HTMLInputElement | null => document.querySelector<HTMLInputElement>('.prctr-menu input');
		findClass()!.value = 'physics';
		findClass()!.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(() => classList().join(', ') === '2025–26, Year 1 Physics', 'a class found by its unit');
		findClass()!.value = '';
		findClass()!.dispatchEvent(new Event('input', { bubbles: true }));
		await wait(() => classList().length === 5, 'every class again');
		[...document.querySelectorAll<HTMLElement>('.prctr-menu [role="option"]')]
			.find((option) => option.textContent?.includes('Year 1 Computing'))!
			.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
		await wait(() => classPickers()[0]!.textContent?.includes('Year 1 Computing · 2025–26') === true, 'From chosen');
		check(form()!.textContent?.includes('32 students in Year 1 Computing'), 'The footnote counts who moves');
		classPickers()[1]!.click();
		await wait(() => classList().length > 0, 'the To list');
		check(
			classList().join(', ') === '2026–27, Year 2 Computing, 2025–26, Year 1 Physics',
			`To leaves out the class they're in and offers the later period first (${classList().join(', ')})`
		);
		document.querySelector<HTMLElement>('.prctr-menu input')!
			.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await wait(() => document.querySelector('.prctr-menu input') === null, 'the To list closed');
		[...form()!.querySelectorAll<HTMLButtonElement>('button')]
			.find((candidate) => candidate.textContent?.trim() === 'Cancel')!
			.click();
		await wait(() => form() === null, 'progression form closed');

		// A file dropped on the card is chosen and its rows counted; one over 10 MB is refused at once.
		assign('imports');
		await wait(() => button('Upload a file') !== undefined, 'Upload a file');
		button('Upload a file')!.click();
		const card = (): HTMLElement | null => form()?.querySelector<HTMLElement>('.prctr-admin-import-form__file-card') ?? null;
		await wait(() => card() !== null, 'the upload dialog');

		const drop = (file: File): void => {
			const transfer = new DataTransfer();
			transfer.items.add(file);
			card()!.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
			check(card()!.textContent?.includes('Drop the file to choose it'), 'A file over the card is offered to it');
			card()!.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
		};

		drop(new File(['email,first name,last name\na@example.edu,A,B\nc@example.edu,C,D\n'], 'year1.csv', { type: 'text/csv' }));
		await wait(() => card()!.textContent?.includes('2 rows') === true, 'the dropped file counted');
		check(card()!.textContent?.includes('year1.csv'), 'The card names the dropped file');
		drop(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'everyone.csv', { type: 'text/csv' }));
		await wait(
			() => form()!.textContent?.includes('That file is larger than 10 MB.') === true,
			'a file over 10 MB refused when chosen'
		);
		check(card()!.dataset.error === 'true', 'The card is marked');
		check(button('Upload and check', form()!)?.disabled === true, 'A file over 10 MB can’t be uploaded');
		button('Cancel', form()!)!.click();
		await wait(() => form() === null, 'upload dialog closed');

		assign('class', id(1));
		await wait(() => root.querySelector('h1')?.textContent !== '', 'class heading');
		assign('import', id(1));
		await wait(() => root.querySelector('h1')?.textContent !== '', 'import heading');

		// A change for many people: its toast follows it on every page, and Stop asks first.
		const enrolment = (
			previewId: string,
			classId: string,
			change: Partial<AdministrationValue<'academicPreview'>> = {}
		): AdministrationValue<'academicPreview'> => ({
			id: previewId,
			operation: 'class.enroll',
			state: 'executing',
			scopeType: 'class',
			scopeId: classId,
			filter: {},
			revision: 4,
			totalRows: 1284,
			succeededRows: 512,
			failedRows: 0,
			skippedRows: 15,
			noOpRows: 0,
			toProcess: 1269,
			processedRows: 512,
			startedAt: NOW,
			previewJobId: id(82),
			createdAt: NOW,
			updatedAt: NOW,
			expiresAt: NOW + DAY,
			...change
		});
		administration.classNames.set(id(81), 'Databases (CS204)');
		administration.classNames.set(id(84), 'Algorithms (CS210)');
		administration.previews.set(id(80), enrolment(id(80), id(81)));
		const runningChanges = services.instantiationService.invokeFunction((accessor) =>
			accessor.get(IRunningChangesService)
		);
		await runningChanges
			.refresh();
		const toast = (): HTMLElement | null => root.querySelector<HTMLElement>('.prctr-toast');
		const toastText = (part: string): string =>
			toast()?.querySelector(`.prctr-toast__${part}`)?.textContent ?? '';
		await wait(
			() => toastText('title') === 'Enrolling 1,269 people in Databases (CS204)',
			'the running change’s toast'
		);
		check(toastText('body') === '512 of 1,269 · You can keep working.', 'The toast counts the rows run');
		check(toast()?.dataset.tone === 'progress', 'It is work in progress');
		const fill = (): string => toast()!.querySelector<HTMLElement>('.prctr-toast__fill')!.style.transform;
		check(fill().startsWith('scaleX(0.40'), `The bar is two fifths full: ${fill()}`);
		const shown = toast();
		administration.pushPreview(id(80), { processedRows: 600, succeededRows: 600 });
		await wait(() => toastText('body') === '600 of 1,269 · You can keep working.', 'progress in place');
		check(toast() === shown, 'Progress updates the toast in place');

		button('Stop', toast()!)!.click();
		const stopDialog = (): HTMLDialogElement | null => host.querySelector('dialog[open]');
		await wait(() => stopDialog() !== null, 'the stop confirmation');
		check(
			stopDialog()!.textContent?.includes('Stop enrolling people in Databases (CS204)?') &&
			stopDialog()!.textContent?.includes(
				'The 600 already enrolled stay enrolled. The other 669 aren’t enrolled.'
			),
			'Stop says what stays and what doesn’t'
		);
		check(toast() === shown, 'The toast stays while Stop asks');
		button('Keep running', stopDialog()!)!.click();
		await wait(() => stopDialog() === null, 'Keep running closes it');
		check(!administration.intents.some((intent) => intent.kind === 'cancelAcademicPreview'), 'Keep running stops nothing');

		button('Stop', toast()!)!.click();
		await wait(() => stopDialog() !== null, 'the stop confirmation again');
		button('Stop', stopDialog()!)!.click();
		await wait(() => stopDialog() === null, 'Stop closes the confirmation');
		check(
			administration.intents.some(
				(intent) => intent.kind === 'cancelAcademicPreview' && intent.id === id(80)
			),
			'Stop cancels the change on the server'
		);
		administration.pushPreview(id(80), { state: 'canceled', processedRows: 602, succeededRows: 602, finishedAt: NOW });
		await wait(() => toastText('title') === 'Enrolling in Databases (CS204) stopped', 'the stopped toast');
		check(
			toastText('body') === '602 of 1,269 people were enrolled. The other 667 weren’t changed.',
			'The stopped toast says how many were changed'
		);
		const stopped = toast()!;
		stopped.querySelector<HTMLButtonElement>('.prctr-toast__close')!.click();

		// Two changes at once: a toast each, the newest lowest, and each ends in its own place.
		const toasts = (): HTMLElement[] =>
			[...root.querySelectorAll<HTMLElement>('.prctr-toast')].filter((item) => !item.inert);
		const titleOf = (item: HTMLElement | undefined): string =>
			item?.querySelector('.prctr-toast__title')?.textContent ?? '';
		await wait(() => toasts().length === 0, 'the stopped toast dismissed');
		administration.previews.set(id(85), enrolment(id(85), id(81), { startAt: NOW }));
		administration.previews.set(
			id(86),
			enrolment(id(86), id(84), { toProcess: 254, processedRows: 80, succeededRows: 80 })
		);
		await runningChanges.refresh();
		await wait(() => toasts().length === 2, 'a toast for each running change');
		check(
			titleOf(toasts()[0]) === 'Enrolling 1,269 people in Databases (CS204)' &&
			titleOf(toasts()[1]) === 'Enrolling 254 people in Algorithms (CS210)',
			`The newest change sits lowest: ${toasts().map(titleOf).join(' | ')}`
		);
		check(toasts().every((item) => button('Stop', item) !== null), 'Each can be stopped');

		administration.pushPreview(id(85), { state: 'completed', processedRows: 1269, succeededRows: 1269, finishedAt: NOW });
		await wait(() => titleOf(toasts()[0]) === '1,269 people enrolled in Databases (CS204)', 'the finished toast');
		check(toasts()[0]!.dataset.tone === 'success', 'Everyone changed is a success');
		check(
			toasts()[0]!.querySelector('.prctr-toast__body')?.textContent?.startsWith('They’re in the class from ') === true,
			'It says when they join the class'
		);
		check(toasts()[1]!.dataset.tone === 'progress', 'The other change keeps its toast');

		administration.pushPreview(id(86), {
			state: 'completed_with_errors',
			processedRows: 254,
			succeededRows: 249,
			failedRows: 5,
			finishedAt: NOW,
			summary: {
				willChange: 254,
				noOp: 0,
				skipped: 0,
				skipReasons: [],
				failed: 5,
				failureReasons: [{ reason: 'class_member.student_affiliation_required', rows: 5 }]
			}
		});
		const algorithms = (): HTMLElement | undefined =>
			toasts().find((item) => titleOf(item).includes('Algorithms'));
		await wait(() => titleOf(algorithms()) === '249 of 254 people enrolled in Algorithms (CS210)', 'the partly done toast');
		check(algorithms()!.dataset.tone === 'attention', 'Some not changed is worth a look');
		check(
			algorithms()!.querySelector('.prctr-toast__body')?.textContent ===
			'5 weren’t enrolled: their student affiliation ended while this ran.',
			'It says why the others weren’t enrolled'
		);

		// The job running a change failed: the toast says how far it got and opens Jobs.
		for (const item of toasts()) { item.querySelector<HTMLButtonElement>('.prctr-toast__close')!.click(); }
		await wait(() => toasts().length === 0, 'the finished toasts dismissed');
		administration.previews.set(id(87), enrolment(id(87), id(81)));
		await runningChanges.refresh();
		await wait(() => toasts().length === 1, 'the running change’s toast again');
		administration.pushPreview(id(87), { state: 'failed', finishedAt: NOW, failureCode: 'administration.unavailable' });
		await wait(
			() => titleOf(toasts()[0]) === 'Enrolling in Databases (CS204) stopped before it finished',
			'the failed toast'
		);
		check(toasts()[0]!.dataset.tone === 'failure', 'A failed job stays until dismissed');
		check(
			toasts()[0]!.querySelector('.prctr-toast__body')?.textContent ===
			'512 of 1,269 people were enrolled. The other 757 weren’t changed.',
			'It says how far the change got'
		);
		button('Open Jobs', toasts()[0]!)!.click();
		check(opened.at(-1) === 'jobs', 'Open Jobs opens the Jobs page');
		administration.previews.clear();
	} finally {
		pane.dispose();
		services.dispose();
		overlays.dispose();
		host.remove();
		background.remove();
	}
}
