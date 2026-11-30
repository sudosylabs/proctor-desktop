/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isMacintosh, isWindows } from '../../../base/common/platform.js';
import type { SettingDeclaration } from './settingsManifest.js';

/** Platform-specific source defaults stay explicit in the portable registry fingerprint. */
export function settingDefault(
	declaration: Readonly<SettingDeclaration>
): SettingDeclaration['default'] {
	return (
		declaration.platformDefaults?.[isMacintosh ? 'mac' : isWindows ? 'windows' : 'linux'] ??
		declaration.default
	);
}
