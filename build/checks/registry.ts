/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { Check } from './types.ts';
import { assuranceCheck, policySchemaCheck } from './assurance.ts';
import { dependencyCheck } from './dependencies.ts';
import { documentationCheck, hygieneCheck, pinnedActionsCheck } from './documentation.ts';
import { generatedCheck } from './generated.ts';
import { licenseHeaderCheck } from './licenseHeaders.ts';
import { serviceContractCheck } from './serviceContracts.ts';
import { compositionCheck, cssCheck, sourceGraphCheck } from './source.ts';
import { toolingGraphCheck } from './tooling.ts';

export const checks: readonly Check[] = [
	policySchemaCheck,
	assuranceCheck,
	dependencyCheck,
	documentationCheck,
	hygieneCheck,
	pinnedActionsCheck,
	generatedCheck,
	sourceGraphCheck,
	compositionCheck,
	cssCheck,
	licenseHeaderCheck,
	serviceContractCheck,
	toolingGraphCheck
];

export function checkMap(entries: readonly Check[] = checks): ReadonlyMap<string, Check> {
	const result = new Map<string, Check>();

	for (const entry of entries) {
		if (result.has(entry.id)) { throw new Error(`Duplicate check id ${entry.id}`); }
		result.set(entry.id, entry);
	}

	return result;
}
