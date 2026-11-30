/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IWorkbenchWindowService } from '../workbenchServices.js';
import {
	NotificationCenter,
	notificationStateCategory
} from '../../../shared/notificationCenter/notificationCenter.js';

/**
 * The window's notification center, remembering read state in this device's storage under the
 * signed-in person and their server, so another account on the same computer starts afresh.
 */
export class NotificationCenterService extends NotificationCenter {
	constructor(@IWorkbenchWindowService windowService: IWorkbenchWindowService) {
		const binding = windowService.binding;
		const identity = binding.kind === 'authenticated' ? binding.identity : undefined;
		const owner =
			identity === undefined
				? undefined
				: `${identity.institutionOrigin}|${identity.principalId}`;
		super(
			owner === undefined ? undefined : storageOf(windowService.document),
			`${notificationStateCategory.id}.${owner ?? 'none'}`,
			Date.now
		);
	}
}

function storageOf(document: Document): Storage | undefined {
	try {
		return document.defaultView?.localStorage;
	} catch {
		return undefined;
	}
}
