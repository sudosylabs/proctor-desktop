/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { SwitchControl } from '../../../workbench/controls/switchControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import type {
	AdministrationFailure,
	AdministrationIntentOf,
	AdministrationResponse,
	AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext, type PageRecordPart } from '../../pages/pagePaneContext.js';
import type { PageRead } from '../../pages/pageRead.js';
import { PageSection } from '../../pages/pageSection.js';
import { PageSettings, type PageSettingRow } from '../../pages/pageSettings.js';
import { PageTable, type PageTableCell } from '../../pages/pageTable.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { PageValuePicker, valueWords, type PageValueTyping } from '../../pages/pageValuePicker.js';
import { parseValue, valueProblem, type ValueRange } from '../../../../shared/values/valueScale.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { adminRead, readOnce } from '../widgets/adminReads.js';

type Replace = AdministrationIntentOf<'replaceRetentionPolicy'>;
type Policy = AdministrationValue<'retentionPolicy'>;
type Control = AdministrationValue<'retentionControl'>;
type Preview = AdministrationValue<'retentionPreview'>;
type Counts = Preview['work'];
type DaysField =
	| 'submissionDays'
	| 'integrityDays'
	| 'browserActivityDays'
	| 'securityOperationalDays'
	| 'auditDays'
	| 'exportDays'
	| 'deletionGraceDays';

interface Period {
	readonly field: DaysField;
	readonly label: AdministrationText;
	readonly description: AdministrationText;
	/** The longest period the server takes; Export files allows a week. */
	readonly maximum: number;
	/** Periods to offer where the usual ladder doesn't fit, as for Export files. */
	readonly suggestions?: readonly number[];
}

const MAXIMUM_DAYS = 36_500;
const period = (
	field: DaysField,
	label: AdministrationText,
	description: AdministrationText,
	maximum = MAXIMUM_DAYS,
	suggestions?: readonly number[]
): Period => ({ field, label, description, maximum, ...(suggestions === undefined ? {} : { suggestions }) });

/** Periods counted from a sitting's records completion. */
const AFTER_COMPLETION: readonly Period[] = [
	period('submissionDays', 'retentionSubmissionWork', 'retentionSubmissionsDescription'),
	period('integrityDays', 'retentionIntegrityEvidence', 'retentionIntegrityDescription'),
	period('browserActivityDays', 'retentionBrowser', 'retentionBrowserDescription'),
	period('securityOperationalDays', 'retentionSecurity', 'retentionSecurityDescription')
];
/** Periods counted from each record itself. */
const OWN_CLOCK: readonly Period[] = [
	period('auditDays', 'retentionAudit', 'retentionAuditDescription'),
	period('exportDays', 'retentionExports', 'retentionExportsDescription', 7, [1, 2, 3, 5, 7])
];
const GRACE = period('deletionGraceDays', 'retentionGrace', 'retentionGraceDescription');
const PERIODS = [...AFTER_COMPLETION, ...OWN_CLOCK, GRACE];

/** A submission's kinds of records, as a count lists them. */
const EXAM_RECORDS: readonly {
	readonly key: 'work' | 'integrity' | 'browserActivity' | 'securityOperational';
	readonly label: AdministrationText;
}[] = [
		{ key: 'work', label: 'retentionSubmissionWork' },
		{ key: 'integrity', label: 'retentionIntegrityRecords' },
		{ key: 'browserActivity', label: 'retentionBrowser' },
		{ key: 'securityOperational', label: 'retentionSecurity' }
	];
const OTHER_RECORDS: readonly {
	readonly key: 'audit' | 'receipts';
	readonly label: AdministrationText;
	readonly detail: AdministrationText;
}[] = [
		{ key: 'audit', label: 'retentionAudit', detail: 'retentionAuditCounted' },
		{ key: 'receipts', label: 'retentionReceipts', detail: 'retentionReceiptsDetail' }
	];

interface CountRow {
	readonly id: string;
	readonly label: string;
	readonly detail?: string;
	readonly counts: Counts;
}

/** The periods chosen, and any being typed as a custom value, kept across a redraw. */
interface Draft {
	readonly values: Partial<Record<DaysField, number>>;
	readonly typed: Partial<Record<DaysField, PageValueTyping>>;
	candidateNotices?: boolean;
}

/**
 * How long exam records are kept, and whether cleanup may retire them. The periods are edited
 * in place and saved as a new revision; cleanup runs only once someone approves a fresh count
 * of what it would retire under that exact revision.
 */
export class RetentionPage extends Disposable implements PageView {
	private readonly policy: PageRead<Policy, AdministrationFailure, AdministrationResponse>;
	private readonly control: PageRead<Control, AdministrationFailure, AdministrationResponse>;
	private readonly banner: BannerControl;
	private readonly bannerAction: ButtonControl;
	private readonly afterSection: PageSection;
	private readonly clockSection: PageSection;
	private readonly beforeSection: PageSection;
	private readonly cleanupSection: PageSection;
	private readonly afterRows: PageSettings;
	private readonly clockRows: PageSettings;
	private readonly beforeRows: PageSettings;
	private readonly cleanupRows: PageSettings;
	private readonly examSection: PageSection;
	private readonly otherSection: PageSection;
	private readonly examTable: PageTable<CountRow>;
	private readonly otherTable: PageTable<CountRow>;
	private readonly byExam: ButtonControl;
	private readonly discard: ButtonControl;
	private readonly save: ButtonControl;
	private readonly approve: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private draft: Draft = { values: {}, typed: {} };
	/** A count of what cleanup would retire, shown in place of the settings until it is approved. */
	private preview: Preview | undefined;
	private working = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService,
		@IPageFormatService private readonly pageFormat: IPageFormatService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.discard = this._register(
			new ButtonControl(headerActions, { variant: 'ghost', label: format.text('policyDiscard') })
		);
		// Where each exam's records stand is its own page, opened from here.
		this.byExam = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('retentionRecordsOpen'),
				icon: proctorIconFactory('exams.review')
			})
		);
		this.save = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('settingsSave'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		this.approve = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('retentionApprove'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		this._register(
			this.byExam.onDidRequest(() => navigation.selectAdministrationPage('retentionRecords'))
		);
		this._register(this.discard.onDidRequest(() => this.discardDraft()));
		this._register(this.save.onDidRequest(() => void this.saveDraft()));
		this._register(this.approve.onDidRequest(() => this.confirmApprove()));

		this.banner = this._register(new BannerControl(body));
		this.bannerAction = this._register(
			new ButtonControl(this.banner.actions, {
				variant: 'secondary',
				size: 'small',
				label: format.text('retentionBannerWaitingAction'),
				icon: proctorIconFactory('action.continue', 14)
			})
		);
		this._register(this.bannerAction.onDidRequest(() => void this.count()));

		const section = (title: AdministrationText, description?: AdministrationText) =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					title: format.text(title),
					...(description === undefined ? {} : { description: format.text(description) }),
					plain: true
				})
			);
		const changed = format.text('settingsChanged');
		this.afterSection = section('retentionPolicy');
		this.afterRows = this._register(new PageSettings(this.afterSection.content, changed));
		this.clockSection = section('retentionClock');
		this.clockRows = this._register(new PageSettings(this.clockSection.content, changed));
		this.beforeSection = section('retentionBefore');
		this.beforeRows = this._register(new PageSettings(this.beforeSection.content, changed));
		this.cleanupSection = section('retentionCleanup');
		this.cleanupRows = this._register(new PageSettings(this.cleanupSection.content, changed));

		this.examSection = section('retentionExamRecords', 'retentionExamRecordsNote');
		this.examTable = this._register(this.countTable(this.examSection, 'retentionExamRecords'));
		this.otherSection = section('retentionAuditRecords');
		this.otherTable = this._register(this.countTable(this.otherSection, 'retentionAuditRecords'));

		this.policy = this._register(adminRead(serverData, { kind: 'retentionPolicy' }));
		this.control = this._register(adminRead(serverData, { kind: 'retentionControl' }));
		this._register(this.policy.onDidChange(() => this.render()));
		this._register(this.control.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.policy.setActive(visible);
		this.control.setActive(visible);
	}

	private countTable(section: PageSection, label: AdministrationText): PageTable<CountRow> {
		const format = this.format;
		const count = (value: number, attention = false): PageTableCell => ({
			kind: 'text',
			primary: format.count(value),
			mono: true,
			...(value === 0 ? { quiet: true } : attention ? { tone: 'attention' as const } : {})
		});

		return new PageTable<CountRow>(section.content, {
			label: format.text(label),
			rowId: (row) => row.id,
			pageSize: 20,
			labels: {
				previous: format.text('pagerPrevious'),
				next: format.text('pagerNext'),
				showing: (first, last, total) =>
					format.text('listShowing', {
						range: format.pagerLabels('').range(first, last, total, false)
					})
			},
			columns: [
				{
					label: format.text('retentionColumnRecords'),
					cell: (row) => ({
						kind: 'text',
						primary: row.label,
						...(row.detail === undefined ? {} : { secondary: row.detail }),
						strong: true
					})
				},
				{
					label: format.text('retentionCouldGo'),
					width: '110px',
					align: 'end',
					cell: (row) => count(row.counts.eligible, true)
				},
				{
					label: format.text('retentionNotOver'),
					width: '120px',
					align: 'end',
					cell: (row) => count(row.counts.awaitingDeadline)
				},
				{
					label: format.text('retentionColumnHeld'),
					width: '70px',
					align: 'end',
					cell: (row) => count(row.counts.held)
				},
				{
					label: format.text('retentionColumnTotal'),
					width: '100px',
					align: 'end',
					cell: (row) => count(row.counts.total)
				}
			]
		});
	}

	private render(): void {
		const policy = this.policy.data;
		const control = this.control.data;
		const reviewing = this.preview !== undefined;
		const retry = () => void this.policy.refresh();

		for (const section of [this.afterSection, this.clockSection, this.beforeSection]) {
			section.hidden = reviewing;
			section.setState(this.policy.state, false, retry);
		}

		this.cleanupSection.hidden = reviewing;
		this.cleanupSection.setState(this.control.state, false, () => void this.control.refresh());
		this.examSection.hidden = !reviewing;
		this.otherSection.hidden = !reviewing;
		this.renderButtons();

		if (policy === undefined) {
			this.banner.hide();

			return;
		}

		if (this.preview !== undefined) {
			this.renderReview(policy, this.preview);

			return;
		}

		this.pane.setHeading({
			title: this.format.text('retentionTitle'),
			description: this.format.text('retentionDescription'),
			record: this.record(policy, control)
		});
		this.renderBanner(policy, control);
		this.afterRows.render(AFTER_COMPLETION.map((entry) => this.periodRow(policy, entry)));
		this.clockRows.render(OWN_CLOCK.map((entry) => this.periodRow(policy, entry)));
		const notices = this.draft.candidateNotices ?? policy.candidateNotices;
		this.beforeRows.render([
			this.periodRow(policy, GRACE),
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
							disabled: this.working
						})
					);
					store.add(
						toggle.onDidChange((on) => {
							this.draft.candidateNotices = on === policy.candidateNotices ? undefined : on;
							this.render();
						})
					);
				}
			}
		]);
		this.renderCleanup(policy, control);
	}

	/** Revision, when it changed, and whether cleanup runs, as the record line under the title. */
	private record(policy: Policy, control: Control | undefined): PageRecordPart[] {
		const parts: PageRecordPart[] = [
			this.format.text('retentionRevision', { revision: this.format.count(policy.revision) }),
			this.format.text('retentionChangedOn', { date: this.format.shortDate(policy.updatedAt) })
		];

		if (control !== undefined) {
			parts.push(
				policy.automaticDeletion
					? { text: this.format.text('retentionWordOn'), tone: 'neutral' }
					: {
						text: this.format.text(
							control.state === 'paused' ? 'retentionWordPaused' : 'retentionWordWaiting'
						),
						tone: 'attention'
					}
			);
		}

		return parts;
	}

	private renderBanner(policy: Policy, control: Control | undefined): void {
		const revision = this.format.count(policy.revision);
		const next = this.format.count(policy.revision + 1);

		if (this.changedCount(policy) > 0) {
			this.bannerAction.element.hidden = true;
			this.banner.show({
				tone: 'info',
				icon: proctorIconFactory('status.info', 18),
				text: policy.automaticDeletion
					? this.format.text('retentionBannerSaving', { revision, next })
					: this.format.text('retentionBannerSavingPlain', { next })
			});

			return;
		}

		if (control === undefined || policy.automaticDeletion) {
			this.banner.hide();

			return;
		}

		const paused = control.state === 'paused';
		this.banner.show({
			tone: 'warning',
			icon: proctorIconFactory('action.disable', 18),
			text: paused
				? this.format.text('retentionBannerPaused')
				: this.format.text('retentionBannerWaiting')
		});
		this.bannerAction.setState({
			label: this.format.text(
				paused ? 'retentionBannerPausedAction' : 'retentionBannerWaitingAction'
			),
			icon: proctorIconFactory(paused ? 'action.enable' : 'action.continue', 14),
			disabled: this.working || policy.deletionGraceDays === 0
		});
		this.bannerAction.element.hidden = false;
	}

	/** A period chosen from suggested lengths, or typed in days or years. */
	private periodRow(policy: Policy, entry: Period): PageSettingRow {
		const { field, label, description } = entry;
		const typing = this.draft.typed[field];
		const value = this.draft.values[field] ?? policy[field];
		const changed = typing !== undefined || value !== policy[field];
		const error = this.periodError(entry);

		return {
			id: field,
			title: this.format.text(label),
			description: changed
				? this.format.text('retentionChangedFromDays', {
					value: valueWords(this.pageFormat, 'days', policy[field]),
					description: this.format.text(description)
				})
				: this.format.text(description),
			...(error === undefined ? {} : { error }),
			changed,
			short: 'choice',
			control: (host, store) => {
				const picker = store.add(
					this.instantiationService.createInstance(PageValuePicker, host, {
						label: this.format.text(label),
						scale: 'days',
						range: this.range(entry),
						value,
						...(entry.suggestions === undefined ? {} : { suggestions: entry.suggestions }),
						...(typing === undefined ? {} : { typing }),
						invalid: error !== undefined,
						disabled: this.working,
						width: 216
					})
				);
				store.add(picker.onDidChoose((chosen) => this.choose(policy, entry, chosen, error)));
				store.add(picker.onDidType((next) => this.type(entry, next, error)));
				store.add(picker.onDidCancelTyping(() => this.type(entry, undefined, error)));
			}
		};
	}

	private range({ maximum }: Period): ValueRange {
		return { minimum: 0, maximum };
	}

	/** Why a period being typed can't be kept, in place of its description. */
	private periodError(entry: Period): string | undefined {
		const typing = this.draft.typed[entry.field];
		if (typing === undefined) { return undefined; }

		const name = this.format.text(entry.label);
		const value = parseValue('days', typing.text, typing.unit);

		if (value === undefined || !Number.isInteger(value)) {
			return this.pageFormat.text('valueNotNumber', { name, example: '30' });
		}

		const range = this.range(entry);

		switch (valueProblem(value, range)) {
			case 'tooLarge':
				return this.pageFormat.text('valueTooLarge', {
					name,
					maximum: valueWords(this.pageFormat, 'days', range.maximum)
				});
			case 'tooSmall':
				return this.pageFormat.text('valueTooSmall', {
					name,
					minimum: valueWords(this.pageFormat, 'days', range.minimum)
				});
			default:
				return undefined;
		}
	}

	private choose(policy: Policy, { field }: Period, chosen: number, shownError: string | undefined): void {
		const values = { ...this.draft.values };
		const typed = { ...this.draft.typed };
		delete typed[field];

		if (chosen === policy[field]) { delete values[field]; }
		else { values[field] = chosen; }

		this.draft = { ...this.draft, values, typed };
		this.redrawPeriod(field, shownError);
	}

	private type(entry: Period, typing: PageValueTyping | undefined, shownError: string | undefined): void {
		const typed = { ...this.draft.typed };
		const values = { ...this.draft.values };

		if (typing === undefined) { delete typed[entry.field]; }
		else { typed[entry.field] = typing; }

		this.draft = { ...this.draft, typed };
		const value = typing === undefined ? undefined : parseValue('days', typing.text, typing.unit);

		// A valid typed period counts as chosen, so it can be saved without leaving the field.
		if (value !== undefined && this.periodError(entry) === undefined) {
			if (value === this.policy.data?.[entry.field]) { delete values[entry.field]; }
			else { values[entry.field] = value; }

			this.draft = { ...this.draft, values };
		}

		this.redrawPeriod(entry.field, shownError);
	}

	/** Redraws only when the row's error changed, keeping focus where the person was. */
	private redrawPeriod(field: DaysField, shownError: string | undefined): void {
		const entry = PERIODS.find((candidate) => candidate.field === field)!;
		const root = this.afterSection.element.parentElement;
		const selector = `[data-setting="${CSS.escape(field)}"] :is(input, .prctr-value-picker__trigger)`;
		const hadFocus = root?.querySelector(selector)?.contains(root.ownerDocument.activeElement) === true;
		const typing = this.draft.typed[field] !== undefined;

		if (typing && this.periodError(entry) === shownError) {
			this.renderButtons();

			return;
		}

		this.render();
		if (hadFocus) { root?.querySelector<HTMLElement>(selector)?.focus(); }
	}

	private renderCleanup(policy: Policy, control: Control | undefined): void {
		if (control === undefined) {
			this.cleanupRows.render([]);

			return;
		}

		const revision = this.format.count(control.approvedPolicyRevision ?? policy.revision);
		const date = this.format.shortDate(control.updatedAt);
		const on = policy.automaticDeletion;
		const paused = !on && control.state === 'paused';
		this.cleanupRows.render([
			{
				id: 'cleanup',
				title: on
					? this.format.text('retentionCleanupOn', { revision })
					: paused
						? this.format.text('retentionCleanupPaused')
						: this.format.text('retentionCleanupWaiting'),
				description: on
					? this.format.text('retentionCleanupOnText', { date })
					: paused
						? this.format.text('retentionCleanupPausedText', { revision, date })
						: this.format.text('retentionCleanupWaitingText'),
				control: (host, store) => {
					const button = store.add(
						new ButtonControl(host, {
							variant: 'secondary',
							label: this.format.text(
								on ? 'retentionPauseShort' : paused ? 'retentionTurnOn' : 'retentionCountApprove'
							),
							disabled:
								this.working ||
								this.changedCount(policy) > 0 ||
								(!on && policy.deletionGraceDays === 0)
						})
					);
					store.add(button.onDidRequest(() => void (on ? this.pause() : this.count())));
				}
			}
		]);
	}

	private renderButtons(): void {
		const policy = this.policy.data;
		const reviewing = this.preview !== undefined;
		const changes = policy === undefined ? 0 : this.changedCount(policy);
		const editing = !reviewing && changes > 0;
		this.discard.element.hidden = !editing;
		this.save.element.hidden = !editing;
		this.byExam.element.hidden = editing;
		this.approve.element.hidden = !reviewing;
		this.discard.setState({ label: this.format.text('policyDiscard'), disabled: this.working });
		this.save.setState({
			label: this.format.counted('retentionSaveChanges', Math.max(changes, 1)),
			icon: proctorIconFactory('action.confirm'),
			disabled: this.working || PERIODS.some((entry) => this.periodError(entry) !== undefined),
			busy: this.working && editing
		});
		this.approve.setState({
			label: this.format.text('retentionApprove'),
			icon: proctorIconFactory('action.confirm'),
			disabled: this.working,
			busy: this.working && reviewing
		});
	}

	/** How many settings differ from the server's, typed ones included. */
	private changedCount(policy: Policy): number {
		const periods = PERIODS.filter(
			({ field }) =>
				this.draft.typed[field] !== undefined ||
				(this.draft.values[field] !== undefined && this.draft.values[field] !== policy[field])
		).length;

		return periods + (this.draft.candidateNotices === undefined ? 0 : 1);
	}

	private discardDraft(): void {
		this.draft = { values: {}, typed: {} };
		this.render();
		this.afterSection.focusHeading();
	}

	private async saveDraft(): Promise<void> {
		const policy = this.policy.data;
		if (policy === undefined || this.working || PERIODS.some((entry) => this.periodError(entry) !== undefined)) { return; }
		const value = (field: DaysField) => this.draft.values[field] ?? policy[field];
		const intent: Replace = {
			kind: 'replaceRetentionPolicy',
			expectedRevision: policy.revision,
			submissionDays: value('submissionDays'),
			integrityDays: value('integrityDays'),
			browserActivityDays: value('browserActivityDays'),
			securityOperationalDays: value('securityOperationalDays'),
			auditDays: value('auditDays'),
			exportDays: value('exportDays'),
			deletionGraceDays: value('deletionGraceDays'),
			candidateNotices: this.draft.candidateNotices ?? policy.candidateNotices
		};
		this.working = true;
		this.render();
		const result = await this.changes.send(intent, [this.format.text('retentionTitle')]);
		if (this._store.isDisposed) { return; }
		this.working = false;

		if (result !== 'busy' && result.kind !== 'error') {
			this.pane.toast(this.format.text('retentionSaved'));
			this.draft = { values: {}, typed: {} };
			this.render();
			void this.policy.refresh();
			void this.control.refresh();

			return;
		}

		this.render();
		if (result !== 'busy' && result.reason === 'cancelled') { return; }
		this.pane.toast(this.changes.describe(result) || this.format.failure('unavailable'));

		if (result !== 'busy' && result.reason === 'conflict') {
			this.draft = { values: {}, typed: {} };
			void this.policy.refresh();
		}
	}

	/** Counts what cleanup would retire under the saved revision, and shows the count. */
	private async count(): Promise<void> {
		const policy = this.policy.data;
		if (policy === undefined || this.working) { return; }
		this.working = true;
		this.render();
		const created = await this.changes.send(
			{ kind: 'createRetentionPreview', expectedRevision: policy.revision },
			[this.format.text('retentionCountApprove')]
		);
		if (this._store.isDisposed) { return; }

		if (created === 'busy' || created.kind !== 'created') {
			this.working = false;
			this.render();
			if (created === 'busy' || created.kind !== 'error' || created.reason !== 'cancelled') { this.pane.toast(this.changes.describe(created) || this.format.failure('invalid')); }

			return;
		}

		const preview = await readOnce(this.serverData, { kind: 'retentionPreview', id: created.id });
		if (this._store.isDisposed) { return; }
		this.working = false;

		if (preview.kind === 'failure') {
			this.render();
			this.pane.toast(this.format.failure(preview.reason));

			return;
		}

		this.preview = preview.value;
		this.render();
		this.examSection.focusHeading();
	}

	private renderReview(policy: Policy, preview: Preview): void {
		const revision = this.format.count(preview.policyRevision);
		this.pane.setHeading({
			title: this.format.text('retentionReviewTitle'),
			description: this.format.text('retentionReviewDescription', { revision }),
			record: [
				this.format.text('retentionCountedAt', { when: this.format.relative(preview.createdAt) }),
				this.format.text('retentionUsableUntil', { time: this.format.time(preview.expiresAt) })
			],
			trail: [{ label: this.format.text('retentionRecordsTrail'), open: () => this.leaveReview() }]
		});
		this.bannerAction.element.hidden = true;
		this.banner.show({
			tone: 'info',
			icon: proctorIconFactory('status.info', 18),
			text: this.format.text(
				policy.candidateNotices ? 'retentionReviewBanner' : 'retentionReviewBannerQuiet',
				{ grace: valueWords(this.pageFormat, 'days', policy.deletionGraceDays) }
			)
		});
		this.examSection.setState({ kind: 'ready' }, false);
		this.otherSection.setState({ kind: 'ready' }, false);
		this.examTable.setItems(
			EXAM_RECORDS.map(({ key, label }) => ({
				id: key,
				label: this.format.text(label),
				counts: preview[key]
			}))
		);
		this.otherTable.setItems(
			OTHER_RECORDS.map(({ key, label, detail }) => ({
				id: key,
				label: this.format.text(label),
				detail: this.format.text(detail),
				counts: preview[key]
			}))
		);
	}

	private leaveReview(): void {
		this.preview = undefined;
		this.render();
		this.afterSection.focusHeading();
	}

	private confirmApprove(): void {
		const preview = this.preview;
		const policy = this.policy.data;
		if (preview === undefined || policy === undefined) { return; }
		const kinds = [...EXAM_RECORDS, ...OTHER_RECORDS];
		const held = kinds.reduce((sum, { key }) => sum + preview[key].held, 0);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('retentionEnableTitle', {
					revision: this.format.count(preview.policyRevision)
				}),
				message: this.format.text('retentionEnableBody', {
					grace: valueWords(this.pageFormat, 'days', policy.deletionGraceDays)
				}),
				// What goes, kind by kind, then what a hold keeps.
				details: [
					...kinds
						.filter(({ key }) => preview[key].eligible > 0)
						.map(({ key, label }) => ({
							label: this.format.text(label),
							value: this.format.counted('retentionRecordCount', preview[key].eligible)
						})),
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
			() => this.approve.focus()
		);
	}

	private async pause(): Promise<void> {
		this.working = true;
		this.render();
		const result = await this.cleanupChange('paused', undefined);
		if (this._store.isDisposed) { return; }
		this.working = false;

		if (result === 'busy') {
			this.render();

			return;
		}

		this.afterCleanup(result, 'paused');
	}

	private cleanupChange(state: 'enabled' | 'paused', previewId: string | undefined) {
		const control = this.control.data;
		const policy = this.policy.data;

		if (control === undefined || policy === undefined) { return Promise.resolve<AdministrationResponse>({ kind: 'error', reason: 'invalid' }); }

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
			if (result.reason !== 'cancelled') { this.pane.toast(this.format.failure(result.reason)); }
		} else {
			this.pane.toast(
				this.format.text(state === 'enabled' ? 'retentionWordOn' : 'retentionWordPaused')
			);
			this.preview = undefined;
		}

		this.render();
		void this.policy.refresh();
		void this.control.refresh();
	}
}
