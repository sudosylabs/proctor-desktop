/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import type {
	AdministrationFailure,
	AdministrationResponse,
	AdministrationValue
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { PageRead } from '../../../browser/authenticated/pages/pageRead.js';
import {
	PageSection,
	type PageRowModel
} from '../../../browser/authenticated/pages/pageSection.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { readableCode } from '../common/administrationPresentation.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import { AdminList } from '../widgets/adminList.js';
import { adminRead, readOnce } from '../widgets/adminReads.js';
import { SelectControl } from '../../../../base/browser/ui/select/selectControl.js';
import { SwitchControl } from '../../../../base/browser/ui/switch/switchControl.js';
import {
	PageSettings,
	type PageSettingRow
} from '../../../browser/authenticated/pages/pageSettings.js';
import type { AdministrationIntentOf } from '../../../../platform/administration/common/administrationProtocol.js';
import './media/retentionPage.css';

type Replace = AdministrationIntentOf<'replaceRetentionPolicy'>;

type Policy = AdministrationValue<'retentionPolicy'>;
type Control = AdministrationValue<'retentionControl'>;
type Preview = AdministrationValue<'retentionPreview'>;
type DaysField =
	| 'submissionDays'
	| 'integrityDays'
	| 'browserActivityDays'
	| 'securityOperationalDays'
	| 'auditDays'
	| 'exportDays'
	| 'deletionGraceDays';

const PERIODS: readonly {
	readonly field: DaysField;
	readonly label: AdministrationText;
	readonly description: AdministrationText;
}[] = [
	{
		field: 'submissionDays',
		label: 'retentionSubmissions',
		description: 'retentionSubmissionsDescription'
	},
	{
		field: 'integrityDays',
		label: 'retentionIntegrity',
		description: 'retentionIntegrityDescription'
	},
	{
		field: 'browserActivityDays',
		label: 'retentionBrowser',
		description: 'retentionBrowserDescription'
	},
	{
		field: 'securityOperationalDays',
		label: 'retentionSecurity',
		description: 'retentionSecurityDescription'
	},
	{ field: 'exportDays', label: 'retentionExports', description: 'retentionExportsDescription' },
	{ field: 'auditDays', label: 'retentionAudit', description: 'retentionAuditDescription' },
	{
		field: 'deletionGraceDays',
		label: 'retentionGrace',
		description: 'retentionGraceDescription'
	}
];

/** The periods offered, in days; 0 keeps records until someone deletes them. */
const PERIOD_CHOICES = [30, 90, 180, 365, 730, 1095, 1826, 2191, 2557, 0] as const;
const GRACE_CHOICES = [0, 7, 14, 30, 60, 90] as const;
/** The server keeps an export for 1 to 7 days; 0 turns exports off. */
const EXPORT_CHOICES = [1, 2, 3, 4, 5, 6, 7, 0] as const;

const PREVIEW_CATEGORIES: readonly {
	readonly key:
		'work' | 'integrity' | 'browserActivity' | 'securityOperational' | 'audit' | 'receipts';
	readonly label: AdministrationText;
}[] = [
	{ key: 'work', label: 'retentionWork' },
	{ key: 'integrity', label: 'retentionIntegrity' },
	{ key: 'browserActivity', label: 'retentionBrowser' },
	{ key: 'securityOperational', label: 'retentionSecurity' },
	{ key: 'audit', label: 'retentionAudit' },
	{ key: 'receipts', label: 'retentionReceipts' }
];

const STATE_TEXT: Readonly<Record<Control['state'], AdministrationText>> = {
	disabled: 'retentionStateDisabled',
	enabled: 'retentionStateEnabled',
	paused: 'retentionStatePaused'
};

/**
 * How long exam records are kept and whether eligible ones are deleted. Turning cleanup on
 * always goes through a fresh preview of what it would delete, which the server requires.
 */
export class RetentionPage extends Disposable implements PageView {
	private readonly policy: PageRead<Policy, AdministrationFailure, AdministrationResponse>;
	private readonly control: PageRead<Control, AdministrationFailure, AdministrationResponse>;
	private readonly policySection: PageSection;
	private readonly cleanupSection: PageSection;
	private readonly previewSection: PageSection;
	private readonly records: AdminList<'retentionRecords'>;
	private readonly previewButton: ButtonControl;
	private readonly enableButton: ButtonControl;
	private readonly pauseButton: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private preview: Preview | undefined;
	private readonly discard: ButtonControl;
	private readonly apply: ButtonControl;
	private readonly effectSection: PageSection;
	private readonly beforeSection: PageSection;
	private readonly periodRows: PageSettings;
	private readonly beforeRows: PageSettings;
	/** A policy change being previewed, not saved yet. */
	private draft: Replace | undefined;
	private applying = false;
	private readonly byExam: ButtonControl;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		// Where each exam's records stand is its own page, opened from here.
		this.byExam = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('retentionRecordsOpen'),
				icon: proctorIconFactory('exams.review')
			})
		);
		this._register(
			this.byExam.onDidRequest(() => navigation.selectAdministrationPage('retentionRecords'))
		);
		// A changed policy is previewed first: nothing is saved until Apply.
		// A changed period is edited in place and saved from the header, as other settings are.
		this.discard = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('settingsDiscard')
			})
		);
		this.apply = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('settingsSave'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		this.discard.element.hidden = true;
		this.apply.element.hidden = true;
		this._register(this.discard.onDidRequest(() => this.setDraft(undefined)));
		this._register(this.apply.onDidRequest(() => void this.applyDraft()));
		this.policySection = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionPolicy'),
				plain: true
			})
		);
		this.beforeSection = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionBefore'),
				plain: true
			})
		);
		const changedLabel = format.text('settingsChanged');
		this.periodRows = this._register(
			new PageSettings(this.policySection.content, changedLabel)
		);
		// Periods are chosen from short words, so their menus are narrower, as the board draws them.
		this.periodRows.element.dataset.choice = 'narrow';
		this.beforeRows = this._register(
			new PageSettings(this.beforeSection.content, changedLabel)
		);
		this.beforeRows.element.dataset.choice = 'narrow';
		this.effectSection = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionEffect')
			})
		);
		this.effectSection.hidden = true;
		this.cleanupSection = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionCleanup')
			})
		);
		const buttons = createElementFactory(body.ownerDocument)(
			'div.prctr-admin-retention-actions'
		);
		this.cleanupSection.footer.append(buttons);
		this.previewButton = this._register(
			new ButtonControl(buttons, {
				variant: 'secondary',
				size: 'small',
				label: format.text('retentionPreview'),
				icon: proctorIconFactory('action.search', 14)
			})
		);
		this.pauseButton = this._register(
			new ButtonControl(buttons, {
				variant: 'secondary',
				size: 'small',
				label: format.text('retentionPause'),
				icon: proctorIconFactory('action.disable', 14)
			})
		);
		this._register(this.previewButton.onDidRequest(() => void this.createPreview()));
		this._register(this.pauseButton.onDidRequest(() => void this.setCleanup('paused')));
		this.previewSection = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionPreviewTitle')
			})
		);
		this.previewSection.hidden = true;
		const enable = createElementFactory(body.ownerDocument)(
			'div.prctr-admin-retention-actions'
		);
		this.previewSection.footer.append(enable);
		this.enableButton = this._register(
			// Neutral here: the confirmation that follows is the red step.
			new ButtonControl(enable, {
				variant: 'secondary',
				size: 'small',
				label: format.text('retentionEnable'),
				icon: proctorIconFactory('action.enable', 14)
			})
		);
		this._register(this.enableButton.onDidRequest(() => this.confirmEnable()));
		this.records = this._register(
			instantiationService.createInstance(
				AdminList<'retentionRecords'>,
				body,
				'retentionRecords',
				{},
				{
					title: format.text('retentionRecords'),
					label: format.text('retentionRecords'),
					columns: [
						{
							label: format.text('retentionSubmission'),
							width: '34%',
							cell: (record) => ({
								kind: 'text',
								primary: record.submissionId,
								mono: true
							})
						},
						{
							label: format.text('retentionCategory'),
							width: '26%',
							cell: (record) => ({
								kind: 'text',
								primary: readableCode(record.category)
							})
						},
						{
							label: format.text('retentionStatus'),
							width: '200px',
							cell: (record) =>
								record.retiredAt !== undefined
									? {
											kind: 'status',
											text: format.text('retentionRetired', {
												date: format.date(record.retiredAt)
											}),
											tone: 'neutral'
										}
									: record.held
										? {
												kind: 'status',
												text: format.text('retentionHeld'),
												tone: 'neutral'
											}
										: record.eligibleAt !== undefined
											? {
													kind: 'status',
													text: format.text('retentionEligibleOn', {
														date: format.date(record.eligibleAt)
													}),
													tone: 'neutral'
												}
											: {
													kind: 'status',
													text:
														record.blocker === ''
															? format.text('retentionKept')
															: readableCode(record.blocker),
													tone: 'neutral'
												}
						}
					],
					rowId: (record) => `${record.submissionId}:${record.category}`,
					rowName: (record) => record.submissionId,
					icon: 'admin.retention',
					empty: {
						title: format.text('retentionRecordsEmptyTitle'),
						text: format.text('retentionRecordsEmpty')
					}
				}
			)
		);
		this.policy = this._register(adminRead(serverData, { kind: 'retentionPolicy' }));
		this.control = this._register(adminRead(serverData, { kind: 'retentionControl' }));
		this._register(this.policy.onDidChange(() => this.renderPolicy()));
		this._register(this.control.onDidChange(() => this.renderControl()));
		this.renderPolicy();
		this.renderControl();
	}

	setVisible(visible: boolean): void {
		this.policy.setActive(visible);
		this.control.setActive(visible);
		this.records.setActive(visible);
	}

	/** A period as people say it: "6 years", "1 year", "90 days". */
	private days(value: number, zero: AdministrationText = 'retentionNever'): string {
		if (value === 0) return this.format.text(zero);
		const years = Math.round(value / 365.25);
		if (years >= 1 && Math.abs(value - years * 365.25) <= 1)
			return this.format.counted('retentionYears', years, {
				count: this.format.count(years)
			});
		return this.format.counted('retentionDays', value, { count: this.format.count(value) });
	}

	private renderPolicy(): void {
		const policy = this.policy.data;
		const retry = () => void this.policy.refresh();
		this.policySection.setState(this.policy.state, false, retry);
		this.beforeSection.setState(this.policy.state, false, retry);
		this.discard.element.hidden = this.draft === undefined;
		this.apply.element.hidden = this.draft === undefined;
		this.byExam.element.hidden = this.draft !== undefined;
		if (policy === undefined) return;
		const value = (field: DaysField): number => this.draft?.[field] ?? policy[field];
		const periodRow = (
			{ field, label, description }: (typeof PERIODS)[number],
			choices: readonly number[],
			zero?: AdministrationText
		): PageSettingRow => {
			const changed = value(field) !== policy[field];
			return {
				id: field,
				title: this.format.text(label),
				description: changed
					? this.format.text('retentionChangedFromShort', {
							value: this.days(policy[field], zero)
						})
					: this.format.text(description),
				changed,
				control: (host, store) => {
					const options = [...choices];
					if (!options.includes(value(field))) options.push(value(field));
					const select = store.add(
						new SelectControl<string>(host, {
							label: this.format.text(label),
							value: String(value(field)),
							caret: proctorIconFactory('action.expand', 14),
							disabled: this.applying,
							choices: options.map((days) => ({
								value: String(days),
								label: this.days(days, zero)
							}))
						})
					);
					store.add(
						select.onDidChange((next) => this.change(policy, { [field]: Number(next) }))
					);
				}
			};
		};
		this.periodRows.render(
			PERIODS.filter(({ field }) => field !== 'deletionGraceDays').map((period) =>
				period.field === 'exportDays'
					? periodRow(period, EXPORT_CHOICES, 'retentionExportsOff')
					: periodRow(period, PERIOD_CHOICES)
			)
		);
		const control = this.control.data;
		const automatic = control?.state === 'enabled';
		const notices = this.draft?.candidateNotices ?? policy.candidateNotices;
		this.beforeRows.render([
			{
				id: 'automatic',
				title: this.format.text('retentionAutomatic'),
				description: this.format.text(
					automatic ? 'retentionAutomaticOn' : 'retentionAutomaticOff'
				),
				control: (host, store) => {
					const toggle = store.add(
						new SwitchControl(host, {
							label: this.format.text('retentionAutomatic'),
							on: automatic,
							disabled: control === undefined || this.applying
						})
					);
					// Turning it on always goes through a fresh preview, which the server requires.
					store.add(
						toggle.onDidChange((on) => {
							// It moves only once the server confirms the change.
							toggle.setOn(automatic);
							if (on) void this.createPreview();
							else void this.setCleanup('paused');
						})
					);
				}
			},
			periodRow(
				PERIODS.find(({ field }) => field === 'deletionGraceDays')!,
				GRACE_CHOICES
			),
			{
				id: 'notices',
				title: this.format.text('retentionNotices'),
				description: this.format.text('retentionNoticesDescription'),
				changed: notices !== policy.candidateNotices,
				control: (host, store) => {
					const toggle = store.add(
						new SwitchControl(host, {
							label: this.format.text('retentionNotices'),
							on: notices,
							disabled: this.applying
						})
					);
					store.add(
						toggle.onDidChange((on) => this.change(policy, { candidateNotices: on }))
					);
				}
			}
		]);
		this.renderEffect(policy);
	}

	/** Applies one edit to the draft; a draft back to the server's values is dropped. */
	private change(policy: Policy, edit: Partial<Replace>): void {
		const next: Replace = {
			kind: 'replaceRetentionPolicy',
			expectedRevision: policy.revision,
			submissionDays: policy.submissionDays,
			integrityDays: policy.integrityDays,
			browserActivityDays: policy.browserActivityDays,
			securityOperationalDays: policy.securityOperationalDays,
			auditDays: policy.auditDays,
			exportDays: policy.exportDays,
			deletionGraceDays: policy.deletionGraceDays,
			candidateNotices: policy.candidateNotices,
			...this.draft,
			...edit
		};
		const same =
			PERIODS.every(({ field }) => next[field] === policy[field]) &&
			next.candidateNotices === policy.candidateNotices;
		this.setDraft(same ? undefined : next);
	}

	/** What the previewed change would do, one line for each setting it changes. */
	private renderEffect(policy: Policy): void {
		const draft = this.draft;
		this.effectSection.hidden = draft === undefined;
		if (draft === undefined) return;
		const rows: PageRowModel[] = [];
		for (const { field, label } of PERIODS) {
			const before = policy[field];
			const after = draft[field];
			if (before === after) continue;
			const sooner = after !== 0 && (before === 0 || after < before);
			rows.push({
				id: field,
				glyph: 'admin.retention',
				title: this.format.text(label),
				detail:
					after === 0
						? this.format.text('retentionEffectForever')
						: before === 0
							? this.format.text('retentionEffectNowDeleted', {
									count: this.format.count(after)
								})
							: this.format.text(
									sooner ? 'retentionEffectSooner' : 'retentionEffectLonger',
									{
										count: this.format.count(Math.abs(after - before))
									}
								)
			});
		}
		if (draft.candidateNotices !== policy.candidateNotices)
			rows.push({
				id: 'notices',
				glyph: 'admin.retention',
				title: this.format.text('retentionNotices'),
				detail: this.format.text(
					draft.candidateNotices
						? 'retentionEffectNoticesOn'
						: 'retentionEffectNoticesOff'
				)
			});
		this.effectSection.setState(
			{ kind: 'ready' },
			rows.length === 0 ? this.format.text('retentionEffectNone') : false
		);
		this.effectSection.setRows(rows);
	}

	private setDraft(draft: Replace | undefined): void {
		const hadDraft = this.draft !== undefined;
		this.draft = draft;
		this.renderPolicy();
		if (draft === undefined && hadDraft) this.policySection.focusHeading();
	}

	private async applyDraft(): Promise<void> {
		const draft = this.draft;
		if (draft === undefined || this.applying) return;
		this.applying = true;
		this.apply.setState({
			label: this.format.text('settingsSave'),
			icon: proctorIconFactory('action.confirm'),
			busy: true
		});
		const result = await this.changes.send(draft, [this.format.text('retentionEditTitle')]);
		if (this._store.isDisposed) return;
		this.applying = false;
		this.apply.setState({
			label: this.format.text('settingsSave'),
			icon: proctorIconFactory('action.confirm')
		});
		if (result !== 'busy' && result.kind !== 'error') {
			this.pane.toast(this.format.text('retentionSaved'));
			this.setDraft(undefined);
			void this.policy.refresh();
			void this.control.refresh();
			return;
		}
		if (result !== 'busy' && result.reason === 'cancelled') return;
		this.pane.toast(this.changes.describe(result) || this.format.failure('unavailable'));
		if (result !== 'busy' && result.reason === 'conflict') {
			this.setDraft(undefined);
			void this.policy.refresh();
		}
	}

	private renderControl(): void {
		const control = this.control.data;
		// The Delete automatically switch shows and changes cleanup; this section is not drawn.
		this.cleanupSection.hidden = true;
		this.renderPolicy();
		this.cleanupSection.setState(this.control.state, false, () => void this.control.refresh());
		this.previewButton.element.hidden = control === undefined;
		this.pauseButton.element.hidden = control?.state !== 'enabled';
		if (control === undefined) return;
		this.cleanupSection.setHeading(
			this.format.text('retentionCleanup'),
			control.state === 'enabled' ? undefined : this.format.text('retentionNeedsPreview')
		);
		renderDetails(this.cleanupSection.content, [
			{
				label: this.format.text('retentionState'),
				value: this.format.text(STATE_TEXT[control.state])
			}
		]);
	}

	private async createPreview(): Promise<void> {
		const policy = this.policy.data;
		if (policy === undefined) return;
		this.previewButton.setState({
			label: this.format.text('retentionPreview'),
			icon: proctorIconFactory('action.search', 14),
			busy: true
		});
		const created = await this.changes.send(
			{ kind: 'createRetentionPreview', expectedRevision: policy.revision },
			[this.format.text('retentionPreview')]
		);
		if (this._store.isDisposed) return;
		this.previewButton.setState({
			label: this.format.text('retentionPreview'),
			icon: proctorIconFactory('action.search', 14)
		});
		if (created === 'busy' || created.kind !== 'created') {
			if (created === 'busy' || created.kind !== 'error' || created.reason !== 'cancelled')
				this.pane.toast(this.changes.describe(created) || this.format.failure('invalid'));
			return;
		}
		const preview = await readOnce(this.serverData, {
			kind: 'retentionPreview',
			id: created.id
		});
		if (this._store.isDisposed) return;
		if (preview.kind === 'failure') {
			this.pane.toast(this.format.failure(preview.reason));
			return;
		}
		this.preview = preview.value;
		this.renderPreview();
	}

	private renderPreview(): void {
		const preview = this.preview;
		this.previewSection.hidden = preview === undefined;
		if (preview === undefined) return;
		this.previewSection.setHeading(
			this.format.text('retentionPreviewTitle'),
			this.format.text('retentionPreviewExpires', {
				when: this.format.relative(preview.expiresAt)
			})
		);
		this.previewSection.setState({ kind: 'ready' }, false);
		this.previewSection.setRows(
			PREVIEW_CATEGORIES.map(({ key, label }): PageRowModel => {
				const counts = preview[key];
				return {
					id: key,
					glyph: 'admin.retention',
					title: this.format.text(label),
					detail: this.format.text('retentionEligible', {
						eligible: this.format.count(counts.eligible),
						total: this.format.count(counts.total),
						held: this.format.count(counts.held)
					})
				};
			})
		);
		this.enableButton.element.hidden = this.control.data?.state === 'enabled';
		this.previewSection.focusHeading();
	}

	private confirmEnable(): void {
		const preview = this.preview;
		if (preview === undefined) return;
		const held = PREVIEW_CATEGORIES.reduce((sum, { key }) => sum + preview[key].held, 0);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('retentionEnableTitle'),
				message: this.format.text('retentionEnableBody'),
				// What goes, kind by kind, then what a hold keeps, as the board lists them.
				details: [
					...PREVIEW_CATEGORIES.filter(({ key }) => preview[key].eligible > 0).map(
						({ key, label }) => ({
							label: this.format.text(label),
							value: this.format.counted(
								'retentionRecordCount',
								preview[key].eligible
							)
						})
					),
					...(held === 0
						? []
						: [
								{
									label: this.format.text('retentionOnHold'),
									value: this.format.counted('retentionRecordsKept', held)
								}
							])
				],
				note: this.format.text('retentionCheckHolds', {
					minutes: this.format.count(
						Math.max(1, Math.round((preview.expiresAt - preview.createdAt) / 60_000))
					)
				}),
				footnote: this.format.text('retentionCannotUndo'),
				confirmLabel: this.format.text('retentionEnableConfirm'),
				confirmIcon: 'action.enable',
				destructive: true,
				run: () => this.cleanupChange('enabled', preview.id),
				onDidComplete: (result) => this.afterCleanup(result, 'enabled')
			},
			() => this.enableButton.focus()
		);
	}

	private async setCleanup(state: 'paused'): Promise<void> {
		const result = await this.cleanupChange(state, undefined);
		if (this._store.isDisposed || result === 'busy') return;
		this.afterCleanup(result, state);
	}

	private cleanupChange(state: 'enabled' | 'paused', previewId: string | undefined) {
		const control = this.control.data;
		const policy = this.policy.data;
		if (control === undefined || policy === undefined)
			return Promise.resolve<AdministrationResponse>({ kind: 'error', reason: 'invalid' });
		return this.changes.send(
			{
				kind: 'changeRetentionControl',
				expectedRevision: control.revision,
				expectedPolicyRevision: policy.revision,
				state,
				...(previewId === undefined ? {} : { previewId })
			},
			[this.format.text(state === 'enabled' ? 'retentionEnableConfirm' : 'retentionPause')]
		);
	}

	private afterCleanup(result: AdministrationResponse, state: 'enabled' | 'paused'): void {
		if (result.kind === 'error') {
			if (result.reason !== 'cancelled') this.pane.toast(this.format.failure(result.reason));
		} else {
			this.pane.toast(
				this.format.text('retentionChanged', {
					state: this.format.text(STATE_TEXT[state]).toLocaleLowerCase()
				})
			);
			this.preview = undefined;
			this.renderPreview();
		}
		void this.control.refresh();
	}
}
