/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

// First, so its stylesheet declares the cascade layer order before any other.
import '../../workbench/browser/documentLayout.js';
import {
	bootstrapLaunchWindow,
	type LaunchRendererClient
} from '../../workbench/browser/launch/launchWindow.js';

const api = (globalThis as unknown as { readonly proctorLaunch?: LaunchRendererClient })
	.proctorLaunch;
if (api === undefined) throw new Error('Launch preload API is unavailable');
const launchWindow = await bootstrapLaunchWindow(document, api);
globalThis.addEventListener('pagehide', () => launchWindow.disposables.dispose(), { once: true });
