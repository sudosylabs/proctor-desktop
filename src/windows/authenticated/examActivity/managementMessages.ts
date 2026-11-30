/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../vs/base/common/localization.js';
import { recordsMessages } from './management/recordsMessages.js';

/** The words of the Exams area's pages, as the Exams boards write them. */
export const managementMessages = Object.freeze({
	examsTitle: defineMessage({
		id: 'management.exams.title',
		defaultMessage: 'Exams',
		description: 'Heading of the list of exams a manager runs.'
	}),
	examsDescription: defineMessage({
		id: 'management.exams.description',
		defaultMessage: 'Everything you can run or review, in the units you manage.',
		description: 'Description under the Exams heading.'
	}),
	liveTitle: defineMessage({
		id: 'management.live.title',
		defaultMessage: 'Live now',
		description: 'Heading of the sittings running now.'
	}),
	liveDescription: defineMessage({
		id: 'management.live.description',
		defaultMessage: 'Sittings running at this moment, across every exam you manage.',
		description: 'Description under the Live now heading.'
	}),
	reviewTitle: defineMessage({
		id: 'management.review.title',
		defaultMessage: 'To review',
		description: 'Heading of the submissions waiting for review.'
	}),
	reviewDescription: defineMessage({
		id: 'management.review.description',
		defaultMessage: 'Submissions waiting for a decision, by exam.',
		description: 'Description under the To review heading.'
	}),
	scheduleTitle: defineMessage({
		id: 'management.schedule.title',
		defaultMessage: 'Schedule',
		description: 'Heading of the sittings coming up.'
	}),
	scheduleDescription: defineMessage({
		id: 'management.schedule.description',
		defaultMessage: 'Every sitting coming up, by day.',
		description: 'Description under the Schedule heading.'
	}),
	newExam: defineMessage({
		id: 'management.action.new.exam',
		defaultMessage: 'New exam',
		description: 'Starts writing a new exam.'
	}),
	scheduleSitting: defineMessage({
		id: 'management.action.schedule',
		defaultMessage: 'Schedule a sitting',
		description: 'Schedules a sitting of an exam.'
	}),
	review: defineMessage({
		id: 'management.action.review',
		defaultMessage: 'Review',
		description: 'Opens a submission’s review.'
	}),
	open: defineMessage({
		id: 'management.action.open',
		defaultMessage: 'Open',
		description: 'Opens an exam or sitting from its row menu.'
	}),
	rowActions: defineMessage({
		id: 'management.action.menu',
		defaultMessage: 'Actions for {title}',
		description: 'Accessible name of a row’s menu.'
	}),
	notYet: defineMessage({
		id: 'management.not.yet',
		defaultMessage: 'This isn’t available in this version of Proctor Desktop yet',
		description: 'Shown when a manager chooses something Desktop cannot do yet.'
	}),
	tabActive: defineMessage({
		id: 'management.tab.active',
		defaultMessage: 'Active',
		description: 'Exams tab: exams with sittings.'
	}),
	tabNotScheduled: defineMessage({
		id: 'management.tab.not.scheduled',
		defaultMessage: 'Not scheduled',
		description: 'Exams tab: exams written but never scheduled.'
	}),
	tabArchived: defineMessage({
		id: 'management.tab.archived',
		defaultMessage: 'Archived',
		description: 'Exams tab: archived exams.'
	}),
	columnExam: defineMessage({
		id: 'management.column.exam',
		defaultMessage: 'Exam',
		description: 'Column heading: the exam and its unit.'
	}),
	columnSitting: defineMessage({
		id: 'management.column.sitting.next',
		defaultMessage: 'Next or last sitting',
		description: 'Column heading: the sitting that matters most now.'
	}),
	columnSittings: defineMessage({
		id: 'management.column.sittings',
		defaultMessage: 'Sittings',
		description: 'Column heading: how many sittings the exam has.'
	}),
	columnNeeds: defineMessage({
		id: 'management.column.needs',
		defaultMessage: 'Needs you',
		description: 'Column heading: what waits for the manager.'
	}),
	columnEdited: defineMessage({
		id: 'management.column.edited',
		defaultMessage: 'Last edited',
		description: 'Column heading: when the exam was last changed.'
	}),
	columnOwner: defineMessage({
		id: 'management.column.owner',
		defaultMessage: 'Owner',
		description: 'Column heading: who owns the exam.'
	}),
	columnLiveSitting: defineMessage({
		id: 'management.column.sitting',
		defaultMessage: 'Sitting',
		description: 'Column heading: the exam and class of a sitting.'
	}),
	columnClock: defineMessage({
		id: 'management.column.clock',
		defaultMessage: 'Clock',
		description: 'Column heading: time left, or until it opens.'
	}),
	columnCandidates: defineMessage({
		id: 'management.column.candidates',
		defaultMessage: 'Candidates',
		description: 'Column heading: the sitting’s candidates.'
	}),
	columnCandidate: defineMessage({
		id: 'management.column.candidate',
		defaultMessage: 'Candidate',
		description: 'Column heading: who handed the work in.'
	}),
	columnFlags: defineMessage({
		id: 'management.column.flags',
		defaultMessage: 'Flags',
		description: 'Column heading: how many things were flagged.'
	}),
	columnReview: defineMessage({
		id: 'management.column.review',
		defaultMessage: 'Review',
		description: 'Column heading: where the review stands.'
	}),
	columnTime: defineMessage({
		id: 'management.column.time',
		defaultMessage: 'Time',
		description: 'Column heading: when the sitting runs.'
	}),
	columnExamClass: defineMessage({
		id: 'management.column.exam.class',
		defaultMessage: 'Exam and class',
		description: 'Column heading: the exam and the class sitting it.'
	}),
	notScheduledNote: defineMessage({
		id: 'management.not.scheduled.note',
		defaultMessage:
			'Written but not yet scheduled for a class. Nobody sees them until you schedule a sitting.',
		description: 'Above the exams that have never been scheduled.'
	}),
	clockLeft: defineMessage({
		id: 'management.clock.left',
		defaultMessage: '{time} left',
		description: 'Time left in a running sitting, as in "01:12:40 left".'
	}),
	clockPaused: defineMessage({
		id: 'management.clock.paused',
		defaultMessage: 'Paused',
		description: 'A sitting paused for everyone.'
	}),
	clockClosing: defineMessage({
		id: 'management.clock.closing',
		defaultMessage: 'Closing',
		description: 'A sitting sealing unfinished work.'
	}),
	clockOpensIn: defineMessage({
		id: 'management.clock.opens.in',
		defaultMessage: 'Opens in {hours} h {minutes} min',
		description: 'A sitting that opens later today.'
	}),
	clockOpensInMinutes: defineMessage({
		id: 'management.clock.opens.in.minutes',
		defaultMessage: 'Opens in {minutes} min',
		description: 'A sitting that opens within the hour.'
	}),
	clockTomorrow: defineMessage({
		id: 'management.clock.tomorrow',
		defaultMessage: 'Opens tomorrow',
		description: 'A sitting that opens tomorrow.'
	}),
	clockInDays: defineMessage({
		id: 'management.clock.days',
		defaultMessage: 'In {count} days',
		description: 'A sitting several days away.'
	}),
	clockInDaysOne: defineMessage({
		id: 'management.clock.days.one',
		defaultMessage: 'In {count} day',
		description: 'A sitting one day away.'
	}),
	sittingClosed: defineMessage({
		id: 'management.sitting.closed',
		defaultMessage: 'Closed {date}',
		description: 'When an exam’s last sitting closed, as in "Closed 20 Nov".'
	}),
	sittingCanceled: defineMessage({
		id: 'management.sitting.canceled',
		defaultMessage: 'Cancelled {date}',
		description: 'When an exam’s last sitting was cancelled.'
	}),
	sittingWhen: defineMessage({
		id: 'management.sitting.when',
		defaultMessage: '{day} {time}',
		description: 'When the next sitting starts, as in "Tomorrow 09:00".'
	}),
	sittingLiveClass: defineMessage({
		id: 'management.sitting.live.class',
		defaultMessage: 'Live · {className}',
		description: 'The class of a running sitting, as in "Live · Databases (CS204)".'
	}),
	needsLookAt: defineMessage({
		id: 'management.needs.look',
		defaultMessage: '{count} to look at',
		description: 'Candidates needing a look in a running sitting.'
	}),
	needsReview: defineMessage({
		id: 'management.needs.review',
		defaultMessage: '{count} to review',
		description: 'Submissions waiting for review.'
	}),
	working: defineMessage({
		id: 'management.candidates.working',
		defaultMessage: '{count} working',
		description: 'Candidates working in a sitting.'
	}),
	submittedAndNotStarted: defineMessage({
		id: 'management.candidates.detail',
		defaultMessage: '{submitted} submitted · {notStarted} not started',
		description: 'Candidates who handed in and who have not started.'
	}),
	submittedOnly: defineMessage({
		id: 'management.candidates.submitted',
		defaultMessage: '{submitted} submitted',
		description: 'Candidates who handed in.'
	}),
	candidateCount: defineMessage({
		id: 'management.candidates.count',
		defaultMessage: '{count}',
		description: 'How many candidates a sitting has.'
	}),
	reviewNotStarted: defineMessage({
		id: 'management.review.not.started',
		defaultMessage: 'Not started',
		description: 'Status word: nobody has reviewed the submission yet.'
	}),
	reviewDraft: defineMessage({
		id: 'management.review.draft',
		defaultMessage: 'Draft',
		description: 'Status word: a review was started and not finalised.'
	}),
	you: defineMessage({
		id: 'management.you',
		defaultMessage: 'You',
		description: 'The signed-in person, where a name would be.'
	}),
	dayHeading: defineMessage({
		id: 'management.day.heading',
		defaultMessage: '{relative} · {date}',
		description: 'A schedule day, as in "Today · Tuesday 24 November".'
	}),
	noExams: defineMessage({
		id: 'management.empty.exams',
		defaultMessage: 'No exams yet',
		description: 'Exams when the manager has none.'
	}),
	noExamsDetail: defineMessage({
		id: 'management.empty.exams.detail',
		defaultMessage:
			'An exam is written once and can be sat many times: by different classes, at different times. Start with its instructions; files, starter code and rules come next.',
		description: 'What an exam is, when there are none.'
	}),
	noExamsInTab: defineMessage({
		id: 'management.empty.tab',
		defaultMessage: 'Nothing here.',
		description: 'An Exams tab with no exams.'
	}),
	nothingLive: defineMessage({
		id: 'management.empty.live',
		defaultMessage: 'Nothing is running',
		description: 'Live now with no sitting open.'
	}),
	nothingLiveDetail: defineMessage({
		id: 'management.empty.live.detail',
		defaultMessage:
			'Sittings show here while they’re open, with their clock and anything that needs you.',
		description: 'What Live now shows.'
	}),
	openSchedule: defineMessage({
		id: 'management.action.open.schedule',
		defaultMessage: 'Open Schedule',
		description: 'Goes to the Schedule from an empty Live now.'
	}),
	nothingToReview: defineMessage({
		id: 'management.empty.review',
		defaultMessage: 'Nothing to review',
		description: 'To review with no submission waiting.'
	}),
	nothingToReviewDetail: defineMessage({
		id: 'management.empty.review.detail',
		defaultMessage: 'Submissions appear here when a sitting closes, oldest first.',
		description: 'What To review shows.'
	}),
	nothingScheduled: defineMessage({
		id: 'management.empty.schedule',
		defaultMessage: 'Nothing scheduled',
		description: 'Schedule with no sitting coming up.'
	}),
	nothingScheduledDetail: defineMessage({
		id: 'management.empty.schedule.detail',
		defaultMessage: 'Sittings you schedule appear here by day, with their clock.',
		description: 'What Schedule shows.'
	}),
	versions: defineMessage({
		id: 'management.exam.versions',
		defaultMessage: 'Versions',
		description: 'Opens the list of an exam’s published versions.'
	}),
	version: defineMessage({
		id: 'management.exam.version',
		defaultMessage: 'Version {number}',
		description: 'A published version of an exam, as in "Version 3".'
	}),
	notPublished: defineMessage({
		id: 'management.exam.not.published',
		defaultMessage: 'Not published yet',
		description: 'An exam with no published version.'
	}),
	saved: defineMessage({
		id: 'management.exam.saved',
		defaultMessage: 'Saved',
		description: 'Record word: the exam has no unpublished change.'
	}),
	changedSince: defineMessage({
		id: 'management.exam.changed',
		defaultMessage: 'Changed since version {number}',
		description: 'Record word: the draft changed after the newest version.'
	}),
	changedBanner: defineMessage({
		id: 'management.exam.changed.banner',
		defaultMessage:
			'You’ve changed this exam since version {number}. Sittings keep the version they were scheduled with until you update them.',
		description: 'Banner on an exam whose draft changed after its newest version.'
	}),
	tabContent: defineMessage({
		id: 'management.exam.tab.content',
		defaultMessage: 'Content',
		description: 'Exam tab: instructions, files and starter files.'
	}),
	tabRules: defineMessage({
		id: 'management.exam.tab.rules',
		defaultMessage: 'Rules',
		description: 'Exam tab: what candidates may do.'
	}),
	tabSittings: defineMessage({
		id: 'management.exam.tab.sittings',
		defaultMessage: 'Sittings',
		description: 'Exam tab: when classes sit the exam.'
	}),
	tabPeople: defineMessage({
		id: 'management.exam.tab.people',
		defaultMessage: 'People',
		description: 'Exam tab: who manages the exam.'
	}),
	instructions: defineMessage({
		id: 'management.exam.instructions',
		defaultMessage: 'Instructions',
		description: 'Heading over the exam’s instructions.'
	}),
	instructionsDescription: defineMessage({
		id: 'management.exam.instructions.description',
		defaultMessage:
			'Candidates read these before they start, and keep them open while they work.',
		description: 'Under the Instructions heading.'
	}),
	noInstructions: defineMessage({
		id: 'management.exam.instructions.empty',
		defaultMessage: 'No instructions yet.',
		description: 'An exam without instructions.'
	}),
	files: defineMessage({
		id: 'management.exam.files',
		defaultMessage: 'Files for candidates',
		description: 'Heading over the read-only files candidates get.'
	}),
	filesDescription: defineMessage({
		id: 'management.exam.files.description',
		defaultMessage: 'Read-only: PDF, image, text or data files.',
		description: 'Under the files heading.'
	}),
	noFiles: defineMessage({
		id: 'management.exam.files.empty',
		defaultMessage: 'No files for candidates.',
		description: 'An exam with no files.'
	}),
	starterFiles: defineMessage({
		id: 'management.exam.starter',
		defaultMessage: 'Starter files',
		description: 'Heading over the files every candidate starts with.'
	}),
	starterDescription: defineMessage({
		id: 'management.exam.starter.description',
		defaultMessage: 'Every candidate starts with a copy of these in their workspace.',
		description: 'Under the starter files heading.'
	}),
	noStarterFiles: defineMessage({
		id: 'management.exam.starter.empty',
		defaultMessage: 'Candidates start with an empty workspace.',
		description: 'An exam with no starter files.'
	}),
	columnFile: defineMessage({
		id: 'management.column.file',
		defaultMessage: 'File',
		description: 'Column heading: a file.'
	}),
	columnType: defineMessage({
		id: 'management.column.type',
		defaultMessage: 'Type',
		description: 'Column heading: a file’s type.'
	}),
	columnSize: defineMessage({
		id: 'management.column.size',
		defaultMessage: 'Size',
		description: 'Column heading: a file’s size.'
	}),
	columnClass: defineMessage({
		id: 'management.column.class',
		defaultMessage: 'Class',
		description: 'Column heading: the class sitting the exam.'
	}),
	columnVersion: defineMessage({
		id: 'management.column.version',
		defaultMessage: 'Version',
		description: 'Column heading: the exam version a sitting uses.'
	}),
	columnNow: defineMessage({
		id: 'management.column.now',
		defaultMessage: 'Now',
		description: 'Column heading: where the sitting stands now.'
	}),
	candidatesCount: defineMessage({
		id: 'management.candidates.total',
		defaultMessage: '{count} candidates',
		description: 'How many candidates a sitting has.'
	}),
	sittingsDescription: defineMessage({
		id: 'management.exam.sittings.description',
		defaultMessage:
			'Each sitting uses the version of the exam that was current when it was scheduled, or when you last updated it.',
		description: 'Above an exam’s sittings.'
	}),
	noSittings: defineMessage({
		id: 'management.exam.sittings.empty',
		defaultMessage: 'Not scheduled yet. Nobody sees this exam until you schedule a sitting.',
		description: 'An exam with no sittings.'
	}),
	managers: defineMessage({
		id: 'management.exam.managers',
		defaultMessage: 'Managers',
		description: 'Heading over who manages the exam.'
	}),
	managersDescription: defineMessage({
		id: 'management.exam.managers.description',
		defaultMessage:
			'Managers can change, schedule, run and review this exam. The owner can also add and remove managers.',
		description: 'Under the Managers heading.'
	}),
	owner: defineMessage({
		id: 'management.exam.owner',
		defaultMessage: 'Owner',
		description: 'Word beside the exam’s owner.'
	}),
	createdExam: defineMessage({
		id: 'management.exam.created',
		defaultMessage: 'Created this exam',
		description: 'A manager who created the exam.'
	}),
	addedBy: defineMessage({
		id: 'management.exam.added.by',
		defaultMessage: 'Added by {name} on {date}',
		description: 'Who added a manager, and when.'
	}),
	addedOn: defineMessage({
		id: 'management.exam.added.on',
		defaultMessage: 'Added on {date}',
		description: 'When a manager was added, by someone no longer named.'
	}),
	ruleBrowser: defineMessage({
		id: 'management.rules.browser',
		defaultMessage: 'Exam browser',
		description: 'Rules section: the exam browser.'
	}),
	ruleBrowserOn: defineMessage({
		id: 'management.rules.browser.on',
		defaultMessage:
			'Candidates may browse only the sites below, inside the exam. Everything they open is recorded.',
		description: 'The exam browser is on.'
	}),
	ruleBrowserOff: defineMessage({
		id: 'management.rules.browser.off',
		defaultMessage: 'Off: candidates have no browser in the exam.',
		description: 'The exam browser is off.'
	}),
	columnSite: defineMessage({
		id: 'management.column.site',
		defaultMessage: 'Site',
		description: 'Column heading: an allowed site.'
	}),
	columnRedirects: defineMessage({
		id: 'management.column.redirects',
		defaultMessage: 'Redirects',
		description: 'Column heading: whether redirects are followed.'
	}),
	columnIfBlocked: defineMessage({
		id: 'management.column.blocked',
		defaultMessage: 'If blocked',
		description: 'Column heading: what a blocked page leads to.'
	}),
	follow: defineMessage({
		id: 'management.rules.follow',
		defaultMessage: 'Follow',
		description: 'Redirects are followed.'
	}),
	dontFollow: defineMessage({
		id: 'management.rules.dont.follow',
		defaultMessage: 'Don’t follow',
		description: 'Redirects are not followed.'
	}),
	recordOnly: defineMessage({
		id: 'management.rules.record',
		defaultMessage: 'Record only',
		description: 'A blocked page is only recorded.'
	}),
	flagForReview: defineMessage({
		id: 'management.rules.flag',
		defaultMessage: 'Flag for review',
		description: 'A blocked page is flagged for review.'
	}),
	ruleLeaving: defineMessage({
		id: 'management.rules.leaving',
		defaultMessage: 'Leaving the exam',
		description: 'Rules section: leaving the exam window.'
	}),
	leavingOn: defineMessage({
		id: 'management.rules.leaving.on',
		defaultMessage: 'Watched',
		description: 'Leaving the exam window is watched.'
	}),
	leavingOff: defineMessage({
		id: 'management.rules.leaving.off',
		defaultMessage: 'Not watched',
		description: 'Leaving the exam window is not watched.'
	}),
	leavingCounts: defineMessage({
		id: 'management.rules.leaving.counts',
		defaultMessage: 'Counts when it lasts at least',
		description: 'Label: the shortest time away that counts.'
	}),
	seconds: defineMessage({
		id: 'management.rules.seconds',
		defaultMessage: '{count} seconds',
		description: 'A number of seconds.'
	}),
	leavingActs: defineMessage({
		id: 'management.rules.leaving.acts',
		defaultMessage: 'Acts after',
		description: 'Label: how many times before it acts.'
	}),
	timesWithin: defineMessage({
		id: 'management.rules.times',
		defaultMessage: '{count} times within {minutes} minutes',
		description: 'How many times within how long.'
	}),
	then: defineMessage({
		id: 'management.rules.then',
		defaultMessage: 'Then',
		description: 'Label: what happens next.'
	}),
	outcomeFlag: defineMessage({
		id: 'management.rules.outcome.flag',
		defaultMessage: 'Flag',
		description: 'A flag for review.'
	}),
	outcomeFlagWarn: defineMessage({
		id: 'management.rules.outcome.warn',
		defaultMessage: 'Flag and warn',
		description: 'A flag, and a warning to the candidate.'
	}),
	outcomeFlagSuspend: defineMessage({
		id: 'management.rules.outcome.suspend',
		defaultMessage: 'Flag and suspend',
		description: 'A flag, and the exam stops until an invigilator lets the candidate back in.'
	}),
	ruleChecks: defineMessage({
		id: 'management.rules.checks',
		defaultMessage: 'Computer checks',
		description: 'Rules section: checks on the candidate’s computer.'
	}),
	checksDescription: defineMessage({
		id: 'management.rules.checks.description',
		defaultMessage:
			'Watch records what happens. Enforce also stops the exam until the check is met again; nothing is closed on the candidate’s computer.',
		description: 'What the check modes mean.'
	}),
	columnCheck: defineMessage({
		id: 'management.column.check',
		defaultMessage: 'Check',
		description: 'Column heading: a computer check.'
	}),
	columnMode: defineMessage({
		id: 'management.column.mode',
		defaultMessage: 'Mode',
		description: 'Column heading: how a check runs.'
	}),
	columnIfNotMet: defineMessage({
		id: 'management.column.not.met',
		defaultMessage: 'If not met',
		description: 'Column heading: what an unmet check leads to.'
	}),
	modeOff: defineMessage({
		id: 'management.rules.mode.off',
		defaultMessage: 'Off',
		description: 'A check that is off.'
	}),
	modeWatch: defineMessage({
		id: 'management.rules.mode.watch',
		defaultMessage: 'Watch',
		description: 'A check that records only.'
	}),
	modeEnforce: defineMessage({
		id: 'management.rules.mode.enforce',
		defaultMessage: 'Enforce',
		description: 'A check that stops the exam until met.'
	}),
	screenRecording: defineMessage({
		id: 'management.rules.screen',
		defaultMessage: 'Screen recording',
		description: 'Label: short clips around a flag.'
	}),
	on: defineMessage({
		id: 'management.rules.on',
		defaultMessage: 'On',
		description: 'A rule that is on.'
	}),
	off: defineMessage({
		id: 'management.rules.off',
		defaultMessage: 'Off',
		description: 'A rule that is off.'
	}),
	ruleCode: defineMessage({
		id: 'management.rules.code',
		defaultMessage: 'Running code',
		description: 'Rules section: running code on Proctor’s servers.'
	}),
	codeOn: defineMessage({
		id: 'management.rules.code.on',
		defaultMessage: 'On · up to {count} terminals',
		description: 'Candidates may run code, with how many terminals.'
	}),
	ruleAssistant: defineMessage({
		id: 'management.rules.assistant',
		defaultMessage: 'Assistant',
		description: 'Rules section: the AI assistant.'
	}),
	helpLevel: defineMessage({
		id: 'management.rules.assistant.level',
		defaultMessage: 'Help level',
		description: 'Label: what the assistant may do.'
	}),
	levelOff: defineMessage({
		id: 'management.level.off',
		defaultMessage: 'Off',
		description: 'Assistant level: off.'
	}),
	levelTutor: defineMessage({
		id: 'management.level.tutor',
		defaultMessage: 'Tutor',
		description: 'Assistant level: tutor.'
	}),
	levelReviewer: defineMessage({
		id: 'management.level.reviewer',
		defaultMessage: 'Reviewer',
		description: 'Assistant level: reviewer.'
	}),
	levelPair: defineMessage({
		id: 'management.level.pair',
		defaultMessage: 'Pair',
		description: 'Assistant level: pair.'
	}),
	levelAgent: defineMessage({
		id: 'management.level.agent',
		defaultMessage: 'Agent',
		description: 'Assistant level: agent.'
	}),
	rulesNote: defineMessage({
		id: 'management.rules.note',
		defaultMessage: 'These rules apply to every sitting of this exam.',
		description: 'Above an exam’s rules.'
	}),
	versionsDescription: defineMessage({
		id: 'management.versions.description',
		defaultMessage:
			'Each version is fixed once published. Sittings keep the version they were scheduled with.',
		description: 'In the versions dialog.'
	}),
	publishedBy: defineMessage({
		id: 'management.versions.by',
		defaultMessage: 'Published by {name} · {date}',
		description: 'Who published a version, and when.'
	}),
	publishedOn: defineMessage({
		id: 'management.versions.on',
		defaultMessage: 'Published {date}',
		description: 'When a version was published.'
	}),
	correction: defineMessage({
		id: 'management.versions.correction',
		defaultMessage: 'Correction',
		description: 'A version published as a correction to a running sitting.'
	}),
	close: defineMessage({
		id: 'management.action.close',
		defaultMessage: 'Close',
		description: 'Closes a dialog.'
	}),
	examNotFound: defineMessage({
		id: 'management.exam.not.found',
		defaultMessage: 'This exam couldn’t be opened',
		description: 'An exam page whose exam could not be read.'
	}),
	checkProcessApplication: defineMessage({
		id: 'management.check.process.application',
		defaultMessage: 'Other apps',
		description: 'Computer check: anything but the apps you allow.'
	}),
	checkProcessApplicationDetail: defineMessage({
		id: 'management.check.process.application.detail',
		defaultMessage: 'Anything but the apps you allow',
		description: 'What the other apps check watches.'
	}),
	checkInteractiveSession: defineMessage({
		id: 'management.check.interactive.session',
		defaultMessage: 'Remote sessions',
		description: 'Computer check: someone viewing or controlling the computer.'
	}),
	checkInteractiveSessionDetail: defineMessage({
		id: 'management.check.interactive.session.detail',
		defaultMessage: 'Someone viewing or controlling the computer',
		description: 'What the remote sessions check watches.'
	}),
	checkVirtualization: defineMessage({
		id: 'management.check.virtualization',
		defaultMessage: 'Virtual machines',
		description: 'Computer check: running inside a virtual machine.'
	}),
	checkVirtualizationDetail: defineMessage({
		id: 'management.check.virtualization.detail',
		defaultMessage: 'Running inside a virtual machine',
		description: 'What the virtual machines check watches.'
	}),
	checkPrinting: defineMessage({
		id: 'management.check.printing',
		defaultMessage: 'Printing',
		description: 'Computer check: sending something to a printer.'
	}),
	checkPrintingDetail: defineMessage({
		id: 'management.check.printing.detail',
		defaultMessage: 'Sending something to a printer',
		description: 'What the printing check watches.'
	}),
	checkClipboard: defineMessage({
		id: 'management.check.clipboard',
		defaultMessage: 'Clipboard',
		description: 'Computer check: changes to the clipboard.'
	}),
	checkClipboardDetail: defineMessage({
		id: 'management.check.clipboard.detail',
		defaultMessage: 'Changes to the clipboard',
		description: 'What the clipboard check watches.'
	}),
	checkRemovableStorage: defineMessage({
		id: 'management.check.removable.storage',
		defaultMessage: 'Removable storage',
		description: 'Computer check: usb drives and memory cards.'
	}),
	checkRemovableStorageDetail: defineMessage({
		id: 'management.check.removable.storage.detail',
		defaultMessage: 'USB drives and memory cards',
		description: 'What the removable storage check watches.'
	}),
	checkNetworkConfiguration: defineMessage({
		id: 'management.check.network.configuration',
		defaultMessage: 'Network',
		description: 'Computer check: vpns and proxies.'
	}),
	checkNetworkConfigurationDetail: defineMessage({
		id: 'management.check.network.configuration.detail',
		defaultMessage: 'VPNs and proxies',
		description: 'What the network check watches.'
	}),
	checkCamera: defineMessage({
		id: 'management.check.camera',
		defaultMessage: 'Camera',
		description: 'Computer check: the camera turning on.'
	}),
	checkCameraDetail: defineMessage({
		id: 'management.check.camera.detail',
		defaultMessage: 'The camera turning on',
		description: 'What the camera check watches.'
	}),
	checkMicrophone: defineMessage({
		id: 'management.check.microphone',
		defaultMessage: 'Microphone',
		description: 'Computer check: the microphone turning on.'
	}),
	checkMicrophoneDetail: defineMessage({
		id: 'management.check.microphone.detail',
		defaultMessage: 'The microphone turning on',
		description: 'What the microphone check watches.'
	}),
	checkExternalCapture: defineMessage({
		id: 'management.check.external.capture',
		defaultMessage: 'Screen capture',
		description: 'Computer check: other apps capturing the screen.'
	}),
	checkExternalCaptureDetail: defineMessage({
		id: 'management.check.external.capture.detail',
		defaultMessage: 'Other apps capturing the screen',
		description: 'What the screen capture check watches.'
	}),
	stateOpen: defineMessage({
		id: 'management.sitting.state.open',
		defaultMessage: 'Open',
		description: 'Sitting status: open.'
	}),
	stateScheduled: defineMessage({
		id: 'management.sitting.state.scheduled',
		defaultMessage: 'Scheduled',
		description: 'Sitting status: scheduled.'
	}),
	statePaused: defineMessage({
		id: 'management.sitting.state.paused',
		defaultMessage: 'Paused',
		description: 'Sitting status: paused.'
	}),
	stateClosing: defineMessage({
		id: 'management.sitting.state.closing',
		defaultMessage: 'Closing',
		description: 'Sitting status: closing.'
	}),
	stateClosed: defineMessage({
		id: 'management.sitting.state.closed',
		defaultMessage: 'Closed',
		description: 'Sitting status: closed.'
	}),
	stateCanceled: defineMessage({
		id: 'management.sitting.state.canceled',
		defaultMessage: 'Cancelled',
		description: 'Sitting status: cancelled.'
	}),
	sittingNotFound: defineMessage({
		id: 'management.sitting.not.found',
		defaultMessage: 'This sitting couldn’t be opened',
		description: 'A sitting page whose sitting could not be read.'
	}),
	clockUntilOpens: defineMessage({
		id: 'management.clock.until',
		defaultMessage: 'until it opens',
		description: 'After the countdown to a sitting opening.'
	}),
	clockLeftWord: defineMessage({
		id: 'management.clock.left.word',
		defaultMessage: 'left',
		description: 'After the time left in a sitting.'
	}),
	clockLeftPaused: defineMessage({
		id: 'management.clock.left.paused',
		defaultMessage: 'left · paused',
		description: 'After the time left while paused.'
	}),
	clockCollecting: defineMessage({
		id: 'management.clock.collecting',
		defaultMessage: 'collecting work',
		description: 'While a closing sitting seals unfinished work.'
	}),
	clockEnded: defineMessage({
		id: 'management.clock.ended',
		defaultMessage: 'ended',
		description: 'After a closed sitting’s clock.'
	}),
	metaJoinFrom: defineMessage({
		id: 'management.meta.join.from',
		defaultMessage: 'Candidates can join from {time}',
		description: 'When joining opens.'
	}),
	metaEnds: defineMessage({
		id: 'management.meta.ends',
		defaultMessage: 'Ends at {time}',
		description: 'When the sitting ends.'
	}),
	metaEndsJoin: defineMessage({
		id: 'management.meta.ends.join',
		defaultMessage: 'Ends at {time} · Nobody can join after {join}',
		description: 'When it ends, and when joining closes.'
	}),
	metaPaused: defineMessage({
		id: 'management.meta.paused',
		defaultMessage: 'Paused at {time} · Clock stopped for everyone',
		description: 'When the sitting was paused.'
	}),
	presenceNotStarted: defineMessage({
		id: 'management.presence.not.started',
		defaultMessage: 'Not started',
		description: 'Candidate status: has not started.'
	}),
	presenceReady: defineMessage({
		id: 'management.presence.ready',
		defaultMessage: 'Ready',
		description: 'Candidate status: joined, waiting for the start.'
	}),
	presenceWorking: defineMessage({
		id: 'management.presence.working',
		defaultMessage: 'Working',
		description: 'Candidate status: working.'
	}),
	presenceReconnecting: defineMessage({
		id: 'management.presence.reconnecting',
		defaultMessage: 'Reconnecting',
		description: 'Candidate status: reconnecting.'
	}),
	presenceLost: defineMessage({
		id: 'management.presence.lost',
		defaultMessage: 'Connection lost',
		description: 'Candidate status: the connection lapsed.'
	}),
	presenceSuspended: defineMessage({
		id: 'management.presence.suspended',
		defaultMessage: 'Suspended',
		description: 'Candidate status: stopped until let back in.'
	}),
	presenceSubmitted: defineMessage({
		id: 'management.presence.submitted',
		defaultMessage: 'Submitted',
		description: 'Candidate status: handed in.'
	}),
	presenceBlocked: defineMessage({
		id: 'management.presence.blocked',
		defaultMessage: 'Blocked',
		description: 'Candidate status: a computer check holds the exam.'
	}),
	columnStatus: defineMessage({
		id: 'management.column.status',
		defaultMessage: 'Status',
		description: 'Column heading: a candidate’s status.'
	}),
	columnSeen: defineMessage({
		id: 'management.column.seen',
		defaultMessage: 'Seen',
		description: 'Column heading: when the candidate’s computer last checked in.'
	}),
	columnChecks: defineMessage({
		id: 'management.column.checks',
		defaultMessage: 'Checks',
		description: 'Column heading: what the checks found.'
	}),
	findExam: defineMessage({
		id: 'management.exams.find',
		defaultMessage: 'Find an exam',
		description: 'Search field over the Exams list, matching titles.'
	}),
	filterSittings: defineMessage({
		id: 'management.exams.filter.sittings',
		defaultMessage: 'Sittings',
		description: 'Filter: when an exam’s sittings run.'
	}),
	sittingsAny: defineMessage({
		id: 'management.exams.filter.sittings.any',
		defaultMessage: 'Any',
		description: 'Sittings filter: no narrowing.'
	}),
	sittingsLive: defineMessage({
		id: 'management.exams.filter.sittings.live',
		defaultMessage: 'Live now',
		description: 'Sittings filter: exams with a sitting running now.'
	}),
	sittingsUpcoming: defineMessage({
		id: 'management.exams.filter.sittings.upcoming',
		defaultMessage: 'Coming up',
		description: 'Sittings filter: exams with a sitting scheduled.'
	}),
	sittingsEnded: defineMessage({
		id: 'management.exams.filter.sittings.ended',
		defaultMessage: 'Ended',
		description: 'Sittings filter: exams with a sitting that has closed.'
	}),
	noExamsMatch: defineMessage({
		id: 'management.exams.no.match',
		defaultMessage: 'No exams match these filters',
		description: 'The Exams list is empty because of its filters.'
	}),
	noExamsMatchDetail: defineMessage({
		id: 'management.exams.no.match.detail',
		defaultMessage:
			'Nothing in this tab matches what you chose. Clear the filters to see every exam.',
		description: 'Below the no-match title.'
	}),
	clearFilters: defineMessage({
		id: 'management.exams.clear.filters',
		defaultMessage: 'Clear filters',
		description: 'Removes every filter from the Exams list.'
	}),
	findCandidate: defineMessage({
		id: 'management.find.candidate',
		defaultMessage: 'Find a candidate',
		description: 'Search field over candidates, matching names and usernames.'
	}),
	filterExam: defineMessage({
		id: 'management.filter.exam',
		defaultMessage: 'Exam',
		description: 'Filter: one exam’s submissions.'
	}),
	filterFlags: defineMessage({
		id: 'management.filter.flags',
		defaultMessage: 'Flags',
		description: 'Filter: submissions with or without integrity flags.'
	}),
	flagsWith: defineMessage({
		id: 'management.filter.flags.with',
		defaultMessage: 'With flags',
		description: 'Flags filter: only submissions with a flag.'
	}),
	flagsWithout: defineMessage({
		id: 'management.filter.flags.without',
		defaultMessage: 'Without flags',
		description: 'Flags filter: only submissions with no flag.'
	}),
	noSubmissionsMatch: defineMessage({
		id: 'management.review.no.match',
		defaultMessage: 'No submissions match these filters',
		description: 'To review is empty because of its filters.'
	}),
	noSubmissionsMatchDetail: defineMessage({
		id: 'management.review.no.match.detail',
		defaultMessage: 'Clear the filters to see everything waiting for a decision.',
		description: 'Below the no-match title on To review.'
	}),
	filterStatus: defineMessage({
		id: 'management.filter.status',
		defaultMessage: 'Status',
		description: 'Filter: where each candidate is in the sitting.'
	}),
	filterChecks: defineMessage({
		id: 'management.filter.checks',
		defaultMessage: 'Checks',
		description: 'Filter: candidates whose computer checks need a look.'
	}),
	checksNeedLook: defineMessage({
		id: 'management.filter.checks.look',
		defaultMessage: 'Needs a look',
		description: 'Checks filter: blocked, suspended or flagged candidates.'
	}),
	checksClear: defineMessage({
		id: 'management.filter.checks.clear',
		defaultMessage: 'All clear',
		description: 'Checks filter: candidates with nothing to look at.'
	}),
	noCandidatesMatch: defineMessage({
		id: 'management.candidates.no.match',
		defaultMessage: 'No candidates match these filters',
		description: 'The monitor is empty because of its filters.'
	}),
	noCandidatesMatchDetail: defineMessage({
		id: 'management.candidates.no.match.detail',
		defaultMessage: 'Clear the filters to see everyone in this sitting.',
		description: 'Below the no-match title on the monitor.'
	}),
	copyCandidates: defineMessage({
		id: 'management.sitting.copy.candidates',
		defaultMessage: 'Copy candidate list',
		description: 'Sitting menu: copies every candidate’s name and username.'
	}),
	candidatesCopied: defineMessage({
		id: 'management.sitting.candidates.copied',
		defaultMessage: 'Candidate list copied',
		description: 'Toast after copying the candidate list.'
	}),
	newExamDescription: defineMessage({
		id: 'management.new.exam.description',
		defaultMessage:
			'You write an exam once and can schedule it for any class, as often as you need.',
		description: 'Under the New exam title.'
	}),
	newExamConfirm: defineMessage({
		id: 'management.new.exam.confirm',
		defaultMessage: 'Create and start writing',
		description: 'Creates the exam and opens it.'
	}),
	newExamTitle: defineMessage({
		id: 'management.new.exam.title',
		defaultMessage: 'Title',
		description: 'The new exam’s title field.'
	}),
	newExamTitleNeeded: defineMessage({
		id: 'management.new.exam.title.needed',
		defaultMessage: 'Give the exam a title.',
		description: 'The title was left empty.'
	}),
	newExamTitleLong: defineMessage({
		id: 'management.new.exam.title.long',
		defaultMessage: 'Keep the title to {count} characters.',
		description: 'The title is too long.'
	}),
	newExamUnit: defineMessage({
		id: 'management.new.exam.unit',
		defaultMessage: 'Unit',
		description: 'The unit that owns the new exam.'
	}),
	newExamUnitHint: defineMessage({
		id: 'management.new.exam.unit.hint',
		defaultMessage: 'Who can manage it, and which classes it can be scheduled for.',
		description: 'Under the Unit field.'
	}),
	newExamStart: defineMessage({
		id: 'management.new.exam.start',
		defaultMessage: 'Start from',
		description: 'Whether the exam starts blank or as a copy.'
	}),
	newExamBlank: defineMessage({
		id: 'management.new.exam.blank',
		defaultMessage: 'Blank',
		description: 'Start from: nothing.'
	}),
	newExamCopy: defineMessage({
		id: 'management.new.exam.copy',
		defaultMessage: 'A copy of another exam',
		description: 'Start from: a copy.'
	}),
	newExamCopyFrom: defineMessage({
		id: 'management.new.exam.copy.from',
		defaultMessage: 'Copy from',
		description: 'The exam the new one copies.'
	}),
	newExamCopyFromHint: defineMessage({
		id: 'management.new.exam.copy.from.hint',
		defaultMessage: 'Exams you manage, including archived ones.',
		description: 'Under the Copy from list.'
	}),
	newExamCopyNone: defineMessage({
		id: 'management.new.exam.copy.none',
		defaultMessage: 'No exams match.',
		description: 'The copy list found nothing.'
	}),
	newExamCopyFailed: defineMessage({
		id: 'management.new.exam.copy.failed',
		defaultMessage: 'Your exams couldn’t be read. Try again in a moment.',
		description: 'The copy list failed to load.'
	}),
	newExamCopyNote: defineMessage({
		id: 'management.new.exam.copy.note',
		defaultMessage:
			'Copies the instructions, files for candidates, starter files and rules as they are now. No versions, sittings, submissions or managers come with it, and you’re its owner.',
		description: 'What a copy brings with it.'
	}),
	newExamCreated: defineMessage({
		id: 'management.new.exam.created',
		defaultMessage: 'Exam created',
		description: 'Toast after creating an exam.'
	}),
	newExamUnitsFailed: defineMessage({
		id: 'management.new.exam.units.failed',
		defaultMessage:
			'Your units couldn’t be read, so a new exam can’t start. Try again in a moment.',
		description: 'The units for a new exam failed to load.'
	}),
	newExamNoUnits: defineMessage({
		id: 'management.new.exam.no.units',
		defaultMessage: 'You don’t manage a unit, so you can’t create an exam here.',
		description: 'The person manages no unit.'
	}),
	copyArchived: defineMessage({
		id: 'management.copy.archived',
		defaultMessage: 'Archived',
		description: 'Copy list detail: the exam is archived.'
	}),
	copySittings: defineMessage({
		id: 'management.copy.sittings',
		defaultMessage: '{count} sittings',
		description: 'Copy list detail: how many sittings.'
	}),
	copySittingsOne: defineMessage({
		id: 'management.copy.sittings.one',
		defaultMessage: '1 sitting',
		description: 'Copy list detail: one sitting.'
	}),
	columnDesktop: defineMessage({
		id: 'management.column.desktop',
		defaultMessage: 'Proctor Desktop',
		description: 'Column heading: whether the candidate set up Proctor Desktop.'
	}),
	justNow: defineMessage({
		id: 'management.seen.now',
		defaultMessage: 'Just now',
		description: 'Seen within the last few seconds.'
	}),
	secondsAgo: defineMessage({
		id: 'management.seen.seconds',
		defaultMessage: '{count} s ago',
		description: 'Seen seconds ago.'
	}),
	blockedByCheck: defineMessage({
		id: 'management.checks.blocked',
		defaultMessage: 'Blocked by a check',
		description: 'A computer check holds the candidate’s exam.'
	}),
	reasonConnection: defineMessage({
		id: 'management.reason.connection',
		defaultMessage: 'Lost the secure connection',
		description: 'Suspended: the connection was lost.'
	}),
	reasonFocus: defineMessage({
		id: 'management.reason.focus',
		defaultMessage: 'Left the window too often',
		description: 'Suspended: left the exam window too often.'
	}),
	reasonNative: defineMessage({
		id: 'management.reason.native',
		defaultMessage: 'A computer check',
		description: 'Suspended: a computer rule.'
	}),
	reasonManager: defineMessage({
		id: 'management.reason.manager',
		defaultMessage: 'Suspended by an invigilator',
		description: 'Suspended by an invigilator.'
	}),
	setupReady: defineMessage({
		id: 'management.setup.ready',
		defaultMessage: 'Ready',
		description: 'Proctor Desktop is set up.'
	}),
	setupNone: defineMessage({
		id: 'management.setup.none',
		defaultMessage: 'Not set up yet',
		description: 'Proctor Desktop is not set up.'
	}),
	setupBlocked: defineMessage({
		id: 'management.setup.blocked',
		defaultMessage: 'Needs an update',
		description: 'The installed Proctor Desktop is blocked.'
	}),
	rosterReady: defineMessage({
		id: 'management.roster.ready',
		defaultMessage: 'Who can join. Everyone has set up Proctor Desktop.',
		description: 'Before a sitting opens, when every candidate is ready.'
	}),
	rosterNotReady: defineMessage({
		id: 'management.roster.not.ready',
		defaultMessage:
			'Who can join. {count} of {total} haven’t set up Proctor Desktop yet; they’re shown how before the sitting.',
		description: 'Before a sitting opens: how many candidates still need Proctor Desktop.'
	}),
	rosterNoneReady: defineMessage({
		id: 'management.roster.none.ready',
		defaultMessage:
			'Who can join. Nobody has set up Proctor Desktop yet; they’re shown how before the sitting.',
		description: 'Before a sitting opens, when no candidate has Proctor Desktop yet.'
	}),
	rosterNotReadyOne: defineMessage({
		id: 'management.roster.not.ready.one',
		defaultMessage:
			'Who can join. 1 of {total} hasn’t set up Proctor Desktop yet; they’re shown how before the sitting.',
		description: 'Before a sitting opens: one candidate still needs Proctor Desktop.'
	}),
	clockNow: defineMessage({
		id: 'management.clock.now',
		defaultMessage: 'Now · {time}',
		description: 'Start of the clock track before a sitting opens.'
	}),
	clockOpens: defineMessage({
		id: 'management.clock.opens',
		defaultMessage: 'Opens · {time}',
		description: 'End of the clock track before a sitting opens.'
	}),
	clockOpened: defineMessage({
		id: 'management.clock.opened',
		defaultMessage: 'Opened · {time}',
		description: 'Start of the clock track once a sitting is open.'
	}),
	clockEndsAt: defineMessage({
		id: 'management.clock.ends.at',
		defaultMessage: 'Ends · {time}',
		description: 'End of the clock track once a sitting is open.'
	}),
	candidates: defineMessage({
		id: 'management.candidates',
		defaultMessage: 'Candidates',
		description: 'Heading over a sitting’s candidates.'
	}),
	candidatesPartial: defineMessage({
		id: 'management.candidates.partial',
		defaultMessage: 'Showing the first 200 candidates.',
		description: 'More candidates than were read.'
	}),
	noCandidates: defineMessage({
		id: 'management.candidates.empty',
		defaultMessage: 'Nobody is in this sitting’s class yet.',
		description: 'A sitting with no candidates.'
	}),
	pause: defineMessage({
		id: 'management.action.pause',
		defaultMessage: 'Pause',
		description: 'Pauses a sitting for everyone.'
	}),
	resume: defineMessage({
		id: 'management.action.resume',
		defaultMessage: 'Resume',
		description: 'Resumes a paused sitting.'
	}),
	extend: defineMessage({
		id: 'management.action.extend',
		defaultMessage: 'Extend',
		description: 'Gives a sitting more time.'
	}),
	closeEarly: defineMessage({
		id: 'management.action.close.early',
		defaultMessage: 'Close early',
		description: 'Closes a running sitting before its end.'
	}),
	letBackIn: defineMessage({
		id: 'management.action.reallow',
		defaultMessage: 'Let back in',
		description: 'Lets a suspended candidate back into the exam.'
	}),
	suspend: defineMessage({
		id: 'management.action.suspend',
		defaultMessage: 'Suspend',
		description: 'Stops one candidate’s exam until they are let back in.'
	}),
	endAttempt: defineMessage({
		id: 'management.action.end',
		defaultMessage: 'End their exam',
		description: 'Ends one candidate’s exam and hands in their saved work.'
	}),
	candidateActions: defineMessage({
		id: 'management.action.candidate.menu',
		defaultMessage: 'Actions for {name}',
		description: 'Accessible name of a candidate’s row menu.'
	}),
	sittingActions: defineMessage({
		id: 'management.action.sitting.menu',
		defaultMessage: 'More actions for this sitting',
		description: 'Accessible name of the sitting’s menu.'
	}),
	reason: defineMessage({
		id: 'management.field.reason',
		defaultMessage: 'Reason',
		description: 'Label: why the change is made.'
	}),
	reasonHint: defineMessage({
		id: 'management.field.reason.hint',
		defaultMessage: 'Kept for the audit record. Candidates never see it.',
		description: 'Under the reason field.'
	}),
	reasonRequired: defineMessage({
		id: 'management.field.reason.required',
		defaultMessage: 'Say why, for the audit record.',
		description: 'The reason field is empty.'
	}),
	pauseTitle: defineMessage({
		id: 'management.pause.title',
		defaultMessage: 'Pause this sitting?',
		description: 'Title: pausing a sitting.'
	}),
	pauseDescription: defineMessage({
		id: 'management.pause.description',
		defaultMessage:
			'Every candidate’s exam and clock stop until you resume it. Their work is saved.',
		description: 'What pausing does.'
	}),
	resumeTitle: defineMessage({
		id: 'management.resume.title',
		defaultMessage: 'Resume this sitting?',
		description: 'Title: resuming a sitting.'
	}),
	resumeDescription: defineMessage({
		id: 'management.resume.description',
		defaultMessage:
			'Every candidate carries on from where they were, and the clock starts again.',
		description: 'What resuming does.'
	}),
	closeTitle: defineMessage({
		id: 'management.close.title',
		defaultMessage: 'Close this sitting early?',
		description: 'Title: closing a sitting early.'
	}),
	closeDescription: defineMessage({
		id: 'management.close.description',
		defaultMessage:
			'Every candidate’s saved work is handed in now, and nobody can join or continue. This can’t be undone.',
		description: 'What closing early does.'
	}),
	extendTitle: defineMessage({
		id: 'management.extend.title',
		defaultMessage: 'Give this sitting more time?',
		description: 'Title: extending a sitting.'
	}),
	extendDescription: defineMessage({
		id: 'management.extend.description',
		defaultMessage: 'The sitting ends later for every candidate.',
		description: 'What extending does.'
	}),
	extendBy: defineMessage({
		id: 'management.extend.by',
		defaultMessage: 'More time',
		description: 'Label: how much more time.'
	}),
	minutesChoice: defineMessage({
		id: 'management.extend.minutes',
		defaultMessage: '{count} minutes',
		description: 'A number of extra minutes.'
	}),
	letBackInTitle: defineMessage({
		id: 'management.reallow.title',
		defaultMessage: 'Let {name} back in?',
		description: 'Title: letting a candidate back in.'
	}),
	letBackInDescription: defineMessage({
		id: 'management.reallow.description',
		defaultMessage:
			'Proctor checks their computer again, then they continue from their saved work.',
		description: 'What letting back in does.'
	}),
	suspendTitle: defineMessage({
		id: 'management.suspend.title',
		defaultMessage: 'Suspend {name}’s exam?',
		description: 'Title: suspending one candidate.'
	}),
	suspendDescription: defineMessage({
		id: 'management.suspend.description',
		defaultMessage:
			'Their exam stops and their work is saved until you let them back in. The sitting’s clock keeps running.',
		description: 'What suspending does.'
	}),
	endTitle: defineMessage({
		id: 'management.end.title',
		defaultMessage: 'End {name}’s exam?',
		description: 'Title: ending one candidate’s exam.'
	}),
	endDescription: defineMessage({
		id: 'management.end.description',
		defaultMessage:
			'Their saved work is handed in now and they can’t continue. This can’t be undone.',
		description: 'What ending an exam does.'
	}),
	paused: defineMessage({
		id: 'management.done.paused',
		defaultMessage: 'Sitting paused',
		description: 'Toast: the sitting was paused.'
	}),
	resumed: defineMessage({
		id: 'management.done.resumed',
		defaultMessage: 'Sitting resumed',
		description: 'Toast: the sitting was resumed.'
	}),
	closed: defineMessage({
		id: 'management.done.closed',
		defaultMessage: 'Sitting closed',
		description: 'Toast: the sitting was closed.'
	}),
	extended: defineMessage({
		id: 'management.done.extended',
		defaultMessage: 'Sitting extended',
		description: 'Toast: the sitting was extended.'
	}),
	reallowed: defineMessage({
		id: 'management.done.reallowed',
		defaultMessage: '{name} can go back in',
		description: 'Toast: a candidate was let back in.'
	}),
	suspended: defineMessage({
		id: 'management.done.suspended',
		defaultMessage: '{name}’s exam is suspended',
		description: 'Toast: a candidate was suspended.'
	}),
	ended: defineMessage({
		id: 'management.done.ended',
		defaultMessage: '{name}’s exam has ended',
		description: 'Toast: a candidate’s exam was ended.'
	}),
	reviewHeading: defineMessage({
		id: 'management.review.heading',
		defaultMessage: 'Submission',
		description: 'Heading of a review whose candidate is not named.'
	}),
	notFinalized: defineMessage({
		id: 'management.review.not.finalized',
		defaultMessage: 'Not finalized',
		description: 'Status: the review is still a draft.'
	}),
	finalized: defineMessage({
		id: 'management.review.finalized',
		defaultMessage: 'Finalized',
		description: 'Status: the review is final.'
	}),
	released: defineMessage({
		id: 'management.review.released',
		defaultMessage: 'Released',
		description: 'Status: the result was released.'
	}),
	submittedAt: defineMessage({
		id: 'management.review.submitted',
		defaultMessage: 'Submitted {time}',
		description: 'When the work was handed in.'
	}),
	finalize: defineMessage({
		id: 'management.action.finalize',
		defaultMessage: 'Finalize review',
		description: 'Makes the review final.'
	}),
	releaseResult: defineMessage({
		id: 'management.action.release',
		defaultMessage: 'Release result',
		description: 'Shows the remarks to the candidate.'
	}),
	undecidedBanner: defineMessage({
		id: 'management.review.undecided',
		defaultMessage:
			'{count} flags have no decision yet. A review can be finalized only when every flag is decided.',
		description: 'Banner: flags without decisions.'
	}),
	undecidedBannerOne: defineMessage({
		id: 'management.review.undecided.one',
		defaultMessage:
			'1 flag has no decision yet. A review can be finalized only when every flag is decided.',
		description: 'Banner: one flag without a decision.'
	}),
	releasedBanner: defineMessage({
		id: 'management.review.released.banner',
		defaultMessage:
			'Released {when}. The candidate can see the remarks below, and nothing else from this review.',
		description: 'Banner: the result was released.'
	}),
	flags: defineMessage({
		id: 'management.review.flags',
		defaultMessage: 'Flags',
		description: 'Heading over the flags.'
	}),
	flagsDescription: defineMessage({
		id: 'management.review.flags.description',
		defaultMessage:
			'A flag is evidence to weigh, never a verdict. Your decisions and reasons stay private.',
		description: 'Under the flags heading.'
	}),
	noFlags: defineMessage({
		id: 'management.review.flags.empty',
		defaultMessage: 'Nothing was flagged.',
		description: 'A submission without flags.'
	}),
	columnFlagged: defineMessage({
		id: 'management.column.flagged',
		defaultMessage: 'What was flagged',
		description: 'Column heading: the flag.'
	}),
	columnEvidence: defineMessage({
		id: 'management.column.evidence',
		defaultMessage: 'Evidence',
		description: 'Column heading: how many pieces of evidence.'
	}),
	columnDecision: defineMessage({
		id: 'management.column.decision',
		defaultMessage: 'Decision',
		description: 'Column heading: the decision on a flag.'
	}),
	undecided: defineMessage({
		id: 'management.decision.undecided',
		defaultMessage: 'Undecided',
		description: 'Decision word: none yet.'
	}),
	confirmed: defineMessage({
		id: 'management.decision.confirmed',
		defaultMessage: 'Confirmed',
		description: 'Decision word: confirmed.'
	}),
	dismissed: defineMessage({
		id: 'management.decision.dismissed',
		defaultMessage: 'Dismissed',
		description: 'Decision word: dismissed.'
	}),
	inconclusive: defineMessage({
		id: 'management.decision.inconclusive',
		defaultMessage: 'Inconclusive',
		description: 'Decision word: inconclusive.'
	}),
	decide: defineMessage({
		id: 'management.action.decide',
		defaultMessage: 'Decide',
		description: 'Opens the decision on a flag.'
	}),
	change: defineMessage({
		id: 'management.action.change',
		defaultMessage: 'Change',
		description: 'Changes a decision.'
	}),
	decideTitle: defineMessage({
		id: 'management.decide.title',
		defaultMessage: 'Decide this flag',
		description: 'Title of the decision dialog.'
	}),
	outcome: defineMessage({
		id: 'management.field.outcome',
		defaultMessage: 'Decision',
		description: 'Label: the decision.'
	}),
	rationale: defineMessage({
		id: 'management.field.rationale',
		defaultMessage: 'Why',
		description: 'Label: the private reason for a decision.'
	}),
	rationaleHint: defineMessage({
		id: 'management.field.rationale.hint',
		defaultMessage: 'Only managers of this exam see this.',
		description: 'Under the reason field.'
	}),
	saveDecision: defineMessage({
		id: 'management.action.save.decision',
		defaultMessage: 'Save decision',
		description: 'Saves a decision.'
	}),
	decisionSaved: defineMessage({
		id: 'management.done.decision',
		defaultMessage: 'Decision saved',
		description: 'Toast: a decision was saved.'
	}),
	gaps: defineMessage({
		id: 'management.review.gaps',
		defaultMessage: 'Gaps in the record',
		description: 'Heading over recording gaps.'
	}),
	gapsDescription: defineMessage({
		id: 'management.review.gaps.description',
		defaultMessage: 'Times Proctor couldn’t record. A gap isn’t a flag.',
		description: 'Under the gaps heading.'
	}),
	gapCount: defineMessage({
		id: 'management.review.gap.count',
		defaultMessage: '{count} gaps in the record',
		description: 'How many recording gaps.'
	}),
	gapCountOne: defineMessage({
		id: 'management.review.gap.count.one',
		defaultMessage: '1 gap in the record',
		description: 'One recording gap.'
	}),
	gapDetail: defineMessage({
		id: 'management.review.gap.detail',
		defaultMessage: 'Nothing to decide: weigh it with the flags above.',
		description: 'A gap needs no decision.'
	}),
	work: defineMessage({
		id: 'management.review.work',
		defaultMessage: 'Submitted work',
		description: 'Heading over the sealed work.'
	}),
	workSummary: defineMessage({
		id: 'management.review.work.summary',
		defaultMessage: '{count} files · {size}',
		description: 'How many files and how big.'
	}),
	workDetail: defineMessage({
		id: 'management.review.work.detail',
		defaultMessage: 'Exactly what was sealed · Receipt {receipt}',
		description: 'The sealed work and its receipt.'
	}),
	openWork: defineMessage({
		id: 'management.action.open.work',
		defaultMessage: 'Open submitted work',
		description: 'Opens the sealed work read-only.'
	}),
	notes: defineMessage({
		id: 'management.review.notes',
		defaultMessage: 'Notes',
		description: 'Heading over notes and remarks.'
	}),
	privateNotes: defineMessage({
		id: 'management.review.private.notes',
		defaultMessage: 'Private notes',
		description: 'Label: notes only managers see.'
	}),
	privateNotesHint: defineMessage({
		id: 'management.review.private.notes.hint',
		defaultMessage: 'Only managers of this exam see these.',
		description: 'Under private notes.'
	}),
	remarksFor: defineMessage({
		id: 'management.review.remarks',
		defaultMessage: 'Remarks for {name}',
		description: 'Label: remarks the candidate sees.'
	}),
	remarksForCandidate: defineMessage({
		id: 'management.review.remarks.candidate',
		defaultMessage: 'Remarks for the candidate',
		description: 'Label: remarks the candidate sees, unnamed.'
	}),
	remarksHint: defineMessage({
		id: 'management.review.remarks.hint',
		defaultMessage: 'Shown to the candidate when you release the result.',
		description: 'Under remarks.'
	}),
	saveNotes: defineMessage({
		id: 'management.action.save.notes',
		defaultMessage: 'Save notes',
		description: 'Saves notes and remarks.'
	}),
	notesSaved: defineMessage({
		id: 'management.done.notes',
		defaultMessage: 'Notes saved',
		description: 'Toast: notes saved.'
	}),
	finalizedToast: defineMessage({
		id: 'management.done.finalized',
		defaultMessage: 'Review finalized',
		description: 'Toast: the review was finalized.'
	}),
	releasedToast: defineMessage({
		id: 'management.done.released',
		defaultMessage: 'Result released',
		description: 'Toast: the result was released.'
	}),
	finalizeTitle: defineMessage({
		id: 'management.finalize.title',
		defaultMessage: 'Finalize this review?',
		description: 'Title: finalizing a review.'
	}),
	finalizeDescription: defineMessage({
		id: 'management.finalize.description',
		defaultMessage:
			'Every decision and note is fixed. You can still release the result afterwards.',
		description: 'What finalizing does.'
	}),
	releaseTitle: defineMessage({
		id: 'management.release.title',
		defaultMessage: 'Release this result?',
		description: 'Title: releasing a result.'
	}),
	releaseDescription: defineMessage({
		id: 'management.release.description',
		defaultMessage:
			'The candidate sees your remarks, and nothing else from this review. This can’t be undone.',
		description: 'What releasing does.'
	}),
	noNotes: defineMessage({
		id: 'management.review.notes.none',
		defaultMessage: '—',
		description: 'No notes.'
	}),
	reviewFirst: defineMessage({
		id: 'management.review.first',
		defaultMessage: 'Save notes or decide a flag first, so there is a review to finalize.',
		description: 'Finalize pressed before any review exists.'
	}),
	liveCountLabel: defineMessage({
		id: 'management.count.live',
		defaultMessage: '{count} sittings running',
		description: 'Screen-reader name of the Live now count.'
	}),
	reviewCountLabel: defineMessage({
		id: 'management.count.review',
		defaultMessage: '{count} submissions to review',
		description: 'Screen-reader name of the To review count.'
	}),
	...recordsMessages
});

export type ManagementMessage = keyof typeof managementMessages;
