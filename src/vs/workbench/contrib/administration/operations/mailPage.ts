/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../../base/browser/ui/banner/bannerControl.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import {
	mailDeliveryStates,
	type AdministrationFailure,
	type AdministrationResponse,
	type AdministrationValue
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { PageRead } from '../../../browser/authenticated/pages/pageRead.js';
import {
	PageSection,
	type PageRowAction,
	type PageRowModel
} from '../../../browser/authenticated/pages/pageSection.js';
import { readSignIn } from '../../../browser/authenticated/pages/serverRead.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { strongSignInStep } from '../../../../platform/identity/common/signInStanding.js';
import type { SignInRequirement } from '../../../browser/authenticated/pages/signInCheck.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageStats } from '../../../browser/authenticated/pages/pageStats.js';
import { PageTabs } from '../../../browser/authenticated/pages/pageTabs.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { DeliveryDialog } from './deliveryDialog.js';
import {
	AdminList,
	type AdminListItem,
	type AdminListQuery,
	type AdminTone
} from '../widgets/adminList.js';
import { AdminPersonFilter } from '../widgets/adminPersonFilter.js';
import { mailTemplates } from '../codes/codeMessages.js';
import { AdminPhotos } from '../widgets/adminPhotos.js';
import { adminRead, readOnce } from '../widgets/adminReads.js';

type Delivery = AdminListItem<'mailDeliveries'>;
type State = (typeof mailDeliveryStates)[number];
type Metrics = AdministrationValue<'mailMetrics'>;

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

const DAY = 24 * 60 * 60 * 1000;

/** The deliveries since a day, a week or a month ago; any period reads them all. */
function mailSince(
	period: 'day' | 'week' | 'month' | 'any',
	now: number
): AdminListQuery<'mailDeliveries'> {
	if (period === 'any') return {};
	return { createdAfter: now - (period === 'day' ? 1 : period === 'week' ? 7 : 30) * DAY };
}

/**
 * Whether the institution's mail is delivered: its health, the deliveries with retry and
 * cancel, a test message to oneself, and the keys protecting stored mail and two-step secrets.
 * Keys need a sign-in with two-step verification; without one the section says so.
 */
export class MailPage extends Disposable implements PageView {
	private readonly metrics: PageRead<Metrics, AdministrationFailure, AdministrationResponse>;
	private readonly banner: BannerControl;
	private readonly health: PageSection;
	private readonly stats: PageStats;
	private readonly tabs: PageTabs<'deliveries' | 'keys'>;
	private readonly filters: PageFilters;
	private readonly list: AdminList<'mailDeliveries'>;
	private readonly photos: AdminPhotos;
	private query: AdminListQuery<'mailDeliveries'>;
	private readonly keys: PageSection;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private keysLoaded = false;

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
			new PageTabs(
				body,
				format.text('mailTitleViews'),
				[
					{ id: 'deliveries', label: format.text('mailTabDeliveries') },
					{ id: 'keys', label: format.text('mailTabKeys') }
				],
				'deliveries'
			)
		);
		this._register(this.tabs.onDidChange(() => this.showTab()));
		this.query = mailSince('week', format.now());
		const filters = this._register(new PageFilters(body));
		this.filters = filters;
		// Recipient is a person, never a typed address.
		this._register(
			instantiationService.createInstance(AdminPersonFilter, filters.addSlot(), {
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
		filters.addSelect<State | typeof ANY>(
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
			(state) => {
				const { state: _state, ...rest } = this.query;
				this.query = state === ANY ? rest : { ...rest, state: [state] };
				this.list.setQuery(this.query);
			}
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
		filters.addSelect<'day' | 'week' | 'month' | 'any'>(
			format.text('auditsPeriod'),
			'object.calendar',
			[
				{ value: 'week', label: format.text('auditsPeriodWeek') },
				{ value: 'day', label: format.text('auditsPeriodDay') },
				{ value: 'month', label: format.text('auditsPeriodMonth') },
				{ value: 'any', label: format.text('auditsPeriodAny') }
			],
			'any',
			(period) => {
				const { createdAfter: _after, ...rest } = this.query;
				this.query = { ...rest, ...mailSince(period, format.now()) };
				this.list.setQuery(this.query);
			},
			// The list opens on the last week, shown as a filter that is set.
			{ initial: 'week' }
		);
		this.banner = this._register(new BannerControl(body));
		this.health = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('mailHealth'),
				plain: true
			})
		);
		this.health.setState({ kind: 'ready' }, false);
		this.stats = this._register(new PageStats(this.health.content));
		this.photos = this._register(instantiationService.createInstance(AdminPhotos));
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'mailDeliveries'>,
				body,
				'mailDeliveries',
				this.query,
				{
					title: format.text('mailTabDeliveries'),
					label: format.text('mailDeliveries'),
					filters,
					columns: [
						{
							label: format.text('mailColumnTo'),
							min: 220,
							cell: (delivery) => {
								// The person's name and picture above the masked address; an invitee
								// has only the address.
								const photo =
									delivery.targetUserId === undefined
										? undefined
										: this.photos.get(delivery.targetUserId);
								return {
									kind: 'person',
									name: delivery.recipientName ?? delivery.recipient,
									detail:
										delivery.failureCode === undefined
											? delivery.recipientName === undefined
												? ''
												: delivery.recipient
											: format.code('problem', delivery.failureCode),
									...(delivery.failureCode === undefined
										? {}
										: { detailTone: 'fail' as const }),
									...(photo === undefined ? {} : { photo })
								};
							}
						},
						{
							label: format.text('mailColumnKind'),
							width: '200px',
							priority: 2,
							cell: (delivery) => ({
								kind: 'text',
								primary: format.code('mailKind', delivery.template)
							})
						},
						{
							label: format.text('mailStatus'),
							width: '90px',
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
								mono: true,
								quiet: true
							})
						}
					],
					open: (delivery) => this.openDelivery(delivery),
					rowId: (delivery) => delivery.id,
					rowName: (delivery) => delivery.recipientName ?? delivery.recipient,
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
							label: format.text('mailSendTest'),
							icon: 'admin.mail',
							run: () => void this.sendTest(test)
						}
					},
					filteredEmpty: format.text('mailNoMatch')
				}
			)
		);
		this._register(
			this.list.onDidLoad((deliveries) =>
				this.photos.load(
					deliveries.flatMap((delivery) =>
						delivery.targetUserId === undefined || delivery.recipientName === undefined
							? []
							: [delivery.targetUserId]
					)
				)
			)
		);
		this._register(this.photos.onDidChange(() => this.list.redraw()));
		this.keys = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: format.text('mailKeys'),
				description: format.text('mailKeysDescription')
			})
		);
		this.metrics = this._register(adminRead(serverData, { kind: 'mailMetrics' }));
		this._register(this.metrics.onDidChange(() => this.renderHealth()));
		this.renderHealth();
		this.showTab();
	}

	/** Deliveries show the figures, filters and list; Keys shows the encryption keys alone. */
	private showTab(): void {
		const keys = this.tabs.value === 'keys';
		this.health.element.hidden = keys || this.metrics.data === undefined;
		this.filters.element.hidden = keys;
		this.list.section.element.hidden = keys;
		this.keys.element.hidden = !keys;
		if (keys) this.banner.hide();
		else this.renderHealth();
	}

	setVisible(visible: boolean): void {
		this.metrics.setActive(visible);
		this.list.setActive(visible);
		if (visible && !this.keysLoaded) {
			this.keysLoaded = true;
			void this.loadKeys();
		}
	}

	/**
	 * The last day's email as four figures: sent, the share delivered, bounced and waiting. A
	 * banner appears only when mail isn't healthy.
	 */
	private renderHealth(): void {
		const metrics = this.metrics.data;
		const keys = this.tabs.value === 'keys';
		this.health.element.hidden = keys || metrics === undefined;
		if (metrics === undefined || keys) return;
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
		if (current === undefined) this.banner.hide();
		else
			this.banner.show({
				tone: current.tone,
				icon: proctorIconFactory('status.attention', 18),
				text: this.format.text(current.text)
			});
		const count = (...states: readonly State[]): number =>
			metrics.deliveries
				.filter((entry) => states.includes(entry.state))
				.reduce((sum, entry) => sum + entry.count, 0);
		const sent = count('accepted', 'failed', 'suppressed');
		const bounced = count('failed', 'suppressed');
		const waiting = count('queued', 'sending');
		const delivered = sent === 0 ? undefined : ((sent - bounced) / sent) * 100;
		this.stats.set([
			{ id: 'sent', label: this.format.text('mailStatSent'), value: this.format.count(sent) },
			{
				id: 'delivered',
				label: this.format.text('mailStatDelivered'),
				value:
					delivered === undefined
						? '—'
						: this.format.text('mailPercent', {
								value: new Intl.NumberFormat(undefined, {
									maximumFractionDigits: 1
								}).format(delivered)
							}),
				note: this.format.text('mailStatOfSent')
			},
			{
				id: 'bounced',
				label: this.format.text('mailStatBounced'),
				value: this.format.count(bounced),
				note: this.format.text('mailStatNotRetried'),
				...(bounced > 0 ? { tone: 'failure' as const } : {})
			},
			{
				id: 'waiting',
				label: this.format.text('mailStatWaiting'),
				value: this.format.count(waiting),
				note: this.format.text('mailStatQueued')
			}
		]);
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
		if (delivery.state === 'failed' || delivery.state === 'canceled')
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
		if (delivery.state === 'queued')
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
		return [];
	}

	private async change(
		intent: { readonly kind: 'retryMailDelivery' | 'cancelMailDelivery'; readonly id: string },
		delivery: Delivery,
		success: AdministrationText
	): Promise<void> {
		const result = await this.changes.send(intent, [delivery.recipient]);
		if (this._store.isDisposed) return;
		if (result !== 'busy' && result.kind !== 'error')
			this.pane.toast(this.format.text(success));
		else if (result === 'busy' || result.reason !== 'cancelled')
			this.pane.toast(this.changes.describe(result));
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
		if (this._store.isDisposed) return;
		button.setState(state);
		if (!ready) return;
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

	private async loadKeys(): Promise<void> {
		this.keys.setState({ kind: 'loading' }, false);
		const [mail, mfa] = await Promise.all([
			readOnce(this.serverData, { kind: 'mailKeys' }),
			readOnce(this.serverData, { kind: 'mfaKeys' })
		]);
		if (this._store.isDisposed) return;
		if (mail.kind === 'failure' && mfa.kind === 'failure') {
			if (mail.reason === 'strongRequired' || mail.reason === 'reauthenticationRequired') {
				await this.showKeysLocked(mail.reason === 'strongRequired' ? 'twoStep' : 'recent');
				return;
			}
			this.keys.setState(
				{ kind: 'failed', reason: mail.reason },
				false,
				mail.reason === 'noAccess' ? undefined : () => void this.loadKeys()
			);
			return;
		}
		const rows: PageRowModel[] = [];
		if (mail.kind === 'data')
			for (const key of mail.value.keys)
				rows.push(
					this.keyRow(
						key.keyId,
						key.references,
						key.keyId === mail.value.primaryKeyId,
						'mailKeyMail',
						'startMailRekey'
					)
				);
		if (mfa.kind === 'data')
			for (const key of mfa.value.keys)
				rows.push(
					this.keyRow(
						key.keyId,
						key.credentials,
						key.keyId === mfa.value.primaryKeyId,
						'mailKeyMfa',
						'startMfaRekey'
					)
				);
		this.keys.setState(
			{ kind: 'ready' },
			rows.length === 0
				? {
						title: this.format.text('mailKeysEmptyTitle'),
						text: this.format.text('mailKeysEmpty')
					}
				: false
		);
		this.keys.setRows(rows);
	}

	/**
	 * Keys this sign-in can't read: a lock, why, and Confirm it's you, which reads them again
	 * once it's done. A sign-in that can't reach two-step verification learns why instead.
	 */
	private async showKeysLocked(requirement: SignInRequirement): Promise<void> {
		const title = this.format.text('mailKeys');
		const label = this.format.text('confirmItsYouTitle');
		const standing = requirement === 'twoStep' ? await readSignIn(this.serverData) : undefined;
		if (this._store.isDisposed) return;
		const step = standing === undefined ? 'confirm' : strongSignInStep(standing);
		this.keys.setState({ kind: 'ready' }, false);
		this.keys.setRows([
			{
				id: 'keysLocked',
				glyph: 'status.locked',
				title: this.format.text('mailKeysLocked'),
				detail: this.format.text(
					requirement === 'recent'
						? 'mailKeysLockedRecent'
						: step === 'turnOn'
							? 'mailKeysLockedTurnOn'
							: step === 'unavailable'
								? 'mailKeysLockedUnavailable'
								: 'mailKeysLockedCode'
				),
				button: {
					label,
					icon: 'action.openExternal',
					run: () =>
						void this.changes.checkSignIn(requirement, [title]).then((confirmed) => {
							if (confirmed && !this._store.isDisposed) void this.loadKeys();
						})
				}
			}
		]);
	}

	private keyRow(
		keyId: string,
		uses: number,
		primary: boolean,
		title: AdministrationText,
		kind: 'startMailRekey' | 'startMfaRekey'
	): PageRowModel {
		const short = keyId.slice(0, 8);
		return {
			id: `${kind}:${keyId}`,
			glyph: 'object.key',
			title: this.format.text(title, { key: short }),
			detail: this.format.text('mailKeyUses', { count: this.format.count(uses) }),
			...(primary
				? {
						status: {
							text: this.format.text('mailKeyPrimary'),
							tone: 'neutral' as const
						}
					}
				: {}),
			actions: primary
				? []
				: [
						{
							label: this.format.text('mailKeyRetire'),
							icon: 'action.delete',
							destructive: true,
							run: () =>
								this.retire(kind, keyId, this.format.text(title, { key: short }))
						}
					]
		};
	}

	private retire(
		kind: 'startMailRekey' | 'startMfaRekey',
		retiringKeyId: string,
		name: string
	): void {
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('mailKeyRetireTitle'),
				message: this.format.text('mailKeyRetireBody'),
				confirmLabel: this.format.text('mailKeyRetireConfirm'),
				confirmIcon: 'action.delete',
				destructive: true,
				run: () => this.changes.send({ kind, retiringKeyId }, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('mailKeyRetiring')
					);
					void this.loadKeys();
				}
			},
			() => this.pane.focusPage()
		);
	}
}
