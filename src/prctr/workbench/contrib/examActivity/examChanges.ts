/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import {
	validateExamActivityResponse,
	type ExamActivityClient,
	type ExamActivityResponse
} from '../../../platform/examActivity/common/examActivityProtocol.js';
import type { ExamChangeIntent } from '../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../platform/instantiation/common/instantiation.js';
import { PageChanges } from '../../browser/authenticated/pages/pageChanges.js';
import { IPagePaneContext } from '../../browser/authenticated/pages/pagePaneContext.js';

const cancelled: ExamActivityResponse = { kind: 'error', reason: 'cancelled' };

/**
 * Sends the Exams area's changes through the shared change runner. Running a sitting needs no
 * fresh sign-in, so no change here asks Confirm it's you.
 */
export class ExamChanges extends PageChanges<ExamChangeIntent, ExamActivityResponse> {
	constructor(
		client: ExamActivityClient,
		@IPagePaneContext pane: IPagePaneContext,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super(
			{
				change: async (intent) => {
					try {
						return validateExamActivityResponse(await client.request(intent));
					} catch {
						return { kind: 'error', reason: 'unconfirmed' };
					}
				},
				requirement: () => undefined,
				cancelled: () => cancelled,
				reauthenticate: async () => cancelled,
				cancelReauthentication: () => undefined,
				standing: async () => undefined,
				openSecurity: async () => undefined,
				wording: {
					describe: (result) =>
						result === 'busy' ||
						result.kind !== 'error' ||
						result.reason === 'cancelled'
							? undefined
							: pane.describeFailure(result.reason),
					sentence: (result) =>
						pane.describeFailure(
							result !== 'busy' && result.kind === 'error'
								? result.reason
								: 'unavailable'
						)
				}
			},
			instantiationService
		);
	}
}
