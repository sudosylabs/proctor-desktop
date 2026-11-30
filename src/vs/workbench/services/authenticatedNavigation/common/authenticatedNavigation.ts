/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Event } from '../../../../base/common/event.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';
import type {
	AccountPage,
	ActivityView,
	ManagementView,
	AdministrationPage,
	AuthenticatedDestination
} from './authenticatedNavigationModel.js';

export {
	accountPages,
	activityViews,
	administrationPages,
	type AccountPage,
	type ActivityView,
	type ManagementView,
	type AdministrationPage,
	type AuthenticatedDestination
} from './authenticatedNavigationModel.js';

/** An Administration page, with the record it shows when it is a record's page. */
export interface AdministrationLocation {
	readonly page: AdministrationPage;
	readonly subject: string | undefined;
}

export const IAuthenticatedNavigationService = createDecorator<IAuthenticatedNavigationService>(
	'authenticatedNavigationService'
);

/** What the rail tells the person about their access or the connection. */
export interface ProductStatus {
	readonly tone: 'info' | 'problem';
	readonly title: string;
	readonly detail?: string;
	readonly retry?: () => void;
}

/** A count beside an Administration sidebar entry. */
export interface AdministrationCount {
	readonly count: number;
	readonly atLeast: boolean;
	readonly attention?: boolean;
	/** What the count is, as a screen reader says it: "2 failed jobs". */
	readonly label?: string;
}

/**
 * Where AuthenticatedWindow is. Product contributions assign the content area for
 * their own destinations when it changes; the frame owns the rail, sidebar and history.
 */
export interface IAuthenticatedNavigationService {
	readonly _serviceBrand: undefined;
	readonly current: AuthenticatedDestination;
	readonly activityView: ActivityView;
	/** The sitting an exam's page shows. */
	readonly activitySubject: string | undefined;
	readonly managementView: ManagementView;
	/** The exam, or "exam/sitting", an Exams record page shows. */
	readonly managementSubject: string | undefined;
	readonly accountPage: AccountPage;
	readonly administration: AdministrationLocation;
	/** The destination changed. */
	readonly onDidChange: Event<AuthenticatedDestination>;
	/** The Activity page or its exam changed while Activity stayed current. */
	readonly onDidChangeActivityView: Event<ActivityView>;
	/** The Exams page or its record changed while Exams stayed current. */
	readonly onDidChangeManagementView: Event<ManagementView>;
	/** The account page changed while Account stayed current. */
	readonly onDidChangeAccountPage: Event<AccountPage>;
	/** The Administration page or its record changed while Administration stayed current. */
	readonly onDidChangeAdministration: Event<AdministrationLocation>;
	/** Go to an area, Account or Settings; an unavailable area falls back to an available one. */
	select(destination: string): void;
	/** Opens an Activity page; an exam's page names the sitting. */
	selectActivityView(view: ActivityView, subject?: string): void;
	/** Opens an Exams page; an exam's or sitting's page names its record. */
	selectManagementView(view: ManagementView, subject?: string): void;
	selectAccountPage(page: AccountPage): void;
	/** Opens an Administration page; a record's page, such as one user, names the record. */
	selectAdministrationPage(page: AdministrationPage, subject?: string): void;
	/** Replace the product areas with a fresh, server-confirmed projection. */
	setProductAreas(areas: readonly string[]): void;
	/**
	 * Show a fact about the person's access, or a problem reaching the server, in the rail above
	 * the account; a problem can offer to try again. Nothing removes it.
	 */
	setProductStatus(status: ProductStatus | undefined): void;
	/** Show how many items an Account page lists beside its sidebar entry; nothing hides it. */
	setAccountCount(page: AccountPage, count: number | undefined): void;
	/**
	 * Show how many items wait on an Administration page, such as pending invitations; `atLeast`
	 * adds "+" and `attention` marks failures. Nothing, or zero, hides it.
	 */
	setAdministrationCount(page: AdministrationPage, count: AdministrationCount | undefined): void;
	/** Show how many items wait on an Exams page, such as sittings running now; zero hides it. */
	setManagementCount(view: ManagementView, count: AdministrationCount | undefined): void;
	/** Sign out of this window, as the sidebar's Sign out does, reporting a failure beside it. */
	signOut(): void;
}
