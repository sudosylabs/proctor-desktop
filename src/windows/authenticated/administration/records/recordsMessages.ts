/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Audits and Data retention pages. */
export const recordsMessages = Object.freeze({
	auditsPanelEvent: defineMessage({
		id: 'administration.audits.panel.event',
		defaultMessage: 'Event',
		description: 'A section of an event’s panel beside the list.'
	}),
	auditsPanelMethod: defineMessage({
		id: 'administration.audits.panel.method',
		defaultMessage: 'Method',
		description: 'How a sign-in was made, as Proctor password.'
	}),
	auditsPanelOutcome: defineMessage({
		id: 'administration.audits.panel.outcome',
		defaultMessage: 'Outcome',
		description: 'Whether the event succeeded.'
	}),
	auditsPanelDone: defineMessage({
		id: 'administration.audits.panel.done',
		defaultMessage: 'Done',
		description: 'An event that succeeded.'
	}),
	auditsPanelAllowed: defineMessage({
		id: 'administration.audits.panel.allowed',
		defaultMessage: 'Allowed',
		description: 'A permission check before a change that let it go ahead.'
	}),
	auditsPanelRefused: defineMessage({
		id: 'administration.audits.panel.refused',
		defaultMessage: 'Refused',
		description: 'An event that failed or was refused.'
	}),
	auditsPanelError: defineMessage({
		id: 'administration.audits.panel.error',
		defaultMessage: 'Error',
		description: 'The code of the error an event ended with.'
	}),
	auditsPanelApp: defineMessage({
		id: 'administration.audits.panel.app',
		defaultMessage: 'App',
		description: 'Where an event came from, as Web browser or Proctor Desktop.'
	}),
	auditsPanelAddress: defineMessage({
		id: 'administration.audits.panel.address',
		defaultMessage: 'Address',
		description: 'The network address an event came from.'
	}),
	auditsPanelId: defineMessage({
		id: 'administration.audits.panel.id',
		defaultMessage: 'Event ID',
		description: 'The event’s identifier.'
	}),
	auditsPanelOtherEvents: defineMessage({
		id: 'administration.records.audits.panel.other.events',
		defaultMessage: 'Other events about this person',
		description: 'In an event’s panel: narrows the list to everything about the same person.'
	}),
	auditsPanelOpenNamed: defineMessage({
		id: 'administration.records.audits.panel.open.named',
		defaultMessage: 'Open {name}',
		description: 'In an event’s panel: opens the page of the person who did it.'
	}),
	auditsPanelOtherEventsBy: defineMessage({
		id: 'administration.records.audits.panel.other.events.by',
		defaultMessage: 'Other events by {name}',
		description: 'In an event’s panel: narrows the list to everything else that person did.'
	}),
	auditsPanelThisPerson: defineMessage({
		id: 'administration.records.audits.panel.this.person',
		defaultMessage: 'This person',
		description: 'The About filter’s value when the person’s name can’t be read.'
	}),
	auditsPanelOpenPerson: defineMessage({
		id: 'administration.audits.panel.open.person',
		defaultMessage: 'Open the person',
		description: 'Opens the page of the person an event is about.'
	}),
	auditsFind: defineMessage({
		id: 'administration.records.audits.find',
		defaultMessage: 'Filter by action, such as user.disable',
		description: 'Search field above the audit events; the server matches the whole action.'
	}),
	auditsShow: defineMessage({
		id: 'administration.records.audits.show',
		defaultMessage: 'Show',
		description: 'Filter: changes only or every event.'
	}),
	auditsChanges: defineMessage({
		id: 'administration.records.audits.changes',
		defaultMessage: 'Changes',
		description: 'Filter choice: only events that changed something.'
	}),
	auditsEverything: defineMessage({
		id: 'administration.records.audits.everything',
		defaultMessage: 'Every event',
		description: 'Filter choice: every event, including reads.'
	}),
	auditsTable: defineMessage({
		id: 'administration.records.audits.table',
		defaultMessage: 'Audit events',
		description: 'Accessible name of the audit table.'
	}),
	auditsEvent: defineMessage({
		id: 'administration.records.audits.column.event',
		defaultMessage: 'What happened',
		description: 'Audit column.'
	}),
	auditsActor: defineMessage({
		id: 'administration.records.audits.column.actor',
		defaultMessage: 'By',
		description: 'Audit column: who did it.'
	}),
	auditsEventFilter: defineMessage({
		id: 'administration.records.audits.filter.event.label',
		defaultMessage: 'Event',
		description: 'Audits filter by kind of change.'
	}),
	auditsEventAny: defineMessage({
		id: 'administration.records.audits.filter.event.any',
		defaultMessage: 'Any',
		description: 'Audits filter choice: every kind of change.'
	}),
	auditsEventSignIn: defineMessage({
		id: 'administration.records.audits.filter.event.signin',
		defaultMessage: 'Sign-in and two-step',
		description: 'Audits filter choice: sign-ins and two-step verification.'
	}),
	auditsEventPeople: defineMessage({
		id: 'administration.records.audits.filter.event.people',
		defaultMessage: 'People and accounts',
		description: 'Audits filter choice: accounts, invitations, sessions and tokens.'
	}),
	auditsEventAccess: defineMessage({
		id: 'administration.records.audits.filter.event.access',
		defaultMessage: 'Roles and access',
		description: 'Audits filter choice: roles, grants and the access policy.'
	}),
	auditsEventStructure: defineMessage({
		id: 'administration.records.audits.filter.event.structure',
		defaultMessage: 'Structure and classes',
		description: 'Audits filter choice: units, programmes, classes and periods.'
	}),
	auditsEventExams: defineMessage({
		id: 'administration.records.audits.filter.event.exams',
		defaultMessage: 'Exams and results',
		description: 'Audits filter choice: exams, sittings and results.'
	}),
	auditsEventRecords: defineMessage({
		id: 'administration.records.audits.filter.event.records',
		defaultMessage: 'Records and operations',
		description: 'Audits filter choice: retention, jobs and mail.'
	}),
	auditsBy: defineMessage({
		id: 'administration.records.audits.filter.by',
		defaultMessage: 'By',
		description: 'Audits filter: who did it.'
	}),
	auditsAbout: defineMessage({
		id: 'administration.records.audits.filter.about',
		defaultMessage: 'About',
		description: 'Audits filter: to whom it happened.'
	}),
	auditsAnyone: defineMessage({
		id: 'administration.records.audits.filter.anyone',
		defaultMessage: 'Anyone',
		description: 'The value of the By and About filters with nobody chosen.'
	}),
	auditsOutcomeAny: defineMessage({
		id: 'administration.records.audits.outcome.any',
		defaultMessage: 'Any outcome',
		description: 'Audits filter choice: allowed and refused events.'
	}),
	auditsOutcome: defineMessage({
		id: 'administration.records.audits.column.outcome',
		defaultMessage: 'Outcome',
		description: 'Audit column.'
	}),
	auditsWhen: defineMessage({
		id: 'administration.records.audits.column.when',
		defaultMessage: 'When',
		description: 'Audit column.'
	}),
	auditsSystem: defineMessage({
		id: 'administration.records.audits.system',
		defaultMessage: 'Proctor',
		description: 'An event with no person behind it.'
	}),
	auditsEmpty: defineMessage({
		id: 'administration.records.audits.empty',
		defaultMessage: 'No events yet',
		description: 'Title of the empty Audits list.'
	}),
	auditsEmptyText: defineMessage({
		id: 'administration.records.audits.empty.text',
		defaultMessage: 'Changes people make at your institution show here as they happen.',
		description: 'Explains the empty Audits list.'
	}),
	auditsNoMatch: defineMessage({
		id: 'administration.records.audits.empty.filtered',
		defaultMessage: 'Nothing in this period',
		description: 'Title when no event falls in the chosen period.'
	}),
	auditsNoMatchText: defineMessage({
		id: 'administration.records.audits.empty.filtered.text',
		defaultMessage: 'Choose a longer period to see older events.',
		description: 'Explains how to see older audit events.'
	}),
	retentionSubmissionsDescription: defineMessage({
		id: 'administration.retention.submissions.description',
		defaultMessage: '0 keeps it with no expiry. Work that supports integrity evidence stays with it.',
		description: 'Under Submissions and results.'
	}),
	retentionIntegrityDescription: defineMessage({
		id: 'administration.retention.integrity.description',
		defaultMessage: 'Evidence, reviews and released remarks. 0 means no period is set, and they aren’t retired.',
		description: 'Under Integrity evidence.'
	}),
	retentionBrowserDescription: defineMessage({
		id: 'administration.retention.browser.description',
		defaultMessage: '0 means no period is set, and it isn’t retired.',
		description: 'Under Browser activity.'
	}),
	retentionSecurityDescription: defineMessage({
		id: 'administration.retention.security.description',
		defaultMessage: 'What Proctor Desktop checked during each attempt. 0 means no period is set.',
		description: 'Under Security records.'
	}),
	retentionExportsDescription: defineMessage({
		id: 'administration.retention.exports.description',
		defaultMessage: 'How long a prepared export can be downloaded, from 1 to 7. 0 means no export can be made.',
		description: 'Under Exports.'
	}),
	retentionAuditDescription: defineMessage({
		id: 'administration.retention.audit.description',
		defaultMessage: 'Counted from each event. 0 keeps them with no expiry.',
		description: 'Under Audits.'
	}),
	retentionBefore: defineMessage({
		id: 'administration.retention.before',
		defaultMessage: 'Before anything is retired',
		description: 'Section of what happens before records are deleted.'
	}),
	retentionGraceDescription: defineMessage({
		id: 'administration.retention.grace.description',
		defaultMessage: 'Each record waits this long once it’s due. Cleanup can’t be approved while it’s 0.',
		description: 'Under Grace period.'
	}),
	retentionNoticesDescription: defineMessage({
		id: 'administration.retention.notices.description',
		defaultMessage: 'Exam managers and operators are always told when records enter grace.',
		description: 'Under Tell candidates first.'
	}),
	retentionPolicy: defineMessage({
		id: 'administration.records.retention.policy',
		defaultMessage: 'Kept after a sitting’s records are completed',
		description: 'Section with the retention periods.'
	}),
	retentionSubmissionWork: defineMessage({
		id: 'administration.records.retention.submissions',
		defaultMessage: 'Submission work',
		description: 'Retention period.'
	}),
	retentionIntegrityEvidence: defineMessage({
		id: 'administration.records.retention.integrity',
		defaultMessage: 'Integrity evidence',
		description: 'Retention period.'
	}),
	retentionBrowser: defineMessage({
		id: 'administration.records.retention.browser',
		defaultMessage: 'Browser activity',
		description: 'Retention period.'
	}),
	retentionSecurity: defineMessage({
		id: 'administration.records.retention.security',
		defaultMessage: 'Security records',
		description: 'Retention period.'
	}),
	retentionAudit: defineMessage({
		id: 'administration.records.retention.audit',
		defaultMessage: 'Audit events',
		description: 'Retention period.'
	}),
	retentionExports: defineMessage({
		id: 'administration.records.retention.exports',
		defaultMessage: 'Export files',
		description: 'Retention period.'
	}),
	retentionGrace: defineMessage({
		id: 'administration.records.retention.grace',
		defaultMessage: 'Grace period',
		description: 'Days records wait after becoming eligible.'
	}),
	retentionNotices: defineMessage({
		id: 'administration.records.retention.notices',
		defaultMessage: 'Tell candidates too',
		description: 'Whether candidates are told when their records will be deleted.'
	}),
	retentionYears: defineMessage({
		id: 'administration.records.retention.years',
		defaultMessage: '{count} years',
		description: 'A number of years records are kept.'
	}),
	retentionYearsOne: defineMessage({
		id: 'administration.records.retention.years.one',
		defaultMessage: '{count} year',
		description: 'One year records are kept.'
	}),
	retentionDaysOne: defineMessage({
		id: 'administration.records.retention.days.one',
		defaultMessage: '{count} day',
		description: 'One day.'
	}),
	retentionDays: defineMessage({
		id: 'administration.records.retention.days',
		defaultMessage: '{count} days',
		description: 'A number of days.'
	}),
	retentionDaysInvalid: defineMessage({
		id: 'administration.records.retention.days.invalid',
		defaultMessage: 'Enter a whole number of days from 0 to 36500.',
		description: 'Error for an invalid number of days.'
	}),
	retentionSaved: defineMessage({
		id: 'administration.records.retention.saved',
		defaultMessage: 'The retention policy is saved',
		description: 'Toast after saving the policy.'
	}),
	retentionCleanup: defineMessage({
		id: 'administration.records.retention.cleanup',
		defaultMessage: 'Cleanup',
		description: 'Section with whether eligible records are deleted.'
	}),
	retentionReceipts: defineMessage({
		id: 'administration.records.retention.receipts',
		defaultMessage: 'Retirement receipts',
		description: 'Category of records.'
	}),
	retentionRecordCountOne: defineMessage({
		id: 'administration.records.retention.record.count.one',
		defaultMessage: '{count} record',
		description: 'How many records of one kind cleanup deletes. One record.'
	}),
	retentionRecordCount: defineMessage({
		id: 'administration.records.retention.record.count',
		defaultMessage: '{count} records',
		description: 'How many records of one kind cleanup deletes.'
	}),
	retentionOnHold: defineMessage({
		id: 'administration.records.retention.on.hold',
		defaultMessage: 'On hold',
		description: 'Label of the records a hold keeps from cleanup.'
	}),
	retentionRecordsKeptOne: defineMessage({
		id: 'administration.records.retention.records.kept.one',
		defaultMessage: '{count} record · kept',
		description: 'One record a hold keeps from cleanup.'
	}),
	retentionRecordsKept: defineMessage({
		id: 'administration.records.retention.records.kept',
		defaultMessage: '{count} records · kept',
		description: 'How many records a hold keeps from cleanup.'
	}),
	retentionCheckHolds: defineMessage({
		id: 'administration.records.retention.check.holds',
		defaultMessage:
			'Proctor checked these a moment ago. The check holds for {minutes} minutes; after that it checks again.',
		description: 'Note in the cleanup confirmation: how long the preview stays valid.'
	}),
	retentionCannotUndo: defineMessage({
		id: 'administration.records.retention.enable.final',
		defaultMessage: 'This can’t be undone.',
		description: 'Last line of the cleanup confirmation.'
	}),
	retentionEnableTitle: defineMessage({
		id: 'administration.records.retention.enable.title',
		defaultMessage: 'Approve cleanup for revision {revision}?',
		description: 'Confirmation title before turning cleanup on.'
	}),
	retentionEnableBody: defineMessage({
		id: 'administration.records.retention.enable.body',
		defaultMessage:
			'Records past their retention period are deleted. Once deleted, they can’t be recovered, by you or by Proctor. Records on hold aren’t touched.',
		description: 'Confirmation body before turning cleanup on.'
	}),
	retentionEnableConfirm: defineMessage({
		id: 'administration.records.retention.enable.confirm',
		defaultMessage: 'Approve cleanup',
		description: 'Confirms turning cleanup on.'
	}),
	retentionPause: defineMessage({
		id: 'administration.records.retention.pause',
		defaultMessage: 'Pause cleanup',
		description: 'Pauses automatic cleanup.'
	}),
	auditsPeriod: defineMessage({
		id: 'administration.audits.period',
		defaultMessage: 'Period',
		description: 'Filter of how far back the audit log reaches.'
	}),
	auditsPeriodDay: defineMessage({
		id: 'administration.audits.period.day',
		defaultMessage: 'Last 24 hours',
		description: 'The audit log shows the last day.'
	}),
	auditsPeriodWeek: defineMessage({
		id: 'administration.audits.period.week',
		defaultMessage: 'Last 7 days',
		description: 'The audit log shows the last week.'
	}),
	auditsPeriodMonth: defineMessage({
		id: 'administration.audits.period.month',
		defaultMessage: 'Last 30 days',
		description: 'The audit log shows the last month.'
	}),
	auditsPeriodAny: defineMessage({
		id: 'administration.audits.period.any',
		defaultMessage: 'Any time',
		description: 'The audit log shows everything.'
	}),
	auditsNote: defineMessage({
		id: 'administration.audits.note',
		defaultMessage:
			'Each line is written by Proctor, naming who did what. The line under it is the reason they gave, when there is one.',
		description: 'Explains the audit list above its table.'
	}),
	auditsWhere: defineMessage({
		id: 'administration.audits.where',
		defaultMessage: 'From',
		description: 'Column of the app and address an event came from.'
	}),
	auditsReason: defineMessage({
		id: 'administration.audits.reason',
		defaultMessage: 'Reason: {reason}',
		description: 'Under an event: why an administrator did it.'
	}),
	clientDesktop: defineMessage({
		id: 'administration.client.desktop',
		defaultMessage: 'Proctor Desktop',
		description: 'An event that came from Proctor Desktop.'
	}),
	clientBrowser: defineMessage({
		id: 'administration.client.browser',
		defaultMessage: 'Web browser',
		description: 'An event that came from a web browser.'
	}),
	clientCommandLine: defineMessage({
		id: 'administration.client.cli',
		defaultMessage: 'Command line',
		description: 'An event that came from the command-line tool.'
	}),
	auditsExport: defineMessage({
		id: 'administration.audits.export',
		defaultMessage: 'Export',
		description: 'Header button: export the listed audit events to a file.'
	}),
	auditsExportTitle: defineMessage({
		id: 'administration.audits.export.title',
		defaultMessage: 'Export audits',
		description: 'Title of the export dialog.'
	}),
	auditsExportBody: defineMessage({
		id: 'administration.audits.export.body',
		defaultMessage:
			'A file of the events this list shows, with the same filters. Proctor prepares it while you keep working, and records the export in the audits.',
		description: 'What exporting audits does.'
	}),
	auditsExportOtherFilters: defineMessage({
		id: 'administration.audits.export.other',
		defaultMessage: 'Other filters',
		description: 'Fact: the filters besides period and what is shown.'
	}),
	auditsExportNone: defineMessage({
		id: 'administration.audits.export.none',
		defaultMessage: 'None',
		description: 'No other filter is set.'
	}),
	auditsExportEvents: defineMessage({
		id: 'administration.audits.export.events',
		defaultMessage: 'Events',
		description: 'Fact: how many events the export holds.'
	}),
	auditsExportDownload: defineMessage({
		id: 'administration.audits.export.download',
		defaultMessage: 'Download',
		description: 'Fact: who may download the file, and until when.'
	}),
	auditsExportOnlyYouUntil: defineMessage({
		id: 'administration.audits.export.only.you.until',
		defaultMessage: 'Only you, until {date}',
		description: 'Only the person exporting can download it, until a date.'
	}),
	auditsExportOnlyYou: defineMessage({
		id: 'administration.audits.export.only.you',
		defaultMessage: 'Only you',
		description: 'Only the person exporting can download it.'
	}),
	auditsExportFormat: defineMessage({
		id: 'administration.audits.export.format',
		defaultMessage: 'Format',
		description: 'Field: the file format.'
	}),
	auditsExportCsv: defineMessage({
		id: 'administration.audits.export.csv',
		defaultMessage: 'CSV',
		description: 'The CSV file format.'
	}),
	auditsExportJsonl: defineMessage({
		id: 'administration.audits.export.jsonl',
		defaultMessage: 'JSON Lines',
		description: 'The JSON Lines file format.'
	}),
	auditsExportFormatHint: defineMessage({
		id: 'administration.audits.export.format.hint',
		defaultMessage: 'CSV opens in a spreadsheet. JSON Lines suits other tools.',
		description: 'Which format to choose.'
	}),
	auditsExportConfirm: defineMessage({
		id: 'administration.audits.export.confirm',
		defaultMessage: 'Export {count} events',
		description: 'Button: export this many events.'
	}),
	auditsExportConfirmOne: defineMessage({
		id: 'administration.audits.export.confirm.one',
		defaultMessage: 'Export {count} event',
		description: 'Button: export one event.'
	}),
	auditsExportConfirmSome: defineMessage({
		id: 'administration.audits.export.confirm.some',
		defaultMessage: 'Export events',
		description: 'Button: export when the count isn’t known.'
	}),
	auditsExportTooManyTitle: defineMessage({
		id: 'administration.audits.export.too.many.title',
		defaultMessage: 'Too many events for one export',
		description: 'Title when the selection is over the export limit.'
	}),
	auditsExportTooManyBody: defineMessage({
		id: 'administration.audits.export.too.many.body',
		defaultMessage:
			'One export holds up to {limit} events. Choose a shorter period or narrow the filters, then export again.',
		description: 'Why nothing was exported.'
	}),
	auditsExportTooManyNote: defineMessage({
		id: 'administration.audits.export.too.many.note',
		defaultMessage:
			'These filters match more than {limit} events, more than one file can hold.',
		description: 'The refusal, inside the dialog.'
	}),
	auditsExportMoreThan: defineMessage({
		id: 'administration.audits.export.more.than',
		defaultMessage: 'More than {limit}',
		description: 'An event count over the export limit.'
	}),
	auditsExportPreparing: defineMessage({
		id: 'administration.audits.export.preparing',
		defaultMessage: 'Preparing your audit export',
		description: 'Toast while the file is built.'
	}),
	auditsExportPreparingBody: defineMessage({
		id: 'administration.audits.export.preparing.body',
		defaultMessage:
			'{events} · {format}. You can keep working; it’s usually ready within a minute.',
		description: 'What is being prepared.'
	}),
	auditsExportReady: defineMessage({
		id: 'administration.audits.export.ready',
		defaultMessage: 'Your audit export is ready',
		description: 'Toast once the file can be saved.'
	}),
	auditsExportReadyBody: defineMessage({
		id: 'administration.audits.export.ready.body',
		defaultMessage: '{events} · {format} · Until {date}. Only you can download it.',
		description: 'What is ready and until when.'
	}),
	auditsExportSave: defineMessage({
		id: 'administration.audits.export.save',
		defaultMessage: 'Save file…',
		description: 'Button: choose where to save the export.'
	}),
	auditsExportSaved: defineMessage({
		id: 'administration.audits.export.saved',
		defaultMessage: 'Audit export saved',
		description: 'Toast once the file is saved.'
	}),
	auditsExportSavedBody: defineMessage({
		id: 'administration.audits.export.saved.body',
		defaultMessage: '{file} · In {folder}',
		description: 'The saved file and the folder it is in.'
	}),
	auditsExportShowFinder: defineMessage({
		id: 'administration.audits.export.show.finder',
		defaultMessage: 'Show in Finder',
		description: 'Button on macOS: show the saved file.'
	}),
	auditsExportShowFolder: defineMessage({
		id: 'administration.audits.export.show.folder',
		defaultMessage: 'Show in folder',
		description: 'Button: show the saved file in its folder.'
	}),
	auditsExportFailed: defineMessage({
		id: 'administration.audits.export.failed',
		defaultMessage: 'The audit export couldn’t be prepared',
		description: 'Toast when the file could not be built.'
	}),
	auditsExportFailedBody: defineMessage({
		id: 'administration.audits.export.failed.body',
		defaultMessage: 'Nothing was saved. Try again; if it fails again, Jobs shows why.',
		description: 'What to do when an export failed.'
	}),
	auditsExportExpired: defineMessage({
		id: 'administration.audits.export.expired',
		defaultMessage: 'This audit export has expired',
		description: 'Toast when the file can no longer be downloaded.'
	}),
	auditsExportExpiredBody: defineMessage({
		id: 'administration.audits.export.expired.body',
		defaultMessage: 'It can no longer be downloaded. Export again for a new file.',
		description: 'What to do once an export expired.'
	}),
	auditsExportAgain: defineMessage({
		id: 'administration.audits.export.again',
		defaultMessage: 'Export again',
		description: 'Button: start a new export.'
	}),
	auditsExportEventCount: defineMessage({
		id: 'administration.audits.export.event.count',
		defaultMessage: '{count} events',
		description: 'How many events a file holds.'
	}),
	auditsExportEventCountOne: defineMessage({
		id: 'administration.audits.export.event.count.one',
		defaultMessage: '{count} event',
		description: 'How many events a file holds, for one.'
	}),
	auditsExportFileName: defineMessage({
		id: 'administration.audits.export.file.name',
		defaultMessage: '{institution} audits {date}',
		description: 'Suggested file name, naming the institution.'
	}),
	auditsExportFileNameGeneric: defineMessage({
		id: 'administration.audits.export.file.name.generic',
		defaultMessage: 'Audits {date}',
		description: 'Suggested file name.'
	}),
	retentionClock: defineMessage({
		id: 'administration.retention.clock',
		defaultMessage: 'Kept on their own clock',
		description: 'Section of periods counted from each record itself.'
	}),
	retentionChangedFromDays: defineMessage({
		id: 'administration.retention.changed.from.days',
		defaultMessage: 'Changed from {value}. {description}',
		description: 'A changed period’s description: its saved value, then what it means.'
	}),
	retentionDaysUnit: defineMessage({
		id: 'administration.retention.days.unit',
		defaultMessage: 'days',
		description: 'Unit after a typed number of days.'
	}),
	retentionDaysUnitOne: defineMessage({
		id: 'administration.retention.days.unit.one',
		defaultMessage: 'day',
		description: 'Unit after a typed 1.'
	}),
	retentionDaysYears: defineMessage({
		id: 'administration.retention.days.years',
		defaultMessage: 'days ({years})',
		description: 'Unit after a typed number of days that is whole years, as "days (6 years)".'
	}),
	retentionExportDaysInvalid: defineMessage({
		id: 'administration.retention.export.invalid',
		defaultMessage: 'Enter a whole number of days from 0 to 7.',
		description: 'Error under Export files.'
	}),
	retentionRevision: defineMessage({
		id: 'administration.retention.revision',
		defaultMessage: 'Revision {revision}',
		description: 'Record line: the policy revision.'
	}),
	retentionChangedOn: defineMessage({
		id: 'administration.retention.changed.on',
		defaultMessage: 'Changed on {date}',
		description: 'Record line: when the policy last changed.'
	}),
	retentionWordOn: defineMessage({
		id: 'administration.retention.word.on',
		defaultMessage: 'Cleanup on',
		description: 'Record line: cleanup is approved and running.'
	}),
	retentionWordPaused: defineMessage({
		id: 'administration.retention.word.paused',
		defaultMessage: 'Cleanup paused',
		description: 'Record line: cleanup was paused.'
	}),
	retentionWordWaiting: defineMessage({
		id: 'administration.retention.word.waiting',
		defaultMessage: 'Cleanup waits for approval',
		description: 'Record line: nobody approved cleanup for this revision.'
	}),
	retentionBannerWaiting: defineMessage({
		id: 'administration.retention.banner.waiting',
		defaultMessage: 'Cleanup isn’t approved, so nothing is retired under revision {revision}.',
		description: 'Banner while cleanup waits for approval.'
	}),
	retentionBannerWaitingAction: defineMessage({
		id: 'administration.retention.banner.waiting.action',
		defaultMessage: 'See what cleanup would retire',
		description: 'Banner button that counts what cleanup would retire.'
	}),
	retentionBannerPaused: defineMessage({
		id: 'administration.retention.banner.paused',
		defaultMessage: 'Cleanup is paused: nothing new is scheduled. Records already in grace keep waiting and are retired when it ends.',
		description: 'Banner while cleanup is paused.'
	}),
	retentionBannerPausedAction: defineMessage({
		id: 'administration.retention.banner.paused.action',
		defaultMessage: 'Turn cleanup back on',
		description: 'Banner button that counts again and approves cleanup.'
	}),
	retentionBannerSaving: defineMessage({
		id: 'administration.retention.banner.saving',
		defaultMessage: 'Saving makes revision {next}. Cleanup was approved for revision {revision}, so it stops until someone approves revision {next}.',
		description: 'Banner while the policy has unsaved changes and cleanup was approved.'
	}),
	retentionBannerSavingPlain: defineMessage({
		id: 'administration.retention.banner.saving.plain',
		defaultMessage: 'Saving makes revision {next}.',
		description: 'Banner while the policy has unsaved changes.'
	}),
	retentionSaveChanges: defineMessage({
		id: 'administration.retention.save.changes',
		defaultMessage: 'Save {count} changes',
		description: 'Saves the changed periods.'
	}),
	retentionSaveChangesOne: defineMessage({
		id: 'administration.retention.save.changes.one',
		defaultMessage: 'Save {count} change',
		description: 'Saves the one changed period.'
	}),
	retentionCleanupWaiting: defineMessage({
		id: 'administration.retention.cleanup.waiting',
		defaultMessage: 'Not approved',
		description: 'Cleanup row title while nobody approved it.'
	}),
	retentionCleanupWaitingText: defineMessage({
		id: 'administration.retention.cleanup.waiting.text',
		defaultMessage: 'Count what cleanup would retire under this revision, then approve it.',
		description: 'Under Not approved.'
	}),
	retentionCleanupOn: defineMessage({
		id: 'administration.retention.cleanup.on',
		defaultMessage: 'On for revision {revision}',
		description: 'Cleanup row title while it runs.'
	}),
	retentionCleanupOnText: defineMessage({
		id: 'administration.retention.cleanup.on.text',
		defaultMessage: 'Approved on {date}. Saving a new revision stops it until that one is approved.',
		description: 'Under On for revision N.'
	}),
	retentionCleanupPaused: defineMessage({
		id: 'administration.retention.cleanup.paused',
		defaultMessage: 'Paused',
		description: 'Cleanup row title while it is paused.'
	}),
	retentionCleanupPausedText: defineMessage({
		id: 'administration.retention.cleanup.paused.text',
		defaultMessage: 'Approved for revision {revision}, then paused on {date}.',
		description: 'Under Paused.'
	}),
	retentionCountApprove: defineMessage({
		id: 'administration.retention.cleanup.count',
		defaultMessage: 'Count and approve',
		description: 'Counts what cleanup would retire, to approve it.'
	}),
	retentionPauseShort: defineMessage({
		id: 'administration.retention.cleanup.pause',
		defaultMessage: 'Pause',
		description: 'Pauses cleanup.'
	}),
	retentionTurnOn: defineMessage({
		id: 'administration.retention.cleanup.turn.on',
		defaultMessage: 'Turn on',
		description: 'Counts again to turn paused cleanup back on.'
	}),
	retentionReviewTitle: defineMessage({
		id: 'administration.retention.review.title',
		defaultMessage: 'Records cleanup could retire',
		description: 'Heading while reviewing what cleanup would retire.'
	}),
	retentionReviewDescription: defineMessage({
		id: 'administration.retention.review.description',
		defaultMessage: 'Counted with revision {revision} of the policy. Nothing is deleted until you approve cleanup.',
		description: 'Under Records cleanup could retire.'
	}),
	retentionCountedAt: defineMessage({
		id: 'administration.retention.review.counted',
		defaultMessage: 'Counted {when}',
		description: 'Record line: when the count was made.'
	}),
	retentionUsableUntil: defineMessage({
		id: 'administration.retention.review.until',
		defaultMessage: 'Usable until {time}',
		description: 'Record line: until when the count can approve cleanup.'
	}),
	retentionApprove: defineMessage({
		id: 'administration.retention.review.approve',
		defaultMessage: 'Approve cleanup',
		description: 'Approves cleanup from this count.'
	}),
	retentionReviewBanner: defineMessage({
		id: 'administration.retention.review.banner',
		defaultMessage: 'Approving starts cleanup for revision {revision}. Each record first waits {grace} in grace, and candidates are told; then it’s retired. Holds keep their records whatever happens.',
		description: 'Banner on the count, when candidates are told.'
	}),
	retentionReviewBannerQuiet: defineMessage({
		id: 'administration.retention.review.banner.quiet',
		defaultMessage: 'Approving starts cleanup for revision {revision}. Each record first waits {grace} in grace; then it’s retired. Holds keep their records whatever happens.',
		description: 'Banner on the count, when candidates aren’t told.'
	}),
	retentionExamRecords: defineMessage({
		id: 'administration.retention.review.exam',
		defaultMessage: 'Exam records',
		description: 'Table of a submission’s kinds of records.'
	}),
	retentionExamRecordsNote: defineMessage({
		id: 'administration.retention.review.exam.note',
		defaultMessage: 'Each submission has four kinds of records, each on its own clock from the sitting’s records completion. A record is counted once, under the first reason it stays.',
		description: 'Under Exam records.'
	}),
	retentionAuditRecords: defineMessage({
		id: 'administration.retention.review.audit',
		defaultMessage: 'Audits and receipts',
		description: 'Table of audit events and receipts.'
	}),
	retentionColumnRecords: defineMessage({
		id: 'administration.retention.review.column.records',
		defaultMessage: 'Records',
		description: 'Column heading: the kind of record.'
	}),
	retentionCouldGo: defineMessage({
		id: 'administration.retention.review.column.eligible',
		defaultMessage: 'Could go now',
		description: 'Column heading: records cleanup could retire now.'
	}),
	retentionNotOver: defineMessage({
		id: 'administration.retention.review.column.awaiting',
		defaultMessage: 'Period not over',
		description: 'Column heading: records still inside their period.'
	}),
	retentionColumnHeld: defineMessage({
		id: 'administration.retention.review.column.held',
		defaultMessage: 'Held',
		description: 'Column heading: records a hold keeps.'
	}),
	retentionColumnTotal: defineMessage({
		id: 'administration.retention.review.column.total',
		defaultMessage: 'Total',
		description: 'Column heading: every record of the kind.'
	}),
	retentionIntegrityRecords: defineMessage({
		id: 'administration.retention.review.integrity',
		defaultMessage: 'Integrity records',
		description: 'A kind of record: evidence, reviews and remarks.'
	}),
	retentionAuditCounted: defineMessage({
		id: 'administration.retention.review.audit.counted',
		defaultMessage: 'Counted from each event',
		description: 'Under Audit events.'
	}),
	retentionReceiptsDetail: defineMessage({
		id: 'administration.retention.review.receipts.detail',
		defaultMessage: 'One for each record cleanup retires',
		description: 'Under Retirement receipts.'
	})
});
