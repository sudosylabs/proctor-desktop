/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	LocalizationContext,
	LocalizationValue,
	MessageDescriptor
} from '../../../../base/common/localization.js';
import { createDecorator } from '../../../../platform/instantiation/common/instantiation.js';

export const ILocalizationService = createDecorator<ILocalizationService>('localizationService');

/** The window's resolved locale, direction and message formatting. */
export interface ILocalizationService extends LocalizationContext {
	readonly _serviceBrand: undefined;
}

/** Presents a resolved localization as the window's service. */
export function localizationService(localization: LocalizationContext): ILocalizationService {
	return Object.freeze({
		_serviceBrand: undefined,
		locale: localization.locale,
		direction: localization.direction,
		format: (
			descriptor: MessageDescriptor,
			values?: Readonly<Record<string, LocalizationValue>>
		) => localization.format(descriptor, values)
	});
}
