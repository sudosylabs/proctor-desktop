/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import './media/inviteDialog.css';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { SegmentedControl } from '../../../../base/browser/ui/segmented/segmentedControl.js';
import {
	SelectControl,
	type SelectChoice
} from '../../../../base/browser/ui/select/selectControl.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import type {
	AdministrationChangeIntent,
	AdministrationIntentOf
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { ProctorIconId } from '../../../../platform/theme/common/proctorIcons.js';
import { PageDialog } from '../../../browser/authenticated/pages/pageDialog.js';
import { PageFeedback } from '../../../browser/authenticated/pages/pageFeedback.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { parseEmails } from '../common/administrationPresentation.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { PageChips } from '../../../browser/authenticated/pages/pageChips.js';
import { pageField } from '../../../browser/authenticated/pages/pageForm.js';
import {
	readClassChoices,
	readOnce,
	readPages,
	readUnitTree,
	unitLabel
} from '../widgets/adminReads.js';

export type InviteKind = 'students' | 'teachers' | 'role';

const NONE = '';
const MAXIMUM_ADDRESSES = 200;
/** How long an invitation may stay open; the server allows 1 to 30 days. */
const EXPIRY_DAYS = [3, 7, 14, 30] as const;
const DEFAULT_EXPIRY_DAYS = 14;

/**
 * Invites up to 200 people at once: students to a class, teachers to an academic unit with
 * a role, or people to an institution-wide role. Each address becomes one invitation in one
 * batch; addresses the server refuses stay listed in the dialog.
 */
export class InviteDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly emails: PageChips;
	private readonly emailHint: HTMLElement;
	private readonly expiry: SelectControl<string>;
	private readonly unit: SelectControl<string>;
	private readonly unitField: HTMLElement;
	private readonly klass: SelectControl<string>;
	private readonly classField: HTMLElement;
	private readonly classHint: HTMLElement;
	private readonly role: SelectControl<string>;
	private readonly roleField: HTMLElement;
	private readonly feedback: PageFeedback;
	private readonly send: ButtonControl;
	private readonly cancel: ButtonControl;
	private readonly changes: AdminChanges;
	private kind: InviteKind = 'students';
	private institutionId: string | undefined;
	private working = false;

	constructor(
		/** Who the dialog starts inviting; the person can switch. */
		start: InviteKind,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.dialog = this._register(
			new PageDialog(pane, {
				title: format.text('inviteTitle'),
				description: format.text('inviteBody'),
				size: 'medium'
			})
		);
		const body = this.dialog.body;
		const kindField = pageField(body, format.text('inviteKind'));
		// Three short choices side by side, as the board draws them.
		const kinds = this._register(
			new SegmentedControl<InviteKind>(kindField.element, {
				label: format.text('inviteKind'),
				value: start,
				options: [
					{ value: 'students', label: format.text('inviteStudents') },
					{ value: 'teachers', label: format.text('inviteTeachers') },
					{ value: 'role', label: format.text('inviteRole') }
				]
			})
		);
		kinds.element.classList.add('prctr-admin-invite__kind');
		this._register(kinds.onDidChange((kind) => this.setKind(kind)));

		const emailField = pageField(
			body,
			format.text('inviteEmails'),
			format.text('inviteChipsHint')
		);
		this.emails = this._register(
			new PageChips(emailField.element, {
				label: format.text('inviteEmails'),
				removeLabel: (chip) => format.text('inviteRemove', { address: chip.label }),
				describedBy: emailField.hint.id,
				input: {
					placeholder: format.text('inviteAddAddress'),
					parse: (text) => {
						const parsed = parseEmails(text);
						return [
							...parsed.valid.map((email) => ({
								id: email.toLowerCase(),
								label: email
							})),
							...parsed.invalid.map((entry) => ({
								id: `invalid:${entry}`,
								label: entry,
								problem: format.text('inviteAddressIncomplete')
							}))
						];
					}
				}
			})
		);
		emailField.element.append(emailField.hint);
		this.emailHint = emailField.hint;
		this._register(this.emails.onDidChange(() => this.update()));

		const unitField = pageField(body, format.text('inviteUnit'));
		this.unitField = unitField.element;
		this.unit = this._register(this.select(unitField, format.text('inviteUnit')));
		this._register(this.unit.onDidChange(() => this.update()));

		const classField = pageField(body, format.text('inviteClass'));
		this.classField = classField.element;
		this.klass = this._register(
			this.select(classField, format.text('inviteClass'), 'object.class')
		);
		classField.element.append(classField.hint);
		this.classHint = classField.hint;
		this._register(this.klass.onDidChange(() => this.update()));

		const roleField = pageField(body, format.text('inviteRoleLabel'));
		this.roleField = roleField.element;
		this.role = this._register(this.select(roleField, format.text('inviteRoleLabel')));
		this._register(this.role.onDidChange(() => this.update()));

		const expiryField = pageField(body, format.text('inviteExpires'));
		const day = 24 * 60 * 60 * 1000;
		this.expiry = this._register(
			new SelectControl<string>(expiryField.element, {
				label: format.text('inviteExpires'),
				icon: proctorIconFactory('object.calendar', 16),
				choices: EXPIRY_DAYS.map((days) => ({
					value: String(days),
					label: format.text('inviteExpiresIn', {
						days,
						date: format.date(format.now() + days * day)
					})
				})),
				value: String(DEFAULT_EXPIRY_DAYS),
				caret: proctorIconFactory('action.expand', 14)
			})
		);

		this.feedback = this._register(new PageFeedback(body));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this.send = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'brand',
				label: format.text('inviteSendNone'),
				icon: proctorIconFactory('admin.mail'),
				disabled: true
			})
		);
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.send.onDidRequest(() => void this.submit()));
		this.setKind(start);
		this.dialog.show(this.emails.element);
		this.emails.focus();
		void this.loadChoices();
	}

	private select(
		field: ReturnType<typeof pageField>,
		label: string,
		icon?: ProctorIconId
	): SelectControl<string> {
		return new SelectControl<string>(field.element, {
			label,
			...(icon === undefined ? {} : { icon: proctorIconFactory(icon, 16) }),
			choices: [{ value: NONE, label: this.format.text('inviteLoading') }],
			value: NONE,
			caret: proctorIconFactory('action.expand', 14),
			disabled: true
		});
	}

	private setKind(kind: InviteKind): void {
		this.kind = kind;
		// Students join one class, chosen from them all; teachers join a unit.
		this.unitField.hidden = kind !== 'teachers';
		this.classField.hidden = kind !== 'students';
		this.roleField.hidden = kind === 'students';
		this.update();
	}

	private async loadChoices(): Promise<void> {
		const [units, classes, roles, institution] = await Promise.all([
			readUnitTree(this.serverData),
			readClassChoices(this.serverData),
			readPages(this.serverData, 'roles', {}),
			readOnce(this.serverData, {
				kind: 'institution'
			} as AdministrationIntentOf<'institution'>)
		]);
		if (this._store.isDisposed) return;
		if (institution.kind === 'data') this.institutionId = institution.value.id;
		this.fill(
			this.unit,
			units.kind === 'data'
				? units.value.map((unit) => ({ value: unit.id, label: unitLabel(unit) }))
				: undefined,
			units.kind === 'failure' ? units.reason : undefined
		);
		this.fill(
			this.role,
			roles.kind === 'data'
				? roles.value.items
						.filter((role) => role.archivedAt === undefined)
						.map((role) => ({ value: role.id, label: role.displayName }))
				: undefined,
			roles.kind === 'failure' ? roles.reason : undefined
		);
		const classChoices =
			classes.kind === 'data'
				? classes.value.map((klass) => ({
						value: klass.id,
						label:
							klass.period === undefined
								? klass.name
								: this.format.text('classChoice', {
										name: klass.name,
										period: klass.period
									})
					}))
				: undefined;
		this.fill(
			this.klass,
			classChoices,
			classes.kind === 'failure' ? classes.reason : undefined
		);
		this.classHint.textContent =
			classChoices !== undefined && classChoices.length === 0
				? this.format.text('inviteNoClasses')
				: '';
		this.classHint.hidden = this.classHint.textContent === '';
		this.update();
	}

	private fill(
		select: SelectControl<string>,
		choices: readonly SelectChoice<string>[] | undefined,
		failure: string | undefined
	): void {
		if (choices === undefined) {
			select.setChoices(
				[{ value: NONE, label: this.format.failure(failure ?? 'unavailable') }],
				NONE
			);
			select.setDisabled(true);
			return;
		}
		select.setChoices(
			[{ value: NONE, label: this.format.text('inviteChoose') }, ...choices],
			NONE
		);
		select.setDisabled(choices.length === 0);
	}

	/** The addresses entered and whether they and the chosen target can be sent. */
	private update(): { readonly addresses: readonly string[]; readonly ready: boolean } {
		const chips = this.emails.chips;
		const valid = chips.filter((chip) => chip.problem === undefined).map((chip) => chip.label);
		const invalid = chips.length - valid.length;
		const parsed = { valid };
		// An address that can't be used stays in the box to fix; the others are still sent.
		let error: string | undefined;
		if (valid.length > MAXIMUM_ADDRESSES)
			error = this.format.text('inviteEmailsTooMany', { count: valid.length });
		this.emailHint.textContent = error ?? this.format.text('inviteChipsHint');
		this.emailHint.dataset.error = String(error !== undefined);
		this.emails.setInvalid(error !== undefined);
		const addresses = this.format.counted('inviteFootnote', chips.length);
		const unusable = chips.filter((chip) => chip.problem !== undefined);
		this.dialog.setFootnote(
			chips.length === 0
				? undefined
				: invalid === 0
					? addresses
					: invalid === 1
						? this.format.text('inviteFootnoteFixOne', {
								address: unusable[0]!.label,
								count: this.format.count(valid.length)
							})
						: this.format.text('inviteFootnoteFixMany', {
								fix: this.format.count(invalid),
								count: this.format.count(valid.length)
							})
		);
		const target =
			this.kind === 'students'
				? this.klass.select.value
				: this.kind === 'teachers'
					? this.unit.select.value !== NONE && this.role.select.value !== NONE
						? this.role.select.value
						: NONE
					: this.institutionId === undefined
						? NONE
						: this.role.select.value;
		const ready =
			error === undefined && parsed.valid.length > 0 && target !== NONE && !this.working;
		const count = parsed.valid.length;
		this.send.setState({
			label:
				count === 0 || error !== undefined
					? this.format.text('inviteSendNone')
					: this.format.counted('inviteSend', count),
			icon: proctorIconFactory('admin.mail'),
			disabled: !ready,
			busy: this.working
		});
		return { addresses: parsed.valid, ready };
	}

	private intent(addresses: readonly string[]): AdministrationChangeIntent {
		const expiresInDays = Number(this.expiry.select.value);
		const items = addresses.map((email, index) => ({
			key: `invite-${index + 1}`,
			email,
			expiresInDays
		}));
		if (this.kind === 'students')
			return {
				kind: 'runInvitationBatch',
				operation: 'student_class.create',
				scopeType: 'class',
				scopeId: this.klass.select.value,
				items
			};
		const roleId = this.role.select.value;
		if (this.kind === 'teachers')
			return {
				kind: 'runInvitationBatch',
				operation: 'teacher_academic_unit.create',
				scopeType: 'academic_unit',
				scopeId: this.unit.select.value,
				items: items.map((item) => ({ ...item, roleId }))
			};
		return {
			kind: 'runInvitationBatch',
			operation: 'institution_role.create',
			scopeType: 'institution',
			scopeId: this.institutionId!,
			items: items.map((item) => ({ ...item, roleId }))
		};
	}

	private async submit(): Promise<void> {
		this.emails.commit();
		const { addresses, ready } = this.update();
		if (!ready) {
			if (addresses.length === 0) {
				this.emailHint.textContent = this.format.text('inviteEmailsRequired');
				this.emailHint.dataset.error = 'true';
				this.emails.setInvalid(true);
				this.emails.focus();
			}
			return;
		}
		this.working = true;
		this.dialog.setClosable(false);
		this.feedback.set();
		this.cancel.setState({
			label: this.format.text('cancel'),
			disabled: true
		});
		this.update();
		const target =
			this.kind === 'students'
				? this.klass.select.selectedOptions[0]?.textContent
				: this.role.select.selectedOptions[0]?.textContent;
		const result = await this.changes.send(this.intent(addresses), [
			this.send.element.textContent ?? '',
			target ?? ''
		]);
		if (this._store.isDisposed) return;
		this.working = false;
		this.dialog.setClosable(true);
		this.cancel.setState({
			label: this.format.text('cancel')
		});
		if (result === 'busy' || result.kind === 'error') {
			this.update();
			if (result === 'busy' || result.reason !== 'cancelled')
				this.feedback.set(this.changes.describe(result), 'error');
			return;
		}
		const failed =
			result.kind === 'batchResult'
				? result.result.items
						.filter((item) => item.status === 'failed')
						.map((item) => addresses[item.index] ?? '')
				: [];
		const sent = addresses.length - failed.length;
		const toFix = this.emails.chips.filter((chip) => chip.problem !== undefined);
		if (failed.length === 0) {
			this.pane.toast(this.format.counted('inviteSent', sent));
			// Addresses still to fix keep the dialog open with only them.
			if (toFix.length === 0) {
				this.dispose();
				return;
			}
			this.emails.set(toFix);
			this.update();
			return;
		}
		// Keep only the addresses that still need sending, and the ones still to fix.
		this.emails.set([
			...failed.map((email) => ({ id: email.toLowerCase(), label: email })),
			...toFix
		]);
		this.update();
		this.feedback.set(
			this.format.text('invitePartly', { sent, addresses: failed.join(', ') }),
			'error'
		);
	}

	private close(): void {
		if (this.working) return;
		this.dispose();
	}
}
