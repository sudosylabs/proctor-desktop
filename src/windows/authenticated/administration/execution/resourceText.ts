/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IAdministrationFormatService } from '../administrationFormat.js';

export const GB = 1024 ** 3;
export const MB = 1024 ** 2;

/** CPU from thousandths of a core: "1 CPU", "0.5 CPU" or "4 CPUs". */
export function cpuText(format: IAdministrationFormatService, millis: number): string {
	const count = millis / 1000;
	if (count === 1) { return format.text('cpuCountOne'); }

	if (!Number.isInteger(count)) { return format.text('cpuFraction', { count: String(Math.round(count * 10) / 10) }); }

	return format.text('cpuCount', { count: format.count(count) });
}

/** Memory or disk: "512 MiB" below a gibibyte, else "8 GiB". */
export function sizeText(format: IAdministrationFormatService, bytes: number): string {
	return bytes >= GB
		? format.text('gigabytes', { count: String(Math.round((bytes / GB) * 10) / 10) })
		: format.text('megabytes', { count: format.count(Math.round(bytes / MB)) });
}
