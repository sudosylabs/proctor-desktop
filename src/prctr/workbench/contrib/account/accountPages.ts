/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IInstantiationService } from '../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../browser/authenticated/pages/pagePane.js';
import type { AccountPage } from '../../services/authenticatedNavigation/common/authenticatedNavigationModel.js';
import type { IAccountFormatService } from './accountFormat.js';
import type { AccountMessage } from './accountMessages.js';
import { HistoryPage } from './history/historyPage.js';
import { ProfilePage } from './profile/profilePage.js';
import { SecurityPage } from './security/securityPage.js';
import { SessionsPage } from './sessions/sessionsPage.js';
import { SettingsPage } from './settings/settingsPage.js';
import { TokensPage } from './tokens/tokensPage.js';

/** How the Account pane titles, describes and creates one of its pages. */
export interface AccountPageDescriptor {
	readonly title: AccountMessage;
	description(format: IAccountFormatService): string;
	/** Builds the page into the pane's body and header actions with the pane's services. */
	create(
		instantiationService: IInstantiationService,
		body: HTMLElement,
		headerActions: HTMLElement
	): PageView;
}

/** Every Account page, keyed by the sidebar entry that opens it. */
export const accountPageRegistry: Readonly<Record<AccountPage, AccountPageDescriptor>> =
	Object.freeze({
		profile: {
			title: 'profileTitle',
			description: (format) =>
				format.institutionText('profileDescription', 'profileDescriptionGeneric'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(ProfilePage, body, headerActions)
		},
		security: {
			title: 'securityTitle',
			description: (format) => format.text('securityDescription'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(SecurityPage, body, headerActions)
		},
		sessions: {
			title: 'sessionsTitle',
			description: (format) => format.text('sessionsDescription'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(SessionsPage, body, headerActions)
		},
		tokens: {
			title: 'tokensTitle',
			description: (format) => format.text('tokensDescription'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(TokensPage, body, headerActions)
		},
		history: {
			title: 'historyTitle',
			description: (format) => format.text('historyDescription'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(HistoryPage, body, headerActions)
		},
		settings: {
			title: 'settingsTitle',
			description: (format) => format.text('settingsDescription'),
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(SettingsPage, body, headerActions)
		}
	});
