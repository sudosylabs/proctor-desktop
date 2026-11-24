/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { IWorkbenchWindowService } from '../../../browser/workbenchServices.js';
import { NotificationCenter, notificationStateCategory } from '../common/notificationCenter.js';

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
