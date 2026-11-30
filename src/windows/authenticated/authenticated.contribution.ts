/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../vs/base/common/lifecycle.js';
import type { MessageDescriptor } from '../../vs/base/common/localization.js';
import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import { IAuthenticatedNavigationService } from '../../vs/workbench/services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { WorkbenchContributionRegistration } from '../../vs/workbench/browser/bootstrap.js';
import { authenticatedMessages } from './authenticatedMessages.js';
import { pageMessages } from './pages/pageMessages.js';

/**
 * Creates the window's frame. The frame is the window's navigation service, so asking
 * for it builds the rail, sidebar and top bar before any destination is shown.
 */
class AuthenticatedFrameContribution extends Disposable {
	constructor(@IAuthenticatedNavigationService _navigation: IAuthenticatedNavigationService) {
		super();
	}
}

/** AuthenticatedWindow's frame, navigation and shared page text; product contributions depend on it. */
export const authenticatedFrameContribution: WorkbenchContributionRegistration = Object.freeze({
	id: 'prctr.authenticated.navigation' as const,
	phase: 'ready' as const,
	dependencies: Object.freeze(['prctr.workbench.desktop' as const]),
	messages: Object.freeze([
		...Object.values(authenticatedMessages),
		...Object.values(pageMessages)
	] as MessageDescriptor[]),
	descriptor: new SyncDescriptor(AuthenticatedFrameContribution)
});
