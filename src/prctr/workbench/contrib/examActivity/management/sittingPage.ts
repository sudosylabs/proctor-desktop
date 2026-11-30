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
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import type { ExamActivityResponse } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamChangeIntent,
	ManagedSittingDetail
} from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IClipboardService } from '../../../../platform/clipboard/common/clipboardService.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import {
	PageFormDialog,
	type PageFormField
} from '../../../browser/authenticated/pages/pageFormDialog.js';
import {
	PageSection,
	type PageRowAction
} from '../../../browser/authenticated/pages/pageSection.js';
import { createRowMenuButton } from '../../../browser/authenticated/pages/rowMenuButton.js';
import { PageTable, type PageTableCell } from '../../../browser/authenticated/pages/pageTable.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { clockFigures } from '../common/activityModel.js';
import { ExamChanges } from '../examChanges.js';
import { ExamRecord } from '../examRecord.js';
import { showCandidateTimeline } from './candidateTimeline.js';
import type { ManagementLists } from '../managementLists.js';
import type { ManagementMessage } from '../managementMessages.js';
import './media/management.css';

type Detail = ManagedSittingDetail;
type Candidate = Detail['candidates'][number];
type Tone = 'neutral' | 'progress' | 'attention' | 'failure';

type StatusFilter =
	'any' | 'notStarted' | 'working' | 'reconnecting' | 'suspended' | 'blocked' | 'submitted';
type ChecksFilter = 'any' | 'look' | 'clear';

const PAGE = 25;

const stateWord: Readonly<Record<Detail['state'], [ManagementMessage, Tone]>> = Object.freeze({
	open: ['stateOpen', 'progress'],
	scheduled: ['stateScheduled', 'neutral'],
	paused: ['statePaused', 'attention'],
	closing: ['stateClosing', 'progress'],
	closed: ['stateClosed', 'neutral'],
	canceled: ['stateCanceled', 'neutral']
});

const reasonText: Readonly<Record<string, ManagementMessage>> = Object.freeze({
	secure_connectivity_lost: 'reasonConnection',
	focus_policy_review_required: 'reasonFocus',
	native_policy_review_required: 'reasonNative',
	manager_suspended: 'reasonManager'
});

/**
 * One sitting's monitor, opened from Live now or an exam's sittings: its status and record
 * line, the live clock with its elapsed track, then every candidate — where they are, when
 * their computer last checked in, and anything to look at. Re-read every 15 seconds.
 */
export class SittingPage extends Disposable implements PageView {
	private readonly record: ExamRecord<Detail>;
	private readonly clock: HTMLElement;
	private readonly time: HTMLElement;
	private readonly clockState: HTMLElement;
	private readonly meta: HTMLElement;
	private readonly fill: HTMLElement;
	private readonly from: HTMLElement;
	private readonly to: HTMLElement;
	/** While it runs: narrowing over the candidates read, as the board's toolbar draws it. */
	private readonly filters: PageFilters;
	private find = '';
	private statusFilter: StatusFilter = 'any';
	private checksFilter: ChecksFilter = 'any';
	/** Before the sitting opens: who can join and whether Proctor Desktop is set up. */
	private readonly roster: PageTable<Candidate>;
	private readonly section: PageSection;
	private readonly table: PageTable<Candidate>;
	private readonly reading = this._register(new MutableDisposable<DisposableStore>());
	private readonly changes: ExamChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly menuStore = this._register(new DisposableStore());
	private readonly extendButton: ButtonControl;
	private readonly pauseButton: ButtonControl;
	private readonly menuHost: HTMLElement;

	constructor(
		body: HTMLElement,
		private readonly headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		subject: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IClipboardService private readonly clipboard: IClipboardService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		const [examId = '', sittingId = ''] = (subject ?? '').split('/');
		this.record = this._register(
			new ExamRecord<Detail>(
				lists.live.client,
				{ kind: 'sitting', examId, sittingId },
				(r) => (r.kind === 'sitting' ? r : undefined)
			)
		);
		this.changes = this._register(
			instantiationService.createInstance(ExamChanges, lists.live.client)
		);
		this.extendButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: f.m('extend'),
				icon: proctorIconFactory('account.history', 16)
			})
		);
		this._register(this.extendButton.onDidRequest(() => this.sittingChange('extend')));
		this.pauseButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: f.m('pause'),
				icon: proctorIconFactory('action.disable', 16)
			})
		);
		this._register(
			this.pauseButton.onDidRequest(() => {
				const state = this.record.state;
				this.sittingChange(
					state.kind === 'ready' && state.value.state === 'paused' ? 'resume' : 'pause'
				);
			})
		);
		this.menuHost = createElementFactory(body.ownerDocument)(
			'span.prctr-management-clock__menu'
		);
		headerActions.append(this.menuHost);
		const $ = createElementFactory(body.ownerDocument);
		this.time = $('span.prctr-management-clock__time', { attrs: { role: 'timer' } });
		this.clockState = $('span.prctr-management-clock__state');
		this.meta = $('span.prctr-management-clock__meta');
		this.fill = $('span.prctr-management-clock__fill');
		this.from = $('span');
		this.to = $('span');
		this.clock = $(
			'section.prctr-management-clock',
			{ hidden: true },
			$('div.prctr-management-clock__row', {}, this.time, this.clockState, this.meta),
			$(
				'span.prctr-management-clock__track',
				{ attrs: { 'aria-hidden': 'true' } },
				this.fill
			),
			$('div.prctr-management-clock__ends', {}, this.from, this.to)
		);
		body.append(this.clock);
		this.filters = this._register(new PageFilters(body));
		this.filters.element.hidden = true;
		this.filters.addSearch(f.m('findCandidate'), (text) => {
			this.find = (text ?? '').trim().toLocaleLowerCase();
			this.render();
		});
		this.filters.addSelect<StatusFilter>(
			f.m('filterStatus'),
			'status.success',
			[
				{ value: 'any', label: f.m('sittingsAny') },
				{ value: 'notStarted', label: f.m('presenceNotStarted') },
				{ value: 'working', label: f.m('presenceWorking') },
				{ value: 'reconnecting', label: f.m('presenceReconnecting') },
				{ value: 'suspended', label: f.m('presenceSuspended') },
				{ value: 'blocked', label: f.m('presenceBlocked') },
				{ value: 'submitted', label: f.m('presenceSubmitted') }
			],
			'any',
			(value) => {
				this.statusFilter = value;
				this.render();
			}
		);
		this.filters.addSelect<ChecksFilter>(
			f.m('filterChecks'),
			'status.locked',
			[
				{ value: 'any', label: f.m('sittingsAny') },
				{ value: 'look', label: f.m('checksNeedLook') },
				{ value: 'clear', label: f.m('checksClear') }
			],
			'any',
			(value) => {
				this.checksFilter = value;
				this.render();
			}
		);
		this.section = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: f.m('candidates'),
				plain: true,
				skeleton: { kind: 'rows', count: 6 }
			})
		);
		const pager = f.page.pagerLabels(f.m('candidates'));
		this.table = this._register(
			new PageTable<Candidate>(this.section.content, {
				label: f.m('candidates'),
				rowId: (candidate) => candidate.username ?? candidate.name,
				// A row opens the candidate's timeline beside the monitor.
				open: (candidate) => this.showTimeline(candidate),
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.m('columnCandidate'),
						cell: (candidate) => ({
							kind: 'text',
							primary: candidate.name,
							secondary: candidate.username ?? '',
							strong: true,
							quiet: candidate.presence === 'not_started'
						})
					},
					{
						label: f.m('columnStatus'),
						width: '140px',
						cell: (candidate) => ({ kind: 'word', ...this.presence(candidate) })
					},
					{
						label: f.m('columnSeen'),
						width: '96px',
						align: 'end',
						cell: (candidate) => ({
							kind: 'text',
							primary: this.seen(candidate),
							mono: true,
							quiet: candidate.seenAt === null
						})
					},
					{
						label: f.m('columnChecks'),
						width: '210px',
						cell: (candidate) => this.checks(candidate)
					}
				],
				actions: {
					menu: pane.menu,
					label: (candidate) => f.m('candidateActions', { name: candidate.name }),
					actions: (candidate) => this.candidateActions(candidate)
				}
			})
		);
		this.roster = this._register(
			new PageTable<Candidate>(this.section.content, {
				label: f.m('candidates'),
				rowId: (candidate) => candidate.username ?? candidate.name,
				pageSize: PAGE,
				labels: {
					previous: pager.previous,
					next: pager.next,
					showing: (first, last, total) => pager.range(first, last, total, false)
				},
				columns: [
					{
						label: f.m('columnCandidate'),
						cell: (candidate) => ({
							kind: 'text',
							primary: candidate.name,
							secondary: candidate.username ?? '',
							strong: true
						})
					},
					{
						label: f.m('columnDesktop'),
						width: '200px',
						cell: (candidate) => this.checks(candidate)
					}
				]
			})
		);
		this.roster.element.hidden = true;
		this._register(this.record.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		if (!visible) {
			this.reading.clear();
			return;
		}
		const store = new DisposableStore();
		store.add(this.record.use());
		const window = this.clock.ownerDocument.defaultView;
		if (window !== null) {
			const handle = window.setInterval(() => this.tick(), 1000);
			store.add({ dispose: () => window.clearInterval(handle) });
		}
		this.reading.value = store;
	}

	private now(): number {
		const state = this.record.state;
		// The server's clock at the last read, moved on by this window's clock since.
		return state.kind === 'ready'
			? Date.parse(state.value.serverTime) + (this.format.now() - this.readAt)
			: this.format.now();
	}
	private readAt = 0;

	private presence(candidate: Candidate): { text: string; tone: Tone } {
		const f = this.format;
		if (candidate.blocked && candidate.presence === 'connected')
			return { text: f.m('presenceBlocked'), tone: 'failure' };
		switch (candidate.presence) {
			case 'not_started':
				return { text: f.m('presenceNotStarted'), tone: 'neutral' };
			case 'ready':
				return { text: f.m('presenceReady'), tone: 'neutral' };
			case 'connected':
				return { text: f.m('presenceWorking'), tone: 'neutral' };
			case 'reconnecting':
				return { text: f.m('presenceReconnecting'), tone: 'attention' };
			case 'lease_expired':
				return { text: f.m('presenceLost'), tone: 'attention' };
			case 'suspended':
				return { text: f.m('presenceSuspended'), tone: 'attention' };
			case 'submitted':
				return { text: f.m('presenceSubmitted'), tone: 'neutral' };
		}
	}

	private seen(candidate: Candidate): string {
		if (candidate.seenAt === null) return '—';
		const f = this.format;
		const ago = Math.max(0, Math.floor((this.now() - Date.parse(candidate.seenAt)) / 1000));
		if (ago < 10) return f.m('justNow');
		if (ago < 60) return f.m('secondsAgo', { count: f.page.count(ago) });
		return f.time(Date.parse(candidate.seenAt));
	}

	private checks(candidate: Candidate): PageTableCell {
		const f = this.format;
		const state = this.record.state;
		if (state.kind === 'ready' && state.value.state === 'scheduled') {
			const setup = candidate.setup;
			return setup === 'not_set_up' || setup === 'blocked_release'
				? {
						kind: 'word',
						text: f.m(setup === 'not_set_up' ? 'setupNone' : 'setupBlocked'),
						tone: 'attention'
					}
				: {
						kind: 'text',
						primary: setup === 'ready' ? f.m('setupReady') : '—',
						quiet: true
					};
		}
		if (candidate.blocked)
			return { kind: 'word', text: f.m('blockedByCheck'), tone: 'failure' };
		if (candidate.suspension !== null)
			return {
				kind: 'word',
				text: f.m(reasonText[candidate.suspension] ?? 'reasonManager'),
				tone: 'attention'
			};
		if (candidate.lookAt > 0)
			return {
				kind: 'word',
				text: f.m('needsLookAt', { count: f.page.count(candidate.lookAt) }),
				tone: 'attention'
			};
		return { kind: 'text', primary: '—', quiet: true };
	}

	private render(): void {
		const f = this.format;
		const state = this.record.state;
		const trail = [
			{ label: f.m('examsTitle'), open: () => this.navigation.selectManagementView('exams') }
		];
		if (state.kind !== 'ready') {
			// Nothing here acts on a record that hasn't been read.
			this.headerActions.hidden = true;
			this.clock.hidden = true;
			this.table.element.hidden = true;
			this.roster.element.hidden = true;
			this.pane.setHeading({
				title: state.kind === 'failed' ? f.m('sittingNotFound') : f.m('liveTitle'),
				description: '',
				trail
			});
			if (state.kind === 'loading') this.section.setState({ kind: 'loading' }, false);
			else
				this.section.setState(
					{ kind: 'failed', reason: state.reason },
					false,
					state.reason === 'restricted' || state.reason === 'sessionEnded'
						? undefined
						: () => this.record.retry()
				);
			return;
		}
		this.readAt = f.now();
		const sitting = state.value;
		this.headerActions.hidden = false;
		const [word, tone] = stateWord[sitting.state];
		const start = Date.parse(sitting.startsAt);
		const end = Date.parse(sitting.endsAt);
		this.pane.setHeading({
			title: sitting.className ?? sitting.examTitle,
			description: '',
			trail: [
				...trail,
				{
					label: sitting.examTitle,
					open: () => this.navigation.selectManagementView('exam', sitting.examId)
				}
			],
			status: { text: f.m(word), tone },
			record: [
				f.text('dayAndTimes', {
					day: f.day(start),
					times: `${f.time(start)}–${f.time(end)}`
				}),
				...(sitting.version === null
					? []
					: [f.m('version', { number: f.page.count(sitting.version) })]),
				f.m('candidatesCount', { count: f.page.count(sitting.candidates.length) })
			]
		});
		this.clock.hidden = sitting.state === 'canceled';
		this.updateActions(sitting);
		this.tick();
		this.section.setState(
			{ kind: 'ready' },
			sitting.candidates.length === 0 ? f.m('noCandidates') : false
		);
		// Before it opens the list is who can join; from then on, where each candidate is.
		const scheduled = sitting.state === 'scheduled';
		const notReady = sitting.candidates.filter(
			(candidate) => candidate.setup === 'not_set_up' || candidate.setup === 'blocked_release'
		).length;
		const total = f.page.count(sitting.candidates.length);
		this.section.setDescription(
			[
				scheduled && sitting.candidates.length > 0
					? notReady === 0
						? f.m('rosterReady')
						: notReady === sitting.candidates.length
							? f.m('rosterNoneReady')
							: notReady === 1
								? f.m('rosterNotReadyOne', { total })
								: f.m('rosterNotReady', { count: f.page.count(notReady), total })
					: '',
				sitting.partial ? f.m('candidatesPartial') : ''
			]
				.filter((text) => text !== '')
				.join(' ')
		);
		// The toolbar is for a running sitting: before it opens, and once closed, there is less.
		const running = sitting.state === 'open' || sitting.state === 'paused';
		this.filters.element.hidden = !running || sitting.candidates.length === 0;
		const shown = running ? this.narrowed(sitting.candidates) : sitting.candidates;
		if (sitting.candidates.length > 0 && shown.length === 0)
			this.section.setState(
				{ kind: 'ready' },
				{
					title: f.m('noCandidatesMatch'),
					text: f.m('noCandidatesMatchDetail'),
					secondary: {
						label: f.m('clearFilters'),
						icon: 'action.close',
						run: () => this.filters.clear()
					}
				}
			);
		this.table.element.hidden = scheduled || shown.length === 0;
		this.roster.element.hidden = !scheduled || sitting.candidates.length === 0;
		(scheduled ? this.roster : this.table).setItems(this.sorted(shown));
	}

	/** Every candidate's name and username, one to a line, for a register or an email. */
	private async copyCandidates(sitting: Detail): Promise<void> {
		await this.clipboard.writeText(
			sitting.candidates
				.map((candidate) =>
					candidate.username === null
						? candidate.name
						: `${candidate.name}\t${candidate.username}`
				)
				.join('\n')
		);
		if (!this._store.isDisposed) this.pane.toast(this.format.m('candidatesCopied'));
	}

	/** The candidates the toolbar's find and filters leave. */
	private narrowed(candidates: readonly Candidate[]): readonly Candidate[] {
		return candidates.filter((candidate) => {
			if (
				this.find !== '' &&
				!candidate.name.toLocaleLowerCase().includes(this.find) &&
				!(candidate.username ?? '').toLocaleLowerCase().includes(this.find)
			)
				return false;
			if (this.statusFilter !== 'any' && statusOf(candidate) !== this.statusFilter)
				return false;
			const look = candidate.blocked || candidate.suspension !== null || candidate.lookAt > 0;
			if (this.checksFilter === 'look' && !look) return false;
			if (this.checksFilter === 'clear' && look) return false;
			return true;
		});
	}

	/** The header's actions follow the sitting's state: only a running sitting can change. */
	private updateActions(sitting: Detail): void {
		const f = this.format;
		const running = sitting.state === 'open' || sitting.state === 'paused';
		this.extendButton.element.hidden = !running;
		this.pauseButton.element.hidden = !running;
		this.pauseButton.setState({
			label: f.m(sitting.state === 'paused' ? 'resume' : 'pause'),
			icon: proctorIconFactory(
				sitting.state === 'paused' ? 'action.enable' : 'action.disable',
				16
			)
		});
		this.menuStore.clear();
		this.menuHost.replaceChildren();
		if (running)
			this.menuHost.append(
				createRowMenuButton(this.menuStore, this.pane.menu, this.pane.document, {
					label: f.m('sittingActions'),
					className: 'prctr-management-clock__more',
					actions: [
						{
							label: f.m('copyCandidates'),
							icon: 'action.copy',
							run: () => void this.copyCandidates(sitting)
						},
						{
							label: f.m('closeEarly'),
							icon: 'action.close',
							destructive: true,
							run: () => this.sittingChange('close')
						}
					]
				})
			);
	}

	private showTimeline(candidate: Candidate): void {
		const state = this.record.state;
		if (state.kind !== 'ready' || candidate.attempt === null) return;
		showCandidateTimeline(
			this.pane,
			this.lists.live.client,
			this.format,
			{
				name: candidate.name,
				username: candidate.username,
				status: this.presence(candidate).text
			},
			{
				examId: state.value.examId,
				sittingId: state.value.id,
				attemptId: candidate.attempt.id
			},
			() => undefined
		);
	}

	private candidateActions(candidate: Candidate): PageRowAction[] {
		const f = this.format;
		const state = this.record.state;
		const running =
			state.kind === 'ready' &&
			(state.value.state === 'open' || state.value.state === 'paused');
		if (!running || candidate.attempt === null) return [];
		const actions: PageRowAction[] = [];
		if (
			candidate.presence === 'suspended' &&
			candidate.reallowAvailable &&
			candidate.suspensionId !== null
		)
			actions.push({
				label: f.m('letBackIn'),
				icon: 'action.enable',
				run: () => this.attemptChange(candidate, 'reallow')
			});
		if (['connected', 'reconnecting', 'lease_expired'].includes(candidate.presence))
			actions.push({
				label: f.m('suspend'),
				icon: 'action.disable',
				run: () => this.attemptChange(candidate, 'suspend')
			});
		if (candidate.presence !== 'submitted')
			actions.push({
				label: f.m('endAttempt'),
				icon: 'action.close',
				destructive: true,
				run: () => this.attemptChange(candidate, 'end')
			});
		return actions;
	}

	private reasonField(): PageFormField {
		return {
			kind: 'longText',
			id: 'reason',
			label: this.format.m('reason'),
			hint: this.format.m('reasonHint'),
			required: true
		};
	}

	private sittingChange(action: 'pause' | 'resume' | 'close' | 'extend'): void {
		const state = this.record.state;
		if (state.kind !== 'ready') return;
		const f = this.format;
		const sitting = state.value;
		const words = {
			pause: ['pauseTitle', 'pauseDescription', 'pause', 'paused'],
			resume: ['resumeTitle', 'resumeDescription', 'resume', 'resumed'],
			close: ['closeTitle', 'closeDescription', 'closeEarly', 'closed'],
			extend: ['extendTitle', 'extendDescription', 'extend', 'extended']
		} as const;
		const [title, description, confirm, done] = words[action];
		const minutes = ['10', '15', '30', '60'];
		this.dialog.value = this.instantiationService.createInstance(
			PageFormDialog<ExamChangeIntent, ExamActivityResponse>,
			{
				title: f.m(title),
				description: f.m(description),
				confirmLabel: f.m(confirm),
				confirmIcon: action === 'close' ? 'action.close' : 'action.confirm',
				destructive: action === 'close',
				size: 'small',
				fields: [
					...(action === 'extend'
						? [
								{
									kind: 'select' as const,
									id: 'minutes',
									label: f.m('extendBy'),
									value: '15',
									choices: minutes.map((value) => ({
										value,
										label: f.m('minutesChoice', {
											count: f.page.count(Number(value))
										})
									}))
								}
							]
						: []),
					this.reasonField()
				],
				submit: (values) => {
					const reason = values.reason as string | undefined;
					if (reason === undefined)
						return { field: 'reason', error: f.m('reasonRequired') };
					return {
						kind: 'sittingChange',
						examId: sitting.examId,
						sittingId: sitting.id,
						action,
						expectedRevision: sitting.revision,
						reason,
						...(action === 'extend'
							? {
									endsAt: new Date(
										Date.parse(sitting.endsAt) + Number(values.minutes) * 60_000
									).toISOString()
								}
							: {})
					};
				},
				summary: () => [f.m(title)],
				onDidComplete: (result) => this.completed(result, f.m(done))
			},
			this.changes
		);
	}

	private attemptChange(candidate: Candidate, action: 'suspend' | 'reallow' | 'end'): void {
		const state = this.record.state;
		if (state.kind !== 'ready' || candidate.attempt === null) return;
		const f = this.format;
		const sitting = state.value;
		const attempt = candidate.attempt;
		const name = { name: candidate.name };
		const words = {
			reallow: ['letBackInTitle', 'letBackInDescription', 'letBackIn', 'reallowed'],
			suspend: ['suspendTitle', 'suspendDescription', 'suspend', 'suspended'],
			end: ['endTitle', 'endDescription', 'endAttempt', 'ended']
		} as const;
		const [title, description, confirm, done] = words[action];
		this.dialog.value = this.instantiationService.createInstance(
			PageFormDialog<ExamChangeIntent, ExamActivityResponse>,
			{
				title: f.m(title, name),
				description: f.m(description),
				confirmLabel: f.m(confirm),
				confirmIcon: action === 'end' ? 'action.close' : 'action.confirm',
				destructive: action === 'end',
				size: 'small',
				fields: [this.reasonField()],
				submit: (values) => {
					const reason = values.reason as string | undefined;
					if (reason === undefined)
						return { field: 'reason', error: f.m('reasonRequired') };
					return {
						kind: 'attemptChange',
						examId: sitting.examId,
						sittingId: sitting.id,
						attemptId: attempt.id,
						action,
						expectedRevision: attempt.revision,
						reason,
						...(action === 'reallow' ? { suspensionId: candidate.suspensionId! } : {})
					};
				},
				summary: () => [f.m(title, name)],
				onDidComplete: (result) => this.completed(result, f.m(done, name))
			},
			this.changes
		);
	}

	/** Says how a change went, and reads the sitting again either way. */
	private completed(result: ExamActivityResponse, done: string): void {
		this.dialog.clear();
		if (result.kind === 'error') this.pane.toast(this.pane.describeFailure(result.reason), {});
		else this.pane.toast(done);
		this.record.retry();
	}

	/** Who needs a look first: blocked, then stopped or reconnecting, then the rest by name. */
	private sorted(candidates: readonly Candidate[]): Candidate[] {
		const weight = (candidate: Candidate): number =>
			candidate.blocked
				? 0
				: candidate.presence === 'suspended' ||
					  candidate.presence === 'reconnecting' ||
					  candidate.presence === 'lease_expired'
					? 1
					: candidate.lookAt > 0
						? 2
						: candidate.presence === 'not_started'
							? 4
							: 3;
		return [...candidates].sort(
			(a, b) => weight(a) - weight(b) || a.name.localeCompare(b.name)
		);
	}

	private tick(): void {
		const state = this.record.state;
		if (state.kind !== 'ready') return;
		const f = this.format;
		const sitting = state.value;
		const now = this.now();
		const start = Date.parse(sitting.startsAt);
		const end = Date.parse(sitting.endsAt);
		const scheduled = sitting.state === 'scheduled';
		const remaining = scheduled
			? Date.parse(sitting.joinOpensAt ?? sitting.startsAt) - now
			: sitting.state === 'closed' || sitting.state === 'closing'
				? 0
				: end - now;
		const figures = clockFigures(remaining);
		this.time.textContent =
			figures.kind === 'clock' ? figures.text : f.counted('days', figures.days);
		// Days read as words, so they take the text face; a clock keeps its figures.
		this.time.dataset.kind = figures.kind;
		const opens = Date.parse(sitting.joinOpensAt ?? sitting.startsAt);
		const at = (value: number): string =>
			f.day(value) === f.day(now) ? f.time(value) : `${f.day(value)}, ${f.time(value)}`;
		this.from.textContent = scheduled
			? f.m('clockNow', { time: f.time(now) })
			: f.m('clockOpened', { time: at(start) });
		this.to.textContent = scheduled
			? f.m('clockOpens', { time: at(opens) })
			: f.m('clockEndsAt', { time: at(end) });
		const stateText = f.m(
			scheduled
				? 'clockUntilOpens'
				: sitting.state === 'paused'
					? 'clockLeftPaused'
					: sitting.state === 'closing'
						? 'clockCollecting'
						: sitting.state === 'closed'
							? 'clockEnded'
							: 'clockLeftWord'
		);
		this.clockState.textContent = stateText;
		this.clockState.dataset.tone =
			sitting.state === 'paused'
				? 'attention'
				: sitting.state === 'open'
					? 'progress'
					: 'neutral';
		this.time.setAttribute('aria-label', `${this.time.textContent} ${stateText}`);
		this.meta.textContent = scheduled
			? f.m('metaJoinFrom', {
					time: f.time(Date.parse(sitting.joinOpensAt ?? sitting.startsAt))
				})
			: sitting.state === 'paused' && sitting.pausedAt !== null
				? f.m('metaPaused', { time: f.time(Date.parse(sitting.pausedAt)) })
				: sitting.joinClosesAt !== null && sitting.state === 'open'
					? f.m('metaEndsJoin', {
							time: f.time(end),
							join: f.time(Date.parse(sitting.joinClosesAt))
						})
					: f.m('metaEnds', { time: f.time(end) });
		const progress = scheduled
			? 0
			: Math.round(
					Math.min(100, Math.max(0, ((now - start) / Math.max(1, end - start)) * 100))
				);
		this.fill.style.inlineSize = `${progress}%`;
		this.fill.dataset.tone = this.clockState.dataset.tone;
		// The seen times move on with the clock.
		if (!scheduled && this.table.element.hidden === false)
			this.table.setItems(this.sorted(this.narrowed(sitting.candidates)));
	}
}

/** Which Status filter a candidate falls under, as their status word reads. */
function statusOf(candidate: Candidate): Exclude<StatusFilter, 'any'> {
	if (candidate.blocked && candidate.presence === 'connected') return 'blocked';
	switch (candidate.presence) {
		case 'not_started':
			return 'notStarted';
		case 'ready':
		case 'connected':
			return 'working';
		case 'reconnecting':
		case 'lease_expired':
			return 'reconnecting';
		case 'suspended':
			return 'suspended';
		case 'submitted':
			return 'submitted';
	}
}
