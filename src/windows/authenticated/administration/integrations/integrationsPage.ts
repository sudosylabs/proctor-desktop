/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../../vs/base/browser/ui/banner/bannerControl.js';
import { ButtonControl } from '../../../../vs/base/browser/ui/button/buttonControl.js';
import { Disposable, MutableDisposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../vs/platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IAuthenticatedNavigationService } from '../../../../vs/workbench/services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import type { AdminTone } from '../widgets/adminList.js';
import { AdminList, type AdminListItem } from '../widgets/adminList.js';

export type Plugin = AdminListItem<'plugins'>;

/** A plugin's state as its status word: On, Off, or Couldn't start when it should run but failed. */
export function pluginStatus(
	format: IAdministrationFormatService,
	plugin: Plugin
): { readonly text: string; readonly tone: AdminTone } {
	if (plugin.state === 'failed')
		return { text: format.text('integrationFailed'), tone: 'failure' };
	if (plugin.required) return { text: format.text('integrationAlwaysOn'), tone: 'neutral' };
	return {
		text: format.text(plugin.enabled ? 'integrationOn' : 'integrationOff'),
		tone: 'neutral'
	};
}

/**
 * The server's plugins, such as sign-in providers: whether each runs, and a way to its settings.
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
							label: format.text('integrationStatus'),
							width: '150px',
							cell: (plugin) => ({ kind: 'status', ...pluginStatus(format, plugin) })
						},
						{
							label: format.text('integrationSaved'),
							width: '150px',
							align: 'end',
							priority: 2,
							cell: (plugin) => ({
								kind: 'text',
								primary:
									plugin.revision === 0
										? format.text('integrationNeverSaved')
										: format.text('integrationRevision', {
												count: format.count(plugin.revision)
											}),
								quiet: true
							})
						},
						{
							label: '',
							width: '96px',
							align: 'end',
							cell: (plugin) => ({
								kind: 'button',
								label: format.text('integrationOpen'),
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
			label: this.format.text('integrationOpenSettings'),
			icon: proctorIconFactory('action.continue')
		});
		action.onDidRequest(() =>
			this.navigation.selectAdministrationPage('integration', first.id)
		);
		this.bannerAction.value = action;
	}
}
