/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from 'node:test';
import {
	ContextKeyExpr,
	RawContextKey,
	type ContextKeyValue
} from '../../../../src/prctr/platform/contextkey/common/contextkey.ts';
import {
	CandidateInteractionAllowedContext,
	WorkbenchDirectionContext,
	WorkbenchWindowKindContext
} from '../../../../src/prctr/workbench/common/contextKeys.ts';

void test('Proctor context keys are namespaced and remain expression inputs', () => {
	assert.strictEqual(WorkbenchWindowKindContext.key, 'prctr.workbench.windowKind');
	assert.strictEqual(
		CandidateInteractionAllowedContext.key,
		'prctr.candidate.interactionAllowed'
	);
	assert.strictEqual(WorkbenchDirectionContext.key, 'prctr.localization.direction');

	const expression = ContextKeyExpr.and(
		WorkbenchWindowKindContext.isEqualTo('candidate'),
		CandidateInteractionAllowedContext
	);
	const values: Record<string, ContextKeyValue> = {
		'prctr.workbench.windowKind': 'candidate',
		'prctr.candidate.interactionAllowed': true
	};
	assert.strictEqual(
		expression?.evaluate({
			getValue<T extends ContextKeyValue>(key: string): T | undefined {
				return values[key] as T | undefined;
			}
		}),
		true
	);
	assert.ok([...RawContextKey.all()].some((info) => info.key === 'prctr.workbench.windowKind'));
});
