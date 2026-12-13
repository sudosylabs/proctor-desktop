/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { CancellationToken } from '../../../vs/base/common/cancellation.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { PagePane } from '../pages/pagePane.js';
import type { WorkbenchPane } from '../../workbench/workbenchPane.js';
import type { ResolvedWorkbenchItem } from '../../../shared/workbench/workbenchItem.js';
import type { AdministrationPage } from '../../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import { IAdministrationFormatService } from './administrationFormat.js';
import { administrationPageRegistry } from './administrationPages.js';
import { RunningChangeToast } from './runningChangeToast.js';

export interface AdministrationModel extends ResolvedWorkbenchItem {
	readonly page: AdministrationPage;
	/** The record a record's page shows, such as one user. */
	readonly subject: string | undefined;
}

/** The Administration pages' pane in the content area; each assignment builds the page afresh. */
export class AdministrationPane extends Disposable implements WorkbenchPane {
	private readonly pane: PagePane;

	constructor(
		document: Document,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService
	) {
		super();
		this.pane = this._register(
			instantiationService.createInstance(PagePane, document, {
				className: 'prctr-administration',
				describeFailure: (reason) => format.failure(reason),
				crossfade: true
			})
		);
		// A change for many people runs across pages, so its toast belongs to the pane.
		this._register(this.pane.scopedInstantiationService.createInstance(RunningChangeToast));
	}

	get element(): HTMLElement {
		return this.pane.element;
	}

	setItem(model: ResolvedWorkbenchItem, token: CancellationToken): void {
		this.pane.clear();
		if (token.isCancellationRequested) { return; }
		const { page, subject } = model as AdministrationModel;
		const descriptor = administrationPageRegistry[page];
		this.pane.show({
			id: page,
			title: this.format.text(descriptor.title),
			description: descriptor.description(this.format),
			width: descriptor.width,
			create: (instantiationService, body, headerActions) =>
				descriptor.create(instantiationService, body, headerActions, subject)
		});
	}

	clear(): void {
		this.pane.clear();
	}

	setVisible(visible: boolean): void {
		this.pane.setVisible(visible);
	}

	layout(): void {
		this.pane.layout();
	}

	focus(): void {
		this.pane.focus();
	}

	getViewState(): undefined {
		return undefined;
	}
}
