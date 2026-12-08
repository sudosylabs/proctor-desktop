/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isHTMLElement } from '../../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { TextFieldControl } from '../../../workbench/controls/textField.js';
import { TextAreaControl } from '../../../workbench/controls/textAreaControl.js';
import {
	parseValue,
	valueProblem,
	type ValueRange
} from '../../../../shared/values/valueScale.js';
import { PageValuePicker, valueWords, type PageValueTyping } from '../../pages/pageValuePicker.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { Disposable, type DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import { descriptionMaxLength, type AdministrationIntentOf, type AdministrationValue } from '../../../../shared/administration/administrationProtocol.js';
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
	/** A limit being typed as a custom value, kept across a redraw until it is finished. */
	typed: Partial<Record<Limit, PageValueTyping>>;
}

const MEBIBYTE = 1024 * 1024;

/** Each limit as the picker offers it: counts as they are, sizes in bytes, up to the server's maximum. */
const LIMITS: readonly {
	readonly limit: Limit;
	readonly title: AdministrationText;
	readonly description: AdministrationText;
	readonly scale: 'count' | 'bytes';
	/** How a count reads, as "10 files"; sizes read in their unit. */
	readonly noun?: AdministrationText;
	readonly range: ValueRange;
}[] = [
		{
			limit: 'resourceMaximumCount',
			title: 'institutionResourceCount',
			description: 'institutionResourceCountDescription',
			scale: 'count',
			noun: 'institutionFiles',
			range: { minimum: 1, maximum: 100 }
		},
		{
			limit: 'resourceMaximumBytes',
			title: 'institutionResourceBytes',
			description: 'institutionResourceBytesDescription',
			scale: 'bytes',
			range: { minimum: MEBIBYTE, maximum: 100 * MEBIBYTE }
		},
		{
			limit: 'workspaceMaximumEntries',
			title: 'institutionWorkspaceEntries',
			description: 'institutionWorkspaceEntriesDescription',
			scale: 'count',
			noun: 'institutionEntries',
			range: { minimum: 1, maximum: 5000 }
		},
		{
			limit: 'workspaceMaximumFileBytes',
			title: 'institutionWorkspaceFileBytes',
			description: 'institutionWorkspaceFileBytesDescription',
			scale: 'bytes',
			range: { minimum: MEBIBYTE, maximum: 100 * MEBIBYTE }
		},
		{
			limit: 'workspaceMaximumTotalBytes',
			title: 'institutionWorkspaceTotalBytes',
			description: 'institutionWorkspaceTotalBytesDescription',
			scale: 'bytes',
			range: { minimum: MEBIBYTE, maximum: 1024 * MEBIBYTE }
		}
	];

type LimitSpec = (typeof LIMITS)[number];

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
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IPageFormatService private readonly pageFormat: IPageFormatService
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
			this.descriptionRow(institution.description),
		]);
		this.limitRows.render(
			LIMITS.map((spec) => {
				const { limit, title, description } = spec;
				const error = this.limitError(spec);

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
					control: (host, store) => this.limitControl(host, store, spec, error)
				};
			})
		);
		this.updateButtons();
	}

	private textRow(
		field: 'displayName' | 'name',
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

	/** The description is a few sentences: a box under its title that grows as it is typed. */
	private descriptionRow(saved: string): PageSettingRow {
		const draft = this.draft!;
		const title = this.format.text('institutionDescriptionLabel');
		const error = this.descriptionError(title);

		return {
			id: 'description',
			title,
			description: this.format.text('institutionDescriptionDescription'),
			changed: draft.description.trim() !== saved,
			...(error === undefined ? {} : { error }),
			stacked: true,
			control: (host: HTMLElement, store: DisposableStore) => {
				const area = store.add(
					new TextAreaControl(host, {
						value: draft.description,
						rows: 3,
						label: title,
						maximum: descriptionMaxLength,
						count: (length, maximum) => this.pageFormat.text('textCount', {
							length: this.pageFormat.count(length),
							maximum: this.pageFormat.count(maximum)
						}),
						disabled: this.saving
					})
				);
				store.add(
					area.onDidChange((value) => {
						const before = draft.description.trim() !== saved;
						draft.description = value;

						if (before !== (value.trim() !== saved) || error !== this.descriptionError(title)) {
							this.renderKeepingFocus();
						} else { this.updateButtons(); }
					})
				);
			}
		};
	}

	private descriptionError(title: string): string | undefined {
		return this.draft!.description.trim().length > descriptionMaxLength
			? this.pageFormat.text('textTooLong', {
				name: title,
				maximum: this.pageFormat.count(descriptionMaxLength)
			})
			: undefined;
	}

	private limitControl(
		host: HTMLElement,
		store: DisposableStore,
		spec: LimitSpec,
		error: string | undefined
	): void {
		const draft = this.draft!;
		const { limit } = spec;
		const typing = draft.typed[limit];
		const picker = store.add(
			this.instantiationService.createInstance(PageValuePicker, host, {
				label: this.format.text(spec.title),
				scale: spec.scale,
				range: spec.range,
				value: draft.capacity[limit],
				...(spec.noun === undefined
					? {}
					: { count: (_amount: string, value: number) => this.format.counted(spec.noun!, value) }),
				...(typing === undefined ? {} : { typing }),
				invalid: error !== undefined,
				disabled: this.saving,
				width: 216
			})
		);
		store.add(
			picker.onDidChoose((value) => {
				delete draft.typed[limit];
				draft.capacity = { ...draft.capacity, [limit]: value };
				this.afterLimitChange(spec, error);
			})
		);
		store.add(
			picker.onDidType((next) => {
				draft.typed[limit] = next;
				this.afterLimitChange(spec, error);
			})
		);
		store.add(
			picker.onDidCancelTyping(() => {
				delete draft.typed[limit];
				this.afterLimitChange(spec, error);
			})
		);
	}

	/** Only a change of mark or error redraws, so typing keeps focus. */
	private afterLimitChange(spec: LimitSpec, shownError: string | undefined): void {
		if (shownError !== this.limitError(spec) || this.markChanged(spec.limit)) { this.renderKeepingFocus(); }
		else { this.updateButtons(); }
	}

	/** Why a limit being typed can't be kept, in place of its description. */
	private limitError(spec: LimitSpec): string | undefined {
		const typed = this.draft?.typed[spec.limit];
		if (typed === undefined) { return undefined; }

		const name = this.format.text(spec.title);
		const value = parseValue(spec.scale, typed.text, typed.unit);
		const count = (_shown: string, amount: number): string => this.format.counted(spec.noun!, amount);
		const words = (amount: number): string =>
			valueWords(this.pageFormat, spec.scale, amount, spec.noun === undefined ? {} : { count });

		if (value === undefined) { return this.pageFormat.text('valueNotNumber', { name, example: '10' }); }

		switch (valueProblem(value, spec.range)) {
			case 'tooLarge':
				return this.pageFormat.text('valueTooLarge', { name, maximum: words(spec.range.maximum) });
			case 'tooSmall':
				return this.pageFormat.text('valueTooSmall', { name, minimum: words(spec.range.minimum) });
			default:
				return undefined;
		}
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
			isHTMLElement(active) && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')
				? (active as HTMLInputElement | HTMLTextAreaElement).selectionStart
				: null;
		this.render();
		if (setting === undefined) { return; }
		const target = document.querySelector<HTMLElement>(
			`.prctr-page-settings [data-setting="${CSS.escape(setting)}"] :is(input, textarea, select, .prctr-value-picker__trigger)`
		);
		target?.focus();

		if (caret !== null && (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA')) {
			(target as HTMLInputElement | HTMLTextAreaElement).setSelectionRange(caret, caret);
		}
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
				draft.description.trim().length > descriptionMaxLength ||
				LIMITS.some((spec) => this.limitError(spec) !== undefined))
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
