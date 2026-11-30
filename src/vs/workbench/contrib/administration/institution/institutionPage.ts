/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { isHTMLElement } from '../../../../base/browser/dom.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { TextFieldControl } from '../../../../base/browser/ui/field/textField.js';
import { SelectControl } from '../../../../base/browser/ui/select/selectControl.js';
import { Disposable, type DisposableStore } from '../../../../base/common/lifecycle.js';
import type {
	AdministrationIntentOf,
	AdministrationValue
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import {
	PageSettings,
	type PageSettingRow
} from '../../../browser/authenticated/pages/pageSettings.js';
import type { ServerRead } from '../../../browser/authenticated/pages/serverRead.js';
import { IWorkbenchWindowService } from '../../../browser/workbenchServices.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { administrationRead } from '../widgets/adminReads.js';
import { AdminChanges } from '../widgets/adminChanges.js';

type Institution = AdministrationValue<'institution'>;
type Capacity = Institution['examCapacity'];
type Limit = keyof Capacity;

interface Draft {
	displayName: string;
	name: string;
	description: string;
	capacity: Capacity;
}

const MEGABYTE = 1024 * 1024;

/** Each limit's choices: counts as they are, sizes in megabytes. */
const LIMITS: readonly {
	readonly limit: Limit;
	readonly title: AdministrationText;
	readonly description: AdministrationText;
	readonly unit: 'files' | 'megabytes';
	readonly choices: readonly number[];
}[] = [
	{
		limit: 'resourceMaximumCount',
		title: 'institutionResourceCount',
		description: 'institutionResourceCountDescription',
		unit: 'files',
		choices: [5, 10, 20, 50, 100]
	},
	{
		limit: 'resourceMaximumBytes',
		title: 'institutionResourceBytes',
		description: 'institutionResourceBytesDescription',
		unit: 'megabytes',
		choices: [1, 5, 10, 25, 50, 100]
	},
	{
		limit: 'workspaceMaximumEntries',
		title: 'institutionWorkspaceEntries',
		description: 'institutionWorkspaceEntriesDescription',
		unit: 'files',
		choices: [100, 250, 500, 1000, 2000, 5000]
	},
	{
		limit: 'workspaceMaximumFileBytes',
		title: 'institutionWorkspaceFileBytes',
		description: 'institutionWorkspaceFileBytesDescription',
		unit: 'megabytes',
		choices: [1, 5, 10, 25, 50]
	},
	{
		limit: 'workspaceMaximumTotalBytes',
		title: 'institutionWorkspaceTotalBytes',
		description: 'institutionWorkspaceTotalBytesDescription',
		unit: 'megabytes',
		choices: [10, 25, 50, 100, 200, 500]
	}
];

/**
 * How the institution appears in Proctor and how large any exam there may be, edited in place:
 * a changed setting is marked, and Discard or Save changes in the header settle them together.
 */
export class InstitutionPage extends Disposable implements PageView {
	private readonly institution: ServerRead<'administration', Institution>;
	private readonly identity: PageSection;
	private readonly limits: PageSection;
	private readonly identityRows: PageSettings;
	private readonly limitRows: PageSettings;
	private readonly discard: ButtonControl;
	private readonly save: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly origin: string | undefined;
	private draft: Draft | undefined;
	private saving = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IServerDataService serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IWorkbenchWindowService windowService: IWorkbenchWindowService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		const binding = windowService.binding;
		this.origin = binding.kind === 'authenticated' ? binding.institutionOrigin : undefined;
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
				label: format.text('settingsSave'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		this.identity = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('institutionIdentity'),
				plain: true
			})
		);
		this.limits = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('institutionLimits'),
				description: format.institutionText(
					'institutionLimitsDescription',
					'institutionLimitsDescriptionGeneric'
				),
				plain: true
			})
		);
		const changed = format.text('settingsChanged');
		this.identityRows = this._register(new PageSettings(this.identity.content, changed));
		this.limitRows = this._register(new PageSettings(this.limits.content, changed));
		this.institution = this._register(administrationRead(serverData, { kind: 'institution' }));
		this._register(this.institution.onDidChange(() => this.render()));
		this._register(
			this.discard.onDidRequest(() => {
				this.draft = undefined;
				this.render();
			})
		);
		this._register(this.save.onDidRequest(() => void this.saveDraft()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.institution.setActive(visible);
	}

	private fresh(institution: Institution): Draft {
		return {
			displayName: institution.displayName,
			name: institution.name,
			description: institution.description,
			capacity: { ...institution.examCapacity }
		};
	}

	/** What the draft changes, as the update sends it; empty when nothing differs. */
	private intent(): Omit<AdministrationIntentOf<'updateInstitution'>, 'kind'> {
		const institution = this.institution.data;
		const draft = this.draft;
		if (institution === undefined || draft === undefined) return {};
		const capacityChanged = LIMITS.some(
			({ limit }) => draft.capacity[limit] !== institution.examCapacity[limit]
		);
		return {
			...(draft.displayName.trim() === institution.displayName
				? {}
				: { displayName: draft.displayName.trim() }),
			...(draft.name.trim() === institution.name ? {} : { name: draft.name.trim() }),
			...(draft.description.trim() === institution.description
				? {}
				: { description: draft.description.trim() }),
			...(capacityChanged ? { examCapacity: { ...draft.capacity } } : {})
		};
	}

	private render(): void {
		const institution = this.institution.data;
		const retry = () => void this.institution.refresh();
		this.identity.setState(this.institution.state, false, retry);
		this.limits.setState(this.institution.state, false, retry);
		if (institution === undefined) {
			this.updateButtons();
			return;
		}
		// A refreshed read replaces an unchanged draft, never one the person is editing.
		if (this.draft === undefined || Object.keys(this.intent()).length === 0)
			this.draft = this.fresh(institution);
		const draft = this.draft;
		this.identityRows.render([
			this.textRow(
				'displayName',
				'institutionName',
				'institutionNameDescription',
				institution.displayName
			),
			this.textRow(
				'name',
				'institutionShortName',
				'institutionShortNameDescription',
				institution.name
			),
			this.textRow(
				'description',
				'institutionDescriptionLabel',
				'institutionDescriptionDescription',
				institution.description
			),
			...(this.origin === undefined
				? []
				: [
						{
							id: 'server',
							title: this.format.text('institutionServer'),
							description: this.format.text('institutionServerDescription'),
							control: (host: HTMLElement) =>
								host.append(
									createElementFactory(host.ownerDocument)(
										'span.prctr-page-settings__value',
										{ textContent: new URL(this.origin!).host }
									)
								)
						}
					])
		]);
		this.limitRows.render(
			LIMITS.map(({ limit, title, description, unit, choices }) => ({
				id: limit,
				title: this.format.text(title),
				description: this.format.text(description),
				changed: draft.capacity[limit] !== institution.examCapacity[limit],
				control: (host, store) =>
					this.limitControl(host, store, limit, title, unit, choices)
			}))
		);
		this.updateButtons();
	}

	private textRow(
		field: 'displayName' | 'name' | 'description',
		title: AdministrationText,
		description: AdministrationText,
		saved: string
	): PageSettingRow {
		const draft = this.draft!;
		return {
			id: field,
			title: this.format.text(title),
			description: this.format.text(description),
			changed: draft[field].trim() !== saved,
			control: (host: HTMLElement, store: DisposableStore) => {
				const input = store.add(
					new TextFieldControl(host, {
						label: this.format.text(title),
						value: draft[field],
						disabled: this.saving
					})
				);
				store.add(
					input.onDidChange((value) => {
						const before = draft[field].trim() !== saved;
						draft[field] = value;
						// Only a change of marked state redraws, so typing keeps focus.
						if (before !== (value.trim() !== saved)) this.renderKeepingFocus();
						else this.updateButtons();
					})
				);
			}
		};
	}

	private limitControl(
		host: HTMLElement,
		store: DisposableStore,
		limit: Limit,
		title: AdministrationText,
		unit: 'files' | 'megabytes',
		choices: readonly number[]
	): void {
		const draft = this.draft!;
		const values = choices.map((choice) => (unit === 'megabytes' ? choice * MEGABYTE : choice));
		const current = draft.capacity[limit];
		if (!values.includes(current)) values.push(current);
		values.sort((first, second) => first - second);
		const select = store.add(
			new SelectControl<string>(host, {
				label: this.format.text(title),
				value: String(current),
				choices: values.map((value) => ({
					value: String(value),
					label: this.limitLabel(value, unit)
				})),
				caret: proctorIconFactory('action.expand', 14),
				disabled: this.saving
			})
		);
		store.add(
			select.onDidChange((value) => {
				draft.capacity = { ...draft.capacity, [limit]: Number(value) };
				this.renderKeepingFocus();
			})
		);
	}

	private limitLabel(value: number, unit: 'files' | 'megabytes'): string {
		if (unit === 'files')
			return this.format.text('institutionFiles', { count: this.format.count(value) });
		const megabytes = value / MEGABYTE;
		return this.format.text('institutionMegabytes', {
			count: Number.isInteger(megabytes) ? this.format.count(megabytes) : megabytes.toFixed(1)
		});
	}

	/** Redraws after a change and puts focus back on the setting the person was using. */
	private renderKeepingFocus(): void {
		const document = this.identity.element.ownerDocument;
		const active = document.activeElement;
		const setting = isHTMLElement(active)
			? active.closest<HTMLElement>('[data-setting]')?.dataset.setting
			: undefined;
		const caret =
			isHTMLElement(active) && active.tagName === 'INPUT'
				? (active as HTMLInputElement).selectionStart
				: null;
		this.render();
		if (setting === undefined) return;
		const target = document.querySelector<HTMLElement>(
			`.prctr-page-settings [data-setting="${CSS.escape(setting)}"] :is(input, select)`
		);
		target?.focus();
		if (caret !== null && target?.tagName === 'INPUT')
			(target as HTMLInputElement).setSelectionRange(caret, caret);
	}

	private updateButtons(): void {
		const changed = Object.keys(this.intent()).length > 0;
		const invalid =
			this.draft !== undefined &&
			(this.draft.displayName.trim() === '' || this.draft.name.trim() === '');
		this.discard.element.hidden = !changed && !this.saving;
		this.save.element.hidden = !changed && !this.saving;
		this.discard.setState({
			label: this.format.text('settingsDiscard'),
			disabled: this.saving
		});
		this.save.setState({
			label: this.format.text('settingsSave'),
			icon: proctorIconFactory('action.confirm'),
			busy: this.saving,
			disabled: invalid
		});
	}

	private async saveDraft(): Promise<void> {
		const intent = this.intent();
		if (this.saving || Object.keys(intent).length === 0) return;
		this.saving = true;
		this.render();
		const result = await this.changes.send({ kind: 'updateInstitution', ...intent }, [
			this.format.text('institutionTitle')
		]);
		if (this._store.isDisposed) return;
		this.saving = false;
		if (result !== 'busy' && result.kind === 'success') {
			this.draft = undefined;
			this.pane.toast(this.format.text('institutionSaved'));
			await this.institution.refresh();
		} else {
			const text = this.changes.describe(result);
			if (text !== '') this.pane.toast(text, { retry: () => void this.saveDraft() });
		}
		if (!this._store.isDisposed) this.render();
	}
}
