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
		defaultMessage: 'Discard changes',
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
		defaultMessage: 'For people without single sign-on, such as external examiners.',
		description: 'Description of the password setting.'
	}),
	policyRegistration: defineMessage({
		id: 'administration.access.registration',
		defaultMessage: 'Anyone may register',
		description: 'Setting: anyone may create an account.'
	}),
	policyRegistrationDescription: defineMessage({
		id: 'administration.access.registration.description',
		defaultMessage: 'Anyone can create an account without an invitation.',
		description: 'Description of the open registration setting.'
	}),
	policyInvitations: defineMessage({
		id: 'administration.access.invitations',
		defaultMessage: 'Invitations',
		description: 'Setting: invitations let people join.'
	}),
	policyInvitationsDescription: defineMessage({
		id: 'administration.access.invitations.description',
		defaultMessage: 'People join only when invited by email or imported.',
		description: 'Description of the invitation setting.'
	}),
	policyInvitationPassword: defineMessage({
		id: 'administration.access.invitation.password',
		defaultMessage: 'Invited people may set a password',
		description: 'Setting: invited people may set a password.'
	}),
	policyInvitationPasswordDescription: defineMessage({
		id: 'administration.access.invitation.password.description',
		defaultMessage: 'Otherwise they must use single sign-on to accept.',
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
			'Lets Proctor Desktop sign in through the browser. Needed for exams on Desktop.',
		description: 'Description of the Desktop sign-in setting.'
	}),
	policyProtection: defineMessage({
		id: 'administration.policy.protection',
		defaultMessage: 'Extra protection',
		description: 'Section of two-step verification and session lengths.'
	}),
	policyJoining: defineMessage({
		id: 'administration.policy.joining',
		defaultMessage: 'Joining',
		description: 'Section of how people join: invitations and registration.'
	}),
	policyTwoStepOptional: defineMessage({
		id: 'administration.policy.two.step.optional',
		defaultMessage: 'Optional',
		description: 'Two-step verification is up to each person.'
	}),
	policyTwoStepRoles: defineMessage({
		id: 'administration.policy.two.step.roles',
		defaultMessage: 'Required for roles',
		description: 'Anyone who holds a role must use two-step verification.'
	}),
	policyNoProviders: defineMessage({
		id: 'administration.policy.no.providers',
		defaultMessage: 'Single sign-on',
		description: 'Row shown when no single sign-on provider is set up.'
	}),
	policyNoProvidersDescription: defineMessage({
		id: 'administration.policy.no.providers.description',
		defaultMessage:
			'Providers are set up on the server. Until then, people sign in with a Proctor password.',
		description: 'Under Single sign-on when none is set up.'
	}),
	policyNotSetUp: defineMessage({
		id: 'administration.policy.not.set.up',
		defaultMessage: 'Not set up',
		description: 'Value of Single sign-on when none is set up.'
	}),
	policyProviders: defineMessage({
		id: 'administration.access.providers',
		defaultMessage: 'Sign-in providers',
		description: 'Section with single sign-on providers.'
	}),
	policyProvidersEmpty: defineMessage({
		id: 'administration.access.providers.empty',
		defaultMessage: 'No single sign-on providers are set up on the server.',
		description: 'Shown when there are no providers.'
	}),
	policyLinkedOnly: defineMessage({
		id: 'administration.access.linked.only',
		defaultMessage: 'Existing accounts only',
		description: 'Provider admission: only accounts already linked.'
	}),
	policyInvitationRequired: defineMessage({
		id: 'administration.access.invitation.required',
		defaultMessage: 'With an invitation',
		description: 'Provider admission: new people need an invitation.'
	}),
	policyAutoProvision: defineMessage({
		id: 'administration.access.auto.provision',
		defaultMessage: 'Anyone from the provider',
		description: 'Provider admission: anyone the provider signs in gets an account.'
	}),
	policyAfterApply: defineMessage({
		id: 'administration.access.after.apply',
		defaultMessage: 'When you apply',
		description: 'Section with what applying also does.'
	}),
	policyRevoke: defineMessage({
		id: 'administration.access.revoke',
		defaultMessage: 'Sign everyone out who no longer qualifies',
		description: 'Option: end sessions that the new policy would not allow.'
	}),
	policyPreviewing: defineMessage({
		id: 'administration.access.previewing',
		defaultMessage: 'You’re changing the access policy. Nothing happens until you apply it.',
		description: 'Banner while the policy has unapplied changes.'
	}),
	policyBlocked: defineMessage({
		id: 'administration.access.blocked',
		defaultMessage: 'This change can’t be applied: {reasons}',
		description: 'Shown when the server’s check finds problems.'
	}),
	policyBlockerProvider: defineMessage({
		id: 'administration.access.blocker.provider',
		defaultMessage: '{provider} isn’t available',
		description: 'A provider that cannot be used.'
	}),
	policyBlockerAdmission: defineMessage({
		id: 'administration.access.blocker.admission',
		defaultMessage: '{provider} can’t admit people that way',
		description: 'A provider that does not support the chosen admission.'
	}),
	policyBlockerMail: defineMessage({
		id: 'administration.access.blocker.mail',
		defaultMessage: 'invitations need mail, which isn’t set up',
		description: 'Invitations cannot work without mail.'
	}),
	policyBlockerAdmin: defineMessage({
		id: 'administration.access.blocker.admin',
		defaultMessage: 'no system administrator would be able to sign in',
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
		defaultMessage: 'Changes',
		description: 'Section with the policy’s past changes.'
	}),
	policyHistoryEmpty: defineMessage({
		id: 'administration.access.history.empty',
		defaultMessage: 'The policy hasn’t changed yet.',
		description: 'Shown when the policy has no history.'
	}),
	policyHistoryRow: defineMessage({
		id: 'administration.access.history.row',
		defaultMessage: 'Revision {revision}',
		description: 'A past change of the policy.'
	}),
	policyHistoryDetail: defineMessage({
		id: 'administration.access.history.detail',
		defaultMessage: '{fields} · {when}',
		description: 'Detail of a past change.'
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
		defaultMessage: 'Two-step verification',
		description:
			'Access policy switch: everyone who holds a role must use two-step verification.'
	}),
	policyStaffMfaDescription: defineMessage({
		id: 'administration.policy.staff.mfa.description',
		defaultMessage: 'Ask for a second step at sign-in.',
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
		defaultMessage: 'Session ends after inactivity',
		description: 'Access policy choice: how long a sign-in lasts without activity.'
	}),
	policySessionIdleDescription: defineMessage({
		id: 'administration.policy.session.idle.description',
		defaultMessage: 'A sign-in with no activity for this long ends.',
		description: 'Explains the idle session length.'
	}),
	policySessionAbsolute: defineMessage({
		id: 'administration.policy.session.absolute',
		defaultMessage: 'Longest session',
		description: 'Access policy choice: the most a sign-in lasts, active or not.'
	}),
	policySessionAbsoluteDescription: defineMessage({
		id: 'administration.policy.session.absolute.description',
		defaultMessage: 'Every sign-in ends after this, active or not.',
		description: 'Explains the overall session length.'
	}),
	policySessionDefault: defineMessage({
		id: 'administration.policy.session.default',
		defaultMessage: 'Default · {length}',
		description: 'The deployment’s default session length, as in "Default · 12 hours".'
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
		defaultMessage: 'two-step verification is off on this server',
		description:
			'Why the change can’t be applied: the server has two-step verification turned off.'
	}),
	policyBlockerOther: defineMessage({
		id: 'administration.policy.blocker.other',
		defaultMessage: 'the server refused it ({code})',
		description: 'Why the change can’t be applied, for a reason the desktop doesn’t know yet.'
	}),
	policyEffectTitle: defineMessage({
		id: 'administration.policy.effect.title',
		defaultMessage: 'Apply this access policy?',
		description: 'Confirms an access policy change that affects people.'
	}),
	policyEffectStaff: defineMessage({
		id: 'administration.policy.effect.staff',
		defaultMessage:
			'{count} staff must set up two-step verification before they can open Proctor.',
		description: 'What requiring two-step does to staff without it.'
	}),
	policyEffectSessions: defineMessage({
		id: 'administration.policy.effect.sessions',
		defaultMessage: '{count} staff sessions without a second step end.',
		description: 'What requiring two-step does to open sessions.'
	}),
	policyEffectShorter: defineMessage({
		id: 'administration.policy.effect.shorter',
		defaultMessage: 'Open sessions get the shorter length too.',
		description: 'What shortening a session length does.'
	}),
	policyApplying: defineMessage({
		id: 'administration.policy.applying',
		defaultMessage: 'Applying…',
		description: 'The apply button while the access policy change runs.'
	}),
	policyApplyingTime: defineMessage({
		id: 'administration.policy.applying.time',
		defaultMessage: 'Usually under a minute.',
		description: 'Beside the buttons while the access policy change runs.'
	}),
	policyEffectConfirm: defineMessage({
		id: 'administration.policy.effect.confirm',
		defaultMessage: 'Apply changes',
		description: 'Confirms the access policy change.'
	})
});
