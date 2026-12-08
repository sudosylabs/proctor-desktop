/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import { jobStates } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageFilters } from '../../pages/pageFilters.js';
import type { PageFilterPill } from '../../pages/pageFilterPill.js';
import { AdminList, type AdminListItem, type AdminTone } from '../widgets/adminList.js';
import { jobTypes } from '../codes/codeMessages.js';

type Job = AdminListItem<'jobs'>;
type State = (typeof jobStates)[number];
type JobsQuery = { readonly status?: readonly State[]; readonly type?: readonly string[] };

export const JOB_STATE: Readonly<
	Record<State, { readonly text: AdministrationText; readonly tone: Exclude<AdminTone, 'ink'> }>
> = {
	queued: { text: 'jobQueued', tone: 'neutral' },
	running: { text: 'jobRunning', tone: 'progress' },
	cancel_requested: { text: 'jobCancelRequested', tone: 'attention' },
	succeeded: { text: 'jobSucceeded', tone: 'neutral' },
	failed: { text: 'jobFailed', tone: 'failure' },
	canceled: { text: 'jobCanceled', tone: 'neutral' }
};
const ANY = 'any';
const NOT_DONE = 'notDone';
/** Work still to happen, or that failed and may need a retry. */
const NOT_DONE_STATES: readonly State[] = ['queued', 'running', 'cancel_requested', 'failed'];

/** A short duration, as in "48 s", "4 min" or "2 h". */
export function duration(format: IAdministrationFormatService, ms: number): string {
	const seconds = Math.max(0, Math.round(ms / 1000));
	if (seconds < 60) { return format.text('durationSeconds', { count: format.count(seconds) }); }
	const minutes = Math.round(seconds / 60);
	if (minutes < 120) { return format.text('durationMinutes', { count: format.count(minutes) }); }

	return format.text('durationHours', { count: format.count(Math.round(minutes / 60)) });
}

/** Background work such as imports, previews and key rotation: following it, retrying, cancelling. */
export class JobsPage extends Disposable implements PageView {
	private readonly list: AdminList<'jobs'>;
	private query: JobsQuery = { status: [...NOT_DONE_STATES] };
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly status: PageFilterPill<State | typeof ANY | typeof NOT_DONE>;

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const filters = this._register(instantiationService.createInstance(PageFilters, body));
		// The page opens on what may need you: work still to happen, and what failed.
		this.status = filters.addSelect<State | typeof ANY | typeof NOT_DONE>(
			format.text('jobsStatus'),
			'status.success',
			[
				{ value: NOT_DONE, label: format.text('jobsNotDone') },
				{ value: ANY, label: format.text('jobsAny') },
				...jobStates.map((state) => ({
					value: state,
					label: format.text(JOB_STATE[state].text)
				}))
			],
			ANY,
			(state) => this.setStatus(state),
			{ initial: NOT_DONE }
		);
		// Every kind the desktop has words for, by those words.
		const kinds = Object.keys(jobTypes)
			.map((type) => ({ value: type, label: format.code('jobType', type) }))
			.sort((a, b) => a.label.localeCompare(b.label));
		filters.addSelect<string>(
			format.text('jobsKind'),
			'action.filter',
			[{ value: ANY, label: format.text('jobsKindAny') }, ...kinds],
			ANY,
			(type) => {
				const { type: _type, ...rest } = this.query;
				this.query = type === ANY ? rest : { ...rest, type: [type] };
				this.list.setQuery(this.query);
			}
		);
		// The server orders jobs by when they were created; Order and the column agree.
		const order = filters.addSelect<'desc' | 'asc'>(
			format.text('jobsOrder'),
			'action.sortDescending',
			[
				{ value: 'desc', label: format.text('jobsNewest') },
				{ value: 'asc', label: format.text('jobsOldest') }
			],
			'desc',
			(dir) => this.list.sortBy({ key: 'created', dir })
		);
		this.list = this._register(
			instantiationService.createInstance(AdminList<'jobs'>, body, 'jobs', this.query, {
				label: format.text('jobsTable'),
				description: format.text('jobsDoneNote'),
				fixedPageSize: true,
				filters,
				filtered: (query) =>
					query.type !== undefined ||
					query.status?.length !== NOT_DONE_STATES.length ||
					!NOT_DONE_STATES.every((state) => query.status?.includes(state)),
				columns: [
					{
						label: format.text('jobsJob'),
						min: 220,
						cell: (job) => ({
							kind: 'text',
							primary: format.code('jobType', job.type),
							secondary: job.type,
							secondaryMono: true,
							strong: true
						})
					},
					{
						label: format.text('jobsStartedByColumn'),
						width: '190px',
						priority: 3,
						cell: (job) =>
							job.createdById === undefined
								? { kind: 'text', primary: format.text('jobsProctor'), quiet: true }
								: { kind: 'text', primary: job.createdByName ?? '' }
					},
					{
						label: format.text('jobsCreated'),
						width: '120px',
						align: 'end',
						priority: 2,
						sort: { key: 'created', first: 'desc' },
						cell: (job) => ({
							kind: 'text',
							primary: format.momentStandalone(job.createdAt),
							mono: true
						})
					},
					{
						label: format.text('jobsAttemptsColumn'),
						width: '90px',
						align: 'end',
						priority: 4,
						cell: (job) => ({
							kind: 'text',
							primary: format.text('jobsAttemptsOf', {
								attempt: job.attempts,
								maximum: job.maximumAttempts
							}),
							mono: true
						})
					},
					{
						label: format.text('jobsStatusColumn'),
						width: '170px',
						cell: (job) => ({ kind: 'status', ...this.state(job) })
					},
					{
						label: '',
						width: '96px',
						align: 'end',
						cell: (job) =>
							job.status === 'failed' || job.status === 'canceled'
								? {
									kind: 'button',
									label: format.text('jobRetry'),
									icon: 'action.retry',
									run: () => void this.retry(job)
								}
								: job.status === 'queued' || job.status === 'running'
									? {
										kind: 'button',
										label: format.text('jobsCancelShort'),
										run: () => this.cancel(job)
									}
									: { kind: 'empty' }
					}
				],
				open: (job) => navigation.selectAdministrationPage('job', job.id),
				rowId: (job) => job.id,
				sorting: {
					initial: { key: 'created', dir: 'desc' },
					params: (sort) => ({ order: sort.dir })
				},
				rowName: (job) => format.code('jobType', job.type),
				icon: 'admin.jobs',
				empty: {
					title: format.text('jobsEmpty'),
					text: format.text('jobsEmptyText'),
					action: {
						label: format.text('jobsShowEvery'),
						icon: 'action.filter',
						run: () => {
							this.status.setValue(ANY);
							this.setStatus(ANY);
						}
					}
				},
				filteredEmpty: format.text('jobsNoMatch')
			})
		);
		this._register(
			this.list.onDidChangeSort((sort) => {
				if (sort.dir !== order.value) { order.setValue(sort.dir); }
			})
		);
	}

	private setStatus(state: State | typeof ANY | typeof NOT_DONE): void {
		const { status: _status, ...rest } = this.query;
		this.query =
			state === ANY
				? rest
				: state === NOT_DONE
					? { ...rest, status: [...NOT_DONE_STATES] }
					: { ...rest, status: [state] };
		this.list.setQuery(this.query);
	}

	/** A job's status, with how far a running one has got and when a waiting one tries again. */
	private state(job: Job): { readonly text: string; readonly tone: Exclude<AdminTone, 'ink'> } {
		const { text, tone } = JOB_STATE[job.status];

		if (job.status === 'running' && job.progress !== undefined && job.progress.total > 0) {
			return {
				text: this.format.text('jobRunningProgress', {
					current: this.format.count(job.progress.current),
					total: this.format.count(job.progress.total)
				}),
				tone
			};
		}

		if (job.status === 'queued' && job.attempts > 0 && job.availableAt > this.format.now()) {
			return {
				text: this.format.text('jobQueuedRetry', { time: this.format.time(job.availableAt) }),
				tone
			};
		}

		return { text: this.format.text(text), tone };
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private async retry(job: Job): Promise<void> {
		const result = await this.changes.send({ kind: 'retryJob', id: job.id }, [
			this.format.code('jobType', job.type)
		]);
		if (this._store.isDisposed) { return; }

		if (result !== 'busy' && result.kind !== 'error') { this.pane.toast(this.format.text('jobRetried')); }
		else if (result === 'busy' || result.reason !== 'cancelled') { this.pane.toast(this.changes.describe(result), { retry: () => void this.retry(job) }); }

		void this.list.refresh();
	}

	private cancel(job: Job): void {
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('jobCancelTitle'),
				message: this.format.text('jobCancelBody'),
				confirmLabel: this.format.text('jobCancelConfirm'),
				confirmIcon: 'action.end',
				destructive: true,
				run: () =>
					this.changes.send({ kind: 'cancelJob', id: job.id }, [
						this.format.code('jobType', job.type)
					]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('jobCancelled')
					);
					void this.list.refresh();
				}
			},
			() => this.list.focusRow(job.id)
		);
	}
}
