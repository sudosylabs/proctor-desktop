/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Plugins pages and Records by exam. */
export const integrationsMessages = Object.freeze({
	integrationsTitle: defineMessage({
		id: 'administration.integrations.title',
		defaultMessage: 'Plugins',
		description: 'Heading of the page of the server’s plugins.'
	}),
	integrationsDescription: defineMessage({
		id: 'administration.integrations.description',
		defaultMessage:
			'Parts compiled into this Proctor server. A plugin’s settings apply on every server at once. Its secrets are kept sealed in Settings › Plugins and need a restart.',
		description: 'Under the Integrations heading.'
	}),
	integrationsTable: defineMessage({
		id: 'administration.integrations.table',
		defaultMessage: 'Plugins',
		description: 'Accessible name of the table of plugins.'
	}),
	integrationsNote: defineMessage({
		id: 'administration.integrations.note',
		defaultMessage:
			'A plugin is turned on or off here, unless it is required. Which plugins exist is decided when the server is built.',
		description: 'Under the table of plugins.'
	}),
	integrationColumn: defineMessage({
		id: 'administration.integrations.column.integration',
		defaultMessage: 'Plugin',
		description: 'Column heading: the plugin’s name.'
	}),
	integrationStatus: defineMessage({
		id: 'administration.integrations.column.status',
		defaultMessage: 'Status',
		description: 'Column heading: On, Off or Couldn’t start.'
	}),
	integrationSaved: defineMessage({
		id: 'administration.integrations.column.saved',
		defaultMessage: 'Settings',
		description: 'Column heading: whether its settings were ever saved.'
	}),
	integrationOn: defineMessage({
		id: 'administration.integrations.on',
		defaultMessage: 'On',
		description: 'A plugin that runs.'
	}),
	integrationOff: defineMessage({
		id: 'administration.integrations.off',
		defaultMessage: 'Off',
		description: 'A plugin that doesn’t run.'
	}),
	integrationFailed: defineMessage({
		id: 'administration.integrations.failed',
		defaultMessage: 'Couldn’t start',
		description: 'A plugin that should run but failed to start on this server.'
	}),
	integrationAlwaysOn: defineMessage({
		id: 'administration.integrations.alwayson',
		defaultMessage: 'Required, always',
		description: 'Second line of a required plugin.'
	}),
	integrationNeverSaved: defineMessage({
		id: 'administration.integrations.neversaved',
		defaultMessage: 'Nothing saved',
		description: 'A plugin nobody has configured.'
	}),
	integrationRevision: defineMessage({
		id: 'administration.integrations.revision',
		defaultMessage: 'Revision {count}',
		description: 'How many times a plugin’s settings were saved.'
	}),
	integrationsEmpty: defineMessage({
		id: 'administration.integrations.empty',
		defaultMessage: 'No plugins',
		description: 'Shown when the server has no plugins.'
	}),
	integrationsEmptyText: defineMessage({
		id: 'administration.integrations.empty.text',
		defaultMessage: 'This server was built without any plugins.',
		description: 'Under No integrations.'
	}),
	integrationsFailedBanner: defineMessage({
		id: 'administration.integrations.failed.banner',
		defaultMessage: '{name} couldn’t start on this server. Open it to see why.',
		description: 'Banner when a plugin failed to start.'
	}),
	integrationsFailedMany: defineMessage({
		id: 'administration.integrations.failed.many',
		defaultMessage:
			'{count} plugins couldn’t start on this server. Open them to see why.',
		description: 'Banner when several plugins failed to start.'
	}),
	integrationOpenSettings: defineMessage({
		id: 'administration.integrations.opensettings',
		defaultMessage: 'Open {name}',
		description: 'Banner action that opens a failed plugin’s settings.'
	}),
	integrationTitle: defineMessage({
		id: 'administration.integration.title',
		defaultMessage: 'Plugin',
		description: 'Heading of a plugin’s page before it is read.'
	}),
	integrationTrail: defineMessage({
		id: 'administration.integration.trail',
		defaultMessage: 'Plugins',
		description: 'The page above a plugin’s settings.'
	}),
	integrationEnabled: defineMessage({
		id: 'administration.integration.enabled',
		defaultMessage: 'Turned on',
		description: 'Setting: whether the plugin runs.'
	}),
	integrationEnabledDescription: defineMessage({
		id: 'administration.integration.enabled.description',
		defaultMessage: 'Whether it runs, on every server at once.',
		description: 'Under Turned on.'
	}),
	integrationRequired: defineMessage({
		id: 'administration.integration.required',
		defaultMessage: '{name} is required, so it always runs and can’t be turned off.',
		description: 'Under Turned on, for a required plugin.'
	}),
	integrationSettings: defineMessage({
		id: 'administration.integration.settings',
		defaultMessage: 'Settings',
		description: 'Section heading over a plugin’s own settings.'
	}),
	integrationNoSettings: defineMessage({
		id: 'administration.integration.nosettings',
		defaultMessage: '{name} has no settings of its own.',
		description: 'When a plugin has no settings.'
	}),
	integrationRaw: defineMessage({
		id: 'administration.integration.raw',
		defaultMessage: 'Settings as JSON',
		description: 'Setting: a plugin’s settings that have no form, as JSON text.'
	}),
	integrationRawDescription: defineMessage({
		id: 'administration.integration.raw.description',
		defaultMessage: 'This integration describes its settings in a way the form can’t draw.',
		description: 'Under Settings as JSON.'
	}),
	integrationRawInvalid: defineMessage({
		id: 'administration.integration.raw.invalid',
		defaultMessage: 'Not a JSON object.',
		description: 'When the JSON settings can’t be read.'
	}),
	integrationList: defineMessage({
		id: 'administration.integration.list',
		defaultMessage: 'Separate values with commas.',
		description: 'Under a setting that holds several values.'
	}),
	integrationNumberInvalid: defineMessage({
		id: 'administration.integration.number.invalid',
		defaultMessage: 'Enter a number.',
		description: 'When a number setting holds something else.'
	}),
	integrationSecretsTitle: defineMessage({
		id: 'administration.integration.secrets.title',
		defaultMessage: 'Secrets',
		description: 'Section heading: where a plugin’s secrets are kept.'
	}),
	integrationSecrets: defineMessage({
		id: 'administration.integration.secrets',
		defaultMessage:
			'Secrets for any plugin are kept sealed in Settings, under Plugins, and need a restart. Proctor never shows them here.',
		description: 'Under Secrets.'
	}),
	integrationSaveChanges: defineMessage({
		id: 'administration.integration.save',
		defaultMessage: 'Save changes',
		description: 'Saves a plugin’s settings.'
	}),
	integrationSavedToast: defineMessage({
		id: 'administration.integration.saved.toast',
		defaultMessage: '{name} saved',
		description: 'Toast after saving a plugin’s settings.'
	}),
	integrationRefused: defineMessage({
		id: 'administration.integration.refused',
		defaultMessage: 'Nothing was saved. {name} checked the settings and refused them.',
		description: 'Banner when a plugin refused its settings.'
	}),
	integrationRefusedField: defineMessage({
		id: 'administration.integration.refused.field',
		defaultMessage: '{name} refused this value.',
		description: 'Under a setting the plugin refused.'
	}),
	integrationNotFound: defineMessage({
		id: 'administration.integration.notfound',
		defaultMessage: 'This integration isn’t on this server.',
		description: 'When a plugin’s page names one the server doesn’t have.'
	}),
	integrationChangedElsewhere: defineMessage({
		id: 'administration.integration.changedelsewhere',
		defaultMessage:
			'Someone else saved these settings while you were editing. Discard your changes to see theirs.',
		description: 'When a save met a newer revision.'
	}),
	integrationYes: defineMessage({
		id: 'administration.integration.yes',
		defaultMessage: 'On',
		description: 'A boolean setting turned on.'
	}),
	retentionRecordsTitle: defineMessage({
		id: 'administration.retention.records.title',
		defaultMessage: 'Records by exam',
		description: 'Heading of the page of each exam’s records.'
	}),
	retentionRecordsDescription: defineMessage({
		id: 'administration.retention.records.description',
		defaultMessage:
			'Where each exam’s records stand: kept, held, due or deleted. File names, answers and evidence are never shown here.',
		description: 'Under Records by exam.'
	}),
	retentionRecordsOpen: defineMessage({
		id: 'administration.retention.records.open',
		defaultMessage: 'Records by exam',
		description: 'Button on Data retention that opens the records by exam.'
	}),
	retentionRecordsTrail: defineMessage({
		id: 'administration.retention.records.trail',
		defaultMessage: 'Data retention',
		description: 'The page above Records by exam.'
	}),
	retentionRecordsDownload: defineMessage({
		id: 'administration.retention.records.download',
		defaultMessage: 'Download CSV',
		description: 'Saves every retention record as CSV.'
	}),
	retentionRecordsSavedToast: defineMessage({
		id: 'administration.retention.records.saved.toast',
		defaultMessage: 'Saved {file} in {folder}',
		description: 'Toast after saving the records CSV.'
	}),
	retentionRecordsTooMany: defineMessage({
		id: 'administration.retention.records.toomany',
		defaultMessage:
			'There are too many submissions for one file. Look through the records here instead.',
		description: 'When the CSV would hold more than the server allows.'
	}),
	retentionRecordsAll: defineMessage({
		id: 'administration.retention.records.all',
		defaultMessage: 'All exams, as of {time}',
		description: 'Heading over the totals.'
	}),
	retentionRecordsAllMore: defineMessage({
		id: 'administration.retention.records.allmore',
		defaultMessage: 'The first {count} exams, as of {time}',
		description: 'Heading over the totals when not every exam was read.'
	}),
	statKept: defineMessage({
		id: 'administration.retention.records.stat.kept',
		defaultMessage: 'Kept',
		description: 'Records inside their retention period.'
	}),
	statKeptDetail: defineMessage({
		id: 'administration.retention.records.stat.kept.detail',
		defaultMessage: 'Inside their retention period',
		description: 'Under Kept.'
	}),
	statDue: defineMessage({
		id: 'administration.retention.records.stat.due',
		defaultMessage: 'Due',
		description: 'Records cleanup could delete now.'
	}),
	statDueDetail: defineMessage({
		id: 'administration.retention.records.stat.due.detail',
		defaultMessage: 'Cleanup can delete them now',
		description: 'Under Due.'
	}),
	statHeld: defineMessage({
		id: 'administration.retention.records.stat.held',
		defaultMessage: 'Held',
		description: 'Records kept by a hold.'
	}),
	statHeldDetail: defineMessage({
		id: 'administration.retention.records.stat.held.detail',
		defaultMessage: 'Kept by a hold',
		description: 'Under Held.'
	}),
	statDeleted: defineMessage({
		id: 'administration.retention.records.stat.deleted',
		defaultMessage: 'Deleted',
		description: 'Records gone from current storage.'
	}),
	statDeletedDetail: defineMessage({
		id: 'administration.retention.records.stat.deleted.detail',
		defaultMessage: 'Gone from current storage',
		description: 'Under Deleted.'
	}),
	retentionByExam: defineMessage({
		id: 'administration.retention.records.byexam',
		defaultMessage: 'By exam',
		description: 'Heading of the table of exams.'
	}),
	retentionByExamNote: defineMessage({
		id: 'administration.retention.records.byexam.note',
		defaultMessage:
			'Each submission’s work, integrity records, browser activity and security records are kept on their own clocks. Deleted means gone from current storage; backups follow their own schedule.',
		description: 'Under the table of exams.'
	}),
	retentionExam: defineMessage({
		id: 'administration.retention.records.column.exam',
		defaultMessage: 'Exam',
		description: 'Column heading: the exam.'
	}),
	retentionSubmissions: defineMessage({
		id: 'administration.retention.records.column.submissions',
		defaultMessage: 'Submissions',
		description: 'Column heading: how many submissions the exam has.'
	}),
	retentionWork: defineMessage({
		id: 'administration.retention.records.column.work',
		defaultMessage: 'Work',
		description: 'Column heading: where the exam’s work stands.'
	}),
	retentionIntegrity: defineMessage({
		id: 'administration.retention.records.column.integrity',
		defaultMessage: 'Integrity',
		description: 'Column heading: where the exam’s integrity records stand.'
	}),
	retentionNext: defineMessage({
		id: 'administration.retention.records.column.next',
		defaultMessage: 'Next step',
		description: 'Column heading: what happens next to the exam’s records.'
	}),
	wordKept: defineMessage({
		id: 'administration.retention.records.word.kept',
		defaultMessage: 'Kept',
		description: 'Status: kept, inside the retention period.'
	}),
	wordDue: defineMessage({
		id: 'administration.retention.records.word.due',
		defaultMessage: 'Due',
		description: 'Status: cleanup could delete them now.'
	}),
	wordHeld: defineMessage({
		id: 'administration.retention.records.word.held',
		defaultMessage: 'Held',
		description: 'Status: kept by a hold.'
	}),
	wordDeleted: defineMessage({
		id: 'administration.retention.records.word.deleted',
		defaultMessage: 'Deleted',
		description: 'Status: gone from current storage.'
	}),
	wordNotSet: defineMessage({
		id: 'administration.retention.records.word.notset',
		defaultMessage: 'Not set',
		description: 'Status: no retention period configured.'
	}),
	nextApproval: defineMessage({
		id: 'administration.retention.records.next.approval',
		defaultMessage: 'Waiting for cleanup to be turned on',
		description: 'Next step: cleanup is off, so due records wait.'
	}),
	nextCleanup: defineMessage({
		id: 'administration.retention.records.next.cleanup',
		defaultMessage: 'Deleted at the next cleanup',
		description: 'Next step: cleanup is on.'
	}),
	nextHeld: defineMessage({
		id: 'administration.retention.records.next.held',
		defaultMessage: 'Kept by a hold',
		description: 'Next step: a hold keeps them.'
	}),
	nextIncomplete: defineMessage({
		id: 'administration.retention.records.next.incomplete',
		defaultMessage: 'Records not completed',
		description: 'Next step: the sitting’s records must be completed first.'
	}),
	nextKept: defineMessage({
		id: 'administration.retention.records.next.kept',
		defaultMessage: 'Inside the retention period',
		description: 'Next step: nothing until the period ends.'
	}),
	nextDeleted: defineMessage({
		id: 'administration.retention.records.next.deleted',
		defaultMessage: 'Deleted',
		description: 'Next step: nothing, they are gone.'
	}),
	nextUnconfigured: defineMessage({
		id: 'administration.retention.records.next.unconfigured',
		defaultMessage: 'No retention period set',
		description: 'Next step: no period is configured.'
	}),
	nextExporting: defineMessage({
		id: 'administration.retention.records.next.exporting',
		defaultMessage: 'Kept while an export is built',
		description: 'Next step: an export protects them.'
	}),
	retentionExamsEmpty: defineMessage({
		id: 'administration.retention.records.empty',
		defaultMessage: 'No exam has records yet',
		description: 'When no exam has records.'
	}),
	retentionExamsEmptyText: defineMessage({
		id: 'administration.retention.records.empty.text',
		defaultMessage: 'Exams appear here once candidates hand in work.',
		description: 'Under No exam has records yet.'
	}),
	integrationRuns: defineMessage({
		id: 'administration.integrations.runs',
		defaultMessage: 'Runs',
		description: 'Column saying whether a plugin should run.'
	}),
	integrationRunning: defineMessage({
		id: 'administration.integrations.running',
		defaultMessage: 'Running',
		description: 'A plugin running on this server.'
	}),
	integrationOpenNamed: defineMessage({
		id: 'administration.integrations.open.named',
		defaultMessage: 'Open {name}',
		description: 'Accessible name of the button that opens a plugin.'
	}),
	integrationRecordRequired: defineMessage({
		id: 'administration.integration.record.required',
		defaultMessage: 'Required, always runs',
		description: 'Record line part for a required plugin.'
	}),
	integrationRecordOn: defineMessage({
		id: 'administration.integration.record.on',
		defaultMessage: 'Turned on',
		description: 'Record line part for a plugin that is turned on.'
	}),
	integrationRecordOff: defineMessage({
		id: 'administration.integration.record.off',
		defaultMessage: 'Turned off',
		description: 'Record line part for a plugin that is turned off.'
	}),
	integrationRecordNeverSaved: defineMessage({
		id: 'administration.integration.record.never',
		defaultMessage: 'No settings saved',
		description: 'Record line part while nobody has saved the plugin\'s settings.'
	}),
	integrationNoSettingsTitle: defineMessage({
		id: 'administration.integration.nosettings.title',
		defaultMessage: 'No settings',
		description: 'Title when a plugin has no settings.'
	})
});
