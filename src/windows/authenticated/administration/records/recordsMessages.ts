/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../vs/base/common/localization.js';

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
		defaultMessage: 'Counted from when the sitting closes.',
		description: 'Under Submissions and results.'
	}),
	retentionIntegrityDescription: defineMessage({
		id: 'administration.retention.integrity.description',
		defaultMessage: 'Counted from when its review is final.',
		description: 'Under Integrity evidence.'
	}),
	retentionBrowserDescription: defineMessage({
		id: 'administration.retention.browser.description',
		defaultMessage: 'Counted from when the sitting closes.',
		description: 'Under Browser activity.'
	}),
	retentionSecurityDescription: defineMessage({
		id: 'administration.retention.security.description',
		defaultMessage: 'What the computer checks recorded during each sitting.',
		description: 'Under Security records.'
	}),
	retentionExportsDescription: defineMessage({
		id: 'administration.retention.exports.description',
		defaultMessage: 'How long a prepared file stays ready to download.',
		description: 'Under Exports.'
	}),
	retentionAuditDescription: defineMessage({
		id: 'administration.retention.audit.description',
		defaultMessage: 'What happened, and who did it.',
		description: 'Under Audits.'
	}),
	retentionBefore: defineMessage({
		id: 'administration.retention.before',
		defaultMessage: 'Before anything is deleted',
		description: 'Section of what happens before records are deleted.'
	}),
	retentionAutomatic: defineMessage({
		id: 'administration.retention.automatic',
		defaultMessage: 'Delete automatically',
		description: 'Whether cleanup deletes due records by itself.'
	}),
	retentionAutomaticOff: defineMessage({
		id: 'administration.retention.automatic.off',
		defaultMessage: 'Off: cleanup waits until an administrator approves what it would delete.',
		description: 'Under Delete automatically, while it is off.'
	}),
	retentionAutomaticOn: defineMessage({
		id: 'administration.retention.automatic.on',
		defaultMessage: 'On: due records are deleted after the grace period.',
		description: 'Under Delete automatically, while it is on.'
	}),
	retentionGraceDescription: defineMessage({
		id: 'administration.retention.grace.description',
		defaultMessage: 'Records stay this long after they become due.',
		description: 'Under Grace period.'
	}),
	retentionNoticesDescription: defineMessage({
		id: 'administration.retention.notices.description',
		defaultMessage: 'Candidates hear before their work is deleted.',
		description: 'Under Tell candidates first.'
	}),
	retentionChangedFromShort: defineMessage({
		id: 'administration.retention.changed.from.short',
		defaultMessage: 'Changed from “{value}”.',
		description: 'Under a changed period: what it was.'
	}),
	retentionPolicy: defineMessage({
		id: 'administration.records.retention.policy',
		defaultMessage: 'How long records are kept',
		description: 'Section with the retention periods.'
	}),
	retentionSubmissions: defineMessage({
		id: 'administration.records.retention.submissions',
		defaultMessage: 'Submissions and results',
		description: 'Retention period.'
	}),
	retentionIntegrity: defineMessage({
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
		defaultMessage: 'Audits',
		description: 'Retention period.'
	}),
	retentionExports: defineMessage({
		id: 'administration.records.retention.exports',
		defaultMessage: 'Exports',
		description: 'Retention period.'
	}),
	retentionExportsOff: defineMessage({
		id: 'administration.records.retention.exports.off',
		defaultMessage: 'Off',
		description: 'An export lifetime of zero days: nobody can export.'
	}),
	retentionGrace: defineMessage({
		id: 'administration.records.retention.grace',
		defaultMessage: 'Grace period',
		description: 'Days records wait after becoming eligible.'
	}),
	retentionNotices: defineMessage({
		id: 'administration.records.retention.notices',
		defaultMessage: 'Tell candidates first',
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
	retentionNever: defineMessage({
		id: 'administration.records.retention.never',
		defaultMessage: 'Kept until deleted by hand',
		description: 'A retention period of zero days.'
	}),
	retentionOn: defineMessage({
		id: 'administration.records.retention.on',
		defaultMessage: 'On',
		description: 'A setting that is on.'
	}),
	retentionOff: defineMessage({
		id: 'administration.records.retention.off',
		defaultMessage: 'Off',
		description: 'A setting that is off.'
	}),
	retentionEdit: defineMessage({
		id: 'administration.records.retention.edit',
		defaultMessage: 'Edit',
		description: 'Edits the retention policy.'
	}),
	retentionEditTitle: defineMessage({
		id: 'administration.records.retention.edit.title',
		defaultMessage: 'How long records are kept',
		description: 'Title of the retention policy dialog.'
	}),
	retentionDaysHint: defineMessage({
		id: 'administration.records.retention.days.hint',
		defaultMessage: 'Whole days. 0 keeps them until deleted by hand.',
		description: 'Hint under a retention period.'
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
	retentionPreviewing: defineMessage({
		id: 'administration.records.retention.draft.banner',
		defaultMessage:
			'Previewing a change to how long records are kept. Nothing is saved until you apply it.',
		description: 'Banner while a retention policy change is previewed.'
	}),
	retentionDiscard: defineMessage({
		id: 'administration.records.retention.draft.discard',
		defaultMessage: 'Discard',
		description: 'Drops the previewed retention change.'
	}),
	retentionApply: defineMessage({
		id: 'administration.records.retention.draft.apply',
		defaultMessage: 'Apply',
		description: 'Saves the previewed retention change.'
	}),
	retentionChangedFrom: defineMessage({
		id: 'administration.records.retention.draft.changed',
		defaultMessage: 'Changed from {value}',
		description: 'Note on a previewed setting with its current value.'
	}),
	retentionEffect: defineMessage({
		id: 'administration.records.retention.effect',
		defaultMessage: 'Effect of this change',
		description: 'Section listing what a previewed retention change would do.'
	}),
	retentionEffectSooner: defineMessage({
		id: 'administration.records.retention.effect.sooner',
		defaultMessage: 'Due for deletion {count} days sooner',
		description: 'A period made shorter.'
	}),
	retentionEffectLonger: defineMessage({
		id: 'administration.records.retention.effect.longer',
		defaultMessage: 'Kept {count} days longer',
		description: 'A period made longer.'
	}),
	retentionEffectForever: defineMessage({
		id: 'administration.records.retention.effect.forever',
		defaultMessage: 'Kept until deleted by hand; nothing is deleted automatically',
		description: 'A period set to zero.'
	}),
	retentionEffectNowDeleted: defineMessage({
		id: 'administration.records.retention.effect.now',
		defaultMessage: 'Deleted automatically after {count} days; until now they were kept',
		description: 'A period set from zero to some days.'
	}),
	retentionEffectNoticesOn: defineMessage({
		id: 'administration.records.retention.effect.notices.on',
		defaultMessage: 'Candidates are told before their records are deleted',
		description: 'Candidate notices turned on.'
	}),
	retentionEffectNoticesOff: defineMessage({
		id: 'administration.records.retention.effect.notices.off',
		defaultMessage: 'Candidates are no longer told before their records are deleted',
		description: 'Candidate notices turned off.'
	}),
	retentionEffectNone: defineMessage({
		id: 'administration.records.retention.effect.none',
		defaultMessage: 'This change keeps every setting as it is.',
		description: 'No setting differs.'
	}),
	retentionCleanup: defineMessage({
		id: 'administration.records.retention.cleanup',
		defaultMessage: 'Automatic cleanup',
		description: 'Section with whether eligible records are deleted.'
	}),
	retentionStateDisabled: defineMessage({
		id: 'administration.records.retention.state.disabled',
		defaultMessage: 'Never turned on',
		description: 'Cleanup state.'
	}),
	retentionStateEnabled: defineMessage({
		id: 'administration.records.retention.state.enabled',
		defaultMessage: 'Running',
		description: 'Cleanup state.'
	}),
	retentionStatePaused: defineMessage({
		id: 'administration.records.retention.state.paused',
		defaultMessage: 'Paused',
		description: 'Cleanup state.'
	}),
	retentionState: defineMessage({
		id: 'administration.records.retention.state',
		defaultMessage: 'Cleanup',
		description: 'Cleanup detail.'
	}),
	retentionPreview: defineMessage({
		id: 'administration.records.retention.preview',
		defaultMessage: 'Review cleanup',
		description: 'Asks the server what cleanup would delete.'
	}),
	retentionPreviewTitle: defineMessage({
		id: 'administration.records.retention.preview.title',
		defaultMessage: 'What cleanup would delete',
		description: 'Section with a cleanup preview.'
	}),
	retentionPreviewExpires: defineMessage({
		id: 'administration.records.retention.preview.expires',
		defaultMessage: 'This preview expires {when}.',
		description: 'Description of a cleanup preview.'
	}),
	retentionEligible: defineMessage({
		id: 'administration.records.retention.eligible',
		defaultMessage: '{eligible} of {total} eligible · {held} held',
		description: 'Counts for one kind of record.'
	}),
	retentionWork: defineMessage({
		id: 'administration.records.retention.work',
		defaultMessage: 'Work',
		description: 'Category of records.'
	}),
	retentionReceipts: defineMessage({
		id: 'administration.records.retention.receipts',
		defaultMessage: 'Receipts',
		description: 'Category of records.'
	}),
	retentionEnable: defineMessage({
		id: 'administration.records.retention.enable',
		defaultMessage: 'Turn on cleanup',
		description: 'Turns automatic cleanup on after confirming.'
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
		defaultMessage: 'Turn on automatic cleanup?',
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
		defaultMessage: 'Turn on cleanup',
		description: 'Confirms turning cleanup on.'
	}),
	retentionPause: defineMessage({
		id: 'administration.records.retention.pause',
		defaultMessage: 'Pause cleanup',
		description: 'Pauses automatic cleanup.'
	}),
	retentionChanged: defineMessage({
		id: 'administration.records.retention.changed',
		defaultMessage: 'Cleanup is {state}',
		description: 'Toast after changing cleanup.'
	}),
	retentionNeedsPreview: defineMessage({
		id: 'administration.records.retention.needs.preview',
		defaultMessage: 'Preview cleanup first, then turn it on from the preview.',
		description: 'Note before cleanup can be turned on.'
	}),
	retentionRecords: defineMessage({
		id: 'administration.records.retention.records',
		defaultMessage: 'Records',
		description: 'Section with each submission’s retention.'
	}),
	retentionRecordsEmptyTitle: defineMessage({
		id: 'administration.records.retention.records.empty.title',
		defaultMessage: 'No records are due',
		description: 'Title of an empty section: Shown when there are no records.'
	}),
	retentionRecordsEmpty: defineMessage({
		id: 'administration.records.retention.records.empty',
		defaultMessage:
			'Records show here once their retention period ends. Nothing is deleted until you review it.',
		description: 'Shown when there are no records.'
	}),
	retentionSubmission: defineMessage({
		id: 'administration.records.retention.column.submission',
		defaultMessage: 'Submission',
		description: 'Records column.'
	}),
	retentionCategory: defineMessage({
		id: 'administration.records.retention.column.category',
		defaultMessage: 'Type',
		description: 'Records column.'
	}),
	retentionStatus: defineMessage({
		id: 'administration.records.retention.column.status',
		defaultMessage: 'Status',
		description: 'Records column.'
	}),
	retentionHeld: defineMessage({
		id: 'administration.records.retention.held',
		defaultMessage: 'Held',
		description: 'A record kept by a preservation hold.'
	}),
	retentionEligibleOn: defineMessage({
		id: 'administration.records.retention.eligible.on',
		defaultMessage: 'Eligible {date}',
		description: 'A record that becomes eligible on a date.'
	}),
	retentionRetired: defineMessage({
		id: 'administration.records.retention.retired',
		defaultMessage: 'Deleted {date}',
		description: 'A record already deleted.'
	}),
	retentionKept: defineMessage({
		id: 'administration.records.retention.kept',
		defaultMessage: 'Kept',
		description: 'A record not yet eligible.'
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
	})
});
