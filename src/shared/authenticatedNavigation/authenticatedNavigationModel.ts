/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import type { ProductArea } from '../identity/authenticatedIdentity.js';

export const productDestinations = ['activity', 'management', 'administration'] as const;
export type ProductDestination = (typeof productDestinations)[number];
export type AuthenticatedDestination = ProductDestination | 'account';

export const activityViews = ['home', 'exams', 'results', 'exam'] as const;
export type ActivityView = (typeof activityViews)[number];
/** The Activity pages the sidebar lists; an exam's own page is opened from them. */
export const activitySidebarViews = ['home', 'exams', 'results'] as const;
export type ActivitySidebarView = (typeof activitySidebarViews)[number];
/** The sidebar page marked while one exam's page is shown. */
export const activityParents: Readonly<Partial<Record<ActivityView, ActivitySidebarView>>> =
	Object.freeze({ exam: 'exams' });

/** The Exams area's pages; an exam's and a sitting's are opened from the sidebar's lists. */
export const managementViews = [
	'exams',
	'live',
	'review',
	'schedule',
	'exam',
	'sitting',
	'submission',
	'transcript'
] as const;
export type ManagementView = (typeof managementViews)[number];
export const managementSidebarViews = ['exams', 'live', 'review', 'schedule'] as const;
export type ManagementSidebarView = (typeof managementSidebarViews)[number];
/** The sidebar page marked while an exam's or sitting's page is shown, unless opened from another. */
export const managementParents: Readonly<Partial<Record<ManagementView, ManagementSidebarView>>> =
	Object.freeze({ exam: 'exams', sitting: 'live', submission: 'review', transcript: 'review' });

export const accountPages = [
	'profile',
	'security',
	'sessions',
	'tokens',
	'history',
	'settings'
] as const;
export type AccountPage = (typeof accountPages)[number];

export const administrationPages = [
	'overview',
	'users',
	'user',
	'invitations',
	'imports',
	'import',
	'institution',
	'structure',
	'class',
	'periods',
	'progression',
	'progressionReview',
	'roles',
	'policy',
	'desktop',
	'integrations',
	'integration',
	'assistants',
	'environments',
	'audits',
	'retention',
	'retentionRecords',
	'jobs',
	'job',
	'mail',
	'keys',
	'serverStatus',
	'serverSettings'
] as const;
export type AdministrationPage = (typeof administrationPages)[number];

/** Pages about one record, opened from a list; each needs the record's id. */
const administrationSubjectPages: readonly AdministrationPage[] = [
	'user',
	'import',
	'class',
	'progressionReview',
	'job',
	'integration'
];

/** The list a record's page is opened from, which the sidebar marks while the record is shown. */
export const administrationParents: Readonly<
	Partial<Record<AdministrationPage, AdministrationPage>>
> = Object.freeze({
	user: 'users',
	import: 'imports',
	class: 'structure',
	progressionReview: 'progression',
	job: 'jobs',
	integration: 'integrations',
	retentionRecords: 'retention'
});

export function administrationPageNeedsSubject(page: AdministrationPage): boolean {
	return administrationSubjectPages.includes(page);
}

const areaDestinations: Readonly<Partial<Record<ProductArea, ProductDestination>>> = Object.freeze({
	student_activity: 'activity',
	exam_management: 'management',
	administration: 'administration'
});

/** One place in the window: an area or Account, and the page last chosen inside each. */
export interface AuthenticatedLocation {
	readonly destination: AuthenticatedDestination;
	readonly activityView: ActivityView;
	/** The sitting an exam's page shows. */
	readonly activitySubject: string | undefined;
	readonly managementView: ManagementView;
	/** The exam, or "exam/sitting", a record page of the Exams area shows. */
	readonly managementSubject: string | undefined;
	/** The sidebar list marked: the page itself, or the list its record was opened from. */
	readonly managementList: ManagementSidebarView;
	readonly accountPage: AccountPage;
	readonly administrationPage: AdministrationPage;
	/** The record an Administration record page shows, such as a user's id. */
	readonly administrationSubject: string | undefined;
}

export interface AuthenticatedLocationChange {
	readonly previous: AuthenticatedLocation;
	readonly current: AuthenticatedLocation;
}

const MAX_HISTORY = 50;

/**
 * Where AuthenticatedWindow is and how it got there. The server's available
 * product areas decide which destinations exist; they route, never authorize.
 * Back and forward skip places that are no longer available.
 */
export class AuthenticatedNavigationModel extends Disposable {
	private readonly changeEmitter = this._register(new Emitter<AuthenticatedLocationChange>());
	readonly onDidChange: Event<AuthenticatedLocationChange> = this.changeEmitter.event;

	private readonly historyEmitter = this._register(new Emitter<void>());
	/** Back or forward availability changed. */
	readonly onDidChangeHistory: Event<void> = this.historyEmitter.event;

	private readonly areasEmitter = this._register(new Emitter<void>());
	readonly onDidChangeAreas: Event<void> = this.areasEmitter.event;

	private available: readonly ProductDestination[];
	private current: AuthenticatedLocation;
	private readonly backStack: AuthenticatedLocation[] = [];
	private readonly forwardStack: AuthenticatedLocation[] = [];

	constructor(areas: readonly string[], initialDestination: string) {
		super();
		this.available = destinationsOf(areas);
		this.current = Object.freeze({
			destination: this.resolve(initialDestination),
			activityView: 'home',
			activitySubject: undefined,
			managementView: 'exams',
			managementSubject: undefined,
			managementList: 'exams',
			// Settings is an Account page; a window opened at Settings starts there.
			accountPage: initialDestination === 'settings' ? 'settings' : 'profile',
			administrationPage: 'overview',
			administrationSubject: undefined
		});
	}

	get location(): AuthenticatedLocation {
		return this.current;
	}

	get destinations(): readonly ProductDestination[] {
		return this.available;
	}

	get canGoBack(): boolean {
		return this.backStack.some((location) => this.isAvailable(location.destination));
	}

	get canGoForward(): boolean {
		return this.forwardStack.some((location) => this.isAvailable(location.destination));
	}

	isAvailable(destination: AuthenticatedDestination): boolean {
		return destination === 'account' || this.available.includes(destination);
	}

	/** Go somewhere new, remembering where the window was. Returns whether the location changed. */
	navigate(next: Partial<AuthenticatedLocation>): boolean {
		const target = this.locationFrom(next);
		if (sameLocation(target, this.current)) { return false; }
		this.backStack.push(this.current);
		if (this.backStack.length > MAX_HISTORY) { this.backStack.shift(); }
		this.forwardStack.length = 0;
		this.move(target);
		this.historyEmitter.fire();

		return true;
	}

	back(): boolean {
		return this.traverse(this.backStack, this.forwardStack);
	}

	forward(): boolean {
		return this.traverse(this.forwardStack, this.backStack);
	}

	/** Replace the available areas with a fresh server projection. */
	setAreas(areas: readonly string[]): void {
		const next = destinationsOf(areas);
		if (next.join() === this.available.join()) { return; }
		this.available = next;
		this.areasEmitter.fire();

		if (!this.isAvailable(this.current.destination)) { this.move(this.locationFrom({ destination: this.current.destination })); }

		this.historyEmitter.fire();
	}

	private traverse(from: AuthenticatedLocation[], to: AuthenticatedLocation[]): boolean {
		while (from.length > 0) {
			const candidate = from.pop()!;
			if (!this.isAvailable(candidate.destination)) { continue; }
			to.push(this.current);
			this.move(candidate);
			this.historyEmitter.fire();

			return true;
		}

		this.historyEmitter.fire();

		return false;
	}

	private move(target: AuthenticatedLocation): void {
		const previous = this.current;
		this.current = target;
		this.changeEmitter.fire({ previous, current: target });
	}

	private locationFrom(next: Partial<AuthenticatedLocation>): AuthenticatedLocation {
		const page = next.administrationPage ?? this.current.administrationPage;
		const subject =
			next.administrationPage === undefined
				? this.current.administrationSubject
				: next.administrationSubject;
		// A record page without its record shows the list it belongs to.
		const administration =
			administrationPageNeedsSubject(page) && subject === undefined
				? {
					administrationPage: administrationParents[page] ?? 'overview',
					administrationSubject: undefined
				}
				: {
					administrationPage: page,
					// Users may open narrowed to a role, as "role:⟨id⟩", and Settings at a category;
					// other lists take none.
					administrationSubject:
						administrationPageNeedsSubject(page) || page === 'users' || page === 'serverSettings'
							? subject
							: undefined
				};
		const view = next.activityView ?? this.current.activityView;
		const activitySubject =
			next.activityView === undefined ? this.current.activitySubject : next.activitySubject;
		// An exam's page without its sitting shows the list it belongs to.
		const activity =
			view === 'exam' && activitySubject === undefined
				? { activityView: activityParents[view] ?? 'home', activitySubject: undefined }
				: {
					activityView: view,
					activitySubject: view === 'exam' ? activitySubject : undefined
				};
		const managementView = next.managementView ?? this.current.managementView;
		const managementSubject =
			next.managementView === undefined
				? this.current.managementSubject
				: next.managementSubject;
		const record = managementParents[managementView] !== undefined;
		const management =
			record && managementSubject === undefined
				? {
					managementView: managementParents[managementView]!,
					managementSubject: undefined
				}
				: { managementView, managementSubject: record ? managementSubject : undefined };
		// A record keeps the list it was opened from marked, as a sitting opened from Schedule;
		// one opened from outside the Exams area marks the list it belongs to.
		const fromList =
			this.current.destination === 'management' &&
			(next.destination ?? this.current.destination) === 'management';
		const managementList: ManagementSidebarView =
			managementParents[management.managementView] === undefined
				? (management.managementView as ManagementSidebarView)
				: fromList && next.managementView !== undefined
					? this.current.managementList
					: next.managementView === undefined
						? this.current.managementList
						: managementParents[management.managementView]!;

		return Object.freeze({
			destination: this.resolve(next.destination ?? this.current.destination),
			...activity,
			...management,
			managementList,
			accountPage: next.accountPage ?? this.current.accountPage,
			...administration
		});
	}

	/** An unavailable destination falls back to the first available area, then to Account. */
	private resolve(destination: string): AuthenticatedDestination {
		if (destination === 'account' || destination === 'settings') { return 'account'; }
		const area = this.available.find((candidate) => candidate === destination);

		return area ?? this.available[0] ?? 'account';
	}
}

/** Product areas the server lists, in rail order; other listed areas, such as Account, are not destinations. */
function destinationsOf(areas: readonly string[]): readonly ProductDestination[] {
	return Object.freeze(
		productDestinations.filter((destination) =>
			areas.some(
				(area) =>
					Object.hasOwn(areaDestinations, area) &&
					areaDestinations[area as ProductArea] === destination
			)
		)
	);
}

function sameLocation(a: AuthenticatedLocation, b: AuthenticatedLocation): boolean {
	if (a.destination !== b.destination) { return false; }

	if (a.destination === 'activity') { return a.activityView === b.activityView && a.activitySubject === b.activitySubject; }

	if (a.destination === 'account') { return a.accountPage === b.accountPage; }

	if (a.destination === 'management') { return a.managementView === b.managementView && a.managementSubject === b.managementSubject; }

	if (a.destination === 'administration') {
		return (
			a.administrationPage === b.administrationPage &&
			a.administrationSubject === b.administrationSubject
		);
	}

	return true;
}
