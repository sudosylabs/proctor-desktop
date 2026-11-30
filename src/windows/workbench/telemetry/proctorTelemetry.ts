/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import { ILogService } from '../../../vs/platform/log/common/log.js';
import type {
	ClassifiedEvent,
	IGDPRProperty,
	OmitMetadata,
	StrictPropertyCheck
} from '../../../vs/platform/telemetry/common/gdprTypings.js';

export const IProctorTelemetryService =
	createDecorator<IProctorTelemetryService>('proctorTelemetryService');

/**
 * Proctor's product events. An event exists only as a classified declaration: its owner, its
 * purpose (`comment`) and the classification of every field, as in VS Code's `publicLog2`; a
 * field without a classification does not compile. No destination is chosen yet, so events go
 * only to the log, at Info level, and nothing leaves the device.
 */
export interface IProctorTelemetryService {
	readonly _serviceBrand: undefined;
	publicLog2<E extends ClassifiedEvent<OmitMetadata<T>> = never, T extends IGDPRProperty = never>(
		eventName: string,
		data?: StrictPropertyCheck<T, E>
	): void;
}

/**
 * A closed value: one camelCase word, as a declared enum member is written. Free text, addresses
 * and identifiers with digits, dots, dashes or spaces never match.
 */
const CLOSED_VALUE = /^[a-z][a-zA-Z]{0,39}$/;

export class LogOnlyTelemetryService implements IProctorTelemetryService {
	declare readonly _serviceBrand: undefined;

	constructor(@ILogService private readonly log: ILogService) {}

	publicLog2<E extends ClassifiedEvent<OmitMetadata<T>> = never, T extends IGDPRProperty = never>(
		eventName: string,
		data?: StrictPropertyCheck<T, E>
	): void {
		// The log keeps numbers, booleans and closed values; any other text only by its field name.
		const fields =
			data === undefined || typeof data !== 'object'
				? ''
				: Object.entries(data as Record<string, unknown>)
						.map(([key, value]) =>
							typeof value === 'number' ||
							typeof value === 'boolean' ||
							(typeof value === 'string' && CLOSED_VALUE.test(value))
								? `${key}=${String(value)}`
								: key
						)
						.join(' ');
		this.log.info(`telemetry ${eventName} ${fields}`.trim());
	}
}
