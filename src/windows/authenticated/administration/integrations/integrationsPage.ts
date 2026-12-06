/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Disposable, MutableDisposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import type { AdminTone } from '../widgets/adminList.js';
import { AdminList, type AdminListItem } from '../widgets/adminList.js';

export type Plugin = AdminListItem<'plugins'>;

/** A plugin's state as its status word: Running, Off, or Couldn't start when it should run but failed. */
export function pluginStatus(
	format: IAdministrationFormatService,
	plugin: Plugin
): { readonly text: string; readonly tone: AdminTone } {
	if (plugin.state === 'failed') { return { text: format.text('integrationFailed'), tone: 'failure' }; }

	return {
		text: format.text(plugin.state === 'active' ? 'integrationRunning' : 'integrationOff'),
		tone: 'neutral'
	};
}

/** Whether a plugin should run: always when it's required, else its saved choice. */
export function pluginRuns(format: IAdministrationFormatService, plugin: Plugin): string {
	if (plugin.required) { return format.text('integrationAlwaysOn'); }

	return format.text(plugin.enabled ? 'integrationOn' : 'integrationOff');
}

/**
 * The plugins compiled into the server: whether each runs, its saved settings, and a way in.
 * A plugin that should run but couldn't start is named in a banner above the list.
 */
export class IntegrationsPage extends Disposable implements PageView {
	private readonly list: AdminList<'plugins'>;
	private readonly banner: BannerControl;
	private readonly bannerAction = this._register(new MutableDisposable<ButtonControl>());

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.banner = this._register(new BannerControl(body));
		const open = (plugin: Plugin) =>
			this.navigation.selectAdministrationPage('integration', plugin.id);
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'plugins'>,
				body,
				'plugins',
				{},
				{
					label: format.text('integrationsTable'),
					description: format.text('integrationsNote'),
					fixedPageSize: true,
					columns: [
						{
							label: format.text('integrationColumn'),
							min: 220,
							cell: (plugin) => ({
								kind: 'text',
								primary: plugin.name,
								secondary: plugin.id,
								secondaryMono: true,
								strong: true
							})
						},
						{
							label: format.text('integrationRuns'),
							width: '220px',
							priority: 2,
							cell: (plugin) => ({ kind: 'text', primary: pluginRuns(format, plugin) })
						},
						{
							label: format.text('integrationSaved'),
							width: '200px',
							priority: 3,
							cell: (plugin) =>
								plugin.revision === 0
									? { kind: 'text', primary: format.text('integrationNeverSaved'), quiet: true }
									: {
										kind: 'text',
										primary: format.text('integrationRevision', {
											count: format.count(plugin.revision)
										})
									}
						},
						{
							label: format.text('integrationStatus'),
							width: '140px',
							cell: (plugin) => ({ kind: 'status', ...pluginStatus(format, plugin) })
						},
						{
							label: '',
							width: '32px',
							align: 'end',
							cell: (plugin) => ({
								kind: 'button',
								label: format.text('integrationOpenNamed', { name: plugin.name }),
								icon: 'action.forward',
								iconOnly: true,
								run: () => open(plugin)
							})
						}
					],
					rowId: (plugin) => plugin.id,
					rowName: (plugin) => plugin.name,
					open,
					icon: 'admin.integrations',
					empty: {
						title: format.text('integrationsEmpty'),
						text: format.text('integrationsEmptyText')
					}
				}
			)
		);
		this._register(this.list.onDidLoad((plugins) => this.renderBanner(plugins)));
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private renderBanner(plugins: readonly Plugin[]): void {
		const failed = plugins.filter((plugin) => plugin.state === 'failed');
		this.bannerAction.clear();

		if (failed.length === 0) {
			this.banner.hide();

			return;
		}

		this.banner.show({
			tone: 'failure',
			icon: proctorIconFactory('status.attention', 18),
			text:
				failed.length === 1
					? this.format.text('integrationsFailedBanner', { name: failed[0]!.name })
					: this.format.text('integrationsFailedMany', {
						count: this.format.count(failed.length)
					})
		});
		const first = failed[0]!;
		const action = new ButtonControl(this.banner.actions, {
			variant: 'secondary',
			label: this.format.text('integrationOpenSettings', { name: first.name }),
			icon: proctorIconFactory('action.continue')
		});
		action.onDidRequest(() =>
			this.navigation.selectAdministrationPage('integration', first.id)
		);
		this.bannerAction.value = action;
	}
}
