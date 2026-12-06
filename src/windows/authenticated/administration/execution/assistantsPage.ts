/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import type {
	AdministrationValue,
	assistantDataHandling,
	assistantLevels
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { renderSideRecord } from '../../pages/pageSideRecord.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import type { AdministrationMessage } from '../administrationMessages.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { AdminFormDialog, type AdminFormValues } from '../widgets/adminFormDialog.js';
import { AdminList, type AdminListItem } from '../widgets/adminList.js';
import { readOnce } from '../widgets/adminReads.js';

type Profile = AdminListItem<'assistantProfiles'>;
type Usage = AdministrationValue<'assistantUsage'>;
type Level = (typeof assistantLevels)[number];
type DataHandling = (typeof assistantDataHandling)[number];

const levelNames: Readonly<Record<Level, AdministrationMessage>> = {
	tutor: 'levelTutor',
	reviewer: 'levelReviewer',
	pair: 'levelPair',
	agent: 'levelAgent'
};
const levelDetails: Readonly<Record<Level, AdministrationMessage>> = {
	tutor: 'levelTutorDetail',
	reviewer: 'levelReviewerDetail',
	pair: 'levelPairDetail',
	agent: 'levelAgentDetail'
};
const keeps: Readonly<Record<DataHandling, AdministrationMessage>> = {
	self_hosted: 'keepsSelfHosted',
	zero_retention: 'keepsNothing',
	standard_30d: 'keeps30Days',
	other: 'keepsOther'
};
const keepsChoices: Readonly<Record<DataHandling, AdministrationMessage>> = {
	zero_retention: 'keepsNothingChoice',
	self_hosted: 'keepsSelfHostedChoice',
	standard_30d: 'keeps30DaysChoice',
	other: 'keepsOtherChoice'
};
/** A server short name: a lowercase letter, then lowercase letters, digits or hyphens. */
export const SHORT_NAME = /^[a-z][a-z0-9-]{0,62}$/u;

/** The short name a display name gives, such as "pair-for-capstones"; empty when it gives none. */
export function shortNameOf(displayName: string): string {
	const name = displayName
		.normalize('NFKD')
		.replace(/[̀-ͯ]/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/gu, '-')
		.replace(/^[^a-z]+/u, '')
		.slice(0, 63)
		.replace(/-+$/u, '');

	return SHORT_NAME.test(name) ? name : '';
}

/**
 * The AI assistant profiles exams can choose: each with its model, highest level, what its
 * provider keeps and how many attempts used it. A profile is fixed once saved; a new one is
 * added and the old one retired.
 */
export class AssistantsPage extends Disposable implements PageView {
	private readonly list: AdminList<'assistantProfiles'>;
	private readonly create: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	/** Each profile's use, read once its row is shown. */
	private readonly usage = new Map<string, Usage | 'failed'>();
	private readonly retiredToggle: ButtonControl;
	private showRetired = false;
	private open: string | undefined;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.create = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('assistantNew'),
				icon: proctorIconFactory('action.add')
			})
		);
		this.create.element.hidden = true;
		this.retiredToggle = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('assistantShowRetired'),
				icon: proctorIconFactory('filter.show')
			})
		);
		this.retiredToggle.element.hidden = true;
		this._register(this.retiredToggle.onDidRequest(() => this.toggleRetired()));
		headerActions.prepend(this.retiredToggle.element);
		this._register(this.create.onDidRequest(() => this.newProfile()));
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'assistantProfiles'>,
				body,
				'assistantProfiles',
				{ includeRetired: false },
				{
					label: format.text('assistantTable'),
					description: format.text('assistantNote'),
					bareWhenEmpty: true,
					fixedPageSize: true,
					columns: [
						{
							label: format.text('assistantProfile'),
							min: 220,
							cell: (profile) => ({
								kind: 'text',
								primary: profile.displayName,
								secondary: format.text('assistantNameModel', {
									name: profile.name,
									model: profile.model
								}),
								secondaryMono: true,
								strong: true
							})
						},
						{
							label: format.text('assistantProvider'),
							width: '150px',
							priority: 3,
							cell: (profile) => ({ kind: 'text', primary: profile.provider, code: true })
						},
						{
							label: format.text('assistantLevel'),
							width: '120px',
							priority: 2,
							cell: (profile) => ({
								kind: 'text',
								primary: format.text(levelNames[profile.maxLevel])
							})
						},
						{
							label: format.text('assistantKeeps'),
							width: '170px',
							priority: 4,
							cell: (profile) => ({
								kind: 'text',
								primary: format.text(keeps[profile.dataHandling]),
								quiet: true
							})
						},
						{
							label: format.text('assistantStatus'),
							width: '100px',
							cell: (profile) => ({
								kind: 'status',
								text:
									profile.retiredAt === undefined
										? format.text('assistantActive')
										: format.text('assistantRetiredOn', {
											date: format.shortDate(profile.retiredAt)
										}),
								tone: 'neutral'
							})
						}
					],
					rowId: (profile) => profile.id,
					rowName: (profile) => profile.displayName,
					// A row opens the profile beside the list, as the board draws it.
					open: (profile) => this.show(profile),
					actions: (profile) =>
						profile.retiredAt !== undefined
							? []
							: [
								{
									label: format.text('assistantRetire'),
									icon: 'admin.retention',
									destructive: true,
									run: () => this.retire(profile)
								}
							],
					empty: {
						title: format.text('assistantEmpty'),
						text: format.text('assistantEmptyText'),
						action: {
							label: format.text('assistantNew'),
							icon: 'action.add',
							run: () => this.newProfile()
						}
					}
				}
			)
		);
		this._register(
			this.list.onDidLoad((profiles) => {
				// The header offers its actions once there is a list to act on.
				const empty = profiles.length === 0 && !this.showRetired;
				this.create.element.hidden = empty;
				this.retiredToggle.element.hidden = empty;
			})
		);
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private toggleRetired(): void {
		this.showRetired = !this.showRetired;
		this.retiredToggle.setState({
			label: this.format.text(this.showRetired ? 'assistantHideRetired' : 'assistantShowRetired'),
			icon: proctorIconFactory('filter.show')
		});
		this.list.setQuery({ includeRetired: this.showRetired });
	}

	/** Reads a profile's use for its panel, and shows it again once it arrives. */
	private async readUsage(profile: Profile): Promise<void> {
		const usage = await readOnce(this.serverData, { kind: 'assistantUsage', id: profile.id });
		if (this._store.isDisposed) { return; }
		this.usage.set(profile.id, usage.kind === 'data' ? usage.value : 'failed');
		if (this.open === profile.id) { this.show(profile); }
	}

	private show(profile: Profile): void {
		const format = this.format;
		this.open = profile.id;
		this.list.setCurrent(profile.id);
		const used = this.usage.get(profile.id);
		if (used === undefined) { void this.readUsage(profile); }
		const tokens = (input: number, output: number) =>
			format.text('assistantTokensInOut', {
				input: format.count(input),
				output: format.count(output)
			});
		this.pane.showSide({
			label: profile.displayName,
			onDidClose: () => {
				if (this.open === profile.id) { this.open = undefined; }
				this.list.setCurrent(undefined);
			},
			render: (host, store) =>
				renderSideRecord(host, store, {
					glyph: { icon: 'admin.assistant' },
					title: profile.displayName,
					subtitle: format.text('assistantModelBy', {
						model: profile.model,
						provider: profile.provider
					}),
					note: {
						text: format.text('assistantPanelNote', {
							date: format.shortDate(profile.createdAt)
						})
					},
					sections: [
						{
							title: format.text('assistantPanelProfile'),
							rows: [
								{
									label: format.text('assistantLevel'),
									value: format.text(levelDetails[profile.maxLevel])
								},
								{
									label: format.text('assistantPanelKeeps'),
									value: format.text(keepsChoices[profile.dataHandling])
								},
								{
									label: format.text('assistantPanelPersonal'),
									value: format.text(
										profile.pseudonymize
											? 'assistantPanelHidden'
											: 'assistantPanelSent'
									)
								},
								{
									label: format.text('assistantStatus'),
									value: format.text(
										profile.retiredAt === undefined
											? 'assistantActive'
											: 'assistantRetired'
									)
								}
							]
						},
						{
							title: format.text('assistantPanelLimits'),
							rows: [
								{
									label: format.text('assistantTurns'),
									value: format.count(profile.budgets.turns),
									mono: true
								},
								{
									label: format.text('assistantTokens'),
									value: tokens(
										profile.budgets.inputTokens,
										profile.budgets.outputTokens
									),
									mono: true
								},
								{
									label: format.text('assistantToolCalls'),
									value: format.count(profile.budgets.toolCalls),
									mono: true
								},
								{
									label: format.text('assistantCommands'),
									value: format.count(profile.budgets.commands),
									mono: true
								}
							]
						},
						{
							title: format.text('assistantPanelUsed'),
							rows:
								used === undefined || used === 'failed'
									? [
										{
											label: format.text('assistantAttempts'),
											value: format.text('assistantPanelUsedFailed'),
											empty: true
										}
									]
									: [
										{
											label: format.text('assistantAttempts'),
											value: format.count(used.attempts),
											mono: true
										},
										{
											label: format.text('assistantTurns'),
											value: format.count(used.turns),
											mono: true
										},
										{
											label: format.text('assistantTokens'),
											value: tokens(used.inputTokens, used.outputTokens),
											mono: true
										}
									]
						}
					],
					...(profile.retiredAt === undefined
						? {
							actions: [
								{
									label: format.text('assistantRetire'),
									icon: 'admin.retention' as const,
									run: () => this.retire(profile)
								}
							]
						}
						: {})
				})
		});
	}

	private newProfile(): void {
		const f = this.format;

		const whole = (
			values: AdminFormValues,
			field: string,
			min: number,
			max: number
		): number | { readonly field: string; readonly error: string } => {
			const text = String(values[field] ?? '').replace(/[\s,]/gu, '');
			const value = Number(text);

			return /^\d+$/u.test(text) && value >= min && value <= max
				? value
				: {
					field,
					error: f.text('numberRange', { min: f.count(min), max: f.count(max) })
				};
		};

		const number = (id: string, label: AdministrationMessage, value: number) => ({
			kind: 'text' as const,
			id,
			label: f.text(label),
			value: f.count(value),
			inputMode: 'numeric' as const,
			required: true,
			mono: true,
			half: true
		});
		let saved = '';
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: f.text('assistantNewTitle'),
			description: f.text('assistantNewDescription'),
			confirmLabel: f.text('assistantSave'),
			confirmIcon: 'action.confirm',
			footnote: () => f.text('assistantFootnote'),
			fields: [
				{ kind: 'text', id: 'name', label: f.text('assistantName'), required: true },
				{
					kind: 'text',
					id: 'provider',
					label: f.text('assistantProvider'),
					hint: f.text('assistantProviderHint'),
					required: true,
					mono: true
				},
				{
					kind: 'text',
					id: 'model',
					label: f.text('assistantModel'),
					required: true,
					mono: true
				},
				{
					kind: 'segmented',
					id: 'level',
					label: f.text('assistantLevel'),
					value: 'tutor',
					choices: (['tutor', 'reviewer', 'pair', 'agent'] as const).map((level) => ({
						value: level,
						label: f.text(levelNames[level])
					}))
				},
				{
					kind: 'select',
					id: 'keeps',
					label: f.text('assistantKeeps'),
					icon: 'account.security',
					value: 'zero_retention',
					choices: (
						['zero_retention', 'self_hosted', 'standard_30d', 'other'] as const
					).map((handling) => ({
						value: handling,
						label: f.text(keepsChoices[handling])
					}))
				},
				number('turns', 'assistantTurns', 40),
				number('toolCalls', 'assistantToolCalls', 200),
				number('inputTokens', 'assistantTokensIn', 400_000),
				number('outputTokens', 'assistantTokensOut', 60_000),
				number('commands', 'assistantCommands', 20),
				number('commandMinutes', 'assistantCommandMinutes', 10),
				{
					kind: 'check',
					id: 'pseudonymize',
					label: f.text('assistantPseudonymize'),
					hint: f.text('assistantPseudonymizeHint'),
					value: true
				}
			],
			submit: (values) => {
				const displayName = String(values.name ?? '');
				const name = shortNameOf(displayName);
				if (name === '') { return { field: 'name', error: f.text('assistantNameInvalid') }; }
				const provider = String(values.provider ?? '');

				if (!SHORT_NAME.test(provider)) { return { field: 'provider', error: f.text('assistantProviderInvalid') }; }

				const turns = whole(values, 'turns', 1, 2000);
				if (typeof turns !== 'number') { return turns; }
				const toolCalls = whole(values, 'toolCalls', 0, 20_000);
				if (typeof toolCalls !== 'number') { return toolCalls; }
				const inputTokens = whole(values, 'inputTokens', 1, 100_000_000);
				if (typeof inputTokens !== 'number') { return inputTokens; }
				const outputTokens = whole(values, 'outputTokens', 1, 10_000_000);
				if (typeof outputTokens !== 'number') { return outputTokens; }
				const commands = whole(values, 'commands', 0, 2000);
				if (typeof commands !== 'number') { return commands; }
				const minutes = whole(values, 'commandMinutes', 1, 1440);
				if (typeof minutes !== 'number') { return minutes; }
				const commandSeconds = minutes * 60;
				saved = displayName;

				return {
					kind: 'createAssistantProfile',
					name,
					displayName,
					provider,
					model: String(values.model ?? ''),
					maxLevel: values.level as Level,
					dataHandling: values.keeps as DataHandling,
					pseudonymize: values.pseudonymize === true,
					budgets: {
						turns,
						toolCalls,
						commands,
						commandSeconds,
						// One command may take up to ten minutes, never more than all of them.
						commandTimeoutSeconds: Math.min(600, commandSeconds),
						inputTokens,
						outputTokens
					}
				};
			},
			summary: (values) => [String(values.name ?? '')],
			onDidComplete: (result) => {
				if (result.kind !== 'error') {
					this.pane.toast(f.text('assistantCreatedToast', { name: saved }));
					void this.list.refresh();
				} else { this.pane.toast(f.failure(result.reason)); }
			}
		});
	}

	private retire(profile: Profile): void {
		const f = this.format;
		const name = profile.displayName;
		const used = this.usage.get(profile.id);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: f.text('assistantRetireTitle', { name }),
				message: f.text('assistantRetireBody'),
				confirmLabel: f.text('assistantRetireConfirm'),
				confirmIcon: 'admin.retention',
				destructive: true,
				details: [
					...(used === undefined || used === 'failed'
						? []
						: [
							{
								label: f.text('assistantUsedBy'),
								value: f.counted('assistantUsedByValue', used.attempts)
							}
						]),
					{ label: f.text('assistantSaved'), value: f.date(profile.createdAt) }
				],
				run: () =>
					this.changes.send({ kind: 'retireAssistantProfile', id: profile.id }, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? f.failure(result.reason)
							: f.text('assistantRetiredToast', { name })
					);
					if (this.open === profile.id) { this.pane.closeSide(); }
					void this.list.refresh();
				}
			},
			() => this.list.focusRow(profile.id)
		);
	}
}
