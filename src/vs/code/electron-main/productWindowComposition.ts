/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { nativeTheme } from 'electron';
import {
	ElectronProductWindowFactory,
	type ElectronProductWindowFactoryOptions
} from '../../platform/windows/electron-main/electronProductWindowFactory.js';
import {
	ProductWindowCoordinator,
	type TrustedWindowIntentSink
} from '../../platform/windows/common/windowCoordinator.js';

/** Main-process composition root. Trusted identity/security coordinators own every call into the returned coordinator. */
export function createProductWindowComposition(
	options: ElectronProductWindowFactoryOptions,
	intentSink: TrustedWindowIntentSink
): ProductWindowCoordinator {
	nativeTheme.themeSource = 'dark';
	return new ProductWindowCoordinator(new ElectronProductWindowFactory(options), intentSink);
}
