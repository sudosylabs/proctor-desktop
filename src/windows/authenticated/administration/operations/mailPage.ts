/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import {
	mailDeliveryStates,
	type AdministrationFailure,
	type AdministrationResponse,
	type AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import type { PageRead } from '../../pages/pageRead.js';
import { PageSection, type PageRowAction } from '../../pages/pageSection.js';
import { PageTable } from '../../pages/pageTable.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageStats } from '../../pages/pageStats.js';
import { PageTabs } from '../../pages/pageTabs.js';
import { PageFilters } from '../../pages/pageFilters.js';
import { rangeBounds } from '../../pages/pageFilters.js';
import type { PageDateRange } from '../../pages/pageRangePicker.js';
import type { PageFilterPill } from '../../pages/pageFilterPill.js';
import { DeliveryDialog } from './deliveryDialog.js';
import {
	AdminList,
	type AdminListItem,
	type AdminListQuery,
	type AdminTone
} from '../widgets/adminList.js';
import { AdminPersonFilter } from '../widgets/adminPersonFilter.js';
import { mailTemplates } from '../codes/codeMessages.js';
import { adminRead } from '../widgets/adminReads.js';

type Delivery = AdminListItem<'mailDeliveries'>;
type State = (typeof mailDeliveryStates)[number];
type Metrics = AdministrationValue<'mailMetrics'>;
type Queue = Metrics['queues'][number];
type Outcome = Metrics['deliveries'][number];
type Period = 'day' | 'week' | 'month' | 'any';
type Tab = 'deliveries' | 'health';

const STATE: Readonly<
	Record<State, { readonly text: AdministrationText; readonly tone: AdminTone }>
> = {
	queued: { text: 'mailQueued', tone: 'neutral' },
	sending: { text: 'mailSending', tone: 'neutral' },
	accepted: { text: 'mailAccepted', tone: 'neutral' },
	failed: { text: 'mailFailedState', tone: 'failure' },
	suppressed: { text: 'mailSuppressed', tone: 'attention' },
	canceled: { text: 'mailCanceledState', tone: 'neutral' }
};
const ANY = 'any';
/** The page opens on what may need you: email that failed in the last week. */
const INITIAL_STATE: State = 'failed';
const INITIAL_PERIOD: Period = 'week';

const DAY = 24 * 60 * 60 * 1000;

/** The deliveries since a day, a week or a month ago; any period reads them all. */
function mailSince(period: Period, now: number): AdminListQuery<'mailDeliveries'> {
	if (period === 'any') { return {}; }

	return { createdAfter: now - (period === 'day' ? 1 : period === 'week' ? 7 : 30) * DAY };
}

/**
 * Whether the institution's email is delivered. Deliveries lists each email with retry and
 * cancel; Health shows what this server has sent since it started and what waits now. A test
 * email goes to the person's own address.
 */
export class MailPage extends Disposable implements PageView {
	private readonly metrics: PageRead<Metrics, AdministrationFailure, AdministrationResponse>;
	private readonly banner: BannerControl;
	private readonly tabs: PageTabs<Tab>;
	private readonly filters: PageFilters;
	private readonly list: AdminList<'mailDeliveries'>;
	private readonly sent: PageSection;
	private readonly stats: PageStats;
	private readonly waiting: PageSection;
	private readonly waitingTable: PageTable<Queue>;
	private readonly outcomes: PageSection;
	private readonly outcomesTable: PageTable<Outcome>;
	private readonly stateFilter: PageFilterPill<State | typeof ANY>;
	private readonly periodFilter: PageFilterPill<string>;
	private query: AdminListQuery<'mailDeliveries'>;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());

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
		const test = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('mailSendTest'),
				icon: proctorIconFactory('admin.mail')
			})
		);
		this._register(test.onDidRequest(() => void this.sendTest(test)));
		this.tabs = this._register(
			new PageTabs<Tab>(
				body,
				format.text('mailTitleViews'),
				[
					{ id: 'deliveries', label: format.text('mailTabDeliveries') },
					{ id: 'health', label: format.text('mailTabHealth') }
				],
				'deliveries'
			)
		);
		this._register(this.tabs.onDidChange(() => this.showTab()));
		this.banner = this._register(new BannerControl(body));
		this.query = { state: [INITIAL_STATE], ...mailSince(INITIAL_PERIOD, format.now()) };
		const filters = this._register(instantiationService.createInstance(PageFilters, body));
		this.filters = filters;
		// Recipient is a person, never a typed address.
		this._register(
			instantiationService.createInstance(AdminPersonFilter, filters, {
				label: format.text('mailRecipientFilter'),
				anyone: format.text('mailAnyone'),
				icon: 'object.person',
				onChange: (person) => {
					const { recipientUserId: _recipient, ...rest } = this.query;
					this.query =
						person === undefined ? rest : { ...rest, recipientUserId: person.id };
					this.list.setQuery(this.query);
				}
			})
		);
		this.stateFilter = filters.addSelect<State | typeof ANY>(
			format.text('mailState'),
			'status.success',
			[
				{ value: ANY, label: format.text('mailAny') },
				...mailDeliveryStates.map((state) => ({
					value: state,
					label: format.text(STATE[state].text)
				}))
			],
			ANY,
			(state) => this.setState(state),
			{ initial: INITIAL_STATE }
		);
		// Every email the desktop has words for, by those words.
		const kinds = Object.keys(mailTemplates)
			.map((key) => ({ value: key, label: format.code('mailKind', key) }))
			.sort((a, b) => a.label.localeCompare(b.label));
		filters.addSelect<string>(
			format.text('mailKind'),
			'action.filter',
			[{ value: ANY, label: format.text('mailKindAny') }, ...kinds],
			ANY,
			(key) => {
				const { templateKey: _key, ...rest } = this.query;
				this.query = key === ANY ? rest : { ...rest, templateKey: [key] };
				this.list.setQuery(this.query);
			}
		);
		this.periodFilter = filters.addPeriod<Period>(
			format.text('mailCreated'),
			'object.calendar',
			[
				{ value: 'day', label: format.text('auditsPeriodDay') },
				{ value: 'week', label: format.text('auditsPeriodWeek') },
				{ value: 'month', label: format.text('auditsPeriodMonth') },
				{ value: 'any', label: format.text('auditsPeriodAny') }
			],
			'any',
			(period) => this.setPeriod(period),
			{ initial: INITIAL_PERIOD }
		);
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'mailDeliveries'>,
				body,
				'mailDeliveries',
				this.query,
				{
					label: format.text('mailDeliveries'),
					description: format.text('mailMaskedNote'),
					fixedPageSize: true,
					filters,
					filtered: (query) =>
						query.recipientUserId !== undefined ||
						query.templateKey !== undefined ||
						query.state?.length !== 1 ||
						query.state[0] !== INITIAL_STATE ||
						this.periodFilter.value !== INITIAL_PERIOD,
					columns: [
						{
							label: format.text('mailColumnTo'),
							min: 220,
							cell: (delivery) => ({
								kind: 'text',
								primary: delivery.recipient,
								strong: true,
								// An invitee has no account yet, so the email is an invitation.
								...(delivery.targetUserId === undefined
									? { secondary: format.text('mailAnInvitation') }
									: {})
							})
						},
						{
							label: format.text('mailColumnKind'),
							width: '250px',
							priority: 2,
							cell: (delivery) => ({
								kind: 'text',
								primary: delivery.template,
								code: true
							})
						},
						{
							label: format.text('mailStatus'),
							width: '100px',
							cell: (delivery) => ({
								kind: 'status',
								text: format.text(STATE[delivery.state].text),
								tone: STATE[delivery.state].tone
							})
						},
						{
							label: format.text('mailUpdated'),
							width: '120px',
							align: 'end',
							sort: { key: 'updated', first: 'desc' },
							cell: (delivery) => ({
								kind: 'text',
								primary: format.relativeStandalone(delivery.updatedAt),
								mono: true
							})
						}
					],
					open: (delivery) => this.openDelivery(delivery),
					rowId: (delivery) => delivery.id,
					rowName: (delivery) => delivery.recipient,
					sorting: {
						initial: { key: 'updated', dir: 'desc' },
						params: (sort) => ({ sort: 'updated' as const, dir: sort.dir })
					},
					dateJump: (endOfDay) => ({ createdBefore: endOfDay }),
					actions: (delivery) => this.actions(delivery),
					icon: 'admin.mail',
					empty: {
						title: format.text('mailEmpty'),
						text: format.text('mailEmptyText'),
						action: {
							label: format.text('mailClearFilters'),
							icon: 'action.close',
							run: () => this.clearFilters()
						}
					},
					filteredEmpty: format.text('mailNoMatch')
				}
			)
		);

		const section = (title: AdministrationText, description?: AdministrationText) => {
			const created = this._register(
				instantiationService.createInstance(PageSection, body, {
					title: format.text(title),
					...(description === undefined ? {} : { description: format.text(description) }),
					plain: true
				})
			);
			created.setState({ kind: 'loading' }, false);

			return created;
		};

		this.sent = section('mailSinceStarted');
		this.stats = this._register(new PageStats(this.sent.content));
		this.waiting = section('mailWaitingNow', 'mailWaitingNote');
		this.waitingTable = this._register(
			new PageTable<Queue>(this.waiting.content, {
				label: format.text('mailWaitingNow'),
				rowId: (queue) => queue.state,
				pageSize: 20,
				labels: this.tableLabels(),
				columns: [
					{
						label: format.text('mailStatus'),
						cell: (queue) => ({ kind: 'text', primary: format.text(STATE[queue.state].text) })
					},
					{
						label: format.text('mailHowMany'),
						width: '100px',
						align: 'end',
						cell: (queue) => ({
							kind: 'text',
							primary: format.count(queue.count),
							mono: true
						})
					},
					{
						label: format.text('mailOldest'),
						width: '110px',
						align: 'end',
						cell: (queue) => ({
							kind: 'text',
							primary: this.age(queue.oldestAgeMs),
							mono: true,
							...(queue.health === 'mail.healthy' || queue.health === ''
								? {}
								: { tone: 'attention' as const })
						})
					}
				]
			})
		);
		this.outcomes = section('mailSentSince', 'mailSentNote');
		this.outcomesTable = this._register(
			new PageTable<Outcome>(this.outcomes.content, {
				label: format.text('mailSentSince'),
				rowId: (outcome) => `${outcome.state}:${outcome.outcome}`,
				pageSize: 20,
				labels: this.tableLabels(),
				columns: [
					{
						label: format.text('mailOutcome'),
						cell: (outcome) => ({
							kind: 'text',
							primary: format.text(STATE[outcome.state].text),
							...(outcome.outcome === ''
								? {}
								: { secondary: outcome.outcome, secondaryMono: true }),
							...(outcome.state === 'failed' ? { tone: 'failure' as const } : {})
						})
					},
					{
						label: format.text('mailHowMany'),
						width: '100px',
						align: 'end',
						cell: (outcome) => ({
							kind: 'text',
							primary: format.count(outcome.count),
							mono: true
						})
					}
				]
			})
		);
		this.metrics = this._register(adminRead(serverData, { kind: 'mailMetrics' }));
		this._register(this.metrics.onDidChange(() => this.renderHealth()));
		this.renderHealth();
		this.showTab();
	}

	setVisible(visible: boolean): void {
		this.metrics.setActive(visible);
		this.list.setActive(visible && this.tabs.value === 'deliveries');
	}

	private showTab(): void {
		const health = this.tabs.value === 'health';
		this.filters.element.hidden = health;
		this.list.section.element.hidden = health;
		this.list.setActive(!health);
		for (const section of [this.sent, this.waiting, this.outcomes]) { section.hidden = !health; }
	}

	private setState(state: State | typeof ANY): void {
		const { state: _state, ...rest } = this.query;
		this.query = state === ANY ? rest : { ...rest, state: [state] };
		this.list.setQuery(this.query);
	}

	private setPeriod(period: Period | PageDateRange): void {
		const { createdAfter: _after, createdBefore: _before, ...rest } = this.query;
		const bounds = typeof period === 'string' ? undefined : rangeBounds(period);
		this.query =
			bounds === undefined
				? { ...rest, ...mailSince(period as Period, this.format.now()) }
				: { ...rest, createdAfter: bounds.after, createdBefore: bounds.before };
		this.list.setQuery(this.query);
	}

	/** Every status and every day, which the empty first view offers. */
	private clearFilters(): void {
		this.stateFilter.setValue(ANY);
		this.periodFilter.setValue('any');
		const { state: _state, createdAfter: _after, createdBefore: _before, ...rest } = this.query;
		this.query = rest;
		this.list.setQuery(this.query);
	}

	private tableLabels() {
		const format = this.format;

		return {
			previous: format.text('pagerPrevious'),
			next: format.text('pagerNext'),
			showing: (first: number, last: number, total: number) =>
				format.text('listShowing', {
					range: format.pagerLabels('').range(first, last, total, false)
				})
		};
	}

	/** How long the oldest email has waited, as "12 s", "38 min" or "3 h". */
	private age(ms: number): string {
		const seconds = Math.round(ms / 1000);
		if (seconds < 60) { return this.format.text('mailAgeSeconds', { count: this.format.count(seconds) }); }
		const minutes = Math.round(seconds / 60);
		if (minutes < 60) { return this.format.text('mailAgeMinutes', { count: this.format.count(minutes) }); }

		return this.format.text('mailAgeHours', { count: this.format.count(Math.round(minutes / 60)) });
	}

	/**
	 * What this server has sent since it started, by outcome, and what waits now. A banner
	 * appears on both tabs only when mail isn't healthy.
	 */
	private renderHealth(): void {
		const metrics = this.metrics.data;
		if (metrics === undefined) { return; }
		const health: Readonly<
			Record<
				Metrics['health'],
				| { readonly text: AdministrationText; readonly tone: 'warning' | 'failure' }
				| undefined
			>
		> = {
			'': undefined,
			'mail.healthy': undefined,
			'mail.disabled': { text: 'mailDisabled', tone: 'warning' },
			'mail.smtp_outage': { text: 'mailOutage', tone: 'failure' },
			'mail.queue_delayed': { text: 'mailDelayed', tone: 'warning' }
		};
		const current = health[metrics.health];

		if (current === undefined) { this.banner.hide(); }
		else {
			this.banner.show({
				tone: current.tone,
				icon: proctorIconFactory('status.attention', 18),
				text: this.format.text(current.text)
			});
		}

		const count = (state: State): number =>
			metrics.deliveries
				.filter((entry) => entry.state === state)
				.reduce((sum, entry) => sum + entry.count, 0);
		const failed = count('failed');
		this.sent.setState({ kind: 'ready' }, false);
		this.stats.set([
			{
				id: 'accepted',
				label: this.format.text('mailStatAccepted'),
				value: this.format.count(count('accepted'))
			},
			{
				id: 'failed',
				label: this.format.text('mailFailedState'),
				value: this.format.count(failed),
				note: this.format.text('mailStatNotSent'),
				...(failed > 0 ? { tone: 'failure' as const } : {})
			},
			{
				id: 'suppressed',
				label: this.format.text('mailSuppressed'),
				value: this.format.count(count('suppressed')),
				note: this.format.text('mailStatTurnedOff')
			}
		]);
		const waiting = metrics.queues.filter((queue) => queue.count > 0);
		this.waiting.setState({ kind: 'ready' }, waiting.length === 0 ? { text: this.format.text('mailWaitingNone') } : false);
		this.waitingTable.setItems(waiting);
		this.outcomes.setState({ kind: 'ready' }, metrics.deliveries.length === 0 ? { text: this.format.text('mailSentNone') } : false);
		this.outcomesTable.setItems([...metrics.deliveries].sort((a, b) => b.count - a.count));
	}

	private openDelivery(delivery: Delivery): void {
		this.dialog.value = this.instantiationService.createInstance(
			DeliveryDialog,
			delivery.id,
			(state) => STATE[state].text,
			() => void this.list.refresh()
		);
	}

	private actions(delivery: Delivery): readonly PageRowAction[] {
		const open: PageRowAction = {
			label: this.format.text('mailOpen'),
			icon: 'action.openExternal',
			run: () => this.openDelivery(delivery)
		};

		return [open, ...this.changeActions(delivery)];
	}

	private changeActions(delivery: Delivery): readonly PageRowAction[] {
		if (delivery.state === 'failed' || delivery.state === 'canceled') {
			return [
				{
					label: this.format.text('mailRetry'),
					icon: 'action.retry',
					run: () =>
						void this.change(
							{ kind: 'retryMailDelivery', id: delivery.id },
							delivery,
							'mailRetried'
						)
				}
			];
		}

		if (delivery.state === 'queued') {
			return [
				{
					label: this.format.text('mailCancel'),
					icon: 'action.end',
					destructive: true,
					run: () =>
						void this.change(
							{ kind: 'cancelMailDelivery', id: delivery.id },
							delivery,
							'mailCancelled'
						)
				}
			];
		}

		return [];
	}

	private async change(
		intent: { readonly kind: 'retryMailDelivery' | 'cancelMailDelivery'; readonly id: string },
		delivery: Delivery,
		success: AdministrationText
	): Promise<void> {
		const result = await this.changes.send(intent, [delivery.recipient]);
		if (this._store.isDisposed) { return; }

		if (result !== 'busy' && result.kind !== 'error') { this.pane.toast(this.format.text(success)); }
		else if (result === 'busy' || result.reason !== 'cancelled') { this.pane.toast(this.changes.describe(result)); }

		void this.list.refresh();
		void this.metrics.refresh();
	}

	/**
	 * A test email to the person's own address. A sign-in that isn't recent confirms it's them
	 * first, so the dialog then says where it goes and sends at once.
	 */
	private async sendTest(button: ButtonControl): Promise<void> {
		const label = this.format.text('mailSendTest');
		const state = { label, icon: proctorIconFactory('admin.mail') };
		button.setState({ ...state, busy: true });
		const ready = await this.changes.beforeRecent([label]);
		const profile = ready
			? await this.serverData.read('account', { kind: 'read', section: 'profile' })
			: undefined;
		if (this._store.isDisposed) { return; }
		button.setState(state);
		if (!ready) { return; }
		const email =
			profile?.kind === 'data' && profile.data.section === 'profile'
				? profile.data.profile.email
				: undefined;
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: label,
				message: this.format.institutionText('mailTestBodyNamed', 'mailTestBody'),
				details: [
					{
						label: this.format.text('mailTestGoesTo'),
						value: email ?? this.format.text('mailTestYourAddress')
					},
					{
						label: this.format.text('mailTestLimit'),
						value: this.format.text('mailTestLimitValue')
					}
				],
				confirmLabel: this.format.text('mailTestConfirm'),
				confirmIcon: 'admin.mail',
				destructive: false,
				run: () => this.changes.send({ kind: 'sendTestMail' }, [label]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('mailTestSent')
					);
					void this.list.refresh();
				}
			},
			() => button.focus()
		);
	}
}
