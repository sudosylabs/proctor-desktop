/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { BannerControl } from '../../../../base/browser/ui/banner/bannerControl.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import type { ManagedExamDetail } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import { PageDialog } from '../../../browser/authenticated/pages/pageDialog.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable } from '../../../browser/authenticated/pages/pageTable.js';
import { PageTabs } from '../../../browser/authenticated/pages/pageTabs.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { ExamRecord } from '../examRecord.js';
import type { ManagementLists } from '../managementLists.js';
import type { ManagementMessage } from '../managementMessages.js';
import { renderRemarks } from '../remarks.js';
import './media/exam.css';

type Tab = 'content' | 'rules' | 'sittings' | 'people';
type Detail = ManagedExamDetail;
type Sitting = Detail['sittings'][number];

const TABLE_PAGE = 25;

const checkText: Readonly<Record<string, ManagementMessage>> = Object.freeze({
	process_application: 'checkProcessApplication',
	interactive_session: 'checkInteractiveSession',
	virtualization: 'checkVirtualization',
	printing: 'checkPrinting',
	clipboard: 'checkClipboard',
	removable_storage: 'checkRemovableStorage',
	network_configuration: 'checkNetworkConfiguration',
	camera: 'checkCamera',
	microphone: 'checkMicrophone',
	external_capture: 'checkExternalCapture'
});

const outcomeText: Readonly<Record<string, ManagementMessage>> = Object.freeze({
	flag: 'outcomeFlag',
	flag_and_warn: 'outcomeFlagWarn',
	flag_and_suspend: 'outcomeFlagSuspend'
});

const levelText: Readonly<Record<Detail['rules']['assistant']['level'], ManagementMessage>> =
	Object.freeze({
		off: 'levelOff',
		tutor: 'levelTutor',
		reviewer: 'levelReviewer',
		pair: 'levelPair',
		agent: 'levelAgent'
	});

/**
 * One exam, opened from Exams: headed by the exam with its version and whether it changed
 * since, in four tabs — its content, its rules, its sittings, and who manages it. Everything
 * here is read; changing the exam is not built yet.
 */
export class ManagedExamPage extends Disposable implements PageView {
	private readonly record: ExamRecord<Detail>;
	private readonly tabs: PageTabs<Tab>;
	private readonly banner: BannerControl;
	private readonly panel: HTMLElement;
	private readonly content = this._register(new DisposableStore());
	private readonly reading = this._register(new MutableDisposable());
	private readonly dialog = this._register(new MutableDisposable<DisposableStore>());
	private shown = '';

	constructor(
		body: HTMLElement,
		private readonly headerActions: HTMLElement,
		lists: ManagementLists,
		private readonly format: ActivityFormat,
		private readonly examId: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.record = this._register(
			new ExamRecord<Detail>(
				lists.live.client,
				{ kind: 'exam', examId: examId ?? '' },
				(response) => (response.kind === 'exam' ? response : undefined)
			)
		);
		const versions = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: f.m('versions'),
				icon: proctorIconFactory('account.history', 16)
			})
		);
		this._register(versions.onDidRequest(() => this.openVersions()));
		const schedule = this._register(
			new ButtonControl(headerActions, {
				variant: 'primary',
				label: f.m('scheduleSitting'),
				icon: proctorIconFactory('area.activity', 16)
			})
		);
		this._register(schedule.onDidRequest(() => pane.toast(f.m('notYet'))));
		this.banner = this._register(new BannerControl(body));
		this.tabs = this._register(
			new PageTabs<Tab>(
				body,
				f.m('examsTitle'),
				[
					{ id: 'content', label: f.m('tabContent') },
					{ id: 'rules', label: f.m('tabRules') },
					{ id: 'sittings', label: f.m('tabSittings') },
					{ id: 'people', label: f.m('tabPeople') }
				],
				'content'
			)
		);
		body.append(this.tabs.element);
		this.panel = createElementFactory(body.ownerDocument)('div.prctr-management-exam');
		body.append(this.panel);
		this._register(this.tabs.onDidChange(() => this.render(true)));
		this._register(this.record.onDidChange(() => this.render(false)));
		this.render(false);
	}

	setVisible(visible: boolean): void {
		this.reading.value = visible && this.examId !== undefined ? this.record.use() : undefined;
	}

	private render(tabChanged: boolean): void {
		const f = this.format;
		const state = this.record.state;
		const trail = [
			{
				label: f.m('examsTitle'),
				open: () => this.navigation.selectManagementView('exams')
			}
		];
		const key = `${this.tabs.value}:${JSON.stringify(state)}`;
		if (key === this.shown && !tabChanged) return;
		this.shown = key;
		this.content.clear();
		this.panel.replaceChildren();
		if (state.kind !== 'ready') {
			// Nothing here acts on a record that hasn't been read.
			this.headerActions.hidden = true;
			this.pane.setHeading({
				title: state.kind === 'failed' ? f.m('examNotFound') : f.m('examsTitle'),
				description: '',
				trail
			});
			this.tabs.element.hidden = true;
			this.banner.hide();
			const section = this.section('');
			if (state.kind === 'loading') section.setState({ kind: 'loading' }, false);
			else
				section.setState(
					{ kind: 'failed', reason: state.reason },
					false,
					state.reason === 'restricted' || state.reason === 'sessionEnded'
						? undefined
						: () => this.record.retry()
				);
			return;
		}
		const exam = state.value;
		this.headerActions.hidden = false;
		this.tabs.element.hidden = false;
		this.tabs.setCount('sittings', f.page.count(exam.sittings.length));
		this.tabs.setCount('people', f.page.count(exam.managers.length));
		this.tabs.setPanel(this.tabs.value, this.panel);
		this.pane.setHeading({
			title: exam.title,
			description: '',
			trail,
			record: [
				exam.version === null
					? f.m('notPublished')
					: f.m('version', { number: f.page.count(exam.version) }),
				exam.changedSinceVersion && exam.version !== null
					? {
							text: f.m('changedSince', { number: f.page.count(exam.version) }),
							tone: 'attention'
						}
					: { text: f.m('saved'), tone: 'neutral' }
			]
		});
		if (exam.changedSinceVersion && exam.version !== null)
			this.banner.show({
				tone: 'warning',
				icon: proctorIconFactory('account.history', 16),
				text: f.m('changedBanner', { number: f.page.count(exam.version) })
			});
		else this.banner.hide();
		switch (this.tabs.value) {
			case 'content':
				return this.renderContent(exam);
			case 'rules':
				return this.renderRules(exam);
			case 'sittings':
				return this.renderSittings(exam);
			case 'people':
				return this.renderPeople(exam);
		}
	}

	private section(title: string, description?: string): PageSection {
		const section = this.content.add(
			this.instantiationService.createInstance(PageSection, this.panel, {
				title,
				plain: true,
				...(description === undefined ? {} : { description })
			})
		);
		return section;
	}

	private table<T>(
		section: PageSection,
		label: string,
		rowId: (item: T) => string,
		columns: ConstructorParameters<typeof PageTable<T>>[1]['columns'],
		items: readonly T[],
		actions?: ConstructorParameters<typeof PageTable<T>>[1]['actions'],
		open?: (item: T) => void
	): void {
		const pager = this.format.page.pagerLabels(label);
		const table = this.content.add(
			new PageTable<T>(section.content, {
				label,
				rowId,
				pageSize: TABLE_PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns,
				...(actions === undefined ? {} : { actions }),
				...(open === undefined ? {} : { open })
			})
		);
		table.setItems(items);
	}

	private size(bytes: number): string {
		const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
		let value = bytes;
		let unit = 0;
		while (value >= 1000 && unit < units.length - 1) {
			value /= 1000;
			unit++;
		}
		return new Intl.NumberFormat(undefined, {
			style: 'unit',
			unit: units[unit],
			unitDisplay: 'short',
			maximumFractionDigits: unit === 0 ? 0 : 1
		}).format(value);
	}

	private renderContent(exam: Detail): void {
		const f = this.format;
		const instructions = this.section(f.m('instructions'), f.m('instructionsDescription'));
		if (exam.instructions.trim()) {
			const prose = createElementFactory(this.panel.ownerDocument)(
				'div.prctr-management-exam__prose'
			);
			prose.append(this.content.add(renderRemarks(exam.instructions)).element);
			instructions.content.append(prose);
			instructions.setState({ kind: 'ready' }, false);
		} else instructions.setState({ kind: 'ready' }, f.m('noInstructions'));

		const files = this.section(f.m('files'), f.m('filesDescription'));
		files.setState({ kind: 'ready' }, exam.files.length === 0 ? f.m('noFiles') : false);
		this.table(
			files,
			f.m('files'),
			(file) => file.id,
			[
				{
					label: f.m('columnFile'),
					cell: (file) => ({ kind: 'text', primary: file.name, strong: true })
				},
				{
					label: f.m('columnType'),
					width: '140px',
					cell: (file) => ({ kind: 'text', primary: file.mediaType, quiet: true })
				},
				{
					label: f.m('columnSize'),
					width: '100px',
					align: 'end',
					cell: (file) => ({ kind: 'text', primary: this.size(file.size), mono: true })
				}
			],
			exam.files
		);

		const starter = this.section(f.m('starterFiles'), f.m('starterDescription'));
		starter.setState(
			{ kind: 'ready' },
			exam.starterFiles.length === 0 ? f.m('noStarterFiles') : false
		);
		this.table(
			starter,
			f.m('starterFiles'),
			(file) => file.path,
			[
				{
					label: f.m('columnFile'),
					cell: (file) => ({
						kind: 'text',
						primary: file.directory ? `${file.path}/` : file.path,
						code: true
					})
				},
				{
					label: f.m('columnSize'),
					width: '100px',
					align: 'end',
					cell: (file) => ({
						kind: 'text',
						primary: file.size === null ? '—' : this.size(file.size),
						mono: true,
						quiet: file.size === null
					})
				}
			],
			[...exam.starterFiles].sort((a, b) => a.path.localeCompare(b.path))
		);
	}

	private renderRules(exam: Detail): void {
		const f = this.format;
		const rules = exam.rules;
		const details = (section: PageSection, rows: Parameters<typeof renderDetails>[1]): void => {
			const host = createElementFactory(this.panel.ownerDocument)(
				'div.prctr-management-exam__details'
			);
			section.content.append(host);
			renderDetails(host, rows);
			section.setState({ kind: 'ready' }, false);
		};
		const browser = this.section(
			f.m('ruleBrowser'),
			rules.browser.enabled ? f.m('ruleBrowserOn') : f.m('ruleBrowserOff')
		);
		browser.setState({ kind: 'ready' }, false);
		if (rules.browser.enabled)
			this.table(
				browser,
				f.m('ruleBrowser'),
				(site) => site.address,
				[
					{
						label: f.m('columnSite'),
						cell: (site) => ({
							kind: 'text',
							primary: site.label ?? site.address,
							secondary: site.label === null ? '' : site.address,
							strong: true
						})
					},
					{
						label: f.m('columnRedirects'),
						width: '130px',
						cell: (site) => ({
							kind: 'text',
							primary: f.m(site.followRedirects ? 'follow' : 'dontFollow'),
							quiet: true
						})
					},
					{
						label: f.m('columnIfBlocked'),
						width: '150px',
						cell: (site) => ({
							kind: 'text',
							primary: f.m(site.flagWhenBlocked ? 'flagForReview' : 'recordOnly')
						})
					}
				],
				rules.browser.sites
			);

		const focus = rules.focus;
		details(this.section(f.m('ruleLeaving')), [
			{ label: f.m('ruleLeaving'), value: f.m(focus.enabled ? 'leavingOn' : 'leavingOff') },
			...(focus.enabled
				? [
						{
							label: f.m('leavingCounts'),
							value: f.m('seconds', { count: f.page.count(focus.minimumSeconds) })
						},
						{
							label: f.m('leavingActs'),
							value: f.m('timesWithin', {
								count: f.page.count(focus.count),
								minutes: f.page.count(focus.windowMinutes)
							})
						},
						{ label: f.m('then'), value: f.m(outcomeText[focus.outcome]!) }
					]
				: [])
		]);

		const checks = this.section(f.m('ruleChecks'), f.m('checksDescription'));
		checks.setState({ kind: 'ready' }, false);
		this.table(
			checks,
			f.m('ruleChecks'),
			(check) => check.id,
			[
				{
					label: f.m('columnCheck'),
					cell: (check) => {
						const name = checkText[check.id];
						return {
							kind: 'text',
							primary: name === undefined ? check.id : f.m(name),
							secondary:
								name === undefined ? '' : f.m(`${name}Detail` as ManagementMessage),
							strong: true
						};
					}
				},
				{
					label: f.m('columnMode'),
					width: '130px',
					cell: (check) => ({
						kind: 'word',
						text: f.m(
							check.mode === 'enforce'
								? 'modeEnforce'
								: check.mode === 'observe'
									? 'modeWatch'
									: 'modeOff'
						),
						tone: check.mode === 'enforce' ? 'progress' : 'neutral'
					})
				},
				{
					label: f.m('columnIfNotMet'),
					width: '160px',
					cell: (check) => ({
						kind: 'text',
						primary:
							check.mode === 'enforce' && check.outcome !== null
								? f.m(outcomeText[check.outcome] ?? 'outcomeFlag')
								: '—',
						quiet: check.mode !== 'enforce'
					})
				}
			],
			rules.checks
		);
		details(this.section(''), [
			{ label: f.m('screenRecording'), value: f.m(rules.screenRecording ? 'on' : 'off') },
			{
				label: f.m('ruleCode'),
				value: rules.execution.enabled
					? f.m('codeOn', { count: f.page.count(rules.execution.terminals) })
					: f.m('off')
			},
			{ label: f.m('helpLevel'), value: f.m(levelText[rules.assistant.level]) }
		]);
	}

	private renderSittings(exam: Detail): void {
		const f = this.format;
		const section = this.section('', f.m('sittingsDescription'));
		section.setState({ kind: 'ready' }, exam.sittings.length === 0 ? f.m('noSittings') : false);
		const now = f.now();
		const open = (sitting: Sitting): void =>
			this.navigation.selectManagementView('sitting', `${exam.id}/${sitting.id}`);
		this.table<Sitting>(
			section,
			f.m('tabSittings'),
			(sitting) => sitting.id,
			[
				{
					label: f.m('columnClass'),
					cell: (sitting) => ({
						kind: 'text',
						primary: sitting.className ?? '—',
						secondary:
							sitting.candidates === null
								? ''
								: f.m('candidatesCount', {
										count: f.page.count(sitting.candidates)
									}),
						strong: true
					})
				},
				{
					label: f.text('columnWhen'),
					width: '210px',
					cell: (sitting) => ({
						kind: 'text',
						primary: f.text('dayAndTimes', {
							day: f.day(Date.parse(sitting.startsAt)),
							times: `${f.time(Date.parse(sitting.startsAt))}–${f.time(Date.parse(sitting.endsAt))}`
						}),
						mono: true,
						quiet: true
					})
				},
				{
					label: f.m('columnVersion'),
					width: '110px',
					cell: (sitting) => ({
						kind: 'text',
						primary:
							sitting.version === null
								? '—'
								: f.m('version', { number: f.page.count(sitting.version) }),
						quiet: true
					})
				},
				{
					label: f.m('columnNow'),
					width: '170px',
					cell: (sitting) =>
						sitting.state === 'closed' || sitting.state === 'canceled'
							? {
									kind: 'word',
									text: f.m(
										sitting.state === 'closed'
											? 'sittingClosed'
											: 'sittingCanceled',
										{ date: f.page.shortDate(Date.parse(sitting.endsAt)) }
									),
									tone: 'neutral'
								}
							: {
									kind: 'text',
									primary: f.clock(sitting, now),
									...(sitting.state === 'scheduled'
										? { mono: true, quiet: true }
										: { code: true, tone: 'progress' as const })
								}
				}
			],
			[...exam.sittings].sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt)),
			{
				menu: this.pane.menu,
				label: (sitting) => f.m('rowActions', { title: sitting.className ?? exam.title }),
				actions: (sitting) => [
					{ label: f.m('open'), icon: 'action.continue', run: () => open(sitting) }
				]
			},
			open
		);
	}

	private renderPeople(exam: Detail): void {
		const f = this.format;
		const section = this.section(f.m('managers'), f.m('managersDescription'));
		section.setState({ kind: 'ready' }, false);
		section.setRows(
			exam.managers.map((manager, index) => ({
				id: `manager-${index}`,
				title: manager.name,
				detail: manager.creator
					? f.m('createdExam')
					: manager.addedBy === null
						? f.m('addedOn', { date: f.page.date(Date.parse(manager.addedAt)) })
						: f.m('addedBy', {
								name: manager.addedBy,
								date: f.page.date(Date.parse(manager.addedAt))
							}),
				...(manager.owner
					? { status: { text: f.m('owner'), tone: 'neutral' as const } }
					: {})
			}))
		);
	}

	/** The published versions, newest first, in a dialog over the page. */
	private openVersions(): void {
		const state = this.record.state;
		if (state.kind !== 'ready') return;
		const f = this.format;
		const store = new DisposableStore();
		const dialog = store.add(
			new PageDialog(this.pane, {
				title: f.m('versions'),
				description: f.m('versionsDescription'),
				size: 'medium'
			})
		);
		const host = createElementFactory(this.pane.document)('div.prctr-management-exam__details');
		dialog.body.append(host);
		renderDetails(
			host,
			[...state.value.versions]
				.sort((a, b) => b.number - a.number)
				.map((version) => ({
					label: f.m('version', { number: f.page.count(version.number) }),
					value:
						version.publishedBy === null
							? f.m('publishedOn', {
									date: f.page.date(Date.parse(version.publishedAt))
								})
							: f.m('publishedBy', {
									name: version.publishedBy,
									date: f.page.date(Date.parse(version.publishedAt))
								}),
					...(version.correction
						? { note: { text: f.m('correction'), tone: 'attention' as const } }
						: {})
				}))
		);
		const close = store.add(
			new ButtonControl(dialog.actions, { variant: 'secondary', label: f.m('close') })
		);
		const dismiss = (): void => {
			if (this.dialog.value === store) this.dialog.clear();
		};
		store.add(close.onDidRequest(dismiss));
		store.add(dialog.onDidRequestCancel(dismiss));
		this.dialog.value = store;
		dialog.show(close.element);
	}
}
