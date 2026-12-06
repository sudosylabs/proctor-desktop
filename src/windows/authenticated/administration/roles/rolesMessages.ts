/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Roles and Access policy pages. */
export const rolesMessages = Object.freeze({
	rolesOther: defineMessage({
		id: 'administration.roles.other',
		defaultMessage: 'Other',
		description: 'Heading of permissions a role holds that the server no longer lists.'
	}),
	rolesNew: defineMessage({
		id: 'administration.access.new',
		defaultMessage: 'New role',
		description: 'Creates a custom role.'
	}),
	rolesList: defineMessage({
		id: 'administration.access.list',
		defaultMessage: 'Roles',
		description: 'Heading of the list of roles.'
	}),
	rolesNone: defineMessage({
		id: 'administration.access.none',
		defaultMessage: 'No roles.',
		description: 'Shown when there are no roles.'
	}),
	rolesChoose: defineMessage({
		id: 'administration.access.choose',
		defaultMessage: 'Choose a role to see what it allows.',
		description: 'Shown before a role is chosen.'
	}),
	rolesKind: defineMessage({
		id: 'administration.access.kind',
		defaultMessage: 'Type',
		description: 'Role detail.'
	}),
	rolesGrantedIn: defineMessage({
		id: 'administration.access.granted.in',
		defaultMessage: 'Can be granted at',
		description: 'Label of where a role may be granted.'
	}),
	rolesGrantedAnywhere: defineMessage({
		id: 'administration.access.granted.anywhere',
		defaultMessage: 'The institution, an academic unit or a class',
		description: 'A role that may be granted at any level.'
	}),
	rolesGrantedInstitution: defineMessage({
		id: 'administration.access.granted.institution',
		defaultMessage: 'The institution',
		description: 'A role that may be granted only for the whole institution.'
	}),
	rolesScopeInstitution: defineMessage({
		id: 'administration.access.scope.institution',
		defaultMessage: 'The institution',
		description: 'One place a role may be granted, in a list of choices.'
	}),
	rolesScopeUnit: defineMessage({
		id: 'administration.access.scope.unit',
		defaultMessage: 'A unit',
		description: 'One place a role may be granted, in a list of choices.'
	}),
	rolesScopeClass: defineMessage({
		id: 'administration.access.scope.class',
		defaultMessage: 'A class',
		description: 'One place a role may be granted, in a list of choices.'
	}),
	rolesGivenTo: defineMessage({
		id: 'administration.access.given.to',
		defaultMessage: 'Held by',
		description: 'Label of who holds a role now.'
	}),
	rolesGivenToPeople: defineMessage({
		id: 'administration.access.given.to.people',
		defaultMessage: '{people} · {grants} in {places}',
		description: 'Under Held by: how many people hold a role, how many grants and where, as in "23 people · 31 grants in 6 places".'
	}),
	rolesHeldAtInstitution: defineMessage({
		id: 'administration.roles.held.institution',
		defaultMessage: '{people} · {grants} at the institution',
		description: 'Under Held by, for a role granted only at the institution, as in "3 people · 3 grants at the institution".'
	}),
	rolesGrantsOne: defineMessage({
		id: 'administration.roles.grants.one',
		defaultMessage: '{count} grant',
		description: 'How many times a role is granted, for one.'
	}),
	rolesGrants: defineMessage({
		id: 'administration.roles.grants',
		defaultMessage: '{count} grants',
		description: 'How many times a role is granted, as in "31 grants".'
	}),
	rolesNeverChanged: defineMessage({
		id: 'administration.roles.never.changed',
		defaultMessage: 'Never: Proctor keeps it',
		description: 'Last changed, for a built-in role, which only Proctor changes.'
	}),
	rolesMachineName: defineMessage({
		id: 'administration.roles.machine.name',
		defaultMessage: 'Name',
		description: 'Role detail: its machine name, as in "teaching_assistant".'
	}),
	rolesNameColumn: defineMessage({
		id: 'administration.roles.column.name',
		defaultMessage: 'Name',
		description: 'Column of a permission’s machine name, as in "exam.view".'
	}),
	rolesAreaColumn: defineMessage({
		id: 'administration.roles.column.area',
		defaultMessage: 'Area',
		description: 'Column of permission areas, for a role that allows everything.'
	}),
	rolesAreaCountColumn: defineMessage({
		id: 'administration.roles.column.area.count',
		defaultMessage: 'Permissions',
		description: 'Column of how many permissions in an area a role allows.'
	}),
	rolesAllInArea: defineMessage({
		id: 'administration.roles.area.all',
		defaultMessage: 'All {count}',
		description: 'A role allows every permission in an area, as in "All 8".'
	}),
	rolesSomeInArea: defineMessage({
		id: 'administration.roles.area.some',
		defaultMessage: '{count} of {total}',
		description: 'A role allows some of an area’s permissions, as in "3 of 8".'
	}),
	rolesAllowsEverything: defineMessage({
		id: 'administration.roles.allows.everything',
		defaultMessage:
			'Every permission Proctor has, including the administrator path that overrides exam managers. It can’t be edited or deleted; duplicate it to start a narrower role.',
		description: 'Under What it allows, for a built-in role that holds every permission.'
	}),
	rolesNothingElse: defineMessage({
		id: 'administration.roles.nothing.else',
		defaultMessage: 'Nothing in the other areas',
		description: 'After the areas a role allows something in.'
	}),
	rolesNothingElseText: defineMessage({
		id: 'administration.roles.nothing.else.text',
		defaultMessage: 'It grants nothing in {areas}.',
		description: 'The areas a role allows nothing in, as in "It grants nothing in Records, People and Access."'
	}),
	rolesGivenToNobody: defineMessage({
		id: 'administration.access.given.to.nobody',
		defaultMessage: 'Nobody yet',
		description: 'No one you can see holds the role now.'
	}),
	rolesPeopleOne: defineMessage({
		id: 'administration.access.people.one',
		defaultMessage: '{count} person',
		description: 'How many people hold a role, for one.'
	}),
	rolesPeople: defineMessage({
		id: 'administration.access.people',
		defaultMessage: '{count} people',
		description: 'How many people hold a role.'
	}),
	rolesPlacesOne: defineMessage({
		id: 'administration.access.places.one',
		defaultMessage: '{count} place',
		description:
			'In how many places (the institution, a unit or a class) a role is given, for one.'
	}),
	rolesPlaces: defineMessage({
		id: 'administration.access.places',
		defaultMessage: '{count} places',
		description: 'In how many places (the institution, units or classes) a role is given.'
	}),
	rolesAtLeast: defineMessage({
		id: 'administration.access.at.least',
		defaultMessage: '{count}+',
		description: 'A count the server stopped at, as in "10,000+".'
	}),
	rolesBuiltIn: defineMessage({
		id: 'administration.access.built.in',
		defaultMessage: 'Built-in role',
		description: 'A role that comes with Proctor and cannot be changed.'
	}),
	rolesPermissions: defineMessage({
		id: 'administration.access.permissions',
		defaultMessage: 'What it allows',
		description: 'Section with what a role allows.'
	}),
	rolesNoPermissions: defineMessage({
		id: 'administration.access.permissions.none',
		defaultMessage: 'This role allows nothing yet.',
		description: 'A role with no permissions.'
	}),
	rolesEdit: defineMessage({
		id: 'administration.access.edit',
		defaultMessage: 'Edit',
		description: 'Edits a custom role.'
	}),
	rolesDelete: defineMessage({
		id: 'administration.access.delete',
		defaultMessage: 'Delete…',
		description: 'Deletes a custom role after confirming.'
	}),
	rolesKindBuiltIn: defineMessage({
		id: 'administration.access.kind.built.in',
		defaultMessage: 'Built in',
		description: 'Role type: it comes with Proctor.'
	}),
	rolesKindCustom: defineMessage({
		id: 'administration.access.kind.custom',
		defaultMessage: 'Custom',
		description: 'Role type: the institution made it.'
	}),
	rolesLastChanged: defineMessage({
		id: 'administration.access.last.changed',
		defaultMessage: 'Last changed',
		description: 'Role detail of a custom role: when it last changed, and by whom.'
	}),
	rolesLastChangedBy: defineMessage({
		id: 'administration.access.last.changed.by',
		defaultMessage: '{when} by {name}',
		description: 'When and by whom a role last changed, as in "3 Oct by Priya Raman".'
	}),
	rolesFormerUser: defineMessage({
		id: 'administration.access.former.user',
		defaultMessage: 'a former user',
		description:
			'Who changed a role, when their account was removed or has no name you may see.'
	}),
	rolesDuplicate: defineMessage({
		id: 'administration.access.duplicate',
		defaultMessage: 'Duplicate',
		description: 'Starts a new custom role from the permissions of the chosen one.'
	}),
	rolesDuplicateName: defineMessage({
		id: 'administration.access.duplicate.name',
		defaultMessage: '{name} copy',
		description: 'The suggested name of a role duplicated from another.'
	}),
	rolesSeeWho: defineMessage({
		id: 'administration.access.see.who',
		defaultMessage: 'See who has it',
		description: 'Opens Users narrowed to the people who hold the chosen role.'
	}),
	rolesDeleteTitle: defineMessage({
		id: 'administration.access.delete.title',
		defaultMessage: 'Delete {name}?',
		description: 'Confirmation title before deleting a role.'
	}),
	rolesDeleteBody: defineMessage({
		id: 'administration.access.delete.body',
		defaultMessage: 'People who hold it lose what it allows. Built-in roles are not affected.',
		description: 'Confirmation body before deleting a role.'
	}),
	rolesDeleteConfirm: defineMessage({
		id: 'administration.access.delete.confirm',
		defaultMessage: 'Delete role',
		description: 'Confirms deleting a role.'
	}),
	rolesDeleted: defineMessage({
		id: 'administration.access.deleted',
		defaultMessage: '{name} is deleted',
		description: 'Toast after deleting a role.'
	}),
	rolesNewBody: defineMessage({
		id: 'administration.access.new.body',
		defaultMessage:
			'A custom role is a set of permissions you grant to people in a place. Built-in roles stay as they are.',
		description: 'Description of the dialog that creates or edits a role.'
	}),
	rolesCreate: defineMessage({
		id: 'administration.access.create',
		defaultMessage: 'Create role',
		description: 'Confirms creating a role.'
	}),
	rolesPermissionCountOne: defineMessage({
		id: 'administration.access.permission.count.one',
		defaultMessage: '{count} permission',
		description: 'How many permissions are chosen for a role, for one.'
	}),
	rolesPermissionCount: defineMessage({
		id: 'administration.access.permission.count',
		defaultMessage: '{count} permissions',
		description: 'How many permissions are chosen for a role.'
	}),
	rolesFootnote: defineMessage({
		id: 'administration.access.footnote',
		defaultMessage: '{count} · Can be granted in {where}',
		description:
			'Beside a role dialog’s buttons: how many permissions are chosen, then where the role can be granted. {where} is lowercase, such as “a unit or a class”.'
	}),
	rolesNewTitle: defineMessage({
		id: 'administration.access.new.title',
		defaultMessage: 'New role',
		description: 'Title of the dialog that creates a role.'
	}),
	rolesEditTitle: defineMessage({
		id: 'administration.access.edit.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits a role.'
	}),
	rolesPermissionsField: defineMessage({
		id: 'administration.access.permissions.field',
		defaultMessage: 'Permissions',
		description: 'Field: the permissions a role allows.'
	}),
	rolesSaved: defineMessage({
		id: 'administration.access.saved',
		defaultMessage: '{name} is saved',
		description: 'Toast after a role is saved.'
	}),
	rolesBuiltInNote: defineMessage({
		id: 'administration.access.built.in.note',
		defaultMessage:
			'Built-in roles can’t be changed. Make a custom role to adjust what people can do.',
		description: 'Shown for a built-in role.'
	}),
	policyApply: defineMessage({
		id: 'administration.access.apply',
		defaultMessage: 'Apply changes',
		description: 'Applies the access policy after checking it.'
	}),
	policyDiscard: defineMessage({
		id: 'administration.access.discard',
		defaultMessage: 'Discard',
		description: 'Puts the access policy back as it was.'
	}),
	policySignIn: defineMessage({
		id: 'administration.access.sign.in',
		defaultMessage: 'Signing in',
		description: 'Section with how people sign in.'
	}),
	policyLocalLogin: defineMessage({
		id: 'administration.access.local.login',
		defaultMessage: 'Proctor password',
		description: 'Setting: people may sign in with a password.'
	}),
	policyLocalLoginDescription: defineMessage({
		id: 'administration.access.local.login.description',
		defaultMessage: 'People may sign in with a password Proctor keeps.',
		description: 'Description of the password setting.'
	}),
	policyRegistration: defineMessage({
		id: 'administration.access.registration',
		defaultMessage: 'Anyone may register',
		description: 'Setting: anyone may create an account.'
	}),
	policyRegistrationDescription: defineMessage({
		id: 'administration.access.registration.description',
		defaultMessage: 'Anyone may create their own account. They have no affiliation until one is added.',
		description: 'Description of the open registration setting.'
	}),
	policyInvitations: defineMessage({
		id: 'administration.access.invitations',
		defaultMessage: 'Invitations',
		description: 'Setting: invitations let people join.'
	}),
	policyInvitationsDescription: defineMessage({
		id: 'administration.access.invitations.description',
		defaultMessage: 'Pending invitations can be accepted to let people in.',
		description: 'Description of the invitation setting.'
	}),
	policyInvitationPassword: defineMessage({
		id: 'administration.access.invitation.password',
		defaultMessage: 'Invited people may set a password',
		description: 'Setting: invited people may set a password.'
	}),
	policyInvitationPasswordDescription: defineMessage({
		id: 'administration.access.invitation.password.description',
		defaultMessage: 'Someone accepting an invitation may set a Proctor password instead of using external sign-in.',
		description: 'Description of the setting.'
	}),
	policyDesktop: defineMessage({
		id: 'administration.access.desktop',
		defaultMessage: 'Proctor Desktop sign-in',
		description: 'Setting: people may sign in to Proctor Desktop.'
	}),
	policyDesktopDescription: defineMessage({
		id: 'administration.access.desktop.description',
		defaultMessage:
			'Proctor Desktop may sign in through the browser. Exams on Desktop need it.',
		description: 'Description of the Desktop sign-in setting.'
	}),
	policyJoining: defineMessage({
		id: 'administration.policy.joining',
		defaultMessage: 'Joining',
		description: 'Section of how people join: invitations and registration.'
	}),
	policyLinkedOnly: defineMessage({
		id: 'administration.access.linked.only',
		defaultMessage: 'Linked accounts only',
		description: 'Provider admission: only accounts already linked.'
	}),
	policyInvitationRequired: defineMessage({
		id: 'administration.access.invitation.required',
		defaultMessage: 'By invitation',
		description: 'Provider admission: new people need an invitation.'
	}),
	policyAutoProvision: defineMessage({
		id: 'administration.access.auto.provision',
		defaultMessage: 'Anyone it proves, with a new account',
		description: 'Provider admission: anyone the provider signs in gets an account.'
	}),
	policyPreviewing: defineMessage({
		id: 'administration.access.previewing',
		defaultMessage: 'Nothing has changed yet. Applying checks the change with the server first.',
		description: 'Banner while the policy has unapplied changes.'
	}),
	policyBlocked: defineMessage({
		id: 'administration.access.blocked',
		defaultMessage: 'This change can’t be applied as it is. Fix what’s listed under “What would change”.',
		description: 'Shown when the server’s check finds problems.'
	}),
	policyBlockerProvider: defineMessage({
		id: 'administration.access.blocker.provider',
		defaultMessage: '{provider} isn’t available',
		description: 'A provider that cannot be used.'
	}),
	policyBlockerAdmission: defineMessage({
		id: 'administration.access.blocker.admission',
		defaultMessage: '{provider} can’t let people in that way',
		description: 'A provider that does not support the chosen admission.'
	}),
	policyBlockerMail: defineMessage({
		id: 'administration.access.blocker.mail',
		defaultMessage: 'Invitations need mail, which isn’t set up',
		description: 'Invitations cannot work without mail.'
	}),
	policyBlockerAdmin: defineMessage({
		id: 'administration.access.blocker.admin',
		defaultMessage: 'No System Administrator could sign in',
		description: 'The change would lock out every administrator.'
	}),
	policyApplied: defineMessage({
		id: 'administration.access.applied',
		defaultMessage: 'Revision {revision} applied',
		description: 'Toast title after applying the policy; the revision it became.'
	}),
	policyAppliedEnded: defineMessage({
		id: 'administration.access.applied.ended',
		defaultMessage: '{count} sessions ended.',
		description: 'Toast body: how many sessions applying the policy ended, more than one.'
	}),
	policyAppliedEndedOne: defineMessage({
		id: 'administration.access.applied.ended.one',
		defaultMessage: '1 session ended.',
		description: 'Toast body: applying the policy ended one session.'
	}),
	policyChecking: defineMessage({
		id: 'administration.access.checking',
		defaultMessage: 'Checking the change…',
		description: 'Shown while the server checks the policy.'
	}),
	policyHistory: defineMessage({
		id: 'administration.access.history',
		defaultMessage: 'Changes to this policy',
		description: 'Section with the policy’s past changes.'
	}),
	policyHistoryEmpty: defineMessage({
		id: 'administration.access.history.empty',
		defaultMessage: 'The policy hasn’t changed yet.',
		description: 'Shown when the policy has no history.'
	}),
	policyDesktopSection: defineMessage({
		id: 'administration.access.desktop.section',
		defaultMessage: 'Proctor Desktop',
		description: 'Section with the Desktop compatibility policy.'
	}),
	policyAvailability: defineMessage({
		id: 'administration.access.availability',
		defaultMessage: 'Availability',
		description: 'Desktop compatibility detail.'
	}),
	policyAvailable: defineMessage({
		id: 'administration.access.available',
		defaultMessage: 'Available',
		description: 'Proctor Desktop can be used.'
	}),
	policyMaintenance: defineMessage({
		id: 'administration.access.maintenance',
		defaultMessage: 'Under maintenance',
		description: 'Proctor Desktop is paused for maintenance.'
	}),
	policyMinimum: defineMessage({
		id: 'administration.access.minimum',
		defaultMessage: 'Oldest version allowed',
		description: 'Desktop compatibility detail.'
	}),
	policyRevoked: defineMessage({
		id: 'administration.access.revoked.builds',
		defaultMessage: 'Blocked builds',
		description: 'Desktop compatibility detail.'
	}),
	policyNone: defineMessage({
		id: 'administration.access.policy.none',
		defaultMessage: 'None',
		description: 'No value.'
	}),
	policyMessage: defineMessage({
		id: 'administration.access.message',
		defaultMessage: 'Message',
		description: 'Desktop compatibility detail: shown to people during maintenance.'
	}),
	policyDesktopEdit: defineMessage({
		id: 'administration.access.desktop.edit',
		defaultMessage: 'Edit',
		description: 'Edits the Desktop compatibility policy.'
	}),
	policyDesktopEditTitle: defineMessage({
		id: 'administration.access.desktop.edit.title',
		defaultMessage: 'Proctor Desktop policy',
		description: 'Title of the Desktop compatibility dialog.'
	}),
	policyRevokedHint: defineMessage({
		id: 'administration.access.revoked.hint',
		defaultMessage: 'Build identifiers, one per line.',
		description: 'Hint under the blocked builds field.'
	}),
	policyRevokedReason: defineMessage({
		id: 'administration.access.revoked.reason',
		defaultMessage: 'Reason for newly blocked builds',
		description: 'Label of the field giving why builds added to the blocked list are refused.'
	}),
	policyRevokedReasonHint: defineMessage({
		id: 'administration.access.revoked.reason.hint',
		defaultMessage: 'Builds already blocked keep their reason.',
		description: 'Hint under the reason for newly blocked builds.'
	}),
	policyRevokedReasonRequired: defineMessage({
		id: 'administration.access.revoked.reason.required',
		defaultMessage: 'Say why these builds are blocked.',
		description: 'Error when builds were added to the blocked list without a reason.'
	}),
	policyDesktopSaved: defineMessage({
		id: 'administration.access.desktop.saved',
		defaultMessage: 'The Proctor Desktop policy is saved',
		description: 'Toast after saving the Desktop compatibility policy.'
	}),
	policyStaffMfa: defineMessage({
		id: 'administration.policy.staff.mfa',
		defaultMessage: 'Required for everyone with a role',
		description:
			'Access policy switch: everyone who holds a role must use two-step verification.'
	}),
	policyStaffMfaDescription: defineMessage({
		id: 'administration.policy.staff.mfa.description',
		defaultMessage: 'Off. People choose for themselves.',
		description: 'Explains the staff two-step switch.'
	}),
	policyStaffMfaWaiting: defineMessage({
		id: 'administration.policy.staff.mfa.waiting',
		defaultMessage:
			'Two-step verification is off on this server, so this waits until it’s turned on.',
		description: 'Shown when the rule is on but the server can’t enforce it yet.'
	}),
	policySessionIdle: defineMessage({
		id: 'administration.policy.session.idle',
		defaultMessage: 'Ends after no use for',
		description: 'Access policy choice: how long a sign-in lasts without activity.'
	}),
	policySessionIdleDescription: defineMessage({
		id: 'administration.policy.session.idle.description',
		defaultMessage: 'Empty uses the server’s {default} minutes ({length}). At most {maximum}.',
		description: 'Explains the idle session length.'
	}),
	policySessionAbsolute: defineMessage({
		id: 'administration.policy.session.absolute',
		defaultMessage: 'Ends after, at most',
		description: 'Access policy choice: the most a sign-in lasts, active or not.'
	}),
	policySessionAbsoluteDescription: defineMessage({
		id: 'administration.policy.session.absolute.description',
		defaultMessage: 'From sign-in, active or not. Empty uses the server’s {default} minutes ({length}). At most {maximum}.',
		description: 'Explains the overall session length.'
	}),
	policyMinutes: defineMessage({
		id: 'administration.policy.minutes',
		defaultMessage: '{count} minutes',
		description: 'A session length in minutes.'
	}),
	policyHour: defineMessage({
		id: 'administration.policy.hours',
		defaultMessage: '{count} hours',
		description: 'A session length in hours.'
	}),
	policyHourOne: defineMessage({
		id: 'administration.policy.hour.one',
		defaultMessage: '{count} hour',
		description: 'A session length of one hour.'
	}),
	policyDay: defineMessage({
		id: 'administration.policy.days',
		defaultMessage: '{count} days',
		description: 'A session length in days.'
	}),
	policyDayOne: defineMessage({
		id: 'administration.policy.day.one',
		defaultMessage: '{count} day',
		description: 'A session length of one day.'
	}),
	policyBlockerMfa: defineMessage({
		id: 'administration.policy.blocker.mfa',
		defaultMessage: 'Two-step verification is off on this server',
		description:
			'Why the change can’t be applied: the server has two-step verification turned off.'
	}),
	policyBlockerOther: defineMessage({
		id: 'administration.policy.blocker.other',
		defaultMessage: 'The server refused it ({code})',
		description: 'Why the change can’t be applied, for a reason the desktop doesn’t know yet.'
	}),
	policyEffectTitle: defineMessage({
		id: 'administration.policy.effect.title',
		defaultMessage: 'Apply the access policy?',
		description: 'Confirms an access policy change that affects people.'
	}),
	policyEffectShorter: defineMessage({
		id: 'administration.policy.effect.shorter',
		defaultMessage: 'Open sessions get the shorter length too.',
		description: 'What shortening a session length does.'
	}),
	policyExternal: defineMessage({
		id: 'administration.policy.external',
		defaultMessage: 'External sign-in',
		description: 'Heading of the providers people may sign in with.'
	}),
	policyExternalDescription: defineMessage({
		id: 'administration.policy.external.description',
		defaultMessage: 'The providers set up in Settings › Authentication. Off: it can’t be used to sign in. Linked accounts only: people whose account is already linked. By invitation: also new people accepting an invitation. Anyone it proves: also creates an account, where the provider allows it.',
		description: 'Under External sign-in: what each choice means.'
	}),
	policyProviderColumn: defineMessage({
		id: 'administration.policy.column.provider',
		defaultMessage: 'Provider',
		description: 'Column heading: the external sign-in provider.'
	}),
	policyAdmissionColumn: defineMessage({
		id: 'administration.policy.column.admission',
		defaultMessage: 'Who it lets in',
		description: 'Column heading: whom an external provider lets in.'
	}),
	policyOff: defineMessage({
		id: 'administration.policy.provider.off',
		defaultMessage: 'Off',
		description: 'An external provider that can’t be used to sign in.'
	}),
	policyProviderLine: defineMessage({
		id: 'administration.policy.provider.line',
		defaultMessage: '{id} · {type}',
		description: 'A provider’s identifier and kind, as in "microsoft · oidc".'
	}),
	policyTwoStep: defineMessage({
		id: 'administration.policy.two.step',
		defaultMessage: 'Two-step verification',
		description: 'Heading of the two-step verification setting.'
	}),
	policyStaffMfaOn: defineMessage({
		id: 'administration.policy.staff.mfa.on',
		defaultMessage: 'In force. Anyone holding a role at any scope must use a second step.',
		description: 'Two-step verification is required for role holders.'
	}),
	policyStaffMfaChanged: defineMessage({
		id: 'administration.policy.staff.mfa.changed',
		defaultMessage: 'Changed. Anyone holding a role at any scope must use a second step.',
		description: 'The draft turns the requirement on.'
	}),
	policyStaffMfaOffChanged: defineMessage({
		id: 'administration.policy.staff.mfa.off.changed',
		defaultMessage: 'Changed. People choose for themselves.',
		description: 'The draft turns the requirement off.'
	}),
	policySessions: defineMessage({
		id: 'administration.policy.sessions',
		defaultMessage: 'Sessions',
		description: 'Heading of the session lengths.'
	}),
	policyServerDefault: defineMessage({
		id: 'administration.policy.server.default',
		defaultMessage: 'Server default',
		description: 'Placeholder of an empty session length: the server’s default applies.'
	}),
	policyMinutesUnit: defineMessage({
		id: 'administration.policy.minutes.unit',
		defaultMessage: 'minutes',
		description: 'Unit after a session length.'
	}),
	policySessionRange: defineMessage({
		id: 'administration.policy.session.range',
		defaultMessage: 'Must be a whole number from 1 to {maximum}.',
		description: 'A session length outside what the server allows.'
	}),
	policyWouldChange: defineMessage({
		id: 'administration.policy.would.change',
		defaultMessage: 'What would change',
		description: 'Heading of what applying the draft does.'
	}),
	policyChecked: defineMessage({
		id: 'administration.policy.checked',
		defaultMessage: 'Checked with the server: nothing blocks this change. Nothing has changed yet; below is what applying it does.',
		description: 'Banner while a checked change is previewed.'
	}),
	policyEffectStaffTitle: defineMessage({
		id: 'administration.policy.effect.staff.title',
		defaultMessage: '{count} people with a role have no second step',
		description: 'Preview: role holders who must set up two-step verification.'
	}),
	policyEffectStaffTitleOne: defineMessage({
		id: 'administration.policy.effect.staff.title.one',
		defaultMessage: '{count} person with a role has no second step',
		description: 'Preview: one role holder must set up two-step verification.'
	}),
	policyEffectStaffDetail: defineMessage({
		id: 'administration.policy.effect.staff.detail',
		defaultMessage: 'They’re asked to set one up at their next sign-in, and can’t use their roles until they do.',
		description: 'Under the role holders without a second step.'
	}),
	policyEffectSessionsTitle: defineMessage({
		id: 'administration.policy.effect.sessions.title',
		defaultMessage: '{count} of their sessions haven’t proved a second step',
		description: 'Preview: role holders’ sessions without a second step.'
	}),
	policyEffectSessionsTitleOne: defineMessage({
		id: 'administration.policy.effect.sessions.title.one',
		defaultMessage: '{count} of their sessions hasn’t proved a second step',
		description: 'Preview: one session without a second step.'
	}),
	policyEffectSessionsDetail: defineMessage({
		id: 'administration.policy.effect.sessions.detail',
		defaultMessage: 'Choose when you apply whether they end now or at their next sign-in.',
		description: 'Under the sessions without a second step.'
	}),
	policyEffectOthers: defineMessage({
		id: 'administration.policy.effect.others',
		defaultMessage: 'People without a role aren’t affected',
		description: 'Preview: two-step verification only concerns role holders.'
	}),
	policyEffectOthersDetail: defineMessage({
		id: 'administration.policy.effect.others.detail',
		defaultMessage: 'Their sign-in stays as it is.',
		description: 'Under People without a role aren’t affected.'
	}),
	policyEffectShorterTitle: defineMessage({
		id: 'administration.policy.effect.shorter.title',
		defaultMessage: 'Sessions get shorter',
		description: 'Preview: a session length goes down.'
	}),
	policyEffectNone: defineMessage({
		id: 'administration.policy.effect.none',
		defaultMessage: 'Nobody is signed out',
		description: 'Preview: the change ends no session.'
	}),
	policyEffectNoneDetail: defineMessage({
		id: 'administration.policy.effect.none.detail',
		defaultMessage: 'The change applies from each person’s next sign-in.',
		description: 'Under Nobody is signed out.'
	}),
	policyBlockerAdminDetail: defineMessage({
		id: 'administration.policy.blocker.admin.detail',
		defaultMessage: 'With these settings no System Administrator has a way left to sign in. Keep one of them on.',
		description: 'Under No System Administrator could sign in.'
	}),
	policyHistoryDescription: defineMessage({
		id: 'administration.policy.history.description',
		defaultMessage: 'The server keeps the last 100 changes.',
		description: 'Under Changes to this policy.'
	}),
	policyRevisionColumn: defineMessage({
		id: 'administration.policy.column.revision',
		defaultMessage: 'Revision',
		description: 'Column heading: the revisions a change went between.'
	}),
	policyChangeColumn: defineMessage({
		id: 'administration.policy.column.change',
		defaultMessage: 'Change',
		description: 'Column heading: what a change did.'
	}),
	policyWhenColumn: defineMessage({
		id: 'administration.policy.column.when',
		defaultMessage: 'When',
		description: 'Column heading: when a change was made.'
	}),
	policyRevisions: defineMessage({
		id: 'administration.policy.revisions',
		defaultMessage: '{from} → {to}',
		description: 'The revisions a change went between, as in "13 → 14".'
	}),
	policyChangeByYou: defineMessage({
		id: 'administration.policy.change.you',
		defaultMessage: 'You changed {fields}.',
		description: 'A change the viewer made, with the settings it changed.'
	}),
	policyChangeBy: defineMessage({
		id: 'administration.policy.change.by',
		defaultMessage: '{name} changed {fields}.',
		description: 'A change someone made, with the settings it changed.'
	}),
	policyChangeByFormer: defineMessage({
		id: 'administration.policy.change.former',
		defaultMessage: 'A former user changed {fields}.',
		description: 'A change by someone no longer listed.'
	}),
	policyRevision: defineMessage({
		id: 'administration.policy.revision',
		defaultMessage: 'Revision {revision}',
		description: 'On the record line: the policy’s revision.'
	}),
	policyChangedByYou: defineMessage({
		id: 'administration.policy.changed.you',
		defaultMessage: 'Changed by you on {date}',
		description: 'On the record line: the viewer made the last change.'
	}),
	policyChangedBy: defineMessage({
		id: 'administration.policy.changed.by',
		defaultMessage: 'Changed by {name} on {date}',
		description: 'On the record line: who made the last change.'
	}),
	policyChangedOn: defineMessage({
		id: 'administration.policy.changed.on',
		defaultMessage: 'Changed on {date}',
		description: 'On the record line: the last change, by someone unknown.'
	}),
	policyFieldLocalLogin: defineMessage({
		id: 'administration.policy.field.local.login',
		defaultMessage: 'Proctor password',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldRegistration: defineMessage({
		id: 'administration.policy.field.registration',
		defaultMessage: 'who may register',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldInvitations: defineMessage({
		id: 'administration.policy.field.invitations',
		defaultMessage: 'invitations',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldInvitationPassword: defineMessage({
		id: 'administration.policy.field.invitation.password',
		defaultMessage: 'whether invited people may set a password',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldDesktop: defineMessage({
		id: 'administration.policy.field.desktop',
		defaultMessage: 'Proctor Desktop sign-in',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldProviders: defineMessage({
		id: 'administration.policy.field.providers',
		defaultMessage: 'external sign-in',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldMfa: defineMessage({
		id: 'administration.policy.field.mfa',
		defaultMessage: 'two-step verification for role holders',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldIdle: defineMessage({
		id: 'administration.policy.field.idle',
		defaultMessage: 'how long an unused session lasts',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldAbsolute: defineMessage({
		id: 'administration.policy.field.absolute',
		defaultMessage: 'how long a session lasts at most',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyFieldRevoke: defineMessage({
		id: 'administration.policy.field.revoke',
		defaultMessage: 'which sessions end',
		description: 'A changed setting in a policy change sentence.'
	}),
	policyApplyBody: defineMessage({
		id: 'administration.policy.apply.body',
		defaultMessage: 'Revision {from} becomes {to}. Two-step verification becomes required for everyone with a role.',
		description: 'The apply dialog when the change requires two-step verification.'
	}),
	policyApplyHolders: defineMessage({
		id: 'administration.policy.apply.holders',
		defaultMessage: 'Role holders without a second step',
		description: 'Label in the apply dialog.'
	}),
	policyApplySessions: defineMessage({
		id: 'administration.policy.apply.sessions',
		defaultMessage: 'Their sessions without one',
		description: 'Label in the apply dialog.'
	}),
	policyApplySessionsCount: defineMessage({
		id: 'administration.policy.apply.sessions.count',
		defaultMessage: '{count} sessions',
		description: 'How many sessions lack a second step.'
	}),
	policyApplySessionsCountOne: defineMessage({
		id: 'administration.policy.apply.sessions.count.one',
		defaultMessage: '{count} session',
		description: 'One session lacks a second step.'
	}),
	policyApplyPeople: defineMessage({
		id: 'administration.policy.apply.people',
		defaultMessage: '{count} people',
		description: 'How many role holders lack a second step.'
	}),
	policyApplyPeopleOne: defineMessage({
		id: 'administration.policy.apply.people.one',
		defaultMessage: '{count} person',
		description: 'One role holder lacks a second step.'
	}),
	policyApplySignOut: defineMessage({
		id: 'administration.policy.apply.sign.out',
		defaultMessage: 'Sign those {count} sessions out now',
		description: 'Check in the apply dialog.'
	}),
	policyApplySignOutHint: defineMessage({
		id: 'administration.policy.apply.sign.out.hint',
		defaultMessage: 'Otherwise each ends at its next sign-in. A candidate in an exam whose session ends is suspended until a supervisor lets them back in.',
		description: 'Under the sign-out check.'
	}),
	policyApplyRevision: defineMessage({
		id: 'administration.policy.apply.revision',
		defaultMessage: 'Apply revision {revision}',
		description: 'Confirms the access policy change.'
	}),
	policyWhen: defineMessage({
		id: 'administration.policy.when',
		defaultMessage: '{date}, {time}',
		description: 'When a policy change was made, as in "27 Oct, 11:15".'
	})
});
