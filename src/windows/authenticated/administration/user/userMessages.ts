/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of one user’s page. */
export const userMessages = Object.freeze({
	userTwoStep: defineMessage({
		id: 'administration.user.two.step',
		defaultMessage: 'Two-step verification',
		description: 'Profile field: whether the account has two-step verification.'
	}),
	userTwoStepAuthenticator: defineMessage({
		id: 'administration.user.two.step.authenticator',
		defaultMessage: 'Authenticator app',
		description: 'The second step an account uses: an authenticator app.'
	}),
	userTwoStepOn: defineMessage({
		id: 'administration.user.two.step.on',
		defaultMessage: 'On',
		description: 'Beside the second step an account uses: two-step verification is on.'
	}),
	userTwoStepOff: defineMessage({
		id: 'administration.user.two.step.off',
		defaultMessage: 'Off',
		description: 'Two-step verification is off for this account.'
	}),
	userLastSeenIn: defineMessage({
		id: 'administration.user.last.seen.in',
		defaultMessage: '{when} · {client}',
		description: 'When someone was last seen and in which app: “Today, 09:12 · Proctor Desktop”.'
	}),
	userAffiliationAt: defineMessage({
		id: 'administration.user.affiliation.at',
		defaultMessage: '{kind} · {where}',
		description:
			'An affiliation and where it belongs: “Student · BSc Computing, Year 2” or “Staff · Registry”.'
	}),
	userSince: defineMessage({
		id: 'administration.user.since',
		defaultMessage: 'Since {date}',
		description: 'When a person joined, on their record line: “Since September 2025”.'
	}),
	userTrailUsers: defineMessage({
		id: 'administration.user.trail.users',
		defaultMessage: 'Users',
		description: 'The trail step back to the list of users.'
	}),
	userProfile: defineMessage({
		id: 'administration.user.profile',
		defaultMessage: 'Profile',
		description: 'Section with a user’s names, email, language and time zone.'
	}),
	userEdit: defineMessage({
		id: 'administration.user.edit',
		defaultMessage: 'Edit',
		description: 'Opens the dialog that edits a user’s profile.'
	}),
	userFirstName: defineMessage({
		id: 'administration.user.first.name',
		defaultMessage: 'First name',
		description: 'Profile field.'
	}),
	userLastName: defineMessage({
		id: 'administration.user.last.name',
		defaultMessage: 'Last name',
		description: 'Profile field.'
	}),
	userDisplayName: defineMessage({
		id: 'administration.user.display.name',
		defaultMessage: 'Display name',
		description: 'Profile field: the name others see.'
	}),
	userUsername: defineMessage({
		id: 'administration.user.username',
		defaultMessage: 'Username',
		description: 'Profile field.'
	}),
	userEmail: defineMessage({
		id: 'administration.user.email',
		defaultMessage: 'Email',
		description: 'Profile field.'
	}),
	userEmailVerified: defineMessage({
		id: 'administration.user.email.verified',
		defaultMessage: 'Verified',
		description: 'The email address is verified.'
	}),
	userEmailUnverified: defineMessage({
		id: 'administration.user.email.unverified',
		defaultMessage: 'Not verified',
		description: 'The email address is not verified yet.'
	}),
	userLanguage: defineMessage({
		id: 'administration.user.language',
		defaultMessage: 'Language',
		description: 'Profile field.'
	}),
	userTimezone: defineMessage({
		id: 'administration.user.timezone',
		defaultMessage: 'Time zone',
		description: 'Profile field.'
	}),
	userLastSignIn: defineMessage({
		id: 'administration.user.last.sign.in',
		defaultMessage: 'Last seen',
		description: 'Profile field.'
	}),
	userNone: defineMessage({
		id: 'administration.user.none',
		defaultMessage: '—',
		description: 'A profile field with no value.'
	}),
	userNever: defineMessage({
		id: 'administration.user.never',
		defaultMessage: 'Never',
		description: 'A user who has never signed in.'
	}),
	userEditDescription: defineMessage({
		id: 'administration.user.edit.description',
		defaultMessage:
			'{name} sees these on the Profile page. Email is changed on its own, from More actions.',
		description: 'Under the title of the dialog that edits a user; {name} is their first name.'
	}),
	userUsernameHint: defineMessage({
		id: 'administration.user.username.hint',
		defaultMessage: 'Used to sign in with a password. Letters, numbers, dots and dashes.',
		description: 'Under the username in the edit dialog.'
	}),
	userLanguageDefault: defineMessage({
		id: 'administration.user.language.default',
		defaultMessage: 'The institution’s language',
		description: 'The language choice that follows the institution.'
	}),
	userTimezoneDefault: defineMessage({
		id: 'administration.user.timezone.default',
		defaultMessage: 'The institution’s time zone',
		description: 'The time zone choice that follows the institution.'
	}),
	userAddAffiliationTitle: defineMessage({
		id: 'administration.user.affiliation.title',
		defaultMessage: 'Add an affiliation',
		description: 'Title of the dialog that adds an affiliation.'
	}),
	userAffiliationDescription: defineMessage({
		id: 'administration.user.affiliation.description',
		defaultMessage:
			'How {name} belongs to {institution}. Someone can be a student and staff at once.',
		description: 'Under the title of the dialog that adds an affiliation.'
	}),
	userAffiliationIs: defineMessage({
		id: 'administration.user.affiliation.is',
		defaultMessage: '{name} is',
		description: 'Label of the choice of affiliation, as Daniel is: Student, Teacher, Staff.'
	}),
	userAffiliationStaffNote: defineMessage({
		id: 'administration.user.affiliation.staff.note',
		defaultMessage: 'Staff can then be added to a unit and given roles.',
		description: 'Beside the buttons when the affiliation is staff.'
	}),
	userGrantRoleTitle: defineMessage({
		id: 'administration.user.role.title',
		defaultMessage: 'Grant a role',
		description: 'Title of the dialog that grants a role.'
	}),
	userGrantRoleDescription: defineMessage({
		id: 'administration.user.role.description',
		defaultMessage:
			'What {name} may do, and where. A role granted in a unit also covers the units and classes under it.',
		description: 'Under the title of the dialog that grants a role.'
	}),
	userResetReasonHint: defineMessage({
		id: 'administration.user.reset.reason.hint',
		defaultMessage: 'Required. Kept in Audits.',
		description: 'Under the reason for resetting two-step verification.'
	}),
	userIdentityVerifiedHint: defineMessage({
		id: 'administration.user.reset.identity.hint',
		defaultMessage: 'Required. For example in person, with a student card.',
		description: 'Under the check that the person asking was checked.'
	}),
	userResetReferenceHint: defineMessage({
		id: 'administration.user.reset.reference.hint',
		defaultMessage: 'Such as an ID number or a ticket. Kept in Audits.',
		description: 'Under how the person was checked.'
	}),
	userResetTwoStepConfirm: defineMessage({
		id: 'administration.user.reset.confirm.short',
		defaultMessage: 'Reset two-step',
		description: 'Button that resets two-step verification.'
	}),
	userEditTitle: defineMessage({
		id: 'administration.user.edit.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits a user’s profile.'
	}),
	userEditSave: defineMessage({
		id: 'administration.user.edit.save',
		defaultMessage: 'Save',
		description: 'Saves a user’s profile.'
	}),
	userLanguageHint: defineMessage({
		id: 'administration.user.language.hint',
		defaultMessage: 'A language tag such as en-GB, or empty to use the institution’s.',
		description: 'Hint under the language field.'
	}),
	userTimezoneHint: defineMessage({
		id: 'administration.user.timezone.hint',
		defaultMessage: 'A time zone such as Europe/London, or empty to use the institution’s.',
		description: 'Hint under the time zone field.'
	}),
	userSaved: defineMessage({
		id: 'administration.user.saved',
		defaultMessage: '{name}’s profile is saved',
		description: 'Toast after a profile is saved.'
	}),
	userAffiliations: defineMessage({
		id: 'administration.user.affiliations',
		defaultMessage: 'Affiliations',
		description: 'Section with how a user belongs to the institution.'
	}),
	userAffiliationsEmptyTitle: defineMessage({
		id: 'administration.user.affiliations.empty.title',
		defaultMessage: 'Not a student or staff member',
		description: 'Title of an empty section: A user with no affiliations.'
	}),
	userAffiliationsEmpty: defineMessage({
		id: 'administration.user.affiliations.empty',
		defaultMessage: 'Add an affiliation to place them in a unit or class.',
		description: 'A user with no affiliations.'
	}),
	userAffiliationsEmptyDisabled: defineMessage({
		id: 'administration.user.affiliations.empty.disabled',
		defaultMessage: 'Enable the account before you place them in a unit or class.',
		description:
			'A disabled user with no affiliations; nothing new is given until it is enabled.'
	}),
	userAddAffiliation: defineMessage({
		id: 'administration.user.affiliation.add',
		defaultMessage: 'Add affiliation',
		description: 'Opens the dialog that adds an affiliation.'
	}),
	userAffiliationKind: defineMessage({
		id: 'administration.user.affiliation.kind',
		defaultMessage: 'Affiliation',
		description: 'Field: student, teacher, staff or external.'
	}),
	userAffiliationStudent: defineMessage({
		id: 'administration.user.affiliation.student',
		defaultMessage: 'Student',
		description: 'Affiliation kind.'
	}),
	userAffiliationTeacher: defineMessage({
		id: 'administration.user.affiliation.teacher',
		defaultMessage: 'Teacher',
		description: 'Affiliation kind.'
	}),
	userAffiliationStaff: defineMessage({
		id: 'administration.user.affiliation.staff',
		defaultMessage: 'Staff',
		description: 'Affiliation kind.'
	}),
	userAffiliationExternal: defineMessage({
		id: 'administration.user.affiliation.external',
		defaultMessage: 'External',
		description: 'Affiliation kind.'
	}),
	userStarts: defineMessage({
		id: 'administration.user.starts',
		defaultMessage: 'From',
		description: 'Field: when something starts; empty means now.'
	}),
	userEnds: defineMessage({
		id: 'administration.user.ends',
		defaultMessage: 'Until',
		description: 'Field: when something ends; empty means no end.'
	}),
	userStartsHint: defineMessage({
		id: 'administration.user.starts.hint',
		defaultMessage: 'Empty starts it now.',
		description: 'Hint under a start date.'
	}),
	userEndsHint: defineMessage({
		id: 'administration.user.ends.hint',
		defaultMessage: 'Empty means it has no end date.',
		description: 'Hint under an end date.'
	}),
	userEndsBeforeStart: defineMessage({
		id: 'administration.user.ends.before.start',
		defaultMessage: 'The end must come after the start.',
		description: 'Error when an end date is before the start.'
	}),
	userPeriodOpen: defineMessage({
		id: 'administration.user.period.open',
		defaultMessage: 'From {start} · No end date',
		description: 'Detail of an affiliation or role with no end.'
	}),
	userPeriod: defineMessage({
		id: 'administration.user.period',
		defaultMessage: 'From {start} to {end}',
		description: 'Detail of an affiliation or role with an end.'
	}),
	userPeriodEnded: defineMessage({
		id: 'administration.user.period.ended',
		defaultMessage: 'From {start} · Ended {end}',
		description: 'Detail of an affiliation or role that has ended.'
	}),
	userCurrent: defineMessage({
		id: 'administration.user.current',
		defaultMessage: 'Current',
		description: 'Status of an affiliation or role that applies now.'
	}),
	userUpcoming: defineMessage({
		id: 'administration.user.upcoming',
		defaultMessage: 'Upcoming',
		description: 'Status of an affiliation or role that starts later.'
	}),
	userEnded: defineMessage({
		id: 'administration.user.ended',
		defaultMessage: 'Ended',
		description: 'Status of an affiliation or role that has ended.'
	}),
	userAddAffiliationSave: defineMessage({
		id: 'administration.user.affiliation.save',
		defaultMessage: 'Add affiliation',
		description: 'Confirms adding an affiliation.'
	}),
	userAffiliationAdded: defineMessage({
		id: 'administration.user.affiliation.added',
		defaultMessage: 'Affiliation added',
		description: 'Toast after an affiliation is added.'
	}),
	userEndAffiliation: defineMessage({
		id: 'administration.user.affiliation.end',
		defaultMessage: 'End affiliation',
		description: 'Row action that ends an affiliation after confirming.'
	}),
	userEndAffiliationTitle: defineMessage({
		id: 'administration.user.affiliation.end.title',
		defaultMessage: 'End this affiliation?',
		description: 'Confirmation title before ending an affiliation.'
	}),
	userEndAffiliationBody: defineMessage({
		id: 'administration.user.affiliation.end.body',
		defaultMessage:
			'It ends now. A student with a current class enrolment keeps it until the enrolment ends.',
		description: 'Confirmation body before ending an affiliation.'
	}),
	userEndAffiliationConfirm: defineMessage({
		id: 'administration.user.affiliation.end.confirm',
		defaultMessage: 'End affiliation',
		description: 'Confirms ending an affiliation.'
	}),
	userAffiliationEnded: defineMessage({
		id: 'administration.user.affiliation.ended',
		defaultMessage: 'Affiliation ended',
		description: 'Toast after an affiliation ends.'
	}),
	userRoles: defineMessage({
		id: 'administration.user.roles',
		defaultMessage: 'Roles',
		description: 'Section with the roles a user holds and where.'
	}),
	userRolesEmptyTitle: defineMessage({
		id: 'administration.user.roles.empty.title',
		defaultMessage: 'No roles',
		description: 'Title of an empty section: A user with no roles.'
	}),
	userRolesEmpty: defineMessage({
		id: 'administration.user.roles.empty',
		defaultMessage:
			'They can take exams or teach where they belong, but manage nothing. Grant a role for more.',
		description: 'A user with no roles.'
	}),
	userRolesEmptyDisabled: defineMessage({
		id: 'administration.user.roles.empty.disabled',
		defaultMessage: 'They manage nothing. Enable the account before you grant a role.',
		description: 'A disabled user with no roles; nothing new is given until it is enabled.'
	}),
	userGrantRole: defineMessage({
		id: 'administration.user.role.grant',
		defaultMessage: 'Grant role',
		description: 'Opens the dialog that grants a role.'
	}),
	userRole: defineMessage({
		id: 'administration.user.role',
		defaultMessage: 'Role',
		description: 'Field: which role to grant.'
	}),
	userWhere: defineMessage({
		id: 'administration.user.where',
		defaultMessage: 'Where',
		description: 'Field: where a role applies.'
	}),
	userWhereInstitution: defineMessage({
		id: 'administration.user.where.institution',
		defaultMessage: 'Everywhere at the institution',
		description: 'Role scope: the whole institution.'
	}),
	userScopeInstitution: defineMessage({
		id: 'administration.user.scope.institution',
		defaultMessage: 'Institution',
		description: 'A role held across the institution.'
	}),
	userScopeUnit: defineMessage({
		id: 'administration.user.scope.unit',
		defaultMessage: 'Academic unit',
		description: 'A role held in one academic unit.'
	}),
	userScopeClass: defineMessage({
		id: 'administration.user.scope.class',
		defaultMessage: 'Class',
		description: 'A role held in one class.'
	}),
	userGrantRoleSave: defineMessage({
		id: 'administration.user.role.grant.save',
		defaultMessage: 'Grant role',
		description: 'Confirms granting a role.'
	}),
	userRoleGranted: defineMessage({
		id: 'administration.user.role.granted',
		defaultMessage: 'Role granted',
		description: 'Toast after a role is granted.'
	}),
	userEndRole: defineMessage({
		id: 'administration.user.role.end',
		defaultMessage: 'End role',
		description: 'Row action that ends a role after confirming.'
	}),
	userEndRoleTitle: defineMessage({
		id: 'administration.user.role.end.title',
		defaultMessage: 'End {role}?',
		description: 'Confirmation title before ending a role; role is its name.'
	}),
	userEndRoleBody: defineMessage({
		id: 'administration.user.role.end.body',
		defaultMessage: 'They lose what this role lets them do straight away.',
		description: 'Confirmation body before ending a role.'
	}),
	userEndRoleConfirm: defineMessage({
		id: 'administration.user.role.end.confirm',
		defaultMessage: 'End role',
		description: 'Confirms ending a role.'
	}),
	userRoleEnded: defineMessage({
		id: 'administration.user.role.ended',
		defaultMessage: 'Role ended',
		description: 'Toast after a role ends.'
	}),
	userUnknownRole: defineMessage({
		id: 'administration.user.role.unknown',
		defaultMessage: 'A role you can’t see',
		description: 'A role binding whose role is not listed.'
	}),
	userSessions: defineMessage({
		id: 'administration.user.sessions',
		defaultMessage: 'Sessions',
		description: 'Section with where a user is signed in.'
	}),
	userSessionsEmptyTitle: defineMessage({
		id: 'administration.user.sessions.empty.title',
		defaultMessage: 'Not signed in anywhere',
		description: 'Title of an empty section: A user with no open sessions.'
	}),
	userSessionsEmpty: defineMessage({
		id: 'administration.user.sessions.empty',
		defaultMessage: 'Their sessions show here while they’re signed in.',
		description: 'A user with no open sessions.'
	}),
	userSessionDetail: defineMessage({
		id: 'administration.user.session.detail',
		defaultMessage: 'Signed in {signedIn} · Active {active}',
		description: 'Detail of one session.'
	}),
	userSessionDesktop: defineMessage({
		id: 'administration.user.session.desktop',
		defaultMessage: 'Proctor Desktop',
		description: 'A session in Proctor Desktop.'
	}),
	userSessionWeb: defineMessage({
		id: 'administration.user.session.web',
		defaultMessage: 'Web browser',
		description: 'A session in a web browser.'
	}),
	userSessionCli: defineMessage({
		id: 'administration.user.session.cli',
		defaultMessage: 'Command line',
		description: 'A session from the command line.'
	}),
	userSessionOther: defineMessage({
		id: 'administration.user.session.other',
		defaultMessage: 'Other client',
		description: 'A session from another client.'
	}),
	userEndSession: defineMessage({
		id: 'administration.user.session.end',
		defaultMessage: 'Sign out',
		description: 'Row action that ends one session.'
	}),
	userSessionEnded: defineMessage({
		id: 'administration.user.session.ended',
		defaultMessage: 'Signed out of that session',
		description: 'Toast after one session ends.'
	}),
	userResetTwoStep: defineMessage({
		id: 'administration.user.two.step.reset',
		defaultMessage: 'Reset two-step',
		description: 'Opens the dialog that resets two-step verification.'
	}),
	userResetTwoStepTitle: defineMessage({
		id: 'administration.user.two.step.title',
		defaultMessage: 'Reset {name}’s two-step verification?',
		description: 'Title of the reset dialog.'
	}),
	userResetTwoStepBody: defineMessage({
		id: 'administration.user.two.step.body',
		defaultMessage:
			'The authenticator app and recovery codes stop working. {name} sets two-step verification up again at the next sign-in.',
		description: 'Body of the reset dialog.'
	}),
	userIdentityVerified: defineMessage({
		id: 'administration.user.two.step.verified',
		defaultMessage: 'I’ve checked it’s really {name} asking',
		description: 'Attestation required before resetting two-step verification.'
	}),
	userIdentityRequired: defineMessage({
		id: 'administration.user.two.step.verified.required',
		defaultMessage: 'Confirm you checked who they are.',
		description: 'Error when the attestation is not ticked.'
	}),
	userResetReason: defineMessage({
		id: 'administration.user.two.step.reason',
		defaultMessage: 'Reason',
		description: 'Field: why two-step verification is reset.'
	}),
	userResetReference: defineMessage({
		id: 'administration.user.two.step.reference',
		defaultMessage: 'How you checked',
		description: 'Field: a reference for how identity was checked, such as a ticket.'
	}),
	userResetConfirm: defineMessage({
		id: 'administration.user.two.step.confirm',
		defaultMessage: 'Reset two-step verification',
		description: 'Confirms the reset.'
	}),
	userTwoStepReset: defineMessage({
		id: 'administration.user.two.step.done',
		defaultMessage: '{name}’s two-step verification is reset',
		description: 'Toast after the reset.'
	}),
	userChangeEmail: defineMessage({
		id: 'administration.user.email.change',
		defaultMessage: 'Change email',
		description: 'Menu action that changes a user’s email.'
	}),
	userChangeEmailTitle: defineMessage({
		id: 'administration.user.email.change.title',
		defaultMessage: 'Change {name}’s email',
		description: 'Title of the change email dialog.'
	}),
	userChangeEmailBody: defineMessage({
		id: 'administration.user.email.change.body',
		defaultMessage:
			'A link to confirm goes to the new address, and a link to undo goes to the old one.',
		description: 'Body of the change email dialog.'
	}),
	userCurrentEmail: defineMessage({
		id: 'administration.user.email.current',
		defaultMessage: 'Current',
		description: 'Field: the email address the person has now, read only.'
	}),
	userNewEmail: defineMessage({
		id: 'administration.user.email.new',
		defaultMessage: 'New email',
		description: 'Field: the new email address.'
	}),
	userEmailInvalid: defineMessage({
		id: 'administration.user.email.invalid',
		defaultMessage: 'Enter an email address.',
		description: 'Error for an invalid email address.'
	}),
	userChangeEmailConfirm: defineMessage({
		id: 'administration.user.email.change.confirm',
		defaultMessage: 'Send link',
		description: 'Confirms changing the email: a link goes to the new address.'
	}),
	userEmailChanged: defineMessage({
		id: 'administration.user.email.changed',
		defaultMessage: 'A confirmation link is on its way to the new address',
		description: 'Toast after the email change starts.'
	}),
	userMarkVerified: defineMessage({
		id: 'administration.user.email.verify',
		defaultMessage: 'Mark email verified',
		description: 'Menu action that marks the email verified.'
	}),
	userEmailMarked: defineMessage({
		id: 'administration.user.email.marked',
		defaultMessage: '{name}’s email is marked verified',
		description: 'Toast after marking the email verified.'
	}),
	userMore: defineMessage({
		id: 'administration.user.more',
		defaultMessage: 'More actions',
		description: 'Accessible name of the button with a user’s less common actions.'
	})
});
