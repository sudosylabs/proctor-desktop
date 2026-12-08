/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the server Settings page. */
export const settingsMessages = Object.freeze({
	serverSettingsTitle: defineMessage({
		id: 'administration.server.settings.title',
		defaultMessage: 'Settings',
		description: 'Heading of the server Settings page before a category is open.'
	}),
	serverSettingsAside: defineMessage({
		id: 'administration.server.settings.aside',
		defaultMessage: 'Settings',
		description: 'Title of the list of settings categories beside the page.'
	}),
	serverSettingsGroupSignIn: defineMessage({
		id: 'administration.server.settings.aside.sign.in',
		defaultMessage: 'Sign-in',
		description: 'A group of settings categories: how people sign in.'
	}),
	serverSettingsGroupMessages: defineMessage({
		id: 'administration.server.settings.aside.messages',
		defaultMessage: 'Messages and language',
		description: 'A group of settings categories: mail and language.'
	}),
	serverSettingsGroupExams: defineMessage({
		id: 'administration.server.settings.aside.exams',
		defaultMessage: 'Exams',
		description: 'A group of settings categories: code execution, the assistant and file content.'
	}),
	serverSettingsGroupFiles: defineMessage({
		id: 'administration.server.settings.aside.files',
		defaultMessage: 'Files',
		description: 'A group of settings categories: file storage.'
	}),
	serverSettingsGroupServer: defineMessage({
		id: 'administration.server.settings.aside.server',
		defaultMessage: 'Server',
		description: 'A group of settings categories: the application server, cluster, database and cache.'
	}),
	serverSettingsGroupMonitoring: defineMessage({
		id: 'administration.server.settings.aside.monitoring',
		defaultMessage: 'Monitoring',
		description: 'A group of settings categories: logs, metrics and tracing.'
	}),
	serverSettingsSectionTLS: defineMessage({
		id: 'administration.server.settings.section.tls',
		defaultMessage: 'Built-in TLS',
		description: 'A settings group: the server’s own TLS.'
	}),
	serverSettingsSectionListenerTLS: defineMessage({
		id: 'administration.server.settings.section.listener.tls',
		defaultMessage: 'Listener TLS',
		description: 'A settings group: TLS for the metrics listener.'
	}),
	serverSettingsSectionMemory: defineMessage({
		id: 'administration.server.settings.section.memory',
		defaultMessage: 'Memory cache',
		description: 'A settings group: the in-memory cache.'
	}),
	serverSettingsSectionRedis: defineMessage({
		id: 'administration.server.settings.section.redis',
		defaultMessage: 'Redis',
		description: 'A settings group: the Redis cache.'
	}),
	serverSettingsSectionMemberlist: defineMessage({
		id: 'administration.server.settings.section.memberlist',
		defaultMessage: 'Memberlist',
		description: 'A settings group: how servers find each other.'
	}),
	serverSettingsSectionSMTP: defineMessage({
		id: 'administration.server.settings.section.smtp',
		defaultMessage: 'SMTP server',
		description: 'A settings group: the mail server Proctor sends through.'
	}),
	serverSettingsSectionSealing: defineMessage({
		id: 'administration.server.settings.section.sealing',
		defaultMessage: 'Secret sealing',
		description: 'A settings group: the keys that seal mail secrets.'
	}),
	serverSettingsSectionLocal: defineMessage({
		id: 'administration.server.settings.section.local',
		defaultMessage: 'Local folder',
		description: 'A settings group: files kept in a folder on the server.'
	}),
	serverSettingsSectionS3: defineMessage({
		id: 'administration.server.settings.section.s3',
		defaultMessage: 'S3-compatible storage',
		description: 'A settings group: files kept in S3-compatible storage.'
	}),
	serverSettingsSectionBootstrap: defineMessage({
		id: 'administration.server.settings.section.bootstrap',
		defaultMessage: 'First-run setup',
		description: 'A settings group: setting up the first administrator.'
	}),
	serverSettingsSectionPassword: defineMessage({
		id: 'administration.server.settings.section.password',
		defaultMessage: 'Passwords',
		description: 'A settings group: password rules.'
	}),
	serverSettingsSectionSessions: defineMessage({
		id: 'administration.server.settings.section.sessions',
		defaultMessage: 'Sessions',
		description: 'A settings group: how long people stay signed in.'
	}),
	serverSettingsSectionRecent: defineMessage({
		id: 'administration.server.settings.section.recent',
		defaultMessage: 'Recent sign-in',
		description: 'A settings group: Authentication’s own settings, about recent sign-ins.'
	}),
	serverSettingsSectionRateLimit: defineMessage({
		id: 'administration.server.settings.section.rate.limit',
		defaultMessage: 'Sign-in limits',
		description: 'A settings group: limits on repeated sign-in attempts.'
	}),
	serverSettingsSectionRecovery: defineMessage({
		id: 'administration.server.settings.section.recovery',
		defaultMessage: 'Account recovery',
		description: 'A settings group: getting back into an account.'
	}),
	serverSettingsSectionTokens: defineMessage({
		id: 'administration.server.settings.section.tokens',
		defaultMessage: 'Access tokens',
		description: 'A settings group: personal access tokens.'
	}),
	serverSettingsSectionMfa: defineMessage({
		id: 'administration.server.settings.section.mfa',
		defaultMessage: 'Two-step verification',
		description: 'A settings group: two-step verification.'
	}),
	serverSettingsSectionExternal: defineMessage({
		id: 'administration.server.settings.section.external',
		defaultMessage: 'External sign-in',
		description: 'A settings group: sign-in through another provider.'
	}),
	serverSettingsEffectRestart: defineMessage({
		id: 'administration.server.settings.effect.restart',
		defaultMessage: 'Needs a restart',
		description: 'What a change to a setting does: it applies when each server restarts.'
	}),
	serverSettingsEffectExams: defineMessage({
		id: 'administration.server.settings.effect.exams',
		defaultMessage: 'Affects running exams',
		description: 'What a change to a setting does: exams in progress feel it.'
	}),
	serverSettingsEffectLockout: defineMessage({
		id: 'administration.server.settings.effect.lockout',
		defaultMessage: 'Could stop people signing in',
		description: 'What a change to a setting does: a wrong value can lock people out.'
	}),
	serverSettingsEffectReauthenticate: defineMessage({
		id: 'administration.server.settings.effect.reauthenticate',
		defaultMessage: 'Asks you to confirm it’s you',
		description: 'What a change to a setting does: saving needs a recent sign-in.'
	}),
	serverSettingsEffectNotify: defineMessage({
		id: 'administration.server.settings.effect.notify',
		defaultMessage: 'Other administrators are told',
		description: 'What a change to a setting does: the other System Administrators get an email.'
	}),
	serverSettingsAppliesAtOnce: defineMessage({
		id: 'administration.server.settings.applies.at.once',
		defaultMessage: 'Applies at once',
		description: 'On the record line: the category’s changes apply without a restart.'
	}),
	serverSettingsRevision: defineMessage({
		id: 'administration.server.settings.revision',
		defaultMessage: 'Revision {revision}',
		description: 'On the record line: the category’s revision.'
	}),
	serverSettingsRevisionWaiting: defineMessage({
		id: 'administration.server.settings.revision.waiting',
		defaultMessage: 'Revision {revision} waiting',
		description: 'On the record line: a saved revision waits for no exam to be running.'
	}),
	serverSettingsChangedBy: defineMessage({
		id: 'administration.server.settings.changed.by',
		defaultMessage: 'Changed by {name} on {date}',
		description: 'On the record line: who saved the category last, and when.'
	}),
	serverSettingsChangedOn: defineMessage({
		id: 'administration.server.settings.changed.on',
		defaultMessage: 'Changed on {date}',
		description: 'On the record line: when the category was saved last, when who did it can’t be shown.'
	}),
	serverSettingsChangedByOperator: defineMessage({
		id: 'administration.server.settings.changed.by.operator',
		defaultMessage: 'Changed on the server command line on {date}',
		description: 'On the record line: the category was last saved on the server’s command line.'
	}),
	serverSettingsHistory: defineMessage({
		id: 'administration.server.settings.history',
		defaultMessage: 'History',
		description: 'Opens the category’s saved revisions.'
	}),
	serverSettingsTest: defineMessage({
		id: 'administration.server.settings.test',
		defaultMessage: 'Test',
		description: 'Tries the category’s settings, as drafted, against the systems they name.'
	}),
	serverSettingsReview: defineMessage({
		id: 'administration.server.settings.review',
		defaultMessage: 'Review changes',
		description: 'Reviews the changes before saving; disabled while nothing changed.'
	}),
	serverSettingsReviewCount: defineMessage({
		id: 'administration.server.settings.review.count',
		defaultMessage: 'Review {count} changes',
		description: 'Reviews the changes before saving.'
	}),
	serverSettingsReviewCountOne: defineMessage({
		id: 'administration.server.settings.review.count.one',
		defaultMessage: 'Review {count} change',
		description: 'Reviews the change before saving.'
	}),
	serverSettingsChooseValue: defineMessage({
		id: 'administration.server.settings.choose.value',
		defaultMessage: 'Choose a value.',
		description: 'Error under an amount left unset in a list item.'
	}),
	serverSettingsForever: defineMessage({
		id: 'administration.server.settings.forever',
		defaultMessage: 'Forever',
		description: 'A log output kept with no age limit (the server’s 0).'
	}),
	serverSettingsNeverDeleted: defineMessage({
		id: 'administration.server.settings.never.deleted',
		defaultMessage: 'Never deleted',
		description: 'Hint beside Forever: old log files are never deleted for their age.'
	}),
	serverSettingsFiles: defineMessage({
		id: 'administration.server.settings.files',
		defaultMessage: '{count} files',
		description: 'A number of old log files to keep.'
	}),
	serverSettingsFilesOne: defineMessage({
		id: 'administration.server.settings.files.one',
		defaultMessage: '{count} file',
		description: 'One old log file to keep.'
	}),
	serverSettingsNotSet: defineMessage({
		id: 'administration.server.settings.not.set',
		defaultMessage: 'Not set',
		description: 'A setting with no value.'
	}),
	serverSettingsSet: defineMessage({
		id: 'administration.server.settings.set',
		defaultMessage: 'Set',
		description: 'A secret that has a value; also the button that gives one.'
	}),
	serverSettingsReplace: defineMessage({
		id: 'administration.server.settings.replace',
		defaultMessage: 'Replace',
		description: 'Replaces a secret.'
	}),
	serverSettingsReplaced: defineMessage({
		id: 'administration.server.settings.replaced',
		defaultMessage: 'Replaced',
		description: 'Marks a secret replaced in the draft.'
	}),
	serverSettingsNone: defineMessage({
		id: 'administration.server.settings.none',
		defaultMessage: 'None',
		description: 'A list or map with nothing in it.'
	}),
	serverSettingsEdit: defineMessage({
		id: 'administration.server.settings.edit',
		defaultMessage: 'Edit',
		description: 'Edits a map of values.'
	}),
	serverSettingsAdd: defineMessage({
		id: 'administration.server.settings.add',
		defaultMessage: 'Add…',
		description: 'Adds a value to a list.'
	}),
	serverSettingsNoneAdd: defineMessage({
		id: 'administration.server.settings.none.add',
		defaultMessage: 'None · Add…',
		description: 'Adds the first value to an empty list.'
	}),
	serverSettingsAddItem: defineMessage({
		id: 'administration.server.settings.add.item',
		defaultMessage: 'Add',
		description: 'Adds an item to a list of objects.'
	}),
	serverSettingsListEmpty: defineMessage({
		id: 'administration.server.settings.list.empty',
		defaultMessage: 'None yet',
		description: 'Title of an empty list of objects in the server settings.'
	}),
	serverSettingsListEmptyAdd: defineMessage({
		id: 'administration.server.settings.list.empty.add',
		defaultMessage: 'Nothing is listed here. Add one when you need it.',
		description: 'Under an empty list someone may add to.'
	}),
	serverSettingsListEmptyReadOnly: defineMessage({
		id: 'administration.server.settings.list.empty.read.only',
		defaultMessage: 'Nothing is listed here.',
		description: 'Under an empty list someone can only read.'
	}),
	serverSettingsNoProviders: defineMessage({
		id: 'administration.server.settings.no.providers',
		defaultMessage: 'No providers yet',
		description: 'Title of the empty list of assistant providers.'
	}),
	serverSettingsNoProvidersAdd: defineMessage({
		id: 'administration.server.settings.no.providers.add',
		defaultMessage: 'Exams can’t offer the assistant until you add one.',
		description: 'Under the empty list of assistant providers, for someone who may add one.'
	}),
	serverSettingsNoProvidersReadOnly: defineMessage({
		id: 'administration.server.settings.no.providers.read.only',
		defaultMessage: 'Exams can’t offer the assistant until one is added.',
		description: 'Under the empty list of assistant providers, read only.'
	}),
	serverSettingsAddProvider: defineMessage({
		id: 'administration.server.settings.add.provider',
		defaultMessage: 'Add provider',
		description: 'Adds the first assistant provider.'
	}),
	serverSettingsNoHosts: defineMessage({
		id: 'administration.server.settings.no.hosts',
		defaultMessage: 'No hosts yet',
		description: 'Title of the empty list of execution hosts.'
	}),
	serverSettingsNoHostsAdd: defineMessage({
		id: 'administration.server.settings.no.hosts.add',
		defaultMessage: 'Exams can’t run candidates’ code until you add one.',
		description: 'Under the empty list of execution hosts, for someone who may add one.'
	}),
	serverSettingsNoHostsReadOnly: defineMessage({
		id: 'administration.server.settings.no.hosts.read.only',
		defaultMessage: 'Exams can’t run candidates’ code until one is added.',
		description: 'Under the empty list of execution hosts, read only.'
	}),
	serverSettingsAddHost: defineMessage({
		id: 'administration.server.settings.add.host',
		defaultMessage: 'Add host',
		description: 'Adds the first execution host.'
	}),
	serverSettingsRemoveValue: defineMessage({
		id: 'administration.server.settings.remove.value',
		defaultMessage: 'Remove {value}',
		description: 'Accessible name of the button that removes one value from a list.'
	}),
	serverSettingsNewValue: defineMessage({
		id: 'administration.server.settings.new.value',
		defaultMessage: 'New value for {name}',
		description: 'Accessible name of the field that adds a value to a list.'
	}),
	serverSettingsItemActions: defineMessage({
		id: 'administration.server.settings.item.actions',
		defaultMessage: 'Actions for {name}',
		description: 'Accessible name of an item’s menu in a list of objects.'
	}),
	serverSettingsItemEdit: defineMessage({
		id: 'administration.server.settings.item.edit',
		defaultMessage: 'Edit',
		description: 'Edits one item of a list of objects.'
	}),
	serverSettingsItemRemove: defineMessage({
		id: 'administration.server.settings.item.remove',
		defaultMessage: 'Remove',
		description: 'Removes one item of a list of objects from the draft.'
	}),
	serverSettingsItemAdded: defineMessage({
		id: 'administration.server.settings.item.added',
		defaultMessage: 'Added',
		description: 'Marks an item added in the draft.'
	}),
	serverSettingsItemNew: defineMessage({
		id: 'administration.server.settings.item.new',
		defaultMessage: 'Add to {name}',
		description: 'Title of the dialog that adds an item to a list of objects.'
	}),
	serverSettingsItemTitle: defineMessage({
		id: 'administration.server.settings.item.title',
		defaultMessage: 'Edit {name}',
		description: 'Title of the dialog that edits an item of a list of objects.'
	}),
	serverSettingsItemChanged: defineMessage({
		id: 'administration.server.settings.item.changed',
		defaultMessage: 'Changed',
		description: 'Beside an item of a list changed since the settings were last saved.'
	}),
	serverSettingsSecretAgain: defineMessage({
		id: 'administration.server.settings.secret.again',
		defaultMessage: 'The {field} changed, so type the {secret} again.',
		description: 'Under a kept secret whose item changed a field the secret is bound to, such as a host’s address.'
	}),
	serverSettingsSecretPemHint: defineMessage({
		id: 'administration.server.settings.secret.pemhint',
		defaultMessage: 'Paste the whole key, from BEGIN to END.',
		description: 'Hint under a private key in PEM being replaced.'
	}),
	serverSettingsItemKeep: defineMessage({
		id: 'administration.server.settings.item.keep',
		defaultMessage: 'Kept as it is',
		description: 'Placeholder of a secret in an item: left empty, the stored one stays.'
	}),
	serverSettingsApply: defineMessage({
		id: 'administration.server.settings.apply',
		defaultMessage: 'Apply',
		description: 'Keeps the change in the draft; nothing is saved until Review.'
	}),
	serverSettingsSecretTitle: defineMessage({
		id: 'administration.server.settings.secret.title',
		defaultMessage: 'Replace {name}',
		description: 'Title of the dialog that replaces a secret.'
	}),
	serverSettingsSecretSetTitle: defineMessage({
		id: 'administration.server.settings.secret.set.title',
		defaultMessage: 'Set {name}',
		description: 'Title of the dialog that gives a secret its first value.'
	}),
	serverSettingsSecretNote: defineMessage({
		id: 'administration.server.settings.secret.note',
		defaultMessage: 'It is sealed when saved and never shown again.',
		description: 'In the secret dialog.'
	}),
	serverSettingsMapHint: defineMessage({
		id: 'administration.server.settings.map.hint',
		defaultMessage: 'One on each line, as name = value.',
		description: 'Under the field that edits a map of values.'
	}),
	serverSettingsMapInvalid: defineMessage({
		id: 'administration.server.settings.map.invalid',
		defaultMessage: 'Write each line as name = value.',
		description: 'A map line has no equals sign or no name.'
	}),
	serverSettingsReadOnly: defineMessage({
		id: 'administration.server.settings.read.only',
		defaultMessage: 'These settings can only be changed on the server’s command line.',
		description: 'Banner on a category the server keeps out of Desktop.'
	}),
	serverSettingsNotSaved: defineMessage({
		id: 'administration.server.settings.not.saved',
		defaultMessage: 'Nothing was saved. {count} settings need fixing first.',
		description: 'Banner when the server refused the draft.'
	}),
	serverSettingsNotSavedOne: defineMessage({
		id: 'administration.server.settings.not.saved.one',
		defaultMessage: 'Nothing was saved. One setting needs fixing first.',
		description: 'Banner when the server refused one setting.'
	}),
	serverSettingsChangedElsewhere: defineMessage({
		id: 'administration.server.settings.changed.elsewhere',
		defaultMessage: '{category} was saved by someone else while you were editing. Your changes are kept; Review shows them against the new revision.',
		description: 'Banner when another save came first.'
	}),
	serverSettingsWaitingBanner: defineMessage({
		id: 'administration.server.settings.waiting.banner',
		defaultMessage: 'A saved change is waiting: it applies once no sitting is open and no candidate is in an exam.',
		description: 'Banner while a change waits for exams to end.'
	}),
	serverSettingsCancelWaiting: defineMessage({
		id: 'administration.server.settings.cancel.waiting',
		defaultMessage: 'Cancel change',
		description: 'Cancels a change waiting for exams to end.'
	}),
	serverSettingsWaitingCanceled: defineMessage({
		id: 'administration.server.settings.waiting.canceled',
		defaultMessage: 'The waiting change was canceled',
		description: 'Toast after canceling a waiting change.'
	}),
	serverSettingsReviewTitle: defineMessage({
		id: 'administration.server.settings.review.title',
		defaultMessage: 'Save {count} changes to {category}?',
		description: 'Title of the review before saving.'
	}),
	serverSettingsReviewTitleOne: defineMessage({
		id: 'administration.server.settings.review.title.one',
		defaultMessage: 'Save the change to {category}?',
		description: 'Title of the review before saving one change.'
	}),
	serverSettingsReviewLive: defineMessage({
		id: 'administration.server.settings.review.live',
		defaultMessage: 'They apply at once on every server.',
		description: 'Review: the changes apply without a restart.'
	}),
	serverSettingsReviewLiveOne: defineMessage({
		id: 'administration.server.settings.review.live.one',
		defaultMessage: 'It applies at once on every server.',
		description: 'Review: the one change applies without a restart.'
	}),
	serverSettingsReviewRestartMany: defineMessage({
		id: 'administration.server.settings.review.restart.many',
		defaultMessage: 'They apply when each server restarts. Until then each server keeps revision {revision}.',
		description: 'Review: the changes need a restart.'
	}),
	serverSettingsReviewExamsMany: defineMessage({
		id: 'administration.server.settings.review.exams.many',
		defaultMessage: 'They affect exams in progress.',
		description: 'Review: the changes affect running exams.'
	}),
	serverSettingsReviewRestart: defineMessage({
		id: 'administration.server.settings.review.restart',
		defaultMessage: 'It applies when each server restarts. Until then each server keeps revision {revision}.',
		description: 'Review: the change needs a restart.'
	}),
	serverSettingsReviewExams: defineMessage({
		id: 'administration.server.settings.review.exams',
		defaultMessage: 'It affects exams in progress.',
		description: 'Review: the change affects running exams.'
	}),
	serverSettingsReviewQuiet: defineMessage({
		id: 'administration.server.settings.review.quiet',
		defaultMessage: 'Nothing needs a restart, and no exam is affected.',
		description: 'Review: the change neither needs a restart nor affects exams.'
	}),
	serverSettingsReviewConfirm: defineMessage({
		id: 'administration.server.settings.review.confirm',
		defaultMessage: 'You confirm it’s you before saving.',
		description: 'Review note: saving needs a recent sign-in.'
	}),
	serverSettingsReviewLockout: defineMessage({
		id: 'administration.server.settings.review.lockout',
		defaultMessage: 'This could stop people signing in, you included. Proctor asks you to confirm it’s you before saving, and tells the other System Administrators.',
		description: 'Review note when a change could lock people out.'
	}),
	serverSettingsReviewNow: defineMessage({
		id: 'administration.server.settings.review.now',
		defaultMessage: 'Right now',
		description: 'Review: what is running now.'
	}),
	serverSettingsReviewActivity: defineMessage({
		id: 'administration.server.settings.review.activity',
		defaultMessage: '{sittings} open sittings · {attempts} candidates in an exam · {environments} live code environments',
		description: 'Review: what is running now.'
	}),
	serverSettingsApplyWhen: defineMessage({
		id: 'administration.server.settings.apply.when',
		defaultMessage: 'Apply',
		description: 'Review: when an exam-affecting change applies.'
	}),
	serverSettingsApplyIdle: defineMessage({
		id: 'administration.server.settings.apply.idle',
		defaultMessage: 'When no exam is running',
		description: 'Review: apply once no exam is running.'
	}),
	serverSettingsApplyNow: defineMessage({
		id: 'administration.server.settings.apply.now',
		defaultMessage: 'Now',
		description: 'Review: apply at once.'
	}),
	serverSettingsApplyIdleHint: defineMessage({
		id: 'administration.server.settings.apply.idle.hint',
		defaultMessage: 'Proctor applies it once no sitting is open and no candidate is in an exam. You can cancel it until then.',
		description: 'Under the Apply choice.'
	}),
	serverSettingsFootnote: defineMessage({
		id: 'administration.server.settings.footnote',
		defaultMessage: 'Saved as revision {next}. History can restore revision {current}.',
		description: 'Beside the review’s buttons.'
	}),
	serverSettingsSave: defineMessage({
		id: 'administration.server.settings.save',
		defaultMessage: 'Save changes',
		description: 'Saves the reviewed changes.'
	}),
	serverSettingsSaveOne: defineMessage({
		id: 'administration.server.settings.save.one',
		defaultMessage: 'Save change',
		description: 'Saves the reviewed change.'
	}),
	serverSettingsSaveConfirm: defineMessage({
		id: 'administration.server.settings.save.confirm',
		defaultMessage: 'Confirm it’s you and save',
		description: 'Saves a change that could lock people out.'
	}),
	serverSettingsSaved: defineMessage({
		id: 'administration.server.settings.saved',
		defaultMessage: '{category} saved as revision {revision}',
		description: 'Toast after saving.'
	}),
	serverSettingsSavedWaiting: defineMessage({
		id: 'administration.server.settings.saved.waiting',
		defaultMessage: '{category} saved; it applies once no exam is running',
		description: 'Toast after saving a change that waits.'
	}),
	serverSettingsSavedWarning: defineMessage({
		id: 'administration.server.settings.saved.warning',
		defaultMessage: '{category} saved as revision {revision}, with a warning',
		description: 'Toast after saving with a warning.'
	}),
	serverSettingsArrow: defineMessage({
		id: 'administration.server.settings.arrow',
		defaultMessage: '{before} → {after}',
		description: 'Review: a setting’s value before and after.'
	}),
	serverSettingsTestTitle: defineMessage({
		id: 'administration.server.settings.test.title',
		defaultMessage: '{category} test',
		description: 'Title of the test panel.'
	}),
	serverSettingsTestOn: defineMessage({
		id: 'administration.server.settings.test.on',
		defaultMessage: 'Tested on {server}',
		description: 'Under the test panel title: which server ran the test.'
	}),
	serverSettingsTestChecks: defineMessage({
		id: 'administration.server.settings.test.checks',
		defaultMessage: 'Checks',
		description: 'Heading of the test’s checks.'
	}),
	serverSettingsTestPassed: defineMessage({
		id: 'administration.server.settings.test.passed',
		defaultMessage: 'All {count} checks passed. A test never saves anything.',
		description: 'Test note when every check passed.'
	}),
	serverSettingsTestPassedOne: defineMessage({
		id: 'administration.server.settings.test.passed.one',
		defaultMessage: 'The check passed. A test never saves anything.',
		description: 'Test note when the test’s one check passed.'
	}),
	serverSettingsTestFailed: defineMessage({
		id: 'administration.server.settings.test.failed',
		defaultMessage: '{passed} of {count} checks passed. A test never saves anything; your changes still wait for Review.',
		description: 'Test note when a check failed.'
	}),
	serverSettingsTestAgain: defineMessage({
		id: 'administration.server.settings.test.again',
		defaultMessage: 'Test again',
		description: 'Runs the test again.'
	}),
	serverSettingsCheckPassed: defineMessage({
		id: 'administration.server.settings.check.passed',
		defaultMessage: 'Passed',
		description: 'A test check passed.'
	}),
	serverSettingsCheckFailed: defineMessage({
		id: 'administration.server.settings.check.failed',
		defaultMessage: 'Failed',
		description: 'A test check failed.'
	}),
	serverSettingsCheckSettings: defineMessage({
		id: 'administration.server.settings.check.settings',
		defaultMessage: 'Settings',
		description: 'A test check about the draft as a whole.'
	}),
	serverSettingsTesting: defineMessage({
		id: 'administration.server.settings.testing',
		defaultMessage: 'Testing {category}…',
		description: 'Toast while a test runs.'
	}),
	serverSettingsHistoryTitle: defineMessage({
		id: 'administration.server.settings.history.title',
		defaultMessage: '{category} history',
		description: 'Title of the history panel.'
	}),
	serverSettingsHistoryCount: defineMessage({
		id: 'administration.server.settings.history.count',
		defaultMessage: '{count} revisions',
		description: 'Under the history title.'
	}),
	serverSettingsHistoryCountOne: defineMessage({
		id: 'administration.server.settings.history.count.one',
		defaultMessage: '{count} revision',
		description: 'Under the history title.'
	}),
	serverSettingsHistoryNote: defineMessage({
		id: 'administration.server.settings.history.note',
		defaultMessage: 'Restoring saves an older revision as a new one. Sealed values come back too.',
		description: 'Note at the top of the history panel.'
	}),
	serverSettingsHistoryRevision: defineMessage({
		id: 'administration.server.settings.history.revision',
		defaultMessage: 'Revision {revision}',
		description: 'A revision in the history panel.'
	}),
	serverSettingsHistoryCurrent: defineMessage({
		id: 'administration.server.settings.history.current',
		defaultMessage: 'Revision {revision} · Current',
		description: 'The current revision in the history panel.'
	}),
	serverSettingsHistoryBy: defineMessage({
		id: 'administration.server.settings.history.by',
		defaultMessage: 'By',
		description: 'Who saved a revision.'
	}),
	serverSettingsHistoryChanged: defineMessage({
		id: 'administration.server.settings.history.changed',
		defaultMessage: 'Changed',
		description: 'What a revision changed.'
	}),
	serverSettingsHistoryOperator: defineMessage({
		id: 'administration.server.settings.history.operator',
		defaultMessage: 'The server command line',
		description: 'A revision saved on the server’s command line.'
	}),
	serverSettingsHistoryPerson: defineMessage({
		id: 'administration.server.settings.history.person',
		defaultMessage: 'An administrator',
		description: 'A revision saved by a person whose name can’t be shown.'
	}),
	serverSettingsHistoryNothing: defineMessage({
		id: 'administration.server.settings.history.nothing',
		defaultMessage: '—',
		description: 'A revision that changed no named setting.'
	}),
	serverSettingsRestore: defineMessage({
		id: 'administration.server.settings.restore',
		defaultMessage: 'Restore revision {revision}',
		description: 'Restores an earlier revision.'
	}),
	serverSettingsRestoreTitle: defineMessage({
		id: 'administration.server.settings.restore.title',
		defaultMessage: 'Restore {category} revision {revision}?',
		description: 'Title of the confirmation before restoring.'
	}),
	serverSettingsRestoreBody: defineMessage({
		id: 'administration.server.settings.restore.body',
		defaultMessage: 'Revision {revision} is saved again as revision {next}, on top of the current one. Nothing is lost: History keeps revision {current}.',
		description: 'Body of the confirmation before restoring.'
	}),
	serverSettingsRestored: defineMessage({
		id: 'administration.server.settings.restored',
		defaultMessage: '{category} restored as revision {revision}',
		description: 'Toast after restoring.'
	}),
	serverSettingsLoadingFailed: defineMessage({
		id: 'administration.server.settings.loading.failed',
		defaultMessage: 'Settings couldn’t be read',
		description: 'A failed settings read.'
	}),
	serverSettingsChoose: defineMessage({
		id: 'administration.server.settings.choose',
		defaultMessage: 'Settings',
		description: 'The narrow window’s menu of settings categories.'
	}),
	failureStorageInUse: defineMessage({
		id: 'administration.failure.storage.in.use',
		defaultMessage: 'Nothing was saved. File storage can’t move to another backend while it holds files.',
		description: 'A save refused because file storage still holds files.'
	}),
	serverSettingsOn: defineMessage({
		id: 'administration.server.settings.on',
		defaultMessage: 'On',
		description: 'A switch setting that is on.'
	}),
	serverSettingsOff: defineMessage({
		id: 'administration.server.settings.off',
		defaultMessage: 'Off',
		description: 'A switch setting that is off.'
	}),
	serverSettingsItems: defineMessage({
		id: 'administration.server.settings.items',
		defaultMessage: '{count} items',
		description: 'How many items a list of objects holds.'
	}),
	serverSettingsItemsOne: defineMessage({
		id: 'administration.server.settings.items.one',
		defaultMessage: '{count} item',
		description: 'How many items a list of objects holds.'
	}),
	serverSettingsValues: defineMessage({
		id: 'administration.server.settings.values',
		defaultMessage: '{count} values',
		description: 'How many values a sealed list holds.'
	}),
	serverSettingsValuesOne: defineMessage({
		id: 'administration.server.settings.values.one',
		defaultMessage: '{count} value',
		description: 'How many values a sealed list holds.'
	}),
	serverSettingsNumberInvalid: defineMessage({
		id: 'administration.server.settings.number.invalid',
		defaultMessage: 'Enter a number.',
		description: 'A number setting holds something else.'
	}),
	serverSettingsGroups: defineMessage({
		id: 'administration.server.settings.groups',
		defaultMessage: 'Parts of {category}',
		description: 'Accessible name of the links to the open category’s groups.'
	})
});
