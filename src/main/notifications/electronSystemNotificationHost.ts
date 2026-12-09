/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Notification, type BrowserWindow } from 'electron';
import { toDisposable } from '../../vs/base/common/lifecycle.js';
import type { SystemNotificationHost } from './systemNotifications.js';

/** The operating system's banners for one window. A banner closes when its window does. */
export function createElectronSystemNotificationHost(window: BrowserWindow): SystemNotificationHost {
	return {
		isInFront: () => !window.isDestroyed() && window.isVisible() && window.isFocused(),
		show: (title) => {
			if (!Notification.isSupported()) { return toDisposable(() => undefined); }

			const banner = new Notification({ title });
			banner.on('click', () => {
				if (window.isDestroyed()) { return; }
				if (window.isMinimized()) { window.restore(); }
				window.show();
				window.focus();
			});
			banner.show();

			return toDisposable(() => banner.close());
		}
	};
}
