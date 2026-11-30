/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import type { AdministrationValue } from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageStats } from '../../../browser/authenticated/pages/pageStats.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import type { AdministrationMessage } from '../administrationMessages.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { AdminList, type AdminListItem, type AdminTone } from '../widgets/adminList.js';
import { readOnce, readPages } from '../widgets/adminReads.js';

type ExamRecords = AdminListItem<'retentionExams'>;
type Counts = ExamRecords['work'];
type Control = AdministrationValue<'retentionControl'>;

/** The most exams the totals add up before they say they cover only the first ones. */
const TOTALS_EXAMS = 1000;

/** Where one category of an exam's records stands, as one word. */
function standing(counts: Counts): {
	readonly word: AdministrationMessage;
	readonly tone: AdminTone;
} {
	if (counts.total > 0 && counts.retired === counts.total)
		return { word: 'wordDeleted', tone: 'neutral' };
	if (counts.eligible > 0) return { word: 'wordDue', tone: 'attention' };
	if (counts.held > 0) return { word: 'wordHeld', tone: 'neutral' };
	if (counts.unconfigured > 0 && counts.unconfigured === counts.total - counts.retired)
		return { word: 'wordNotSet', tone: 'neutral' };
	return { word: 'wordKept', tone: 'neutral' };
}

/**
 * Where each exam's records stand: totals for every exam, then one row per exam with its work
 * and integrity records and what happens to them next. File names, answers and evidence are
 * never read here. The whole register can be saved as CSV.
 */
export class RetentionRecordsPage extends Disposable implements PageView {
	private readonly totals: PageSection;
	private readonly stats: PageStats;
	private readonly list: AdminList<'retentionExams'>;
	private readonly changes: AdminChanges;
	private control: Control | undefined;
	private visible = false;
	private loaded = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		pane.setHeading({
			title: format.text('retentionRecordsTitle'),
			description: format.text('retentionRecordsDescription'),
			trail: [
				{
					label: format.text('retentionRecordsTrail'),
					open: () => navigation.selectAdministrationPage('retention')
				}
			]
		});
		const download = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('retentionRecordsDownload'),
				icon: proctorIconFactory('action.download')
			})
		);
		this._register(download.onDidRequest(() => void this.download(download)));
		this.totals = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('retentionRecordsAll', { time: format.time(format.now()) }),
				plain: true
			})
		);
		this.stats = this._register(new PageStats(this.totals.content));
		this.totals.setState({ kind: 'loading' }, false);
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'retentionExams'>,
				body,
				'retentionExams',
				{},
				{
					title: format.text('retentionByExam'),
					label: format.text('retentionByExam'),
					description: format.text('retentionByExamNote'),
					columns: [
						{
							label: format.text('retentionExam'),
							min: 220,
							cell: (exam) => ({ kind: 'text', primary: exam.title, strong: true })
						},
						{
							label: format.text('retentionSubmissions'),
							width: '110px',
							align: 'end',
							priority: 3,
							cell: (exam) => ({
								kind: 'text',
								primary: format.count(exam.work.total),
								mono: true
							})
						},
						{
							label: format.text('retentionWork'),
							width: '130px',
							priority: 2,
							cell: (exam) => this.word(exam.work)
						},
						{
							label: format.text('retentionIntegrity'),
							width: '130px',
							priority: 2,
							cell: (exam) => this.word(exam.integrity)
						},
						{
							label: format.text('retentionNext'),
							width: '240px',
							priority: 4,
							cell: (exam) => this.next(exam)
						}
					],
					rowId: (exam) => exam.id,
					rowName: (exam) => exam.title,
					icon: 'admin.retention',
					empty: {
						title: format.text('retentionExamsEmpty'),
						text: format.text('retentionExamsEmptyText')
					}
				}
			)
		);
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.list.setActive(visible);
		if (visible && !this.loaded) {
			this.loaded = true;
			void this.load();
		}
	}

	private word(counts: Counts): { kind: 'status'; text: string; tone: AdminTone } {
		const { word, tone } = standing(counts);
		return { kind: 'status', text: this.format.text(word), tone };
	}

	/** What happens next to an exam's records, from the category furthest from deletion. */
	private next(exam: ExamRecords): {
		kind: 'text';
		primary: string;
		quiet?: boolean;
		secondaryTone?: 'attention';
	} {
		const all = [exam.work, exam.integrity, exam.browserActivity, exam.securityOperational];
		const sum = (key: keyof Counts) => all.reduce((total, counts) => total + counts[key], 0);
		const text = (key: AdministrationMessage) => this.format.text(key);
		if (sum('incomplete') > 0) return { kind: 'text', primary: text('nextIncomplete') };
		if (sum('held') > 0) return { kind: 'text', primary: text('nextHeld'), quiet: true };
		if (sum('exportProtected') > 0)
			return { kind: 'text', primary: text('nextExporting'), quiet: true };
		if (sum('eligible') > 0)
			return {
				kind: 'text',
				primary: text(this.control?.state === 'enabled' ? 'nextCleanup' : 'nextApproval')
			};
		if (sum('total') > 0 && sum('retired') === sum('total'))
			return { kind: 'text', primary: text('nextDeleted'), quiet: true };
		if (sum('unconfigured') > 0)
			return { kind: 'text', primary: text('nextUnconfigured'), quiet: true };
		return { kind: 'text', primary: text('nextKept'), quiet: true };
	}

	/** Reads every exam once for the totals, and whether cleanup is on for the next steps. */
	private async load(): Promise<void> {
		const [control, exams] = await Promise.all([
			readOnce(this.serverData, { kind: 'retentionControl' }),
			readPages(this.serverData, 'retentionExams', {}, TOTALS_EXAMS)
		]);
		if (this._store.isDisposed) return;
		if (control.kind === 'data') {
			this.control = control.value;
			this.list.redraw();
		}
		if (exams.kind === 'failure') {
			this.totals.setState({ kind: 'failed', reason: exams.reason }, false, () => {
				this.loaded = false;
				if (this.visible) this.setVisible(true);
			});
			return;
		}
		this.totals.setState({ kind: 'ready' }, false);
		const sum = (pick: (counts: Counts) => number) =>
			exams.value.items.reduce((total, exam) => total + pick(exam.work), 0);
		const time = this.format.time(this.format.now());
		this.totals.setTitle(
			exams.value.more
				? this.format.text('retentionRecordsAllMore', {
						count: this.format.count(exams.value.items.length),
						time
					})
				: this.format.text('retentionRecordsAll', { time })
		);
		const due = sum((counts) => counts.eligible);
		this.stats.set([
			{
				id: 'kept',
				label: this.format.text('statKept'),
				value: this.format.count(
					sum((counts) => counts.awaitingDeadline + counts.incomplete)
				),
				note: this.format.text('statKeptDetail')
			},
			{
				id: 'due',
				label: this.format.text('statDue'),
				value: this.format.count(due),
				note: this.format.text('statDueDetail'),
				...(due > 0 ? { tone: 'attention' as const } : {})
			},
			{
				id: 'held',
				label: this.format.text('statHeld'),
				value: this.format.count(sum((counts) => counts.held)),
				note: this.format.text('statHeldDetail')
			},
			{
				id: 'deleted',
				label: this.format.text('statDeleted'),
				value: this.format.count(sum((counts) => counts.retired)),
				note: this.format.text('statDeletedDetail')
			}
		]);
	}

	private async download(button: ButtonControl): Promise<void> {
		button.setState({
			label: this.format.text('retentionRecordsDownload'),
			icon: proctorIconFactory('action.download'),
			busy: true
		});
		const result = await this.changes.send(
			{
				kind: 'saveRetentionRecords',
				fileName: this.format.text('retentionRecordsTitle')
			},
			[this.format.text('retentionRecordsDownload')]
		);
		if (this._store.isDisposed) return;
		button.setState({
			label: this.format.text('retentionRecordsDownload'),
			icon: proctorIconFactory('action.download'),
			busy: false
		});
		if (result !== 'busy' && result.kind === 'saved') {
			this.pane.notify({
				tone: 'success',
				icon: 'status.success',
				title: this.format.text('auditsExportSaved'),
				body: this.format.text('auditsExportSavedBody', {
					file: result.fileName,
					folder: result.folder
				}),
				action: {
					label: this.format.text(
						isMacintosh ? 'auditsExportShowFinder' : 'auditsExportShowFolder'
					),
					icon: 'action.reveal',
					run: () =>
						void this.serverData.change('administration', { kind: 'revealSavedFile' })
				}
			});
			return;
		}
		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') return;
		this.pane.toast(this.format.text('retentionRecordsDownload'), {
			body:
				result !== 'busy' && result.kind === 'error' && result.reason === 'tooMany'
					? this.format.text('retentionRecordsTooMany')
					: this.changes.describe(result),
			retry: () => void this.download(button)
		});
	}
}
