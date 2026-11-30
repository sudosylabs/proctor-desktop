/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import type { MessageDescriptor } from '../../../vs/base/common/localization.js';
import { SyncDescriptor } from '../../../vs/platform/instantiation/common/descriptors.js';
import type { WorkbenchContributionRegistration } from '../../../vs/workbench/browser/bootstrap.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import {
	IWorkbenchItemResolverService,
	IWorkbenchPaneHostService,
	IWorkbenchWindowService
} from '../../../vs/workbench/browser/workbenchServices.js';
import type { WorkbenchItem } from '../../../vs/workbench/common/workbenchItem.js';
import { IExamActivityService } from '../../../vs/workbench/services/examActivity/common/examActivity.js';
import { ILocalizationService } from '../../../vs/workbench/services/localization/common/localization.js';
import { IAuthenticatedNavigationService } from '../../../vs/workbench/services/authenticatedNavigation/common/authenticatedNavigation.js';
import { ProductAccess } from '../../../shared/examActivity/productAccess.js';
import { ExamNews } from './examNews.js';
import { ActivityPane } from './activityPane.js';
import { activityMessages } from './activityMessages.js';
import { managementMessages } from './managementMessages.js';
import { examActivityMessages as m } from './examActivityMessages.js';

/**
 * Activity and Exams: statically admitted product pages; the server's context only selects
 * among these destinations and decides which areas the rail shows.
 */
class ExamActivityContribution extends Disposable {
	constructor(
		@IExamActivityService client: IExamActivityService,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService,
		@IWorkbenchPaneHostService host: IWorkbenchPaneHostService,
		@IWorkbenchItemResolverService registry: IWorkbenchItemResolverService,
		@IWorkbenchWindowService windowService: IWorkbenchWindowService,
		@ILocalizationService localization: ILocalizationService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		const access = this._register(new ProductAccess(client));
		const news = this._register(instantiationService.createInstance(ExamNews, client));
		const typeId = 'prctr.authenticated.exams';
		const items = new Map<string, WorkbenchItem>();
		for (const destination of ['activity', 'management'] as const) {
			const title = localization.format(m[destination]);
			items.set(destination, {
				typeId,
				logicalIdentity: destination,
				presentation: { title, accessibleLabel: title },
				closable: false,
				restorable: false,
				onDidChangePresentation: Event.None,
				matches(other) {
					return other.typeId === typeId && other.logicalIdentity === destination;
				}
			});
		}
		this._register(
			registry.register({
				typeId,
				async resolve(item) {
					if (items.get(item.logicalIdentity) !== item)
						throw new Error('Unknown product page');
					return { item, dispose() {} };
				},
				createPane() {
					return instantiationService.createInstance(
						ActivityPane,
						windowService.document,
						access
					);
				}
			})
		);
		let disposed = false;
		let sequence = 0;
		const select = (destination: string, focus = false): void => {
			const serial = ++sequence,
				item = items.get(destination);
			if (!item) return; // The destination's owning contribution assigns the shared pane host.
			host.element.hidden = false;
			void host
				.assign(item)
				.then((assigned) => {
					if (assigned && !disposed && serial === sequence && focus) host.focus();
				})
				.catch(() => {
					if (!disposed && serial === sequence)
						navigation.setProductStatus?.({
							tone: 'problem',
							title: localization.format(m.accessProblem),
							detail: localization.format(m.unavailable),
							retry: () => select(destination, true)
						});
				});
		};
		this._register(navigation.onDidChange((destination) => select(destination, true)));
		this._register(
			access.onDidChange(() => {
				if (access.state?.kind === 'context') {
					const c = access.state.context;
					navigation.setProductAreas?.(c.areas);
					news.setAreas(c.areas);
					// A fact about the person: the context is followed, so nothing needs pressing.
					navigation.setProductStatus?.(
						c.noAffiliation
							? {
									tone: 'info',
									title: localization.format(m.noAffiliationTitle),
									detail: localization.format(m.noAffiliation)
								}
							: c.noAccess
								? {
										tone: 'info',
										title: localization.format(m.noAccessTitle),
										detail: localization.format(m.noAccess)
									}
								: undefined
					);
				} else if (access.state?.kind === 'error') {
					if (
						access.state.reason === 'restricted' ||
						access.state.reason === 'sessionEnded'
					) {
						navigation.setProductAreas?.([]);
						news.setAreas([]);
					}
					navigation.setProductStatus?.({
						tone: 'problem',
						title: localization.format(m.accessProblem),
						detail: localization.format(m[access.state.reason]),
						retry: () => void access.refresh()
					});
				}
			})
		);
		const window = windowService.document.defaultView;
		if (window && !access.client.observe)
			this._register(
				addDisposableListener(window, 'focus', (event) => {
					if (event.target === window) void access.refresh();
				})
			);
		this._register({
			dispose() {
				disposed = true;
				sequence++;
			}
		});
		select(navigation.current);
		void access.refresh();
	}
}

export const examActivityContribution: WorkbenchContributionRegistration = Object.freeze({
	id: 'prctr.authenticated.exams' as const,
	phase: 'ready' as const,
	dependencies: Object.freeze(['prctr.authenticated.navigation' as const]),
	messages: Object.freeze([
		...(Object.values(m) as MessageDescriptor[]),
		...(Object.values(activityMessages) as MessageDescriptor[]),
		...(Object.values(managementMessages) as MessageDescriptor[])
	]),
	descriptor: new SyncDescriptor(ExamActivityContribution)
});
