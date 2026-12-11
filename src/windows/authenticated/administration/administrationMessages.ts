/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../shared/localization.js';
import {
	jobStageMessages,
	jobTypeMessages,
	mailTemplateMessages,
	problemCodeMessages
} from './codes/codeMessages.js';
import { executionMessages } from './execution/executionMessages.js';
import { importsMessages } from './imports/importsMessages.js';
import { integrationsMessages } from './integrations/integrationsMessages.js';
import { settingsMessages } from './settings/settingsMessages.js';
import { statusMessages } from './settings/statusMessages.js';
import { operationsMessages } from './operations/operationsMessages.js';
import { overviewMessages } from './overview/overviewMessages.js';
import { progressionMessages } from './progression/progressionMessages.js';
import { recordsMessages } from './records/recordsMessages.js';
import { rolesMessages } from './roles/rolesMessages.js';
import { structureMessages } from './structure/structureMessages.js';
import { invitationsMessages } from './invitations/invitationsMessages.js';
import { userMessages } from './user/userMessages.js';
import { usersMessages } from './users/usersMessages.js';

/** Text every Administration page shares: page headings and failures. */
const sharedMessages = Object.freeze({
	listChoose: defineMessage({
		id: 'administration.list.choose',
		defaultMessage: 'Choose…',
		description: 'A list field with nothing chosen yet.'
	}),
	languageDefaultHelp: defineMessage({
		id: 'administration.language.default.help',
		defaultMessage: 'The language messages and pages use unless a person chooses another.',
		description: 'Server settings: what the default language setting does, now that it is chosen from a list.'
	}),
	languageFind: defineMessage({
		id: 'administration.language.find',
		defaultMessage: 'Find a language',
		description: 'The find field over the server’s languages.'
	}),
	languageLoading: defineMessage({
		id: 'administration.language.loading',
		defaultMessage: 'Loading languages…',
		description: 'A language field while the server’s languages load.'
	}),
	languageFailed: defineMessage({
		id: 'administration.language.failed',
		defaultMessage: 'The languages couldn’t be loaded.',
		description: 'Under a language field when its list failed to load.'
	}),
	languageNone: defineMessage({
		id: 'administration.language.none',
		defaultMessage: 'The server lists no languages.',
		description: 'In the language list when the server lists none.'
	}),
	languageNoMatch: defineMessage({
		id: 'administration.language.no.match',
		defaultMessage: 'No language matches “{text}”.',
		description: 'In the language list when nothing matches what was typed.'
	}),
	timezoneFind: defineMessage({
		id: 'administration.timezone.find',
		defaultMessage: 'Find a time zone',
		description: 'The find field over the server’s time zones.'
	}),
	timezoneLoading: defineMessage({
		id: 'administration.timezone.loading',
		defaultMessage: 'Loading time zones…',
		description: 'A time zone field while the server’s zones load.'
	}),
	timezoneFailed: defineMessage({
		id: 'administration.timezone.failed',
		defaultMessage: 'The time zones couldn’t be loaded.',
		description: 'Under a time zone field when its list failed to load.'
	}),
	timezoneNone: defineMessage({
		id: 'administration.timezone.none',
		defaultMessage: 'The server lists no other time zones.',
		description: 'In the time zone list when the server lists none.'
	}),
	timezoneNoMatch: defineMessage({
		id: 'administration.timezone.no.match',
		defaultMessage: 'No time zone matches “{text}”.',
		description: 'In the time zone list when nothing matches what was typed.'
	}),
	timezoneOffset: defineMessage({
		id: 'administration.timezone.offset',
		defaultMessage: 'GMT{offset}',
		description: 'A time zone’s offset from GMT now, as in "GMT+1" or "GMT+5:30".'
	}),
	listShowing: defineMessage({
		id: 'administration.list.showing',
		defaultMessage: 'Showing {range}',
		description: 'Under a table: which rows it shows, as in "Showing 1–10 of 1,284".'
	}),
	listPageSize: defineMessage({
		id: 'administration.list.page.size',
		defaultMessage: '{count} per page',
		description: 'Under a table: how many rows each page shows; opens a choice of 10, 25 or 50.'
	}),
	listPageSizeChoice: defineMessage({
		id: 'administration.list.page.choice',
		defaultMessage: 'Rows on each page',
		description: 'Accessible name of the menu that chooses how many rows a page shows.'
	}),
	listGoToDate: defineMessage({
		id: 'administration.list.jump',
		defaultMessage: 'Go to a date',
		description: 'Under a dated table: starts the list at the end of the chosen day.'
	}),
	listSortedAscending: defineMessage({
		id: 'administration.list.sorted.ascending',
		defaultMessage: '{column}, sorted from first to last',
		description: 'Accessible name of a column header sorted in ascending order.'
	}),
	listSortedDescending: defineMessage({
		id: 'administration.list.sorted.descending',
		defaultMessage: '{column}, sorted from last to first',
		description: 'Accessible name of a column header sorted in descending order.'
	}),
	listChanged: defineMessage({
		id: 'administration.list.changed',
		defaultMessage: 'This list changed since you opened it.',
		description:
			'Above a list whose rows the server changed while it was open; the rows stay where they were until Show changes.'
	}),
	listHeldOne: defineMessage({
		id: 'administration.list.held.one',
		defaultMessage: '{name} no longer matches these filters.',
		description:
			'Above a filtered list where one shown row, named here, left the list; it stays, dimmed, until Show changes.'
	}),
	listHeld: defineMessage({
		id: 'administration.list.held',
		defaultMessage: 'No longer in this list',
		description: 'Label beside the name of a row that left the list but is kept in place until Show changes.'
	}),
	listShowChanges: defineMessage({
		id: 'administration.list.changes.show',
		defaultMessage: 'Show changes',
		description: 'Button that shows the list as the server has it now, after it changed.'
	}),
	listScrollHint: defineMessage({
		id: 'administration.list.scroll.hint',
		defaultMessage: 'Scroll sideways for more columns',
		description: 'Under a table that is wider than the window and scrolls sideways.'
	}),
	listNoMatchText: defineMessage({
		id: 'administration.list.nomatch.text',
		defaultMessage: 'Nothing matches {filters}. Remove a filter, or clear them all.',
		description:
			'Under a filtered list that came back empty: what the filters looked for, as “okoro” and Status: Failed.'
	}),
	listNoMatchPlain: defineMessage({
		id: 'administration.list.nomatch.plain',
		defaultMessage: 'Nothing matches these filters. Remove a filter, or clear them all.',
		description: 'Under a filtered list that came back empty, when its filters can’t be named.'
	}),
	listClearFilters: defineMessage({
		id: 'administration.list.clear.filters',
		defaultMessage: 'Clear filters',
		description: 'Sets every filter on a list back to showing everything.'
	}),
	listSelectRow: defineMessage({
		id: 'administration.list.select.row',
		defaultMessage: 'Select {name}',
		description: 'Accessible name of the checkbox that selects one table row.'
	}),
	listSelectPage: defineMessage({
		id: 'administration.list.select.page',
		defaultMessage: 'Select every row on this page',
		description: 'Accessible name of the checkbox in a table header that selects all its rows.'
	}),
	overviewTitle: defineMessage({
		id: 'administration.page.overview.title',
		defaultMessage: 'Overview',
		description: 'Heading of the Administration Overview page.'
	}),
	usersTitle: defineMessage({
		id: 'administration.page.users.title',
		defaultMessage: 'Users',
		description: 'Heading of the Administration Users page.'
	}),
	userTitle: defineMessage({
		id: 'administration.page.user.title',
		defaultMessage: 'User',
		description: 'Heading of the Administration User page.'
	}),
	invitationsTitle: defineMessage({
		id: 'administration.page.invitations.title',
		defaultMessage: 'Invitations',
		description: 'Heading of the Administration Invitations page.'
	}),
	importsTitle: defineMessage({
		id: 'administration.page.imports.title',
		defaultMessage: 'Imports',
		description: 'Heading of the Administration Imports page.'
	}),
	importsDescription: defineMessage({
		id: 'administration.page.imports.description',
		defaultMessage:
			'Add many people at once from a CSV file. You review every row before anyone is added.',
		description: 'One-line description under the Imports heading.'
	}),
	structureTitle: defineMessage({
		id: 'administration.page.structure.title',
		defaultMessage: 'Structure',
		description: 'Heading of the Administration Structure page.'
	}),
	classTitle: defineMessage({
		id: 'administration.page.class.title',
		defaultMessage: 'Class',
		description: 'Heading of the Administration Class page.'
	}),
	periodsTitle: defineMessage({
		id: 'administration.page.periods.title',
		defaultMessage: 'Academic periods',
		description: 'Heading of the Administration Academic periods page.'
	}),
	periodsDescription: defineMessage({
		id: 'administration.page.periods.description',
		defaultMessage:
			'The terms and years classes run in.',
		description: 'One-line description under the Academic periods heading.'
	}),
	rolesTitle: defineMessage({
		id: 'administration.page.roles.title',
		defaultMessage: 'Roles',
		description: 'Heading of the Administration Roles page.'
	}),
	policyTitle: defineMessage({
		id: 'administration.page.policy.title',
		defaultMessage: 'Access policy',
		description: 'Heading of the Administration Access policy page.'
	}),
	policyDescription: defineMessage({
		id: 'administration.page.policy.description',
		defaultMessage: 'How people sign in, how long sessions last and who can join.',
		description: 'One-line description under the Access policy heading.'
	}),
	auditsTitle: defineMessage({
		id: 'administration.page.audits.title',
		defaultMessage: 'Audits',
		description: 'Heading of the Administration Audits page.'
	}),
	retentionTitle: defineMessage({
		id: 'administration.page.retention.title',
		defaultMessage: 'Data retention',
		description: 'Heading of the Administration Data retention page.'
	}),
	retentionDescription: defineMessage({
		id: 'administration.page.retention.description',
		defaultMessage: 'How long exam records are kept, and when cleanup deletes them.',
		description: 'One-line description under the Data retention heading.'
	}),
	jobsTitle: defineMessage({
		id: 'administration.page.jobs.title',
		defaultMessage: 'Jobs',
		description: 'Heading of the Administration Jobs page.'
	}),
	institutionTitle: defineMessage({
		id: 'administration.page.institution.title',
		defaultMessage: 'Institution',
		description: 'Heading of the Institution page.'
	}),
	institutionIdentity: defineMessage({
		id: 'administration.institution.identity',
		defaultMessage: 'Name',
		description: 'Section of the institution’s names and description.'
	}),
	institutionName: defineMessage({
		id: 'administration.institution.name',
		defaultMessage: 'Display name',
		description: 'The name people see for the institution.'
	}),
	institutionDescriptionLabel: defineMessage({
		id: 'administration.institution.description.label',
		defaultMessage: 'Description',
		description: 'The institution’s description.'
	}),
	institutionNameDescription: defineMessage({
		id: 'administration.institution.name.description',
		defaultMessage: 'Shown on sign-in pages, in email and in exports. Up to 128 characters.',
		description: 'Under the institution’s Display name.'
	}),
	institutionShortName: defineMessage({
		id: 'administration.institution.short.name',
		defaultMessage: 'Name',
		description: 'The institution’s machine name, used in exports and integrations.'
	}),
	institutionShortNameDescription: defineMessage({
		id: 'administration.institution.short.name.description',
		defaultMessage:
			'Used in exports and integrations. Lowercase letters, numbers, hyphens and underscores, up to 64.',
		description: 'Under the institution’s machine Name.'
	}),
	institutionDescriptionDescription: defineMessage({
		id: 'administration.institution.description.description',
		defaultMessage: 'Optional. Up to 1,024 characters.',
		description: 'Under the institution’s Description.'
	}),
	institutionLimits: defineMessage({
		id: 'administration.institution.limits',
		defaultMessage: 'Exam limits',
		description: 'Section of how large any exam may be.'
	}),
	institutionLimitsDescription: defineMessage({
		id: 'administration.institution.limits.description',
		defaultMessage:
			'The most any exam can use. An exam can set lower limits.',
		description: 'Under Exam limits; institution is its name.'
	}),
	institutionResourceCount: defineMessage({
		id: 'administration.institution.resource.count',
		defaultMessage: 'Files for candidates',
		description: 'Most read-only files one exam may give candidates.'
	}),
	institutionResourceCountDescription: defineMessage({
		id: 'administration.institution.resource.count.description',
		defaultMessage: 'Read-only files an exam gives candidates. 1 to 100.',
		description: 'Under Files for candidates.'
	}),
	institutionResourceBytes: defineMessage({
		id: 'administration.institution.resource.bytes',
		defaultMessage: 'Largest file for candidates',
		description: 'Largest file an exam may give candidates.'
	}),
	institutionResourceBytesDescription: defineMessage({
		id: 'administration.institution.resource.bytes.description',
		defaultMessage: 'Up to 100 MiB.',
		description: 'Under Largest file for candidates.'
	}),
	institutionWorkspaceEntries: defineMessage({
		id: 'administration.institution.workspace.entries',
		defaultMessage: 'Files in a workspace',
		description: 'Most files and folders in one candidate’s workspace.'
	}),
	institutionWorkspaceEntriesDescription: defineMessage({
		id: 'administration.institution.workspace.entries.description',
		defaultMessage: 'Files and folders in a candidate’s workspace. 1 to 5,000.',
		description: 'Under Files in a workspace.'
	}),
	institutionWorkspaceFileBytes: defineMessage({
		id: 'administration.institution.workspace.file.bytes',
		defaultMessage: 'Largest file in a workspace',
		description: 'Largest file a candidate writes.'
	}),
	institutionWorkspaceFileBytesDescription: defineMessage({
		id: 'administration.institution.workspace.file.bytes.description',
		defaultMessage: 'Up to 100 MiB.',
		description: 'Under Largest file in a workspace.'
	}),
	institutionWorkspaceTotalBytes: defineMessage({
		id: 'administration.institution.workspace.total.bytes',
		defaultMessage: 'Workspace size',
		description: 'Largest total size of one candidate’s workspace.'
	}),
	institutionWorkspaceTotalBytesDescription: defineMessage({
		id: 'administration.institution.workspace.total.bytes.description',
		defaultMessage: 'A candidate’s whole workspace. Up to 1 GiB.',
		description: 'Under Workspace size.'
	}),
	institutionFilesOne: defineMessage({
		id: 'admin.institution.files.one',
		defaultMessage: '{count} file',
		description: 'An exam limit of one file; count is the number.'
	}),
	institutionFiles: defineMessage({
		id: 'admin.institution.files',
		defaultMessage: '{count} files',
		description: 'An exam limit of several files; count is the number.'
	}),
	institutionEntriesOne: defineMessage({
		id: 'admin.institution.entries.one',
		defaultMessage: '{count} file or folder',
		description: 'A workspace limit of one file or folder; count is the number.'
	}),
	institutionEntries: defineMessage({
		id: 'admin.institution.entries',
		defaultMessage: '{count} files and folders',
		description: 'A workspace limit of several files and folders; count is the number.'
	}),
	institutionSaved: defineMessage({
		id: 'administration.institution.saved',
		defaultMessage: 'Institution saved',
		description: 'Toast after the institution’s changes are saved.'
	}),
	settingsChanged: defineMessage({
		id: 'administration.settings.changed',
		defaultMessage: 'Changed',
		description: 'Beside a setting the person changed and hasn’t saved yet.'
	}),
	settingsDiscard: defineMessage({
		id: 'administration.settings.discard',
		defaultMessage: 'Discard',
		description: 'Throws away unsaved changes on the page.'
	}),
	settingsSave: defineMessage({
		id: 'administration.settings.save',
		defaultMessage: 'Save changes',
		description: 'Saves the page’s changes.'
	}),
	desktopTitle: defineMessage({
		id: 'administration.page.desktop.title',
		defaultMessage: 'Proctor Desktop',
		description: 'Heading of the Proctor Desktop page.'
	}),
	desktopDescription: defineMessage({
		id: 'administration.page.desktop.description',
		defaultMessage:
			'Which versions can connect, and whether exams are open on Desktop.',
		description: 'One-line description under the Proctor Desktop heading.'
	}),
	desktopAvailability: defineMessage({
		id: 'administration.desktop.availability',
		defaultMessage: 'Availability',
		description: 'Section of whether exams are open on Desktop.'
	}),
	desktopExams: defineMessage({
		id: 'administration.desktop.exams',
		defaultMessage: 'Exams on Proctor Desktop',
		description: 'Whether exams can start on Desktop.'
	}),
	desktopOpen: defineMessage({
		id: 'administration.desktop.open',
		defaultMessage: 'Ready',
		description: 'Exams can start on Desktop.'
	}),
	desktopMessage: defineMessage({
		id: 'administration.desktop.message',
		defaultMessage: 'Message for Proctor Desktop',
		description: 'Shown in Proctor Desktop during maintenance.'
	}),
	desktopReleases: defineMessage({
		id: 'administration.desktop.releases',
		defaultMessage: 'Releases',
		description: 'Section of which releases may connect.'
	}),
	desktopOldest: defineMessage({
		id: 'administration.desktop.oldest',
		defaultMessage: 'Oldest release accepted',
		description: 'Older releases are asked to update.'
	}),
	desktopBlocked: defineMessage({
		id: 'administration.desktop.blocked',
		defaultMessage: 'Blocked builds',
		description: 'Section of builds that cannot sign in.'
	}),
	desktopBuild: defineMessage({
		id: 'administration.desktop.build',
		defaultMessage: 'Build',
		description: 'Column of a blocked build.'
	}),
	desktopWhy: defineMessage({
		id: 'administration.desktop.why',
		defaultMessage: 'Why',
		description: 'Column of why a build is blocked.'
	}),
	desktopExamsDescription: defineMessage({
		id: 'administration.desktop.exams.description',
		defaultMessage: 'Maintenance stops sign-in and new attempts on Desktop.',
		description: 'Under Exams on Proctor Desktop.'
	}),
	desktopMaintenance: defineMessage({
		id: 'administration.desktop.maintenance',
		defaultMessage: 'Maintenance',
		description: 'The segment that stops new exams on Desktop.'
	}),
	desktopMessageDescription: defineMessage({
		id: 'administration.desktop.message.description',
		defaultMessage: 'Shown in Proctor Desktop. Up to 500 characters.',
		description: 'Under Message for candidates.'
	}),
	desktopBackAt: defineMessage({
		id: 'administration.desktop.back.at',
		defaultMessage: 'Try again at',
		description: 'When Desktop tries again after maintenance.'
	}),
	desktopBackAtDescription: defineMessage({
		id: 'administration.desktop.back.at.description',
		defaultMessage: 'Optional. Desktop checks again at this time.',
		description: 'Under Back at.'
	}),
	desktopBackAtNone: defineMessage({
		id: 'administration.desktop.back.at.none',
		defaultMessage: 'No set time',
		description: 'Back at choice: no time given.'
	}),
	desktopBlockBuild: defineMessage({
		id: 'administration.desktop.block.build',
		defaultMessage: 'Block a build',
		description: 'Opens the dialog to block one Desktop build.'
	}),
	desktopBlockedColumn: defineMessage({
		id: 'administration.desktop.blocked.column',
		defaultMessage: 'Blocked',
		description: 'Column: when a build was blocked.'
	}),
	desktopBuildFor: defineMessage({
		id: 'administration.desktop.build.for',
		defaultMessage: '{release} · {platform}',
		description: 'A release on a platform, as “1.5.1 for Windows”.'
	}),
	desktopMac: defineMessage({
		id: 'administration.desktop.platform.mac',
		defaultMessage: 'macOS',
		description: 'Platform name.'
	}),
	desktopWindows: defineMessage({
		id: 'administration.desktop.platform.windows',
		defaultMessage: 'Windows',
		description: 'Platform name.'
	}),
	desktopLinux: defineMessage({
		id: 'administration.desktop.platform.linux',
		defaultMessage: 'Linux',
		description: 'Platform name.'
	}),
	desktopStartMaintenance: defineMessage({
		id: 'administration.desktop.start.maintenance',
		defaultMessage: 'Start maintenance',
		description: 'Saves the change that stops new exams on Desktop.'
	}),
	desktopMaintenanceTitle: defineMessage({
		id: 'administration.desktop.maintenance.title',
		defaultMessage: 'Start maintenance now?',
		description: 'Confirmation before stopping new exams on Desktop.'
	}),
	desktopMaintenanceBody: defineMessage({
		id: 'administration.desktop.maintenance.body',
		defaultMessage:
			'Nobody can start or join an exam on Proctor Desktop until you end it. Candidates in open sittings keep working.',
		description: 'Body of the maintenance confirmation.'
	}),
	desktopChangedFrom: defineMessage({
		id: 'administration.desktop.changed.from',
		defaultMessage: 'Changed from {value}.',
		description: 'Under a changed setting: what it was.'
	}),
	desktopCopyBuild: defineMessage({
		id: 'administration.desktop.copy.build',
		defaultMessage: 'Copy build ID',
		description: 'Row menu: copies the build identifier.'
	}),
	desktopUnblock: defineMessage({
		id: 'administration.desktop.unblock',
		defaultMessage: 'Unblock build…',
		description: 'Row menu: lets a blocked build sign in again.'
	}),
	desktopUnblockTitle: defineMessage({
		id: 'administration.desktop.unblock.title',
		defaultMessage: 'Unblock {build}?',
		description: 'Confirmation before unblocking a build.'
	}),
	desktopUnblockBody: defineMessage({
		id: 'administration.desktop.unblock.body',
		defaultMessage:
			'It can sign in again if it meets the oldest release accepted.',
		description: 'Body of the unblock confirmation.'
	}),
	desktopUnblockConfirm: defineMessage({
		id: 'administration.desktop.unblock.confirm',
		defaultMessage: 'Unblock build',
		description: 'Confirms unblocking a build.'
	}),
	desktopUnblocked: defineMessage({
		id: 'administration.desktop.unblocked',
		defaultMessage: 'Build unblocked',
		description: 'Toast after a build is unblocked.'
	}),
	desktopBlockedToast: defineMessage({
		id: 'administration.desktop.blocked.toast',
		defaultMessage: 'Build blocked',
		description: 'Toast after a build is blocked.'
	}),
	desktopBlockTitle: defineMessage({
		id: 'administration.desktop.block.title',
		defaultMessage: 'Block a build',
		description: 'Title of the dialog that blocks a build.'
	}),
	desktopBlockWhich: defineMessage({
		id: 'administration.desktop.block.which',
		defaultMessage: 'Build',
		description: 'Field: which build to block.'
	}),
	desktopBlockReason: defineMessage({
		id: 'administration.desktop.block.reason',
		defaultMessage: 'Why',
		description: 'Field: why the build is blocked.'
	}),
	desktopBlockReasonHint: defineMessage({
		id: 'administration.desktop.block.reason.hint',
		defaultMessage: 'Shown to people whose build is blocked, and in Audits.',
		description: 'Under Why in the block dialog.'
	}),
	desktopBlockConfirm: defineMessage({
		id: 'administration.desktop.block.confirm',
		defaultMessage: 'Block build',
		description: 'Confirms blocking a build.'
	}),
	desktopCopied: defineMessage({
		id: 'administration.desktop.copied',
		defaultMessage: 'Build ID copied',
		description: 'Toast after copying a build identifier.'
	}),
	desktopNoneBlockedTitle: defineMessage({
		id: 'administration.desktop.none.blocked.title',
		defaultMessage: 'No blocked builds',
		description: 'Title of the empty Blocked builds section.'
	}),
	periodsOwner: defineMessage({
		id: 'administration.periods.owner',
		defaultMessage: 'Owner',
		description: 'Filter: who owns the period.'
	}),
	periodsOwnerAny: defineMessage({
		id: 'administration.periods.owner.any',
		defaultMessage: 'Any',
		description: 'Owner filter: any owner.'
	}),
	periodsOwnerUnits: defineMessage({
		id: 'administration.periods.owner.units',
		defaultMessage: 'A unit',
		description: 'Owner filter: periods a unit owns.'
	}),
	periodsClasses: defineMessage({
		id: 'administration.periods.classes',
		defaultMessage: 'Classes',
		description: 'Column: how many classes run in the period.'
	}),
	mailTitle: defineMessage({
		id: 'administration.page.mail.title',
		defaultMessage: 'Mail',
		description: 'Heading of the Administration Mail page.'
	}),
	keysTitle: defineMessage({
		id: 'administration.page.keys.title',
		defaultMessage: 'Keys',
		description: 'Heading of the Administration Keys page.'
	}),
	keysDescription: defineMessage({
		id: 'administration.page.keys.description',
		defaultMessage:
			'The keys that encrypt stored mail and two-step verification secrets.',
		description: 'One-line description under the Keys heading.'
	}),
	importTitle: defineMessage({
		id: 'administration.page.import.title',
		defaultMessage: 'Import',
		description: 'Heading of one onboarding import before its details load.'
	}),
	countImportsOne: defineMessage({
		id: 'administration.sidebar.count.imports.one',
		defaultMessage: '{count} open import',
		description: 'Spoken name of the sidebar count beside Imports when it is one.'
	}),
	countImports: defineMessage({
		id: 'administration.sidebar.count.imports.many',
		defaultMessage: '{count} open imports',
		description: 'Spoken name of the sidebar count beside Imports.'
	}),
	countJobsOne: defineMessage({
		id: 'administration.sidebar.count.jobs.one',
		defaultMessage: '{count} failed job',
		description: 'Spoken name of the sidebar count beside Jobs when it is one.'
	}),
	countJobs: defineMessage({
		id: 'administration.sidebar.count.jobs.many',
		defaultMessage: '{count} failed jobs',
		description: 'Spoken name of the sidebar count beside Jobs.'
	}),
	failureAccessChanged: defineMessage({
		id: 'administration.failure.accesschanged',
		defaultMessage: 'Your access changed since this check. Nothing has changed; check again.',
		description: "A change for everyone whose check no longer matches the viewer's access."
	}),
	personPickerFind: defineMessage({
		id: 'administration.person.picker.find',
		defaultMessage: 'Find a person',
		description: 'Label of the search field that finds one person.'
	}),
	personFilterYou: defineMessage({
		id: 'administration.person.filter.you',
		defaultMessage: 'You',
		description: 'The person signed in, offered first in a person filter.'
	}),
	personFilterRecent: defineMessage({
		id: 'administration.person.filter.recent',
		defaultMessage: 'Recent',
		description: 'Heading over the people picked recently in a person filter.'
	}),
	personFilterNone: defineMessage({
		id: 'administration.person.filter.none',
		defaultMessage: 'Nobody matches “{text}”. Try part of a name or an email address.',
		description: 'When a person filter’s search finds nobody.'
	}),
	personFilterClear: defineMessage({
		id: 'administration.person.filter.clear',
		defaultMessage: 'Clear {filter}',
		description: 'The accessible name of the × that sets a person filter back, as in "Clear By".'
	}),
	personPickerMore: defineMessage({
		id: 'administration.person.picker.more',
		defaultMessage: 'More people match; type more of the name.',
		description: 'When a search finds more than are listed.'
	}),
	pageUnavailable: defineMessage({
		id: 'administration.page.unavailable',
		defaultMessage: 'This Administration page could not be opened.',
		description: 'Shown in the sidebar when an Administration page fails to open.'
	}),
	fieldRequired: defineMessage({
		id: 'administration.field.required',
		defaultMessage: 'This is required.',
		description: 'Shown under a required form field left empty.'
	}),
	fieldRefused: defineMessage({
		id: 'administration.field.refused',
		defaultMessage: 'The server didn’t accept this. Check it and try again.',
		description: 'Shown under a form field the server refused.'
	}),
	failureUnavailable: defineMessage({
		id: 'administration.failure.unavailable',
		defaultMessage: 'The server could not be reached.',
		description: 'A read or change failed because the server did not answer.'
	}),
	failureSessionEnded: defineMessage({
		id: 'administration.failure.session.ended',
		defaultMessage: 'You were signed out.',
		description: 'The session ended while the page was open.'
	}),
	failureNoAccess: defineMessage({
		id: 'administration.failure.no.access',
		defaultMessage: 'You don’t have access to this.',
		description: 'The server refused the read or change for this person.'
	}),
	failureNotFound: defineMessage({
		id: 'administration.failure.not.found',
		defaultMessage: 'It no longer exists, or you can no longer see it.',
		description: 'The record was removed or is outside what this person may see.'
	}),
	failureReauthentication: defineMessage({
		id: 'administration.failure.reauthentication',
		defaultMessage: 'Confirm it’s you to make this change.',
		description: 'The change needs a recent sign-in.'
	}),
	failureStrong: defineMessage({
		id: 'administration.failure.strong',
		defaultMessage: 'This needs a sign-in with two-step verification.',
		description: 'The change needs a multi-factor session.'
	}),
	failureUnconfirmed: defineMessage({
		id: 'administration.failure.unconfirmed',
		defaultMessage: 'It isn’t known whether this finished. Check before trying again.',
		description: 'A change was sent but no answer confirmed it.'
	}),
	failureConflict: defineMessage({
		id: 'administration.failure.conflict',
		defaultMessage:
			'Someone else changed this first. Look at the latest version and try again.',
		description: 'A change was refused because the record changed meanwhile.'
	}),
	failureInvalid: defineMessage({
		id: 'administration.failure.invalid',
		defaultMessage: 'The server didn’t accept this. Check what you entered.',
		description: 'A change was refused as invalid.'
	}),
	failureCancelled: defineMessage({
		id: 'administration.failure.cancelled',
		defaultMessage: 'Canceled.',
		description: 'The person canceled a confirmation.'
	}),
	failureNotUnitMember: defineMessage({
		id: 'administration.failure.not.unit.member',
		defaultMessage: 'Only a member of the class’s unit can be given a role in it.',
		description: 'A role in a class was refused because the person isn’t in its unit.'
	}),
	failureTooMany: defineMessage({
		id: 'administration.failure.too.many',
		defaultMessage: 'That’s more than one export can hold. Narrow the filters and try again.',
		description: 'An export was refused because it would hold too many events.'
	}),
	failureNotConfigured: defineMessage({
		id: 'administration.failure.not.configured',
		defaultMessage: 'Set how long exports are kept in Data retention first.',
		description: 'An export was refused because the retention policy has no export lifetime.'
	}),
	failureExpired: defineMessage({
		id: 'administration.failure.expired',
		defaultMessage: 'That took too long. Try again.',
		description: 'A confirmation expired.'
	})
});

/** Every message the Administration contribution registers, by its key. */
export const administrationMessages = Object.freeze({
	...sharedMessages,
	...usersMessages,
	...userMessages,
	...invitationsMessages,
	...importsMessages,
	...overviewMessages,
	...structureMessages,
	...rolesMessages,
	...recordsMessages,
	...operationsMessages,
	...executionMessages,
	...integrationsMessages,
	...settingsMessages,
	...statusMessages,
	...progressionMessages,
	...problemCodeMessages,
	...jobTypeMessages,
	...jobStageMessages,
	...mailTemplateMessages,
	desktopPlatformArch: defineMessage({
		id: 'administration.desktop.platform.arch',
		defaultMessage: '{platform} {architecture}',
		description: 'A platform and processor, as in "Windows x64".'
	}),
	desktopPlatformLine: defineMessage({
		id: 'administration.desktop.platform.line',
		defaultMessage: '{platform} · {architecture}',
		description: 'A platform and processor in the releases table, as in "macOS · arm64".'
	}),
	desktopUnknownBuild: defineMessage({
		id: 'administration.desktop.unknown.build',
		defaultMessage: 'Not a build this server lists',
		description: 'Under a blocked build the server’s catalogue doesn’t name.'
	}),
	desktopVerified: defineMessage({
		id: 'administration.desktop.verified',
		defaultMessage: 'Verified releases',
		description: 'Heading of the builds this server verifies.'
	}),
	desktopVerifiedNote: defineMessage({
		id: 'administration.desktop.verified.note',
		defaultMessage: 'Builds this server can verify. The newest for each platform is marked.',
		description: 'Under Verified releases.'
	}),
	desktopReleaseColumn: defineMessage({
		id: 'administration.desktop.column.release',
		defaultMessage: 'Release',
		description: 'Column heading: a Proctor Desktop release.'
	}),
	desktopPlatformColumn: defineMessage({
		id: 'administration.desktop.column.platform',
		defaultMessage: 'Platform',
		description: 'Column heading: a build’s platform.'
	}),
	desktopReleasedColumn: defineMessage({
		id: 'administration.desktop.column.released',
		defaultMessage: 'Released',
		description: 'Column heading: when a build was released.'
	}),
	desktopOldestHelp: defineMessage({
		id: 'administration.desktop.oldest.help',
		defaultMessage: 'Older releases can’t sign in. Any release accepts every one this server lists.',
		description: 'Under Oldest release accepted.'
	}),
	desktopAnyRelease: defineMessage({
		id: 'administration.desktop.any.release',
		defaultMessage: 'Any release',
		description: 'The oldest release choice that accepts every release.'
	}),
	desktopReleaseFind: defineMessage({
		id: 'administration.desktop.release.find',
		defaultMessage: 'Find a release',
		description: 'The find field over this server’s releases.'
	}),
	desktopReleaseLoading: defineMessage({
		id: 'administration.desktop.release.loading',
		defaultMessage: 'Loading releases…',
		description: 'While the server finds releases matching what was typed.'
	}),
	desktopReleaseFoot: defineMessage({
		id: 'administration.desktop.release.foot',
		defaultMessage: 'Newest first. Type to find an older one.',
		description: 'Under the release list: its order, and that older ones are found by typing.'
	}),
	desktopReleasesNone: defineMessage({
		id: 'administration.desktop.releases.none',
		defaultMessage: 'This server lists no releases yet, so any release can sign in.',
		description: 'In the release list when the server lists none.'
	}),
	desktopReleaseNoMatch: defineMessage({
		id: 'administration.desktop.release.no.match',
		defaultMessage: 'No release matches “{text}”.',
		description: 'In the release list when nothing matches what was typed.'
	}),
	desktopReleaseDetail: defineMessage({
		id: 'administration.desktop.release.detail',
		defaultMessage: '{date} · {count} platforms',
		description: 'Under a release: when it came out and on how many platforms.'
	}),
	desktopReleaseDetailOne: defineMessage({
		id: 'administration.desktop.release.detail.one',
		defaultMessage: '{date} · {count} platform',
		description: 'Under a release on one platform.'
	}),
	desktopBuildFind: defineMessage({
		id: 'administration.desktop.build.find',
		defaultMessage: 'Find by release, platform or build ID',
		description: 'The find field over this server’s builds.'
	}),
	desktopBuildFoot: defineMessage({
		id: 'administration.desktop.build.foot',
		defaultMessage: 'Newest first. Blocked builds can’t be chosen again.',
		description: 'Under the build list.'
	}),
	desktopBuildsNone: defineMessage({
		id: 'administration.desktop.builds.none',
		defaultMessage: 'No builds listed',
		description: 'The build field when the server lists no builds.'
	}),
	desktopBuildsNoneHint: defineMessage({
		id: 'administration.desktop.builds.none.hint',
		defaultMessage: 'This server lists no builds yet, so there’s nothing to block.',
		description: 'Under the build field when the server lists no builds.'
	}),
	desktopBuildNoMatch: defineMessage({
		id: 'administration.desktop.build.no.match',
		defaultMessage: 'No build matches “{text}”.',
		description: 'In the build list when nothing matches what was typed.'
	}),
	desktopBuildChosen: defineMessage({
		id: 'administration.desktop.build.chosen',
		defaultMessage: '{build} · {id}',
		description: 'The chosen build: its release and platform, then its build ID.'
	}),
	desktopNewestMark: defineMessage({
		id: 'administration.desktop.newest.mark',
		defaultMessage: 'Newest',
		description: 'Marks the newest build for its platform.'
	}),
	desktopNoReleasesTitle: defineMessage({
		id: 'administration.desktop.no.releases.title',
		defaultMessage: 'No verified releases',
		description: 'Verified releases when the server lists none.'
	}),
	desktopNoReleasesText: defineMessage({
		id: 'administration.desktop.no.releases.text',
		defaultMessage: 'You can still block a build by its ID.',
		description: 'Under No verified releases.'
	}),
	desktopMaintenanceBanner: defineMessage({
		id: 'administration.desktop.maintenance.banner',
		defaultMessage: 'Nobody can sign in to Proctor Desktop or start an attempt until you end it. Candidates already in an attempt keep working.',
		description: 'Banner while maintenance is chosen but not yet started.'
	}),
	desktopRevision: defineMessage({
		id: 'administration.desktop.revision',
		defaultMessage: 'Revision {revision}',
		description: 'On the record line: the Desktop policy’s revision.'
	}),
	desktopChangedOn: defineMessage({
		id: 'administration.desktop.changed.on',
		defaultMessage: 'Changed on {date}',
		description: 'On the record line: when the Desktop policy last changed.'
	})
});

export type AdministrationMessage = keyof typeof administrationMessages;
