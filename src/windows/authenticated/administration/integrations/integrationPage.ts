/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isHTMLElement } from '../../../../vs/base/browser/dom.js';
import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { TextFieldControl } from '../../../workbench/controls/textField.js';
import { TextAreaControl } from '../../../workbench/controls/textAreaControl.js';
import { SelectControl } from '../../../workbench/controls/selectControl.js';
import { SwitchControl } from '../../../workbench/controls/switchControl.js';
import { Disposable, type DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import type { AdministrationValue } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { PageSection } from '../../pages/pageSection.js';
import { PageSettings, type PageSettingRow } from '../../pages/pageSettings.js';
import type { ServerRead } from '../../pages/serverRead.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { administrationRead } from '../widgets/adminReads.js';
import { pluginStatus, type Plugin } from './integrationsPage.js';
import {
	readPluginSchema,
	refusedSetting,
	settingsObject,
	settingText,
	settingValue,
	type PluginSetting
} from '../../../../shared/administration/pluginSettings.js';

interface Draft {
	enabled: boolean;
	/** Each setting's text as typed, by key. */
	readonly texts: Map<string, string>;
	/** The settings as JSON text, when the schema can't be drawn as a form. */
	raw: string;
}

/**
 * One plugin's settings, edited in place: whether it runs, then the settings its schema
 * describes. Its secrets are never here; they stay in the server's configuration file. A
 * refused save keeps the draft and names the settings the plugin refused.
 */
export class IntegrationPage extends Disposable implements PageView {
	private readonly plugins: ServerRead<'administration', AdministrationValue<'plugins'>>;
	private readonly banner: BannerControl;
	private readonly running: PageSection;
	private readonly settings: PageSection;
	private readonly secrets: PageSection;
	private readonly runningRows: PageSettings;
	private readonly settingRows: PageSettings;
	private readonly discard: ButtonControl;
	private readonly save: ButtonControl;
	private readonly changes: AdminChanges;
	private draft: Draft | undefined;
	/** The revision the draft was started from. */
	private base: number | undefined;
	private saving = false;
	/** Setting keys the plugin refused at the last save, with nothing named for the switch. */
	private refused = new Set<string>();

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		private readonly pluginId: string,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.discard = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('settingsDiscard')
			})
		);
		this.save = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('integrationSaveChanges'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		this.banner = this._register(new BannerControl(body));
		const section = (title: string | undefined, description?: string) =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					...(title === undefined ? { title: '' } : { title }),
					...(description === undefined ? {} : { description }),
					plain: true
				})
			);
		this.running = section(undefined);
		this.settings = section(format.text('integrationSettings'));
		this.secrets = section(
			format.text('integrationSecretsTitle'),
			format.text('integrationSecrets')
		);
		const changed = format.text('settingsChanged');
		this.runningRows = this._register(new PageSettings(this.running.content, changed));
		this.settingRows = this._register(new PageSettings(this.settings.content, changed));
		this.plugins = this._register(
			administrationRead(instantiationService, { kind: 'plugins', limit: 50 })
		);
		this._register(this.plugins.onDidChange(() => this.render()));
		this._register(
			this.discard.onDidRequest(() => {
				this.draft = undefined;
				this.refused.clear();
				this.banner.hide();
				this.render();
			})
		);
		this._register(this.save.onDidRequest(() => void this.saveDraft()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.plugins.setActive(visible);
	}

	private plugin(): Plugin | undefined {
		return this.plugins.data?.items.find((plugin) => plugin.id === this.pluginId);
	}

	private fresh(plugin: Plugin, settings: readonly PluginSetting[] | undefined): Draft {
		const saved = settingsObject(plugin.settings);

		return {
			enabled: plugin.enabled,
			texts: new Map(
				(settings ?? []).map((setting) => [
					setting.key,
					settingText(setting, saved[setting.key])
				])
			),
			raw: readableJson(plugin.settings)
		};
	}

	/** The settings document the draft saves, or the key of a setting that can't be saved. */
	private document(
		plugin: Plugin,
		settings: readonly PluginSetting[] | undefined,
		draft: Draft
	): { readonly json: string } | { readonly invalid: string } {
		if (settings === undefined) {
			try {
				const parsed: unknown = JSON.parse(draft.raw);

				if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) { return { invalid: '' }; }

				return { json: JSON.stringify(parsed) };
			} catch {
				return { invalid: '' };
			}
		}

		// Keys the form doesn't draw keep their saved values.
		const document: Record<string, unknown> = { ...settingsObject(plugin.settings) };

		for (const setting of settings) {
			const text = draft.texts.get(setting.key) ?? '';

			if (setting.kind === 'flag') {
				document[setting.key] = text === 'true';
				continue;
			}

			const value = settingValue(setting, text);
			if (value === undefined) { return { invalid: setting.key }; }

			if (value === null || value === '') { delete document[setting.key]; }
			else { document[setting.key] = value; }
		}

		return { json: JSON.stringify(document) };
	}

	private changedFrom(plugin: Plugin, settings: readonly PluginSetting[] | undefined): boolean {
		const draft = this.draft;
		if (draft === undefined) { return false; }
		if (draft.enabled !== plugin.enabled) { return true; }
		const document = this.document(plugin, settings, draft);

		return (
			!('json' in document) ||
			document.json !== JSON.stringify(settingsObject(plugin.settings))
		);
	}

	private render(): void {
		const format = this.format;
		const plugin = this.plugin();
		const trail = [
			{
				label: format.text('integrationTrail'),
				open: () => this.navigation.selectAdministrationPage('integrations')
			}
		];
		const retry = () => void this.plugins.refresh();
		const state = this.plugins.state;
		const notFound = this.plugins.data !== undefined && plugin === undefined;
		this.running.setState(
			notFound ? { kind: 'ready' } : state,
			notFound ? { title: format.text('integrationNotFound'), text: '' } : false,
			retry
		);
		this.settings.element.hidden = plugin === undefined;
		this.secrets.element.hidden = plugin === undefined;

		if (plugin === undefined) {
			this.pane.setHeading({
				title: format.text('integrationTitle'),
				description: '',
				trail
			});
			this.runningRows.render([]);
			this.updateButtons(undefined, undefined);

			return;
		}

		const settings = readPluginSchema(plugin.settingsSchema);

		// A refreshed plugin replaces an unchanged draft, never one the person is editing.
		if (this.draft === undefined || !this.changedFrom(plugin, settings)) {
			this.draft = this.fresh(plugin, settings);
			this.base = plugin.revision;
		}

		const draft = this.draft;
		const status = pluginStatus(format, plugin);
		this.pane.setHeading({
			title: plugin.name,
			description: '',
			trail,
			status: { text: status.text, tone: status.tone === 'failure' ? 'failure' : 'neutral' },
			record: [
				{ text: plugin.id, mono: true },
				plugin.required
					? format.text('integrationRecordRequired')
					: format.text(plugin.enabled ? 'integrationRecordOn' : 'integrationRecordOff'),
				plugin.revision === 0
					? format.text('integrationRecordNeverSaved')
					: format.text('integrationRevision', { count: format.count(plugin.revision) })
			]
		});
		this.runningRows.render([
			{
				id: 'enabled',
				title: format.text('integrationEnabled'),
				description: plugin.required
					? format.text('integrationRequired', { name: plugin.name })
					: format.text('integrationEnabledDescription'),
				changed: draft.enabled !== plugin.enabled,
				control: (host, store) => {
					const toggle = store.add(
						new SwitchControl(host, {
							label: format.text('integrationEnabled'),
							on: draft.enabled,
							disabled: this.saving || plugin.required
						})
					);
					store.add(
						toggle.onDidChange((on) => {
							draft.enabled = on;
							this.renderKeepingFocus();
						})
					);
				}
			}
		]);
		this.settings.setState(
			{ kind: 'ready' },
			settings !== undefined && settings.length === 0
				? {
					title: format.text('integrationNoSettingsTitle'),
					text: format.text('integrationNoSettings', { name: plugin.name })
				}
				: false
		);
		this.secrets.setState({ kind: 'ready' }, false);
		this.settingRows.render(
			settings === undefined
				? [this.rawRow(plugin, draft)]
				: settings.map((setting) => this.settingRow(plugin, setting, draft))
		);
		this.updateButtons(plugin, settings);
	}

	private rawRow(plugin: Plugin, draft: Draft): PageSettingRow {
		const format = this.format;

		return {
			id: 'raw',
			title: format.text('integrationRaw'),
			description: format.text('integrationRawDescription'),
			changed: draft.raw !== readableJson(plugin.settings),
			...(this.refused.has('') ? { error: format.text('integrationRawInvalid') } : {}),
			stacked: true,
			control: (host, store) => {
				const input = store.add(
					new TextAreaControl(host, {
						label: format.text('integrationRaw'),
						value: draft.raw,
						rows: 8,
						mono: true,
						disabled: this.saving
					})
				);
				store.add(
					input.onDidChange((value) => {
						draft.raw = value;
						this.updateButtons(plugin, undefined);
					})
				);
			}
		};
	}

	private settingRow(plugin: Plugin, setting: PluginSetting, draft: Draft): PageSettingRow {
		const format = this.format;
		const saved = settingText(setting, settingsObject(plugin.settings)[setting.key]);
		const text = draft.texts.get(setting.key) ?? '';
		const description =
			setting.kind === 'list' && setting.description === undefined
				? format.text('integrationList')
				: setting.description;

		return {
			id: setting.key,
			title: setting.title,
			...(description === undefined ? {} : { description }),
			changed: text !== saved,
			...(this.refused.has(setting.key)
				? { error: format.text('integrationRefusedField', { name: plugin.name }) }
				: {}),
			control: (host: HTMLElement, store: DisposableStore) => {
				const set = (value: string) => {
					const before = text !== saved;
					draft.texts.set(setting.key, value);
					this.refused.delete(setting.key);

					if (before !== (value !== saved) || setting.kind !== 'text') { this.renderKeepingFocus(); }
					else { this.updateButtons(plugin, readPluginSchema(plugin.settingsSchema)); }
				};

				if (setting.kind === 'flag') {
					const toggle = store.add(
						new SwitchControl(host, {
							label: setting.title,
							on: text === 'true',
							disabled: this.saving
						})
					);
					store.add(toggle.onDidChange((on) => set(String(on))));

					return;
				}

				if (setting.kind === 'choice') {
					const select = store.add(
						new SelectControl<string>(host, {
							label: setting.title,
							value: text,
							caret: proctorIconFactory('action.expand', 14),
							disabled: this.saving,
							choices: [
								...(setting.choices.includes(text)
									? []
									: [{ value: text, label: text || '—' }]),
								...setting.choices.map((choice) => ({
									value: choice,
									label: choice
								}))
							]
						})
					);
					store.add(select.onDidChange(set));

					return;
				}

				const input = store.add(
					new TextFieldControl(host, {
						label: setting.title,
						value: text,
						disabled: this.saving,
						...(setting.kind === 'number' || setting.kind === 'integer'
							? { inputMode: 'decimal' as const }
							: {})
					})
				);
				store.add(input.onDidChange(set));
			}
		};
	}

	/** Redraws after a change and puts focus back on the setting the person was using. */
	private renderKeepingFocus(): void {
		const document = this.running.element.ownerDocument;
		const active = document.activeElement;
		const setting = isHTMLElement(active)
			? active.closest<HTMLElement>('[data-setting]')?.dataset.setting
			: undefined;
		this.render();
		if (setting === undefined) { return; }
		const row = document.querySelector<HTMLElement>(
			`.prctr-page-settings [data-setting="${CSS.escape(setting)}"]`
		);
		row?.querySelector<HTMLElement>('input, select, [role="switch"], button')?.focus();
	}

	private updateButtons(
		plugin: Plugin | undefined,
		settings: readonly PluginSetting[] | undefined
	): void {
		const changed = plugin !== undefined && this.changedFrom(plugin, settings);
		this.discard.element.hidden = !changed && !this.saving;
		this.save.element.hidden = !changed && !this.saving;
		this.discard.setState({
			label: this.format.text('settingsDiscard'),
			disabled: this.saving
		});
		this.save.setState({
			label: this.format.text('integrationSaveChanges'),
			icon: proctorIconFactory('action.confirm'),
			busy: this.saving
		});
	}

	private async saveDraft(): Promise<void> {
		const plugin = this.plugin();
		const draft = this.draft;
		if (plugin === undefined || draft === undefined || this.saving) { return; }
		const format = this.format;
		const settings = readPluginSchema(plugin.settingsSchema);
		const document = this.document(plugin, settings, draft);

		if ('invalid' in document) {
			this.refused = new Set([document.invalid]);
			this.render();

			return;
		}

		this.saving = true;
		this.banner.hide();
		this.render();
		const result = await this.changes.send(
			{
				kind: 'replacePluginSettings',
				id: plugin.id,
				expectedRevision: this.base ?? plugin.revision,
				enabled: plugin.required ? true : draft.enabled,
				settings: document.json
			},
			[plugin.name]
		);
		if (this._store.isDisposed) { return; }
		this.saving = false;

		if (result === 'busy' || result.kind === 'error') {
			if (result !== 'busy' && result.reason === 'invalid') {
				// The plugin checked the settings and refused them: nothing was saved.
				this.refused = new Set(
					(result.fields ?? [])
						.map((field) =>
							settings === undefined ? '' : refusedSetting(field, settings)
						)
						.filter((key): key is string => key !== undefined)
				);
				this.banner.show({
					tone: 'failure',
					icon: proctorIconFactory('status.attention', 18),
					text: format.text('integrationRefused', { name: plugin.name })
				});
			} else if (result !== 'busy' && result.reason === 'conflict') {
				this.banner.show({
					tone: 'warning',
					icon: proctorIconFactory('status.attention', 18),
					text: format.text('integrationChangedElsewhere')
				});
			} else {
				const text = this.changes.describe(result);
				if (text !== '') { this.pane.toast(text, { retry: () => void this.saveDraft() }); }
			}

			this.render();

			return;
		}

		this.draft = undefined;
		this.refused.clear();
		this.pane.toast(format.text('integrationSavedToast', { name: plugin.name }));
		void this.plugins.refresh();
	}
}

/** JSON laid out one key to a line, as the mono box shows it; text that isn't JSON stays as it is. */
function readableJson(text: string): string {
	try {
		return JSON.stringify(JSON.parse(text), undefined, 2);
	} catch {
		return text;
	}
}
