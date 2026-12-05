/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Invitations page and the Invite people dialog. */
export const invitationsMessages = Object.freeze({
	invitationsByYou: defineMessage({
		id: 'administration.invitations.by.you',
		defaultMessage: 'You',
		description: 'Invited by: the signed-in person sent this invitation.'
	}),
	invitationsByFormer: defineMessage({
		id: 'administration.invitations.by.former',
		defaultMessage: 'A former user',
		description: 'Invited by: the sender’s account was removed.'
	}),
	inviteTitle: defineMessage({
		id: 'administration.invitations.invite.title',
		defaultMessage: 'Invite people',
		description: 'Title of the dialog that sends invitations.'
	}),
	inviteBody: defineMessage({
		id: 'administration.invitations.invite.body',
		defaultMessage: 'Each person gets an email with a link that works once.',
		description: 'Description of the invitation dialog.'
	}),
	inviteKind: defineMessage({
		id: 'administration.invitations.invite.kind',
		defaultMessage: 'Invite as',
		description: 'Label of the choice of what people are invited to.'
	}),
	inviteStudents: defineMessage({
		id: 'administration.invitations.invite.kind.students',
		defaultMessage: 'Students',
		description: 'Invite choice: students join a class.'
	}),
	inviteTeachers: defineMessage({
		id: 'administration.invitations.invite.kind.teachers',
		defaultMessage: 'Teachers',
		description: 'Invite choice: teachers join an academic unit.'
	}),
	inviteRole: defineMessage({
		id: 'administration.invitations.invite.kind.role',
		defaultMessage: 'With a role',
		description: 'Invite choice: people get an institution-wide role.'
	}),
	classChoice: defineMessage({
		id: 'administration.invitations.class.choice',
		defaultMessage: '{name} · {period}',
		description:
			'A class in a picker: its name, then its academic period, as Databases (CS204) · Autumn 2026.'
	}),
	inviteEmails: defineMessage({
		id: 'administration.invitations.invite.emails',
		defaultMessage: 'Email addresses',
		description: 'Label of the box of email addresses.'
	}),
	inviteEmailsHint: defineMessage({
		id: 'administration.invitations.invite.emails.hint',
		defaultMessage:
			'One per line or separated by commas, up to 200. To invite more, import a CSV file.',
		description: 'Hint under the box of email addresses.'
	}),
	inviteEmailsInvalid: defineMessage({
		id: 'administration.invitations.invite.emails.invalid',
		defaultMessage: 'These aren’t email addresses: {addresses}',
		description: 'Error naming the entries that are not email addresses.'
	}),
	inviteEmailsTooMany: defineMessage({
		id: 'administration.invitations.invite.emails.too.many',
		defaultMessage:
			'That’s {count} addresses. Invite up to 200 at a time, or import a CSV file.',
		description: 'Error when more than 200 addresses are given.'
	}),
	inviteEmailsRequired: defineMessage({
		id: 'administration.invitations.invite.emails.required',
		defaultMessage: 'Enter at least one email address.',
		description: 'Error when no address is given.'
	}),
	inviteUnit: defineMessage({
		id: 'administration.invitations.invite.unit',
		defaultMessage: 'Unit',
		description: 'Label of the academic unit choice.'
	}),
	inviteClass: defineMessage({
		id: 'administration.invitations.invite.class',
		defaultMessage: 'Class',
		description: 'Label of the class choice.'
	}),
	inviteRoleLabel: defineMessage({
		id: 'administration.invitations.invite.role.label',
		defaultMessage: 'Role',
		description: 'Label of the role choice.'
	}),
	inviteChoose: defineMessage({
		id: 'administration.invitations.invite.choose',
		defaultMessage: 'Choose…',
		description: 'Placeholder choice before one is made.'
	}),
	inviteNoClasses: defineMessage({
		id: 'administration.invitations.invite.no.classes',
		defaultMessage: 'This unit has no classes.',
		description: 'Shown when the chosen unit has no classes.'
	}),
	inviteLoading: defineMessage({
		id: 'administration.invitations.invite.loading',
		defaultMessage: 'Loading choices…',
		description: 'Shown while units, classes or roles load.'
	}),
	inviteMore: defineMessage({
		id: 'administration.invitations.invite.more',
		defaultMessage: 'Only the first 50 are listed.',
		description: 'Shown when there are more choices than listed.'
	}),
	inviteSendOne: defineMessage({
		id: 'administration.invitations.invite.send.one',
		defaultMessage: 'Send {count} invitation',
		description: 'Send button for one address.'
	}),
	inviteSend: defineMessage({
		id: 'administration.invitations.invite.send.many',
		defaultMessage: 'Send {count} invitations',
		description: 'Send button; count is how many addresses.'
	}),
	inviteSendNone: defineMessage({
		id: 'administration.invitations.invite.send.none',
		defaultMessage: 'Send invitations',
		description: 'Send button before any address is entered.'
	}),
	inviteSentOne: defineMessage({
		id: 'administration.invitations.invite.sent.one',
		defaultMessage: 'Invitation sent',
		description: 'Toast after one invitation is sent.'
	}),
	inviteSent: defineMessage({
		id: 'administration.invitations.invite.sent.many',
		defaultMessage: '{count} invitations sent',
		description: 'Toast after invitations are sent; count is how many.'
	}),
	inviteSentBody: defineMessage({
		id: 'administration.invitations.invite.sent.body',
		defaultMessage: 'They’re listed under Invitations until accepted.',
		description: 'Toast body after invitations are sent.'
	}),
	invitePartly: defineMessage({
		id: 'administration.invitations.invite.partly',
		defaultMessage: '{sent} sent. These couldn’t be sent: {addresses}',
		description: 'Shown in the dialog when some invitations could not be sent.'
	}),
	invitationsFind: defineMessage({
		id: 'administration.invitations.find',
		defaultMessage: 'Find by email',
		description:
			'Search field above the list of invitations; the server matches whole addresses.'
	}),
	invitationsStatus: defineMessage({
		id: 'administration.invitations.filter.status',
		defaultMessage: 'Status',
		description: 'Invitations filter by state.'
	}),
	invitationsKind: defineMessage({
		id: 'administration.invitations.filter.kind',
		defaultMessage: 'Invited as',
		description: 'Invitations filter by what people are invited to.'
	}),
	invitationsAny: defineMessage({
		id: 'administration.invitations.filter.any',
		defaultMessage: 'Any status',
		description: 'Status filter choice that shows every invitation.'
	}),
	invitationsAnyKind: defineMessage({
		id: 'administration.invitations.filter.any.kind',
		defaultMessage: 'Any',
		description: 'Kind filter choice that shows every invitation.'
	}),
	invitationStatePending: defineMessage({
		id: 'administration.invitations.state.pending',
		defaultMessage: 'Pending',
		description: 'Invitation not yet accepted.'
	}),
	invitationStateAccepted: defineMessage({
		id: 'administration.invitations.state.accepted',
		defaultMessage: 'Accepted',
		description: 'Invitation accepted.'
	}),
	invitationStateRevoked: defineMessage({
		id: 'administration.invitations.state.revoked',
		defaultMessage: 'Revoked',
		description: 'Invitation revoked.'
	}),
	invitationStateExpired: defineMessage({
		id: 'administration.invitations.state.expired',
		defaultMessage: 'Expired',
		description: 'Invitation expired.'
	}),
	invitationStateSuperseded: defineMessage({
		id: 'administration.invitations.state.superseded',
		defaultMessage: 'Replaced',
		description: 'Invitation replaced by a newer one.'
	}),
	invitationEmailFailed: defineMessage({
		id: 'administration.invitations.delivery.failed',
		defaultMessage: 'Email failed',
		description: "Under a pending invitation's expiry date when its email could not be delivered."
	}),
	invitationKindStudent: defineMessage({
		id: 'administration.invitations.kind.student',
		defaultMessage: 'Student',
		description: 'Invitation to join a class as a student.'
	}),
	invitationKindTeacher: defineMessage({
		id: 'administration.invitations.kind.teacher',
		defaultMessage: 'Teacher',
		description: 'Invitation to teach in an academic unit.'
	}),
	invitationKindUnitRole: defineMessage({
		id: 'administration.invitations.kind.unit.role',
		defaultMessage: 'Role in a unit',
		description: 'Invitation to a role in an academic unit.'
	}),
	invitationKindInstitutionRole: defineMessage({
		id: 'administration.invitations.kind.institution.role',
		defaultMessage: 'Role at the institution',
		description: 'Invitation to an institution-wide role.'
	}),
	invitationsTable: defineMessage({
		id: 'administration.invitations.table',
		defaultMessage: 'Invitations',
		description: 'Accessible name of the table of invitations.'
	}),
	invitationsColumnInvitee: defineMessage({
		id: 'administration.invitations.column.invitee',
		defaultMessage: 'Invitee',
		description: 'Invitations column with the email address.'
	}),
	invitationsColumnKind: defineMessage({
		id: 'administration.invitations.column.kind',
		defaultMessage: 'Invited as',
		description: 'Invitations column with what they are invited to.'
	}),
	invitationsColumnExpires: defineMessage({
		id: 'administration.invitations.column.expires',
		defaultMessage: 'Expires',
		description: 'Invitations column with the expiry date.'
	}),
	invitationsColumnStatus: defineMessage({
		id: 'administration.invitations.column.status',
		defaultMessage: 'Status',
		description: 'Invitations column with the state.'
	}),
	invitationsEmpty: defineMessage({
		id: 'administration.invitations.empty',
		defaultMessage: 'No pending invitations',
		description: 'Title when no invitation is waiting to be accepted.'
	}),
	invitationsEmptyText: defineMessage({
		id: 'administration.invitations.empty.text',
		defaultMessage:
			'Everyone you invited has answered. Invite more people, or show accepted and expired invitations.',
		description: 'Explains the empty list of pending invitations.'
	}),
	invitationsShowAll: defineMessage({
		id: 'administration.invitations.empty.showall',
		defaultMessage: 'Show all invitations',
		description: 'Second button on the empty pending list: shows invitations in every state.'
	}),
	invitationsExpiresIn: defineMessage({
		id: 'administration.invitations.expires.soon',
		defaultMessage: 'In {count} days',
		description: "Under a pending invitation's expiry date when it lapses within a week."
	}),
	invitationsExpiresTomorrow: defineMessage({
		id: 'administration.invitations.expires.tomorrow',
		defaultMessage: 'Tomorrow',
		description: "Under a pending invitation's expiry date when it lapses tomorrow."
	}),
	invitationsNoMatch: defineMessage({
		id: 'administration.invitations.empty.filtered',
		defaultMessage: 'No invitations match',
		description: 'Invitations list with no matches.'
	}),
	invitationReplace: defineMessage({
		id: 'administration.invitations.action.replace',
		defaultMessage: 'Send again to a new address',
		description: 'Row action that revokes an invitation and sends a new one to another address.'
	}),
	invitationReplaceTitle: defineMessage({
		id: 'administration.invitations.replace.title',
		defaultMessage: 'Send again to a new address',
		description: 'Title of the dialog that sends an invitation to another address.'
	}),
	invitationReplaceBodyClass: defineMessage({
		id: 'administration.invitations.replace.body.class',
		defaultMessage:
			'The invitation to {email} is revoked, and a new one goes to this address for the same class.',
		description: 'Body of the replace dialog for a student invitation to a class.'
	}),
	invitationReplaceBodyUnit: defineMessage({
		id: 'administration.invitations.replace.body.unit',
		defaultMessage:
			'The invitation to {email} is revoked, and a new one goes to this address for the same unit.',
		description: 'Body of the replace dialog for a teacher invitation to a unit.'
	}),
	invitationReplaceBodyRole: defineMessage({
		id: 'administration.invitations.replace.body.role',
		defaultMessage:
			'The invitation to {email} is revoked, and a new one goes to this address with the same role.',
		description: 'Body of the replace dialog for an invitation that grants a role.'
	}),
	invitationReplaceEmail: defineMessage({
		id: 'administration.invitations.replace.email',
		defaultMessage: 'New email',
		description: 'Field: the address the new invitation goes to.'
	}),
	invitationReplaceClass: defineMessage({
		id: 'administration.invitations.replace.class',
		defaultMessage: 'Class',
		description: 'Fact in the replace dialog: the class the invitation is to.'
	}),
	invitationReplaceUnit: defineMessage({
		id: 'administration.invitations.replace.unit',
		defaultMessage: 'Unit',
		description: 'Fact in the replace dialog: the unit the invitation is to.'
	}),
	invitationReplaceWhere: defineMessage({
		id: 'administration.invitations.replace.where',
		defaultMessage: 'Where',
		description: 'Fact in the replace dialog: where the invitation grants its role.'
	}),
	invitationReplaceExpires: defineMessage({
		id: 'administration.invitations.replace.expires',
		defaultMessage: 'Expires',
		description: 'Fact in the replace dialog: when the new invitation stops working.'
	}),
	invitationReplaceInvalid: defineMessage({
		id: 'administration.invitations.replace.invalid',
		defaultMessage: 'Enter an email address, such as name@example.com.',
		description: 'Error when the new address is not an email address.'
	}),
	invitationReplaceSame: defineMessage({
		id: 'administration.invitations.replace.same',
		defaultMessage:
			'This is the address it was sent to. Use Resend email to send it there again.',
		description: 'Error when the new address is the old one.'
	}),
	invitationReplaceConfirm: defineMessage({
		id: 'administration.invitations.replace.confirm',
		defaultMessage: 'Send invitation',
		description: 'Confirms sending the invitation to the new address.'
	}),
	invitationReplaced: defineMessage({
		id: 'administration.invitations.replaced',
		defaultMessage: 'The invitation to {email} is replaced',
		description: 'Toast after an invitation is sent to a new address.'
	}),
	invitationResend: defineMessage({
		id: 'administration.invitations.action.resend',
		defaultMessage: 'Resend email',
		description: 'Row action that sends the invitation email again.'
	}),
	invitationResent: defineMessage({
		id: 'administration.invitations.resent',
		defaultMessage: 'The invitation email was sent again to {email}',
		description: 'Toast after resending an invitation.'
	}),
	invitationRevoke: defineMessage({
		id: 'administration.invitations.action.revoke',
		defaultMessage: 'Revoke',
		description: 'Row action that revokes an invitation after confirming.'
	}),
	invitationRevokeTitle: defineMessage({
		id: 'administration.invitations.revoke.title',
		defaultMessage: 'Revoke the invitation to {email}?',
		description: 'Confirmation title before revoking an invitation.'
	}),
	invitationRevokeBody: defineMessage({
		id: 'administration.invitations.revoke.body',
		defaultMessage:
			'The link stops working at once. You can invite the same address again later.',
		description: 'Confirmation body before revoking an invitation.'
	}),
	invitationRevokeConfirm: defineMessage({
		id: 'administration.invitations.revoke.confirm',
		defaultMessage: 'Revoke invitation',
		description: 'Confirms revoking an invitation.'
	}),
	invitationRevoked: defineMessage({
		id: 'administration.invitations.revoked',
		defaultMessage: 'The invitation to {email} is revoked',
		description: 'Toast after revoking an invitation.'
	}),
	inviteRemove: defineMessage({
		id: 'administration.invitations.invite.remove',
		defaultMessage: 'Remove {address}',
		description: 'Accessible name of a chip’s × in a list of addresses or people.'
	}),
	inviteAddAddress: defineMessage({
		id: 'administration.invitations.invite.add.address',
		defaultMessage: 'Add an address',
		description: 'Placeholder of the field that takes email addresses.'
	}),
	inviteChipsHint: defineMessage({
		id: 'administration.invitations.invite.chips.hint',
		defaultMessage:
			'Press Enter, a comma or a space after each address, or paste a list. Up to 200; for more, import a file.',
		description: 'Hint under the email addresses.'
	}),
	inviteAddressIncomplete: defineMessage({
		id: 'administration.invitations.invite.address.incomplete',
		defaultMessage: 'This address is incomplete',
		description: 'Why an address chip is red.'
	}),
	inviteAddressesFix: defineMessage({
		id: 'administration.invitations.invite.addresses.fix',
		defaultMessage: 'Remove or correct the addresses in red first.',
		description: 'Error when some addresses aren’t valid.'
	}),
	inviteFootnoteOne: defineMessage({
		id: 'administration.invitations.invite.footnote.one',
		defaultMessage: '{count} address',
		description: 'Footnote: how many addresses the dialog sends to. One.'
	}),
	inviteFootnote: defineMessage({
		id: 'administration.invitations.invite.footnote',
		defaultMessage: '{count} addresses',
		description: 'Footnote: how many addresses the dialog sends to. Two or more.'
	}),
	inviteFootnoteFixOne: defineMessage({
		id: 'administration.invitations.invite.footnote.fixone',
		defaultMessage: '{address} needs fixing. It stays here; the other {count} are sent.',
		description:
			"Invite footer when one address can't be used: it stays to fix and the rest are sent."
	}),
	inviteFootnoteFixMany: defineMessage({
		id: 'administration.invitations.invite.footnote.fixmany',
		defaultMessage: '{fix} addresses need fixing. They stay here; the other {count} are sent.',
		description: "Invite footer when several addresses can't be used."
	}),
	inviteExpires: defineMessage({
		id: 'administration.invitations.invite.expires',
		defaultMessage: 'Link expires',
		description: 'Label of how long an invitation stays open.'
	}),
	inviteExpiresIn: defineMessage({
		id: 'administration.invitations.invite.expires.in',
		defaultMessage: 'In {days} days · {date}',
		description: 'One choice of how long an invitation stays open, as in "In 14 days · 22 Nov".'
	}),
	invitationsColumnBy: defineMessage({
		id: 'administration.invitations.column.by',
		defaultMessage: 'Invited by',
		description: 'Invitations column naming who sent the invitation.'
	})
});
