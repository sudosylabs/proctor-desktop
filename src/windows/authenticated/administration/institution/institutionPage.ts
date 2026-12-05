/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isHTMLElement } from '../../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { TextFieldControl } from '../../../workbench/controls/textField.js';
import { Disposable, type DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import type {
	AdministrationIntentOf,
	AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { PageSection } from '../../pages/pageSection.js';
import { PageSettings, type PageSettingRow } from '../../pages/pageSettings.js';
import type { ServerRead } from '../../pages/serverRead.js';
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
	/** What the person typed in each limit they changed, kept even while it is not a valid value. */
	typed: Partial<Record<Limit, string>>;
}

const MEBIBYTE = 1024 * 1024;

type Unit = 'files' | 'entries' | 'mebibytes';

const UNIT_TEXT: Readonly<Record<Unit, AdministrationText>> = {
	files: 'institutionUnitFiles',
	entries: 'institutionUnitEntries',
	mebibytes: 'institutionUnitMebibytes'
};

/** Each limit as a person types it: counts as they are, sizes in whole MiB, up to the server's maximum. */
const LIMITS: readonly {
	readonly limit: Limit;
	readonly title: AdministrationText;
	readonly description: AdministrationText;
	readonly unit: Unit;
	readonly maximum: number;
}[] = [
		{
			limit: 'resourceMaximumCount',
			title: 'institutionResourceCount',
			description: 'institutionResourceCountDescription',
			unit: 'files',
			maximum: 100
		},
		{
			limit: 'resourceMaximumBytes',
			title: 'institutionResourceBytes',
			description: 'institutionResourceBytesDescription',
			unit: 'mebibytes',
			maximum: 100
		},
		{
			limit: 'workspaceMaximumEntries',
			title: 'institutionWorkspaceEntries',
			description: 'institutionWorkspaceEntriesDescription',
			unit: 'entries',
			maximum: 5000
		},
		{
			limit: 'workspaceMaximumFileBytes',
			title: 'institutionWorkspaceFileBytes',
			description: 'institutionWorkspaceFileBytesDescription',
			unit: 'mebibytes',
			maximum: 100
		},
		{
			limit: 'workspaceMaximumTotalBytes',
			title: 'institutionWorkspaceTotalBytes',
			description: 'institutionWorkspaceTotalBytesDescription',
			unit: 'mebibytes',
			maximum: 1024
		}
	];

/** A typed limit as the server stores it, or undefined when it is not a whole number in range. */
function parseLimit(text: string, unit: Unit, maximum: number): number | undefined {
	const trimmed = text.trim();
	if (!/^\d+$/.test(trimmed)) { return undefined; }
	const value = Number(trimmed);
	if (value < 1 || value > maximum) { return undefined; }

	return unit === 'mebibytes' ? value * MEBIBYTE : value;
}

/** A stored limit as a person reads it: sizes in MiB, a part of one to one decimal place. */
function showLimit(value: number, unit: Unit): string {
	if (unit !== 'mebibytes') { return String(value); }
	const mebibytes = value / MEBIBYTE;

	return Number.isInteger(mebibytes) ? String(mebibytes) : mebibytes.toFixed(1);
}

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
	private draft: Draft | undefined;
	private saving = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext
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
		this.institution = this._register(administrationRead(instantiationService, { kind: 'institution' }));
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
			capacity: { ...institution.examCapacity },
			typed: {}
		};
	}

	/** What the draft changes, as the update sends it; empty when nothing differs. */
	private intent(): Omit<AdministrationIntentOf<'updateInstitution'>, 'kind'> {
		const institution = this.institution.data;
		const draft = this.draft;
		if (institution === undefined || draft === undefined) { return {}; }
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
		if (this.draft === undefined || !this.isEdited()) { this.draft = this.fresh(institution); }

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
				institution.name,
				true
			),
			this.textRow(
				'description',
				'institutionDescriptionLabel',
				'institutionDescriptionDescription',
				institution.description
			),
		]);
		this.limitRows.render(
			LIMITS.map(({ limit, title, description, unit, maximum }) => {
				const error = this.limitError(limit, unit, maximum);

				return {
					id: limit,
					title: this.format.text(title),
					description: this.format.text(description),
					changed:
						draft.typed[limit] !== undefined ||
						draft.capacity[limit] !== institution.examCapacity[limit],
					...(error === undefined ? {} : { error }),
					mono: true,
					short: true,
					control: (host, store) =>
						this.limitControl(host, store, limit, title, unit, maximum, error)
				};
			})
		);
		this.updateButtons();
	}

	private textRow(
		field: 'displayName' | 'name' | 'description',
		title: AdministrationText,
		description: AdministrationText,
		saved: string,
		mono = false
	): PageSettingRow {
		const draft = this.draft!;

		return {
			id: field,
			title: this.format.text(title),
			description: this.format.text(description),
			changed: draft[field].trim() !== saved,
			mono,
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
						if (before !== (value.trim() !== saved)) { this.renderKeepingFocus(); }
						else { this.updateButtons(); }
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
		unit: Unit,
		maximum: number,
		error: string | undefined
	): void {
		const draft = this.draft!;
		const input = store.add(
			new TextFieldControl(host, {
				label: this.format.text(title),
				value: draft.typed[limit] ?? showLimit(draft.capacity[limit], unit),
				suffix: this.format.text(UNIT_TEXT[unit]),
				inputMode: 'numeric',
				disabled: this.saving,
				...(error === undefined ? {} : { error })
			})
		);
		store.add(
			input.onDidChange((value) => {
				const before = this.limitError(limit, unit, maximum);
				const parsed = parseLimit(value, unit, maximum);

				if (parsed === undefined) {
					draft.typed[limit] = value;
				} else {
					delete draft.typed[limit];
					draft.capacity = { ...draft.capacity, [limit]: parsed };
				}

				// Only a change of mark or error redraws, so typing keeps focus.
				if (before !== this.limitError(limit, unit, maximum) || this.markChanged(limit)) { this.renderKeepingFocus(); }
				else { this.updateButtons(); }
			})
		);
	}

	/** Why a typed limit can't be saved, in place of its description. */
	private limitError(limit: Limit, unit: Unit, maximum: number): string | undefined {
		const typed = this.draft?.typed[limit];
		if (typed === undefined || parseLimit(typed, unit, maximum) !== undefined) { return undefined; }
		const count = this.format.count(maximum);

		return this.format.text('institutionLimitRange', {
			maximum:
				unit === 'mebibytes'
					? `${count} ${this.format.text('institutionUnitMebibytes')}`
					: count
		});
	}

	/** Whether the row's Changed mark no longer matches the draft. */
	private markChanged(limit: Limit): boolean {
		const row = this.limits.element.querySelector<HTMLElement>(
			`[data-setting="${CSS.escape(limit)}"]`
		);
		const saved = this.institution.data?.examCapacity[limit];
		const changed =
			this.draft?.typed[limit] !== undefined || this.draft?.capacity[limit] !== saved;

		return row !== null && row.dataset.changed !== String(changed);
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
		if (setting === undefined) { return; }
		const target = document.querySelector<HTMLElement>(
			`.prctr-page-settings [data-setting="${CSS.escape(setting)}"] :is(input, select)`
		);
		target?.focus();

		if (caret !== null && target?.tagName === 'INPUT') { (target as HTMLInputElement).setSelectionRange(caret, caret); }
	}

	/** The draft differs from the server, or holds a limit typed but not yet valid. */
	private isEdited(): boolean {
		return (
			Object.keys(this.intent()).length > 0 ||
			Object.keys(this.draft?.typed ?? {}).length > 0
		);
	}

	private isInvalid(): boolean {
		const draft = this.draft;

		return (
			draft !== undefined &&
			(draft.displayName.trim() === '' ||
				draft.name.trim() === '' ||
				Object.keys(draft.typed).length > 0)
		);
	}

	private updateButtons(): void {
		const changed = this.isEdited();
		const invalid = this.isInvalid();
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
		if (this.saving || Object.keys(intent).length === 0 || this.isInvalid()) { return; }
		this.saving = true;
		this.render();
		const result = await this.changes.send({ kind: 'updateInstitution', ...intent }, [
			this.format.text('institutionTitle')
		]);
		if (this._store.isDisposed) { return; }
		this.saving = false;

		if (result !== 'busy' && result.kind === 'success') {
			this.draft = undefined;
			this.pane.toast(this.format.text('institutionSaved'));
			await this.institution.refresh();
		} else {
			const text = this.changes.describe(result);
			if (text !== '') { this.pane.toast(text, { retry: () => void this.saveDraft() }); }
		}

		if (!this._store.isDisposed) { this.render(); }
	}
}
