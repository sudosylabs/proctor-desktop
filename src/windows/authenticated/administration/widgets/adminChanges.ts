/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	AdministrationChangeIntent,
	AdministrationResponse
} from '../../../../vs/platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { PageChanges } from '../../pages/pageChanges.js';
import {
	PageConfirmation,
	type PageChangeResult,
	type PageChangeWording,
	type PageConfirmationOptions
} from '../../pages/pageConfirmation.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IServerDataService } from '../../../../vs/workbench/services/serverData/common/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { readSignIn } from '../../pages/serverRead.js';

export type AdminChangeResult = PageChangeResult<AdministrationResponse>;

/** Sends Administration changes for one page: the shared change runner, bound to Administration. */
export class AdminChanges extends PageChanges<AdministrationChangeIntent, AdministrationResponse> {
	constructor(
		@IServerDataService serverData: IServerDataService,
		@IAdministrationFormatService format: IAdministrationFormatService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super(
			{
				change: (intent) => serverData.change('administration', intent),
				requirement: (error) =>
					error.reason === 'reauthenticationRequired'
						? 'recent'
						: error.reason === 'strongRequired'
							? 'twoStep'
							: undefined,
				cancelled: () => ({ kind: 'error', reason: 'cancelled' }),
				reauthenticate: () =>
					serverData.change('administration', { kind: 'reauthenticate' }),
				cancelReauthentication: () =>
					void serverData.change('administration', { kind: 'cancelReauthentication' }),
				standing: () => readSignIn(serverData),
				openSecurity: async () => {
					await serverData.change('account', { kind: 'openSecurity' });
				},
				wording: administrationChangeWording(format)
			},
			instantiationService
		);
	}
}

export type AdminConfirmationOptions = Omit<
	PageConfirmationOptions<AdministrationResponse>,
	'wording'
>;

/** How Administration words a change's failure, or busy. */
export function administrationChangeWording(
	format: IAdministrationFormatService
): PageChangeWording<AdministrationResponse> {
	return {
		describe: (result) => {
			if (result === 'busy') return format.text('busy');
			if (result.kind !== 'error') return format.failure('invalid');
			// A Confirm it's you the person stopped leaves the change as it was, with nothing to say.
			return result.reason === 'cancelled' ? undefined : format.failure(result.reason);
		},
		sentence: (result) => {
			if (result === 'busy') return format.text('busy');
			return format.failure(result.kind === 'error' ? result.reason : 'invalid');
		}
	};
}

/** Confirms one consequential Administration change: the shared confirmation, worded for it. */
export class AdminConfirmation extends PageConfirmation<AdministrationResponse> {
	constructor(
		options: AdminConfirmationOptions,
		onDidClose: () => void,
		@IAdministrationFormatService format: IAdministrationFormatService,
		@IPageFormatService pageFormat: IPageFormatService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super(
			{ ...options, wording: administrationChangeWording(format) },
			onDidClose,
			pageFormat,
			pane
		);
	}
}
