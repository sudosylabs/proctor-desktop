/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import type { PageView } from '../../pages/pagePane.js';
import { PageSection, type PageRowModel } from '../../pages/pageSection.js';
import { PageStats, type PageStat } from '../../pages/pageStats.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { readOnce, readPages } from '../widgets/adminReads.js';

const RECENT_CHANGES = 5;
const DAY = 24 * 60 * 60 * 1000;
const WEEK = 7 * DAY;

/**
 * What needs an administrator now: four figures, then what waits for a decision (an import to
 * review, failed jobs, undelivered mail, paused cleanup), then the latest changes. A figure or
 * item the person may not read is left out rather than shown as an error.
 */
export class OverviewPage extends Disposable implements PageView {
	private readonly stats: PageStats;
	private readonly attention: PageSection;
	private readonly recent: PageSection;
	private sequence = 0;
	private statsSequence = 0;
	private statsLoaded = false;

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.stats = this._register(new PageStats(body));
		this.stats.set([...this.pendingPrimaryStats(), this.pendingMailStat()]);
		this.attention = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('overviewAttention')
			})
		);
		this.recent = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('overviewRecentChanges'),
				action: { label: format.text('overviewOpenAudits'), icon: 'action.continue' },
				columns: {
					start: format.text('overviewChangeColumn'),
					end: format.text('overviewWhenColumn')
				}
			})
		);
		this.recent.setAction(true);
		this._register(
			this.recent.onDidRequestAction(() => navigation.selectAdministrationPage('audits'))
		);
	}

	setVisible(visible: boolean): void {
		if (!visible) { return; }
		void this.loadStats();
		void this.load();
		void this.loadRecent();
	}

	/** The figures before they are read: names only, the values drawn as placeholders. */
	private pendingPrimaryStats(): PageStat[] {
		return [
			{ id: 'people', label: this.format.text('overviewPeople'), value: '' },
			{ id: 'invitations', label: this.format.text('overviewPending'), value: '' },
			{ id: 'jobs', label: this.format.text('overviewFailedJobsStat'), value: '' }
		];
	}

	/** The mail figure is read on its own, so it has its own placeholder. */
	private pendingMailStat(): PageStat {
		return { id: 'mail', label: this.format.text('overviewBounced'), value: '' };
	}

	private async loadStats(): Promise<void> {
		const now = this.format.now();
		const serial = ++this.statsSequence;
		const primary = this.loadPrimaryStats(now);
		const mail = this.loadMailStat(now);
		let stats: PageStat[] | undefined;
		let mailStat: PageStat | undefined;
		let mailLoaded = false;

		const render = () => {
			if (this._store.isDisposed || serial !== this.statsSequence) { return; }
			const complete = stats !== undefined && mailLoaded;
			if (!complete && this.statsLoaded) { return; }
			const shown = [...(stats ?? this.pendingPrimaryStats())];

			if (mailStat !== undefined) { shown.push(mailStat); }
			else if (!mailLoaded) { shown.push(this.pendingMailStat()); }

			this.stats.set(shown);
			this.stats.element.hidden = shown.length === 0;
			if (complete) { this.statsLoaded = true; }
		};

		await Promise.all([
			primary.then((value) => {
				stats = value;
				render();
			}),
			mail.then((value) => {
				mailStat = value;
				mailLoaded = true;
				render();
			})
		]);
	}

	private async loadPrimaryStats(now: number): Promise<PageStat[]> {
		const [everyone, students, staff, counts, pending, failed] = await Promise.all([
			readOnce(this.serverData, { kind: 'users', limit: 10, includeDisabled: true }),
			readOnce(this.serverData, { kind: 'users', limit: 10, affiliation: ['student'] }),
			readOnce(this.serverData, { kind: 'users', limit: 10, affiliation: ['staff'] }),
			readOnce(this.serverData, { kind: 'counts' }),
			readPages(this.serverData, 'invitations', { state: 'pending' }, 50),
			readPages(this.serverData, 'jobs', { status: ['failed'] }, 50)
		]);
		const stats: PageStat[] = [];

		if (everyone.kind === 'data' && everyone.value.total !== undefined) {
			const studentCount = students.kind === 'data' ? students.value.total : undefined;
			const staffCount = staff.kind === 'data' ? staff.value.total : undefined;
			stats.push({
				id: 'people',
				label: this.format.text('overviewPeople'),
				value: this.format.count(everyone.value.total),
				...(studentCount === undefined || staffCount === undefined
					? {}
					: {
						note: this.format.text(
							studentCount + staffCount > everyone.value.total
								? 'overviewPeopleSplitBoth'
								: 'overviewPeopleSplit',
							{
								students: this.format.count(studentCount),
								staff: this.format.count(staffCount)
							}
						)
					})
			});
		}

		const pendingCount = counts.kind === 'data' ? counts.value.pendingInvitations : undefined;

		if (pendingCount !== undefined) {
			const soon =
				pending.kind === 'data'
					? pending.value.items.filter((invitation) => invitation.expiresAt < now + WEEK)
						.length
					: 0;
			stats.push({
				id: 'invitations',
				label: this.format.text('overviewPending'),
				value: this.format.count(pendingCount.count) + (pendingCount.atLeast ? '+' : ''),
				...(soon === 0
					? {}
					: {
						note:
							soon === 1
								? this.format.text('overviewExpireWeekOne')
								: this.format.text('overviewExpireWeek', {
									count: this.format.count(soon)
								}),
						tone: 'attention' as const
					})
			});
		}

		const failedCount = counts.kind === 'data' ? counts.value.failedJobs : undefined;

		if (failedCount !== undefined) {
			const first =
				failed.kind === 'data' && failed.value.items.length > 0
					? Math.min(...failed.value.items.map((job) => job.updatedAt))
					: undefined;
			stats.push({
				id: 'jobs',
				label: this.format.text('overviewFailedJobsStat'),
				value: this.format.count(failedCount.count) + (failedCount.atLeast ? '+' : ''),
				...(first === undefined || failedCount.count === 0
					? { note: this.format.text('overviewLastWeek') }
					: { note: this.since(first, now), tone: 'failure' as const })
			});
		}

		return stats;
	}

	private async loadMailStat(now: number): Promise<PageStat | undefined> {
		const bounced = await readOnce(this.serverData, {
			kind: 'mailDeliveries',
			limit: 10,
			state: ['failed'],
			createdAfter: now - WEEK
		});
		if (bounced.kind !== 'data') { return undefined; }
		const count = bounced.value.total ?? bounced.value.items.length;

		return {
			id: 'mail',
			label: this.format.text('overviewBounced'),
			value: this.format.count(count),
			note: this.format.text('overviewLastWeek'),
			...(count > 0 ? { tone: 'failure' as const } : {})
		};
	}

	/** "Today, 08:40", "Yesterday, 17:20", or "28 Oct, 16:02" further back. */
	private when(time: number): string {
		const standalone = this.format.relativeStandalone(time);

		return standalone === this.format.shortDate(time) || standalone === this.format.date(time)
			? this.format.text('overviewDayTime', {
				date: this.format.shortDate(time),
				time: this.format.time(time)
			})
			: standalone;
	}

	/** "Since 09:12 today", or "Since 3 Nov" for an earlier day. */
	private since(time: number, now: number): string {
		const today = new Date(time).toDateString() === new Date(now).toDateString();

		return today
			? this.format.text('overviewSinceToday', { time: this.format.time(time) })
			: this.format.text('overviewSince', { date: this.format.shortDate(time) });
	}

	/** The latest changes, leaving out the reads the audit log also records. */
	private async loadRecent(): Promise<void> {
		if (this.recent.element.dataset.state !== 'ready') { this.recent.setState({ kind: 'loading' }, false); }

		const audits = await readPages(
			this.serverData,
			'audits',
			{ auditKind: 'change' },
			RECENT_CHANGES
		);
		if (this._store.isDisposed) { return; }

		if (audits.kind === 'failure') {
			this.recent.setState(
				{ kind: 'failed', reason: audits.reason },
				false,
				audits.reason === 'noAccess' || audits.reason === 'denied'
					? undefined
					: () => void this.loadRecent()
			);

			return;
		}

		const changes = audits.value.items.slice(0, RECENT_CHANGES);
		this.recent.setState(
			{ kind: 'ready' },
			changes.length === 0
				? {
					title: this.format.text('overviewRecentEmptyTitle'),
					text: this.format.text('overviewRecentEmpty')
				}
				: false
		);
		this.recent.setRows(
			changes.map((audit): PageRowModel => ({
				id: audit.id,
				title: audit.summary,
				...(audit.reason === undefined ? {} : { detail: audit.reason }),
				trailing: this.when(audit.createdAt)
			}))
		);
	}

	private async load(): Promise<void> {
		const serial = ++this.sequence;

		const initial = this.attention.element.dataset.state !== 'ready';
		if (initial) { this.attention.setState({ kind: 'loading' }, false); }

		const many = this.format.text('overviewMany');
		const secondary = Promise.all([
			readOnce(this.serverData, { kind: 'mailDeliveries', limit: 10, state: ['failed'] }),
			readOnce(this.serverData, { kind: 'retentionControl' }),
			readOnce(this.serverData, { kind: 'retentionRecords', limit: 50 })
		]);
		const [imports, jobs] = await Promise.all([
			readOnce(this.serverData, {
				kind: 'onboardingImports',
				limit: 10,
				state: ['preview_ready']
			}),
			readOnce(this.serverData, { kind: 'jobs', limit: 10, status: ['failed'] })
		]);
		if (this._store.isDisposed || serial !== this.sequence) { return; }
		const rows: PageRowModel[] = [];

		if (imports.kind === 'data') {
			for (const item of imports.value.items) {
				rows.push({
					id: `import-${item.id}`,
					glyph: 'object.csv',
					glyphTone: 'attention',
					title: this.format.text('overviewImportReady', {
						name: item.fileName ?? this.format.text('importTitle')
					}),
					detail: this.importDetail(item),
					button: {
						label: this.format.text('overviewReviewImport'),
						icon: 'action.continue',
						run: () => this.navigation.selectAdministrationPage('import', item.id)
					}
				});
			}
		}

		if (jobs.kind === 'data' && jobs.value.items.length > 0) {
			const count = jobs.value.items.length;
			const latest = Math.max(...jobs.value.items.map((job) => job.updatedAt));
			rows.push({
				id: 'jobs',
				glyph: 'status.attention',
				glyphTone: 'failure',
				title:
					jobs.value.cursor === undefined
						? this.format.counted('overviewJobsFailed', count)
						: this.format.text('overviewJobsFailed', { count: many }),
				detail:
					count === 1 && jobs.value.cursor === undefined
						? this.format.text('overviewJobDetail', {
							job: this.format.code('jobType', jobs.value.items[0]!.type),
							attempts: this.format.count(jobs.value.items[0]!.attempts),
							time: this.format.time(latest)
						})
						: this.format.text('overviewJobsDetail', {
							when: this.format.relative(latest)
						}),
				button: {
					label: this.format.text('overviewOpenJobs'),
					icon: 'action.continue',
					run: () => this.open('jobs')
				}
			});
		}

		const shown = initial ? rows.length : 0;

		if (shown > 0) {
			this.attention.setState({ kind: 'ready' }, false);
			this.attention.setRows([...rows]);
		}

		const [mail, control, records] = await secondary;
		if (this._store.isDisposed || serial !== this.sequence) { return; }

		if (mail.kind === 'data' && mail.value.items.length > 0) {
			const items = mail.value.items;
			const count = items.length;
			// The emails that carry an invitation, such as `access.student_class_invitation`.
			const invitations = items.every((delivery) => delivery.template.endsWith('_invitation'));
			const failed = invitations ? 'overviewInvitationMailFailed' : 'overviewMailFailed';
			rows.push({
				id: 'mail',
				glyph: 'action.sendEmail',
				glyphTone: 'failure',
				title:
					mail.value.cursor === undefined
						? this.format.counted(failed, count)
						: this.format.text(failed, { count: many }),
				detail: this.mailDetail(items),
				button: {
					label: this.format.text('overviewOpenMail'),
					icon: 'action.continue',
					run: () => this.open('mail')
				}
			});
		}

		const due = records.kind === 'data' ? this.dueRecords(records.value.items) : undefined;

		if (control.kind === 'data' && control.value.state === 'disabled' && due !== undefined) {
			rows.push({
				id: 'retention',
				glyph: 'action.disable',
				glyphTone: 'attention',
				title: this.format.text('overviewCleanupWaiting'),
				detail:
					due.exams === 1
						? this.format.text('overviewCleanupDueOne', { date: this.format.shortDate(due.since) })
						: this.format.text('overviewCleanupDue', {
							count: this.format.count(due.exams),
							date: this.format.shortDate(due.since)
						}),
				button: {
					label: this.format.text('overviewOpenRetention'),
					icon: 'action.continue',
					run: () => this.open('retention')
				}
			});
		}

		if (control.kind === 'data' && control.value.state === 'paused') {
			rows.push({
				id: 'retention',
				glyph: 'action.disable',
				glyphTone: 'attention',
				title: this.format.text('overviewCleanupPaused'),
				detail: this.format.text('overviewCleanupDetail'),
				button: {
					label: this.format.text('overviewOpenRetention'),
					icon: 'action.continue',
					run: () => this.open('retention')
				}
			});
		}

		if (shown > 0 && rows.length === shown) { return; }
		this.attention.setState(
			{ kind: 'ready' },
			rows.length === 0 ? { title: this.format.text('overviewAllClearTitle') } : false
		);
		this.attention.setRows(rows);
	}

	/** "412 rows · 6 left out, 1 skipped · Uploaded 20 minutes ago". */
	private importDetail(item: {
		readonly totalRows: number;
		readonly invalidRows: number;
		readonly skippedRows: number;
		readonly createdAt: number;
	}): string {
		const issues = [
			...(item.invalidRows > 0
				? [this.format.text('overviewImportLeftOut', { count: this.format.count(item.invalidRows) })]
				: []),
			...(item.skippedRows > 0
				? [this.format.text('overviewImportSkipped', { count: this.format.count(item.skippedRows) })]
				: [])
		];
		const values = {
			rows: this.format.count(item.totalRows),
			when: this.format.relative(item.createdAt)
		};

		return issues.length === 0
			? this.format.text('overviewImportDetail', values)
			: this.format.text('overviewImportDetailIssues', { ...values, issues: issues.join(', ') });
	}

	/** One domain and one number of tries when the failures share them, else the latest recipient. */
	private mailDetail(
		items: readonly { readonly recipient: string; readonly attempts: number }[]
	): string {
		const domains = new Set(items.map((delivery) => delivery.recipient.split('@').pop()));
		const attempts = new Set(items.map((delivery) => delivery.attempts));
		const [domain] = domains;
		const [tries] = attempts;
		const parts = [
			...(items.length > 1 && domains.size === 1 && domain !== undefined
				? [this.format.text('overviewMailDomain', { domain })]
				: []),
			...(attempts.size === 1 && tries !== undefined && tries > 1
				? [this.format.text('overviewMailAttempts', { attempts: this.format.count(tries) })]
				: [])
		];

		return parts.length === 0
			? this.format.text('overviewMailDetail', { recipient: items[0]!.recipient })
			: parts.join(' · ');
	}

	/** The exams whose records nothing blocks from deletion any more, and the earliest day one became due. */
	private dueRecords(
		items: readonly {
			readonly examId: string;
			readonly blocker: string;
			readonly eligibleAt?: number;
			readonly retiredAt?: number;
			readonly completedAt?: number;
		}[]
	): { readonly exams: number; readonly since: number } | undefined {
		const due = items.filter(
			(record) =>
				record.blocker === '' &&
				record.eligibleAt !== undefined &&
				record.retiredAt === undefined &&
				record.completedAt === undefined
		);
		if (due.length === 0) { return undefined; }

		return {
			exams: new Set(due.map((record) => record.examId)).size,
			since: Math.min(...due.map((record) => record.eligibleAt!))
		};
	}

	private open(page: 'jobs' | 'mail' | 'retention'): void {
		this.navigation.selectAdministrationPage(page);
	}
}
