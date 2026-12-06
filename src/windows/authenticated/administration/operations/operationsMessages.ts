/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Jobs and Mail pages. */
export const operationsMessages = Object.freeze({
	jobsStatus: defineMessage({
		id: 'administration.operations.jobs.status',
		defaultMessage: 'Status',
		description: 'Filter over the jobs.'
	}),
	jobsNotDone: defineMessage({
		id: 'administration.operations.jobs.notdone',
		defaultMessage: 'Queued, Running, Failed',
		description: 'Jobs filter choice, the default: waiting, running or failed jobs.'
	}),
	jobsDoneNote: defineMessage({
		id: 'administration.operations.jobs.done.note',
		defaultMessage: 'A failed or canceled job can be retried; a queued or running one can be canceled. A running job stops at its next safe point.',
		description: 'Explains the Jobs list above its table.'
	}),
	jobsKind: defineMessage({
		id: 'administration.operations.jobs.kind',
		defaultMessage: 'Job',
		description: 'Filter over the jobs by what kind of work they do.'
	}),
	jobsKindAny: defineMessage({
		id: 'administration.operations.jobs.kind.any',
		defaultMessage: 'Any',
		description: 'Filter choice: jobs of every kind.'
	}),
	jobsAny: defineMessage({
		id: 'administration.operations.jobs.any',
		defaultMessage: 'Any',
		description: 'Filter choice: every job.'
	}),
	jobQueued: defineMessage({
		id: 'administration.operations.job.queued',
		defaultMessage: 'Queued',
		description: 'Job status.'
	}),
	jobRunning: defineMessage({
		id: 'administration.operations.job.running',
		defaultMessage: 'Running',
		description: 'Job status.'
	}),
	jobCancelRequested: defineMessage({
		id: 'administration.operations.job.cancel.requested',
		defaultMessage: 'Cancel requested',
		description: 'Job status.'
	}),
	jobSucceeded: defineMessage({
		id: 'administration.operations.job.succeeded',
		defaultMessage: 'Succeeded',
		description: 'Job status.'
	}),
	jobFailed: defineMessage({
		id: 'administration.operations.job.failed',
		defaultMessage: 'Failed',
		description: 'Job status.'
	}),
	jobCanceled: defineMessage({
		id: 'administration.operations.job.canceled',
		defaultMessage: 'Canceled',
		description: 'Job status.'
	}),
	jobsTable: defineMessage({
		id: 'administration.operations.jobs.table',
		defaultMessage: 'Jobs',
		description: 'Accessible name of the jobs table.'
	}),
	jobsJob: defineMessage({
		id: 'administration.operations.jobs.column.job',
		defaultMessage: 'Job',
		description: 'Jobs column.'
	}),
	jobsStatusColumn: defineMessage({
		id: 'administration.operations.jobs.column.status',
		defaultMessage: 'Status',
		description: 'Jobs column.'
	}),
	jobsStage: defineMessage({
		id: 'administration.operations.jobs.stage',
		defaultMessage: '{stage} · {current} of {total}',
		description: 'A job’s progress.'
	}),
	jobsEmpty: defineMessage({
		id: 'administration.operations.jobs.empty',
		defaultMessage: 'Nothing queued, running or failed',
		description: 'Title of the empty Jobs list.'
	}),
	jobsEmptyText: defineMessage({
		id: 'administration.operations.jobs.empty.text',
		defaultMessage: 'Every job has finished. Choose Status: Any to see finished and canceled jobs.',
		description: 'Explains the empty Jobs list.'
	}),
	jobsNoMatch: defineMessage({
		id: 'administration.operations.jobs.empty.filtered',
		defaultMessage: 'No jobs match',
		description: 'Shown when the filter finds nothing.'
	}),
	jobRetry: defineMessage({
		id: 'administration.operations.job.retry',
		defaultMessage: 'Retry',
		description: 'Runs a failed job again.'
	}),
	jobRetried: defineMessage({
		id: 'administration.operations.job.retried',
		defaultMessage: 'The job is queued again',
		description: 'Toast after retrying a job.'
	}),
	jobCancelTitle: defineMessage({
		id: 'administration.operations.job.cancel.title',
		defaultMessage: 'Cancel this job?',
		description: 'Confirmation title before canceling a job.'
	}),
	jobCancelBody: defineMessage({
		id: 'administration.operations.job.cancel.body',
		defaultMessage: 'It stops at its next safe point. Work already done stays.',
		description: 'Confirmation body before canceling a job.'
	}),
	jobCancelConfirm: defineMessage({
		id: 'administration.operations.job.cancel.confirm',
		defaultMessage: 'Cancel job',
		description: 'Confirms canceling a job.'
	}),
	jobCancelled: defineMessage({
		id: 'administration.operations.job.cancelled',
		defaultMessage: 'Cancel requested. The job stops at its next safe point.',
		description: 'Toast after canceling a job.'
	}),
	mailRecipientFilter: defineMessage({
		id: 'administration.operations.mail.filter.recipient',
		defaultMessage: 'Recipient',
		description: 'Mail filter: emails sent to one person.'
	}),
	mailAnyone: defineMessage({
		id: 'administration.operations.mail.filter.anyone',
		defaultMessage: 'Anyone',
		description: 'The Recipient filter with nobody chosen.'
	}),
	mailTitleViews: defineMessage({
		id: 'administration.operations.mail.views',
		defaultMessage: 'Mail views',
		description: 'Accessible name of the Mail tabs.'
	}),
	mailTabDeliveries: defineMessage({
		id: 'administration.operations.mail.tab.deliveries',
		defaultMessage: 'Deliveries',
		description: 'Tab listing every email Proctor sent.'
	}),
	mailDisabled: defineMessage({
		id: 'administration.operations.mail.disabled',
		defaultMessage:
			'Mail isn’t set up on the server, so invitations and notices can’t be sent.',
		description: 'Mail health.'
	}),
	mailOutage: defineMessage({
		id: 'administration.operations.mail.outage',
		defaultMessage: 'The mail server isn’t accepting messages. They’re queued and retried.',
		description: 'Mail health.'
	}),
	mailDelayed: defineMessage({
		id: 'administration.operations.mail.delayed',
		defaultMessage: 'Mail is delayed. Messages are waiting longer than usual.',
		description: 'Mail health.'
	}),
	mailSendTest: defineMessage({
		id: 'administration.operations.mail.test',
		defaultMessage: 'Send a test email',
		description: 'Sends a test email to the signed-in person.'
	}),
	mailTestBodyNamed: defineMessage({
		id: 'administration.operations.mail.test.body.named',
		defaultMessage:
			'Checks that {institution}’s email reaches people. It goes to your own address and isn’t kept in Mail.',
		description: 'Body of the test email dialog, naming the institution.'
	}),
	mailTestBody: defineMessage({
		id: 'administration.operations.mail.test.body',
		defaultMessage:
			'Checks that the institution’s email reaches people. It goes to your own address and isn’t kept in Mail.',
		description: 'Body of the test email dialog.'
	}),
	mailTestGoesTo: defineMessage({
		id: 'administration.operations.mail.test.goes.to',
		defaultMessage: 'Goes to',
		description: 'Fact in the test email dialog: the address it is sent to.'
	}),
	mailTestYourAddress: defineMessage({
		id: 'administration.operations.mail.test.your.address',
		defaultMessage: 'Your account’s email',
		description: 'Where the test email goes, when the address can’t be read.'
	}),
	mailTestLimit: defineMessage({
		id: 'administration.operations.mail.test.limit',
		defaultMessage: 'Limit',
		description: 'Fact in the test email dialog: how often a test may be sent.'
	}),
	mailTestLimitValue: defineMessage({
		id: 'administration.operations.mail.test.limit.value',
		defaultMessage: 'One test every few minutes',
		description: 'How often a test email may be sent.'
	}),
	mailTestConfirm: defineMessage({
		id: 'administration.operations.mail.test.confirm',
		defaultMessage: 'Send test',
		description: 'Confirms sending the test email.'
	}),
	mailTestSent: defineMessage({
		id: 'administration.operations.mail.test.sent',
		defaultMessage: 'A test email is on its way to you',
		description: 'Toast after sending a test email.'
	}),
	mailDeliveries: defineMessage({
		id: 'administration.operations.mail.deliveries',
		defaultMessage: 'Deliveries',
		description: 'Section with the mail deliveries.'
	}),
	mailState: defineMessage({
		id: 'administration.operations.mail.filter.state',
		defaultMessage: 'State',
		description: 'Filter over deliveries.'
	}),
	mailKind: defineMessage({
		id: 'administration.operations.mail.filter.kind',
		defaultMessage: 'Email',
		description: 'Filter over deliveries by which email was sent.'
	}),
	mailKindAny: defineMessage({
		id: 'administration.operations.mail.kind.any',
		defaultMessage: 'Any',
		description: 'Filter choice: deliveries of every email.'
	}),
	mailAny: defineMessage({
		id: 'administration.operations.mail.any',
		defaultMessage: 'Any',
		description: 'Filter choice: every delivery.'
	}),
	mailQueued: defineMessage({
		id: 'administration.operations.mail.queued',
		defaultMessage: 'Queued',
		description: 'Delivery state.'
	}),
	mailSending: defineMessage({
		id: 'administration.operations.mail.sending',
		defaultMessage: 'Sending',
		description: 'Delivery state.'
	}),
	mailAccepted: defineMessage({
		id: 'administration.operations.mail.accepted',
		defaultMessage: 'Accepted',
		description: 'Delivery state.'
	}),
	mailFailedState: defineMessage({
		id: 'administration.operations.mail.failed',
		defaultMessage: 'Failed',
		description: 'Delivery state.'
	}),
	mailSuppressed: defineMessage({
		id: 'administration.operations.mail.suppressed',
		defaultMessage: 'Suppressed',
		description: 'Delivery state: the address refuses mail.'
	}),
	mailCanceledState: defineMessage({
		id: 'administration.operations.mail.canceled',
		defaultMessage: 'Canceled',
		description: 'Delivery state.'
	}),
	mailUpdated: defineMessage({
		id: 'administration.operations.mail.column.updated',
		defaultMessage: 'Updated',
		description: 'Deliveries column.'
	}),
	mailStatus: defineMessage({
		id: 'administration.operations.mail.column.status',
		defaultMessage: 'State',
		description: 'Deliveries column.'
	}),
	mailEmpty: defineMessage({
		id: 'administration.operations.mail.empty',
		defaultMessage: 'No failed email in the last 7 days',
		description: 'Title of the empty list of mail deliveries.'
	}),
	mailEmptyText: defineMessage({
		id: 'administration.operations.mail.empty.text',
		defaultMessage:
			'Every email created in that time was accepted, is still on its way or was suppressed.',
		description: 'Explains the empty list of mail deliveries.'
	}),
	mailNoMatch: defineMessage({
		id: 'administration.operations.mail.empty.filtered',
		defaultMessage: 'No deliveries match',
		description: 'Shown when the filter finds nothing.'
	}),
	mailRetry: defineMessage({
		id: 'administration.operations.mail.retry',
		defaultMessage: 'Retry',
		description: 'Sends a failed delivery again.'
	}),
	mailRetried: defineMessage({
		id: 'administration.operations.mail.retried',
		defaultMessage: 'The message is queued again',
		description: 'Toast after retrying a delivery.'
	}),
	mailCancel: defineMessage({
		id: 'administration.operations.mail.cancel',
		defaultMessage: 'Cancel',
		description: 'Cancels a queued delivery.'
	}),
	mailCancelled: defineMessage({
		id: 'administration.operations.mail.cancelled',
		defaultMessage: 'The message won’t be sent',
		description: 'Toast after canceling a delivery.'
	}),
	mailKeyPrimary: defineMessage({
		id: 'administration.operations.mail.key.primary',
		defaultMessage: 'Primary',
		description: 'The key new data uses.'
	}),
	mailKeyRetiring: defineMessage({
		id: 'administration.operations.mail.key.retiring',
		defaultMessage: 'Rotating the key. Follow it under Jobs.',
		description: 'Toast after starting to retire a key.'
	}),
	mailKeysLocked: defineMessage({
		id: 'administration.operations.mail.keys.locked',
		defaultMessage: 'Shown only to a recent sign-in with two-step verification',
		description:
			'Title of the row that stands in for the keys when this sign-in can’t read them.'
	}),
	mailKeysLockedCode: defineMessage({
		id: 'administration.operations.mail.keys.locked.code',
		defaultMessage:
			'Your current sign-in didn’t use it. Confirm it’s you with your authenticator code to see and rotate the keys.',
		description:
			'Why the keys are hidden and the way on, when this sign-in hasn’t used two-step verification.'
	}),
	mailKeysLockedTurnOn: defineMessage({
		id: 'administration.operations.mail.keys.locked.turnon',
		defaultMessage:
			'Your account doesn’t have two-step verification yet. Turn it on, then confirm it’s you with the new code to see and rotate the keys.',
		description:
			'Why the keys are hidden and the way on, when the account has no two-step verification.'
	}),
	mailKeysLockedUnavailable: defineMessage({
		id: 'administration.operations.mail.keys.locked.unavailable',
		defaultMessage:
			'This Proctor doesn’t offer two-step verification, so nobody can see or rotate these keys until it’s turned on.',
		description:
			'Why the keys are hidden, when the installation has two-step verification turned off.'
	}),
	mailKeysLockedRecent: defineMessage({
		id: 'administration.operations.mail.keys.locked.recent',
		defaultMessage: 'Confirm it’s you to see and rotate the keys.',
		description: 'Why the keys are hidden and the way on, when the sign-in isn’t recent enough.'
	}),
	jobsAttemptsColumn: defineMessage({
		id: 'administration.operations.jobs.attempts.column',
		defaultMessage: 'Attempts',
		description: 'Column of how many times a job was tried.'
	}),
	jobsAttemptsOf: defineMessage({
		id: 'administration.operations.jobs.attempts.of',
		defaultMessage: '{attempt} of {maximum}',
		description: 'How many tries a job used, as in "2 of 3".'
	}),
	jobsNotStarted: defineMessage({
		id: 'administration.operations.jobs.not.started',
		defaultMessage: 'Not yet',
		description: 'In the Started column: the job is waiting to run.'
	}),
	jobsCancelShort: defineMessage({
		id: 'administration.operations.jobs.cancel.short',
		defaultMessage: 'Cancel',
		description: 'A job row’s button that asks to stop it.'
	}),
	durationSeconds: defineMessage({
		id: 'administration.duration.seconds',
		defaultMessage: '{count} s',
		description: 'A short duration in seconds, as in "48 s".'
	}),
	durationMinutes: defineMessage({
		id: 'administration.duration.minutes',
		defaultMessage: '{count} min',
		description: 'A short duration in minutes, as in "4 min".'
	}),
	durationHours: defineMessage({
		id: 'administration.duration.hours',
		defaultMessage: '{count} h',
		description: 'A short duration in hours, as in "2 h".'
	}),
	jobTitle: defineMessage({
		id: 'administration.operations.job.title',
		defaultMessage: 'Job',
		description: 'Heading of one job’s page before it loads.'
	}),
	jobTrail: defineMessage({
		id: 'administration.operations.job.trail',
		defaultMessage: 'Jobs',
		description: 'The trail link from a job back to the Jobs list.'
	}),
	jobDescriptionBy: defineMessage({
		id: 'administration.operations.job.description.by',
		defaultMessage: 'Started by {name} {when} · {attempts}',
		description: 'Under a job’s heading; when reads like "today at 09:12".'
	}),
	jobDescription: defineMessage({
		id: 'administration.operations.job.description',
		defaultMessage: 'Started {when} · {attempts}',
		description: 'Under a job’s heading when who started it isn’t known.'
	}),
	jobAttemptsUsed: defineMessage({
		id: 'administration.operations.job.attempts.used',
		defaultMessage: 'Tried {attempt} of {maximum} times',
		description: 'Part of a job’s description: how many tries it used.'
	}),
	jobDetails: defineMessage({
		id: 'administration.operations.job.details',
		defaultMessage: 'Job',
		description: 'Section of a job’s facts.'
	}),
	jobKind: defineMessage({
		id: 'administration.operations.job.kind',
		defaultMessage: 'Job',
		description: 'Label of a job’s kind.'
	}),
	jobAbout: defineMessage({
		id: 'administration.operations.job.about',
		defaultMessage: 'About',
		description: 'Label of what a job works on.'
	}),
	jobStartedAt: defineMessage({
		id: 'administration.operations.job.started.at',
		defaultMessage: 'Started',
		description: 'Label of when a job started.'
	}),
	jobUpdatedAt: defineMessage({
		id: 'administration.operations.job.updated.at',
		defaultMessage: 'Last update',
		description: 'Label of when a job last changed.'
	}),
	jobProgressLabel: defineMessage({
		id: 'administration.operations.job.progress',
		defaultMessage: 'Got as far as',
		description: 'Label of a job’s progress.'
	}),
	jobLastError: defineMessage({
		id: 'administration.operations.job.last.error',
		defaultMessage: 'Last error',
		description: 'Label of why a job last failed.'
	}),
	jobNone: defineMessage({
		id: 'administration.operations.job.none',
		defaultMessage: '—',
		description: 'A job fact that has no value.'
	}),
	jobAttempts: defineMessage({
		id: 'administration.operations.job.attempts',
		defaultMessage: 'Attempts',
		description: 'Section of each time a job ran.'
	}),
	jobAttemptsDescription: defineMessage({
		id: 'administration.operations.job.attempts.description',
		defaultMessage:
			'Each attempt runs on its own; one that stalls is retried automatically until the limit. Retry starts again from where the job got to.',
		description: 'Explains a job’s attempts.'
	}),
	jobAttemptNumber: defineMessage({
		id: 'administration.operations.job.attempt.number',
		defaultMessage: 'Attempt',
		description: 'Column of an attempt’s number.'
	}),
	jobAttemptStarted: defineMessage({
		id: 'administration.operations.job.attempt.started',
		defaultMessage: 'Started',
		description: 'Column of when an attempt started.'
	}),
	jobAttemptEnded: defineMessage({
		id: 'administration.operations.job.attempt.ended',
		defaultMessage: 'Ended',
		description: 'Column of when an attempt ended.'
	}),
	jobAttemptOutcome: defineMessage({
		id: 'administration.operations.job.attempt.outcome',
		defaultMessage: 'Outcome',
		description: 'Column of how an attempt ended.'
	}),
	jobAttemptError: defineMessage({
		id: 'administration.operations.job.attempt.error',
		defaultMessage: 'Error',
		description: 'Column of why an attempt failed.'
	}),
	jobAttemptsEmptyTitle: defineMessage({
		id: 'administration.operations.job.attempts.empty.title',
		defaultMessage: 'No attempts yet',
		description: 'Title of an empty section: A job without attempts.'
	}),
	jobAttemptsEmpty: defineMessage({
		id: 'administration.operations.job.attempts.empty',
		defaultMessage: 'Proctor runs this job when it reaches the front of the queue.',
		description: 'A job without attempts.'
	}),
	attemptRunning: defineMessage({
		id: 'administration.operations.attempt.running',
		defaultMessage: 'Running',
		description: 'An attempt that is still running.'
	}),
	attemptSucceeded: defineMessage({
		id: 'administration.operations.attempt.succeeded',
		defaultMessage: 'Done',
		description: 'An attempt that finished.'
	}),
	attemptFailed: defineMessage({
		id: 'administration.operations.attempt.failed',
		defaultMessage: 'Failed',
		description: 'An attempt that failed.'
	}),
	attemptCanceled: defineMessage({
		id: 'administration.operations.attempt.canceled',
		defaultMessage: 'Canceled',
		description: 'An attempt that was canceled.'
	}),
	attemptLeaseExpired: defineMessage({
		id: 'administration.operations.attempt.lease.expired',
		defaultMessage: 'Stalled',
		description: 'An attempt whose worker stopped answering, so its turn ran out.'
	}),
	attemptIncompatible: defineMessage({
		id: 'administration.operations.attempt.incompatible',
		defaultMessage: 'Couldn’t run',
		description: 'An attempt a worker couldn’t run because it was too old or too new.'
	}),
	mailColumnTo: defineMessage({
		id: 'administration.mail.column.to',
		defaultMessage: 'To',
		description: 'Column of who an email went to.'
	}),
	mailColumnKind: defineMessage({
		id: 'administration.mail.column.kind',
		defaultMessage: 'Email',
		description: 'Column of what kind of email it is.'
	}),
	mailOpen: defineMessage({
		id: 'administration.mail.open',
		defaultMessage: 'Details',
		description: 'Opens one delivery’s details.'
	}),
	deliveryTitleFor: defineMessage({
		id: 'administration.mail.delivery.titlefor',
		defaultMessage: '{kind} for {name}',
		description:
			'Title of one delivery’s details once the person is known, as in "Invitation for Rafael Silva".'
	}),
	deliveryTitle: defineMessage({
		id: 'administration.mail.delivery.title',
		defaultMessage: '{kind} to {recipient}',
		description: 'Title of one delivery’s details, as in "Invitation to r.s•••@example".'
	}),
	deliveryLoading: defineMessage({
		id: 'administration.mail.delivery.loading',
		defaultMessage: 'Loading this delivery…',
		description: 'While one delivery is read.'
	}),
	deliveryFor: defineMessage({
		id: 'administration.mail.delivery.for',
		defaultMessage: 'For',
		description: 'Label of the person an email is for.'
	}),
	deliveryKind: defineMessage({
		id: 'administration.mail.delivery.kind',
		defaultMessage: 'Email',
		description: 'Label of what kind of email it is.'
	}),
	deliveryStatus: defineMessage({
		id: 'administration.mail.delivery.status',
		defaultMessage: 'Status',
		description: 'Label of where a delivery stands.'
	}),
	deliveryStatusAttempt: defineMessage({
		id: 'administration.mail.delivery.status.attempts',
		defaultMessage: '{state} after {count} attempts',
		description:
			'A delivery’s state and how many tries, as in "Not delivered after 3 attempts".'
	}),
	deliveryQueued: defineMessage({
		id: 'administration.mail.delivery.queued',
		defaultMessage: 'Queued',
		description: 'Label of when an email was queued.'
	}),
	deliveryLastAttempt: defineMessage({
		id: 'administration.mail.delivery.last.attempt',
		defaultMessage: 'Last attempt',
		description: 'Label of the latest try to send it.'
	}),
	deliveryDelivered: defineMessage({
		id: 'administration.mail.delivery.delivered',
		defaultMessage: 'Delivered',
		description: 'Label of when the receiving server accepted it.'
	}),
	deliveryDeadline: defineMessage({
		id: 'administration.mail.delivery.deadline',
		defaultMessage: 'Stops trying',
		description: 'Label of when Proctor stops retrying an email.'
	}),
	deliveryMessageId: defineMessage({
		id: 'administration.mail.delivery.message.id',
		defaultMessage: 'Message ID',
		description: 'Label of the email’s message identifier.'
	}),
	deliveryHidden: defineMessage({
		id: 'administration.mail.delivery.hidden',
		defaultMessage: 'Addresses are partly hidden here.',
		description: 'Footnote of a delivery’s details.'
	}),
	deliveryClose: defineMessage({
		id: 'administration.mail.delivery.close',
		defaultMessage: 'Close',
		description: 'Closes a delivery’s details.'
	}),
	deliveryRetry: defineMessage({
		id: 'administration.mail.delivery.retry',
		defaultMessage: 'Retry delivery',
		description: 'Sends the email again.'
	}),
	deliveryCancel: defineMessage({
		id: 'administration.mail.delivery.cancel',
		defaultMessage: 'Cancel delivery',
		description: 'Stops sending the email.'
	}),
	deliveryNoProblem: defineMessage({
		id: 'administration.mail.delivery.no.problem',
		defaultMessage: 'Nothing went wrong with this email.',
		description: 'A delivery without a failure.'
	}),
	deliveryStatusAttemptOne: defineMessage({
		id: 'administration.mail.delivery.status.attempt.one',
		defaultMessage: '{state} after {count} attempt',
		description: 'A delivery’s state after a single try, as in "Delivered after 1 attempt".'
	}),
	jobsStartedByColumn: defineMessage({
		id: 'administration.jobs.column.started.by',
		defaultMessage: 'Started by',
		description: 'Column heading: who started the job.'
	}),
	jobsProctor: defineMessage({
		id: 'administration.jobs.proctor',
		defaultMessage: 'Proctor',
		description: 'Started by: Proctor itself, not a person.'
	}),
	jobsCreated: defineMessage({
		id: 'administration.jobs.column.created',
		defaultMessage: 'Created',
		description: 'Column heading: when the job was created.'
	}),
	jobsOrder: defineMessage({
		id: 'administration.jobs.order',
		defaultMessage: 'Order',
		description: 'Filter: the order of the list.'
	}),
	jobsNewest: defineMessage({
		id: 'administration.jobs.order.newest',
		defaultMessage: 'Newest first',
		description: 'Order: the newest job first.'
	}),
	jobsOldest: defineMessage({
		id: 'administration.jobs.order.oldest',
		defaultMessage: 'Oldest first',
		description: 'Order: the oldest job first.'
	}),
	jobRunningProgress: defineMessage({
		id: 'administration.jobs.running.progress',
		defaultMessage: 'Running · {current} of {total}',
		description: 'A running job and how far it has got.'
	}),
	jobQueuedRetry: defineMessage({
		id: 'administration.jobs.queued.retry',
		defaultMessage: 'Queued · retry at {time}',
		description: 'A job waiting to try again at a time.'
	}),
	jobsShowEvery: defineMessage({
		id: 'administration.jobs.show.every',
		defaultMessage: 'Show every status',
		description: 'Sets the Status filter to Any.'
	}),
	keysOpenJob: defineMessage({
		id: 'administration.operations.keys.job',
		defaultMessage: 'Open job',
		description: 'Opens the job re-sealing two-step secrets.'
	}),
	keysMail: defineMessage({
		id: 'administration.operations.keys.mail',
		defaultMessage: 'Mail',
		description: 'Section with the keys that seal stored mail.'
	}),
	keysMailDescription: defineMessage({
		id: 'administration.operations.keys.mail.description',
		defaultMessage: 'Queued and recent messages are sealed while they wait.',
		description: 'Description of the mail keys when every message uses the primary key.'
	}),
	keysMailDescriptionRotate: defineMessage({
		id: 'administration.operations.keys.mail.description.rotate',
		defaultMessage: 'Queued and recent messages are sealed while they wait. Rotating re-seals the {count} still on {key}.',
		description: 'Description of the mail keys when an old key still seals messages. {key} is a shortened key id.'
	}),
	keysMfa: defineMessage({
		id: 'administration.operations.keys.mfa',
		defaultMessage: 'Two-step verification',
		description: 'Section with the keys that seal authenticator app secrets.'
	}),
	keysMfaDescription: defineMessage({
		id: 'administration.operations.keys.mfa.description',
		defaultMessage: 'Every authenticator app secret is sealed with one of these. Each server needs every key in its configuration until the rotation proves an old one is unused.',
		description: 'Description of the two-step keys.'
	}),
	keysKey: defineMessage({
		id: 'administration.operations.keys.key',
		defaultMessage: 'Key',
		description: 'Column of the shortened key ids.'
	}),
	keysSeals: defineMessage({
		id: 'administration.operations.keys.seals',
		defaultMessage: 'Seals',
		description: 'Column of how many items a key seals.'
	}),
	keysInUseMessages: defineMessage({
		id: 'administration.operations.keys.seals.messages',
		defaultMessage: '{count} messages',
		description: 'How many messages a key seals.'
	}),
	keysInUseMessagesOne: defineMessage({
		id: 'administration.operations.keys.seals.messages.one',
		defaultMessage: '{count} message',
		description: 'How many messages a key seals, for one.'
	}),
	keysInUseSecrets: defineMessage({
		id: 'administration.operations.keys.seals.secrets',
		defaultMessage: '{count} secrets',
		description: 'How many authenticator secrets a key seals.'
	}),
	keysInUseSecretsOne: defineMessage({
		id: 'administration.operations.keys.seals.secrets.one',
		defaultMessage: '{count} secret',
		description: 'How many authenticator secrets a key seals, for one.'
	}),
	keysOnThisServer: defineMessage({
		id: 'administration.operations.keys.server',
		defaultMessage: 'On this server',
		description: 'Column saying whether this server has the key in its configuration.'
	}),
	keysConfigured: defineMessage({
		id: 'administration.operations.keys.configured',
		defaultMessage: 'Configured',
		description: 'The server has this key in its configuration.'
	}),
	keysMissing: defineMessage({
		id: 'administration.operations.keys.missing',
		defaultMessage: 'Not configured',
		description: 'The server lacks this key in its configuration.'
	}),
	keysMfaRotating: defineMessage({
		id: 'administration.operations.keys.mfa.rotating',
		defaultMessage: 'Re-sealing two-step secrets with {key}. Sign-in keeps working while it runs.',
		description: 'Banner while a job re-seals two-step secrets. {key} is a shortened key id.'
	}),
	keysRotate: defineMessage({
		id: 'administration.operations.keys.rotate',
		defaultMessage: 'Rotate to the primary key',
		description: 'Starts re-sealing what an old key seals with the primary key.'
	}),
	keysRotateTitle: defineMessage({
		id: 'administration.operations.keys.rotate.title',
		defaultMessage: 'Re-seal what {key} holds?',
		description: 'Confirmation title before rotating. {key} is a shortened key id.'
	}),
	keysRotateMailBody: defineMessage({
		id: 'administration.operations.keys.rotate.mail',
		defaultMessage: 'A job re-seals the waiting messages with the primary key. Mail keeps sending while it runs; follow it under Jobs.',
		description: 'Confirmation body before rotating the mail key.'
	}),
	keysRotateMfaBody: defineMessage({
		id: 'administration.operations.keys.rotate.mfa',
		defaultMessage: 'A job re-seals every authenticator secret with the primary key. Sign-in keeps working while it runs; follow it under Jobs.',
		description: 'Confirmation body before rotating the two-step key.'
	}),
	mailTabHealth: defineMessage({
		id: 'administration.operations.mail.tab.health',
		defaultMessage: 'Health',
		description: 'Tab with what the server has sent and what waits.'
	}),
	mailCreated: defineMessage({
		id: 'administration.operations.mail.created',
		defaultMessage: 'Created',
		description: 'Filter of when the email was created.'
	}),
	mailMaskedNote: defineMessage({
		id: 'administration.operations.mail.masked',
		defaultMessage: 'Addresses are shown with their first part hidden. Filter by a person to see their name.',
		description: 'Note over the deliveries list.'
	}),
	mailAnInvitation: defineMessage({
		id: 'administration.operations.mail.invitation',
		defaultMessage: 'An invitation',
		description: 'Under an address that has no account yet.'
	}),
	mailClearFilters: defineMessage({
		id: 'administration.operations.mail.clear',
		defaultMessage: 'Clear filters',
		description: 'Shows every status and every day.'
	}),
	mailSinceStarted: defineMessage({
		id: 'administration.operations.mail.since',
		defaultMessage: 'On this server, since it started',
		description: 'Heading over the sent figures.'
	}),
	mailStatAccepted: defineMessage({
		id: 'administration.operations.mail.stat.accepted',
		defaultMessage: 'Accepted by the SMTP server',
		description: 'Figure of email the mail server took.'
	}),
	mailStatNotSent: defineMessage({
		id: 'administration.operations.mail.stat.notsent',
		defaultMessage: 'Not sent',
		description: 'Under the failed figure.'
	}),
	mailStatTurnedOff: defineMessage({
		id: 'administration.operations.mail.stat.off',
		defaultMessage: 'Mail turned off for them',
		description: 'Under the suppressed figure.'
	}),
	mailWaitingNow: defineMessage({
		id: 'administration.operations.mail.waiting',
		defaultMessage: 'Waiting now',
		description: 'Table of email still to send.'
	}),
	mailWaitingNote: defineMessage({
		id: 'administration.operations.mail.waiting.note',
		defaultMessage: 'From the queue monitor’s last check.',
		description: 'Description of Waiting now.'
	}),
	mailWaitingNone: defineMessage({
		id: 'administration.operations.mail.waiting.none',
		defaultMessage: 'Nothing is waiting to be sent.',
		description: 'When no email waits.'
	}),
	mailSentSince: defineMessage({
		id: 'administration.operations.mail.sent',
		defaultMessage: 'Sent since this server started',
		description: 'Table of outcomes since the server started.'
	}),
	mailSentNote: defineMessage({
		id: 'administration.operations.mail.sent.note',
		defaultMessage: 'Counted by each server since it last started; another server counts its own. Accepted means the SMTP server took it, not that it reached the inbox.',
		description: 'Description of the sent table.'
	}),
	mailSentNone: defineMessage({
		id: 'administration.operations.mail.sent.none',
		defaultMessage: 'This server hasn’t sent any email since it started.',
		description: 'When nothing has been sent.'
	}),
	mailHowMany: defineMessage({
		id: 'administration.operations.mail.howmany',
		defaultMessage: 'How many',
		description: 'Column of counts.'
	}),
	mailOldest: defineMessage({
		id: 'administration.operations.mail.oldest',
		defaultMessage: 'Oldest',
		description: 'Column of how long the oldest email has waited.'
	}),
	mailOutcome: defineMessage({
		id: 'administration.operations.mail.outcome',
		defaultMessage: 'Outcome',
		description: 'Column of how sending ended.'
	}),
	mailAgeSeconds: defineMessage({
		id: 'administration.operations.mail.age.seconds',
		defaultMessage: '{count} s',
		description: 'A wait in seconds, abbreviated.'
	}),
	mailAgeMinutes: defineMessage({
		id: 'administration.operations.mail.age.minutes',
		defaultMessage: '{count} min',
		description: 'A wait in minutes, abbreviated.'
	}),
	mailAgeHours: defineMessage({
		id: 'administration.operations.mail.age.hours',
		defaultMessage: '{count} h',
		description: 'A wait in hours, abbreviated.'
	})
});
