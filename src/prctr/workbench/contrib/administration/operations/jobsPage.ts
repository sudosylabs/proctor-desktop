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
} from '../../../../base/common/lifecycle.js';
import { jobStates } from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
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
	cancel_requested: { text: 'jobCancelRequested', tone: 'progress' },
	succeeded: { text: 'jobSucceeded', tone: 'neutral' },
	failed: { text: 'jobFailed', tone: 'failure' },
	canceled: { text: 'jobCanceled', tone: 'neutral' }
};
const ANY = 'any';
const NOT_DONE = 'notDone';
const DONE = 'done';
/** Work still to happen, or that failed and may need a retry. */
const NOT_DONE_STATES: readonly State[] = ['queued', 'running', 'cancel_requested', 'failed'];
const DONE_STATES: readonly State[] = ['succeeded', 'canceled'];

/** A short duration, as in "48 s", "4 min" or "2 h". */
export function duration(format: IAdministrationFormatService, ms: number): string {
	const seconds = Math.max(0, Math.round(ms / 1000));
	if (seconds < 60) return format.text('durationSeconds', { count: format.count(seconds) });
	const minutes = Math.round(seconds / 60);
	if (minutes < 120) return format.text('durationMinutes', { count: format.count(minutes) });
	return format.text('durationHours', { count: format.count(Math.round(minutes / 60)) });
}

/** Background work such as imports, previews and key rotation: following it, retrying, cancelling. */
export class JobsPage extends Disposable implements PageView {
	private readonly list: AdminList<'jobs'>;
	private query: JobsQuery = { status: [...NOT_DONE_STATES] };
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());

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
		const filters = this._register(new PageFilters(body));
		// Finished and routine runs are under Done, so the page opens on what may need you.
		filters.addSelect<State | typeof ANY | typeof NOT_DONE | typeof DONE>(
			format.text('jobsStatus'),
			'status.success',
			[
				{ value: NOT_DONE, label: format.text('jobsNotDone') },
				{ value: DONE, label: format.text('jobsDone') },
				{ value: ANY, label: format.text('jobsAny') },
				...jobStates.map((state) => ({
					value: state,
					label: format.text(JOB_STATE[state].text)
				}))
			],
			ANY,
			(state) => {
				const { status: _status, ...rest } = this.query;
				this.query =
					state === ANY
						? rest
						: state === NOT_DONE
							? { ...rest, status: [...NOT_DONE_STATES] }
							: state === DONE
								? { ...rest, status: [...DONE_STATES] }
								: { ...rest, status: [state] };
				this.list.setQuery(this.query);
			},
			// The page opens on what may need you, shown as a filter that is set.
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
		this.list = this._register(
			instantiationService.createInstance(AdminList<'jobs'>, body, 'jobs', this.query, {
				label: format.text('jobsTable'),
				description: format.text('jobsDoneNote'),
				fixedPageSize: true,
				filters,
				columns: [
					{
						label: format.text('jobsJob'),
						min: 220,
						cell: (job) => ({
							kind: 'text',
							primary: format.code('jobType', job.type),
							secondary:
								job.subject ??
								(job.createdById === undefined
									? format.text('jobsStartedByProctor')
									: job.createdByName === undefined
										? ''
										: format.text('jobsStartedBy', {
												name: job.createdByName
											})),
							strong: true
						})
					},
					{
						label: format.text('jobsStarted'),
						width: '120px',
						align: 'end',
						priority: 2,
						sort: { key: 'started', first: 'desc' },
						cell: (job) => ({
							kind: 'text',
							primary:
								job.startedAt === undefined
									? format.text('jobsNotStarted')
									: format.relativeStandalone(job.startedAt),
							mono: true,
							quiet: true
						})
					},
					{
						label: format.text('jobsAttemptsColumn'),
						width: '80px',
						align: 'end',
						priority: 3,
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
						width: '130px',
						cell: (job) => ({
							kind: 'status',
							text: format.text(JOB_STATE[job.status].text),
							tone: JOB_STATE[job.status].tone
						})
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
					initial: { key: 'started', dir: 'desc' },
					params: (sort) => ({ order: sort.dir })
				},
				rowName: (job) => format.code('jobType', job.type),
				icon: 'admin.jobs',
				empty: {
					title: format.text('jobsEmpty'),
					text: format.text('jobsEmptyText')
				},
				filteredEmpty: format.text('jobsNoMatch')
			})
		);
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private async retry(job: Job): Promise<void> {
		const result = await this.changes.send({ kind: 'retryJob', id: job.id }, [
			this.format.code('jobType', job.type)
		]);
		if (this._store.isDisposed) return;
		if (result !== 'busy' && result.kind !== 'error')
			this.pane.toast(this.format.text('jobRetried'));
		else if (result === 'busy' || result.reason !== 'cancelled')
			this.pane.toast(this.changes.describe(result), { retry: () => void this.retry(job) });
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
