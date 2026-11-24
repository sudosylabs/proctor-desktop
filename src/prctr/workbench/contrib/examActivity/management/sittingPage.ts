/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import type { ManagedSittingDetail } from '../../../../platform/examActivity/common/examManagementProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { PageTable, type PageTableCell } from '../../../browser/authenticated/pages/pageTable.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { clockFigures } from '../common/activityModel.js';
import { ExamRecord } from '../examRecord.js';
import type { ManagementLists } from '../managementLists.js';
import type { ManagementMessage } from '../managementMessages.js';
import './media/management.css';

type Detail = ManagedSittingDetail;
type Candidate = Detail['candidates'][number];
type Tone = 'neutral' | 'progress' | 'attention' | 'failure';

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
	private readonly section: PageSection;
	private readonly table: PageTable<Candidate>;
	private readonly reading = this._register(new MutableDisposable<DisposableStore>());

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		lists: ManagementLists,
		private readonly format: ActivityFormat,
		subject: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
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
		for (const label of ['extend', 'pause'] as const) {
			const button = this._register(
				new ButtonControl(headerActions, {
					variant: 'secondary',
					label: f.m(label),
					icon: proctorIconFactory(
						label === 'pause' ? 'action.disable' : 'account.history',
						16
					)
				})
			);
			this._register(button.onDidRequest(() => pane.toast(f.m('notYet'))));
		}
		const $ = createElementFactory(body.ownerDocument);
		this.time = $('span.prctr-management-clock__time', { attrs: { role: 'timer' } });
		this.clockState = $('span.prctr-management-clock__state');
		this.meta = $('span.prctr-management-clock__meta');
		this.fill = $('span.prctr-management-clock__fill');
		this.clock = $(
			'section.prctr-management-clock',
			{ hidden: true },
			$('div.prctr-management-clock__row', {}, this.time, this.clockState, this.meta),
			$('span.prctr-management-clock__track', { attrs: { 'aria-hidden': 'true' } }, this.fill)
		);
		body.append(this.clock);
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
				]
			})
		);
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
			this.clock.hidden = true;
			this.table.element.hidden = true;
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
		this.tick();
		this.section.setState(
			{ kind: 'ready' },
			sitting.candidates.length === 0 ? f.m('noCandidates') : false
		);
		this.section.setDescription(sitting.partial ? f.m('candidatesPartial') : '');
		this.table.element.hidden = sitting.candidates.length === 0;
		this.table.setItems(this.sorted(sitting.candidates));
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
		if (this.table.element.hidden === false)
			this.table.setItems(this.sorted(sitting.candidates));
	}
}
