/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import {
	invitationPurposes,
	invitationStates
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IWorkbenchWindowService } from '../../../browser/workbenchServices.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { PageRowAction } from '../../../browser/authenticated/pages/pageSection.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import {
	AdminList,
	type AdminListItem,
	type AdminCell,
	type AdminListQuery
} from '../widgets/adminList.js';
import { InviteDialog } from './inviteDialog.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';

type Invitation = AdminListItem<'invitations'>;
type State = (typeof invitationStates)[number];
type Purpose = (typeof invitationPurposes)[number];

const STATE_TEXT: Readonly<Record<State, AdministrationText>> = {
	pending: 'invitationStatePending',
	accepted: 'invitationStateAccepted',
	revoked: 'invitationStateRevoked',
	expired: 'invitationStateExpired',
	superseded: 'invitationStateSuperseded'
};
const PURPOSE_TEXT: Readonly<Record<Purpose, AdministrationText>> = {
	student_class: 'invitationKindStudent',
	teacher_academic_unit: 'invitationKindTeacher',
	academic_unit_role: 'invitationKindUnitRole',
	institution_role: 'invitationKindInstitutionRole'
};
const ANY = 'any';
const DAY = 86_400_000;
/** How long a replacement invitation stays open, as a new invitation does by default. */
const REPLACE_DAYS = 14;
const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/u;

/** Who was invited to what, whether their email arrived, and resending or revoking it. */
export class InvitationsPage extends Disposable implements PageView {
	private readonly list: AdminList<'invitations'>;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly changes: AdminChanges;
	private query: AdminListQuery<'invitations'> = { state: 'pending' };
	/** Who sent each invitation, read once per inviter. */
	/** Who is signed in, so their own invitations read "You". */
	private readonly principalId: string | undefined;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IWorkbenchWindowService windowService: IWorkbenchWindowService
	) {
		super();
		const binding = windowService.binding;
		this.principalId = binding.kind === 'authenticated' ? binding.principalId : undefined;
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const importButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('usersImport'),
				icon: proctorIconFactory('action.upload')
			})
		);
		this._register(
			importButton.onDidRequest(() => navigation.selectAdministrationPage('imports'))
		);
		const invite = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('usersInvite'),
				icon: proctorIconFactory('action.invite')
			})
		);
		const openInvite = (): void => {
			this.dialog.value = instantiationService.createInstance(InviteDialog, 'students');
		};
		this._register(invite.onDidRequest(openInvite));

		const filters = this._register(new PageFilters(body));
		filters.addSearch(format.text('invitationsFind'), (text) =>
			this.setQuery({ email: text !== undefined && EMAIL.test(text) ? text : undefined })
		);
		const status = filters.addSelect<State | typeof ANY>(
			format.text('invitationsStatus'),
			'status.success',
			[
				...invitationStates.map((state) => ({
					value: state,
					label: format.text(STATE_TEXT[state])
				})),
				{ value: ANY, label: format.text('invitationsAny') }
			],
			ANY,
			(state) => this.setQuery({ state: state === ANY ? undefined : state }),
			// The page opens on pending invitations, shown as a filter that is set.
			{ initial: 'pending' }
		);
		filters.addSelect<Purpose | typeof ANY>(
			format.text('invitationsKind'),
			'action.filter',
			[
				{ value: ANY, label: format.text('invitationsAnyKind') },
				...invitationPurposes.map((purpose) => ({
					value: purpose,
					label: format.text(PURPOSE_TEXT[purpose])
				}))
			],
			ANY,
			(purpose) => this.setQuery({ purpose: purpose === ANY ? undefined : purpose })
		);

		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'invitations'>,
				body,
				'invitations',
				this.query,
				{
					label: format.text('invitationsTable'),
					filters,
					columns: [
						{
							label: format.text('invitationsColumnInvitee'),
							min: 220,
							cell: (invitation) => ({
								kind: 'text',
								primary: invitation.email,
								strong: true
							})
						},
						{
							label: format.text('invitationsColumnKind'),
							width: '230px',
							// The role invited to, or what a student or teacher invitation grants, then where.
							cell: (invitation) => ({
								kind: 'text',
								primary:
									invitation.roleName ??
									format.text(PURPOSE_TEXT[invitation.purpose]),
								secondary: invitation.scopeName ?? ''
							})
						},
						{
							label: format.text('invitationsColumnBy'),
							width: '140px',
							priority: 3,
							foldLabel: true,
							cell: (invitation) => {
								const you = invitation.inviterId === this.principalId;
								return {
									kind: 'text',
									primary: you
										? format.text('invitationsByYou')
										: (invitation.inviterName ??
											format.text('invitationsByFormer')),
									quiet: you
								};
							}
						},
						{
							label: format.text('invitationsColumnExpires'),
							width: '110px',
							align: 'end',
							priority: 2,
							sort: { key: 'expires', first: 'asc' },
							// A pending invitation that lapses within a week says so in amber.
							cell: (invitation) => {
								const left = Math.ceil((invitation.expiresAt - format.now()) / DAY);
								const bounced = invitation.delivery?.state === 'failed';
								const soon =
									invitation.state === 'pending' &&
									!bounced &&
									left > 0 &&
									left <= 7;
								return {
									kind: 'text',
									primary: format.shortDate(invitation.expiresAt),
									mono: true,
									...(soon
										? {
												secondary:
													left === 1
														? format.text('invitationsExpiresTomorrow')
														: format.text('invitationsExpiresIn', {
																count: format.count(left)
															}),
												secondaryTone: 'attention' as const
											}
										: {})
								};
							}
						},
						{
							label: format.text('invitationsColumnStatus'),
							width: '76px',
							cell: (invitation) => this.status(invitation)
						}
					],
					// The soonest to lapse first, as they need attention before the rest.
					sorting: {
						initial: { key: 'expires', dir: 'asc' },
						params: (sort) => ({ sort: 'expires', dir: sort.dir })
					},
					rowId: (invitation) => invitation.id,
					rowName: (invitation) => invitation.email,
					actions: (invitation) => this.actions(invitation),
					icon: 'admin.invitations',
					empty: {
						title: format.text('invitationsEmpty'),
						text: format.text('invitationsEmptyText'),
						action: {
							label: format.text('usersInvite'),
							icon: 'action.invite',
							run: openInvite
						},
						secondary: {
							label: format.text('invitationsShowAll'),
							icon: 'action.filter',
							run: () => {
								status.setValue(ANY);
								this.setQuery({ state: undefined });
							}
						}
					},
					filteredEmpty: format.text('invitationsNoMatch'),
					// Pending is where the page starts, so only another choice counts as filtering.
					filtered: (query) =>
						query.email !== undefined ||
						query.purpose !== undefined ||
						query.state !== 'pending'
				}
			)
		);
		this._register(
			this.list.onDidLoad((invitations) => {
				// An empty list offers Invite itself, so the heading doesn't repeat it.
				invite.element.hidden = invitations.length === 0;
			})
		);
	}

	private status(invitation: Invitation): AdminCell {
		const failed =
			invitation.state === 'pending' &&
			(invitation.delivery?.state === 'failed' ||
				invitation.delivery?.state === 'suppressed');
		if (failed)
			return { kind: 'status', text: this.format.text('invitationBounced'), tone: 'failure' };
		if (invitation.state === 'pending')
			return {
				kind: 'status',
				text: this.format.text(STATE_TEXT.pending),
				tone: 'neutral'
			};
		return {
			kind: 'status',
			text: this.format.text(STATE_TEXT[invitation.state]),
			tone: 'neutral'
		};
	}

	private actions(invitation: Invitation): readonly PageRowAction[] {
		if (invitation.state !== 'pending') return [];
		return [
			{
				label: this.format.text('invitationReplace'),
				icon: 'action.sendEmail',
				run: () => this.replace(invitation)
			},
			{
				label: this.format.text('invitationResend'),
				icon: 'action.send',
				run: () => void this.resend(invitation)
			},
			{
				label: this.format.text('invitationRevoke'),
				icon: 'action.end',
				destructive: true,
				run: () => this.revoke(invitation)
			}
		];
	}

	/**
	 * Sends the invitation to a different address: the old one is revoked, and a new one gives
	 * the same access, as when an email bounced.
	 */
	private replace(invitation: Invitation): void {
		const place: Record<Invitation['purpose'], AdministrationText> = {
			student_class: 'invitationReplaceBodyClass',
			teacher_academic_unit: 'invitationReplaceBodyUnit',
			academic_unit_role: 'invitationReplaceBodyRole',
			institution_role: 'invitationReplaceBodyRole'
		};
		const where: Record<Invitation['purpose'], AdministrationText> = {
			student_class: 'invitationReplaceClass',
			teacher_academic_unit: 'invitationReplaceUnit',
			academic_unit_role: 'invitationReplaceUnit',
			institution_role: 'invitationReplaceWhere'
		};
		const days = REPLACE_DAYS;
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('invitationReplaceTitle'),
			description: this.format.text(place[invitation.purpose], { email: invitation.email }),
			size: 'compact',
			confirmLabel: this.format.text('invitationReplaceConfirm'),
			confirmIcon: 'action.send',
			fields: [
				{
					kind: 'text',
					id: 'email',
					label: this.format.text('invitationReplaceEmail'),
					inputMode: 'email',
					required: true
				},
				{
					kind: 'details',
					id: 'facts',
					rows: [
						{
							label: this.format.text('invitationsColumnKind'),
							value:
								invitation.roleName ??
								this.format.text(PURPOSE_TEXT[invitation.purpose])
						},
						...(invitation.scopeName === undefined
							? []
							: [
									{
										label: this.format.text(where[invitation.purpose]),
										value: invitation.scopeName
									}
								]),
						{
							label: this.format.text('invitationReplaceExpires'),
							value: this.format.text('inviteExpiresIn', {
								days,
								date: this.format.date(this.format.now() + days * DAY)
							})
						}
					]
				}
			],
			submit: (values) => {
				const email = String(values.email);
				if (!EMAIL.test(email))
					return { field: 'email', error: this.format.text('invitationReplaceInvalid') };
				if (email.toLowerCase() === invitation.email.toLowerCase())
					return { field: 'email', error: this.format.text('invitationReplaceSame') };
				return {
					kind: 'replaceInvitation',
					id: invitation.id,
					expectedRevision: invitation.revision,
					purpose: invitation.purpose,
					email,
					...(invitation.roleId === undefined ? {} : { roleId: invitation.roleId }),
					...(invitation.academicUnitId === undefined
						? {}
						: { academicUnitId: invitation.academicUnitId }),
					...(invitation.classId === undefined ? {} : { classId: invitation.classId }),
					startAt: invitation.startAt,
					...(invitation.endAt === undefined ? {} : { endAt: invitation.endAt }),
					expiresInDays: days
				};
			},
			summary: (values) => [invitation.email, String(values.email ?? '')],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('invitationReplaced', { email: invitation.email })
				);
				void this.list.refresh();
			}
		});
	}

	private async resend(invitation: Invitation): Promise<void> {
		const result = await this.changes.send(
			{ kind: 'resendInvitation', id: invitation.id, expectedRevision: invitation.revision },
			[invitation.email]
		);
		if (this._store.isDisposed) return;
		if (result !== 'busy' && result.kind !== 'error')
			this.pane.toast(this.format.text('invitationResent', { email: invitation.email }));
		else if (result === 'busy' || result.reason !== 'cancelled')
			this.pane.toast(this.changes.describe(result), {
				retry: () => void this.resend(invitation)
			});
		void this.list.refresh();
	}

	private revoke(invitation: Invitation): void {
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('invitationRevokeTitle', { email: invitation.email }),
				message: this.format.text('invitationRevokeBody'),
				confirmLabel: this.format.text('invitationRevokeConfirm'),
				confirmIcon: 'action.end',
				destructive: true,
				run: () =>
					this.changes.send(
						{
							kind: 'revokeInvitation',
							id: invitation.id,
							expectedRevision: invitation.revision
						},
						[invitation.email]
					),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('invitationRevoked', { email: invitation.email })
					);
					void this.list.refresh();
				}
			},
			() => this.list.focusRow(invitation.id)
		);
	}

	private setQuery(change: Partial<AdminListQuery<'invitations'>>): void {
		const next: Record<string, unknown> = { ...this.query, ...change };
		for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
		this.query = next as AdminListQuery<'invitations'>;
		this.list.setQuery(this.query);
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}
}
