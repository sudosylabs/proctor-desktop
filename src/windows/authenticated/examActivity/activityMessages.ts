/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../vs/base/common/localization.js';

/** The words of a student's Activity pages, as the Activity boards write them. */
export const activityMessages = Object.freeze({
	homeTitle: defineMessage({
		id: 'activity.home.title',
		defaultMessage: 'Your exams',
		description: 'Heading of the student’s Activity home page.'
	}),
	homeDescription: defineMessage({
		id: 'activity.home.description',
		defaultMessage: 'What’s next, and what you’ve handed in.',
		description: 'Description under the Activity home heading.'
	}),
	examsTitle: defineMessage({
		id: 'activity.exams.title',
		defaultMessage: 'All exams',
		description: 'Heading of the page listing every sitting the student is part of.'
	}),
	examsDescription: defineMessage({
		id: 'activity.exams.description',
		defaultMessage: 'Every sitting you’re part of.',
		description: 'Description under the All exams heading.'
	}),
	resultsTitle: defineMessage({
		id: 'activity.results.title',
		defaultMessage: 'Results',
		description: 'Heading of the page listing released results.'
	}),
	resultsDescription: defineMessage({
		id: 'activity.results.description',
		defaultMessage: 'What your teachers shared after reviewing your work.',
		description: 'Description under the Results heading.'
	}),
	kickerNext: defineMessage({
		id: 'activity.next.kicker.next',
		defaultMessage: 'Next',
		description: 'Small capitals over the exam that comes next.'
	}),
	kickerNow: defineMessage({
		id: 'activity.next.kicker.now',
		defaultMessage: 'Now',
		description: 'Small capitals over the exam that is open or under way.'
	}),
	nextLabel: defineMessage({
		id: 'activity.next.label',
		defaultMessage: '{kicker}: {title}',
		description: 'Accessible name of the next-exam block, as in "Next: Databases midterm".'
	}),
	nextLoading: defineMessage({
		id: 'activity.next.loading',
		defaultMessage: 'Loading your next exam',
		description: 'Accessible name of the next-exam block while it loads.'
	}),
	today: defineMessage({
		id: 'activity.day.today',
		defaultMessage: 'Today',
		description: 'An exam’s day when it is today.'
	}),
	tomorrow: defineMessage({
		id: 'activity.day.tomorrow',
		defaultMessage: 'Tomorrow',
		description: 'An exam’s day when it is tomorrow.'
	}),
	yesterday: defineMessage({
		id: 'activity.day.yesterday',
		defaultMessage: 'Yesterday',
		description: 'An exam’s day when it was yesterday.'
	}),
	dayAndTimes: defineMessage({
		id: 'activity.when.range',
		defaultMessage: '{day}, {times}',
		description: 'When an exam runs, as in "Today, 18:00–20:00".'
	}),
	dayAndTime: defineMessage({
		id: 'activity.when.moment',
		defaultMessage: '{day}, {time}',
		description: 'One moment, as in "Today, 19:52".'
	}),
	hoursOne: defineMessage({
		id: 'activity.duration.hours.one',
		defaultMessage: '{count} hour',
		description: 'Whole hours of an exam’s length. One.'
	}),
	hours: defineMessage({
		id: 'activity.duration.hours',
		defaultMessage: '{count} hours',
		description: 'Whole hours of an exam’s length.'
	}),
	minutesOne: defineMessage({
		id: 'activity.duration.minutes.one',
		defaultMessage: '{count} minute',
		description: 'Minutes of an exam’s length. One.'
	}),
	minutes: defineMessage({
		id: 'activity.duration.minutes',
		defaultMessage: '{count} minutes',
		description: 'Minutes of an exam’s length.'
	}),
	hoursAndMinutes: defineMessage({
		id: 'activity.duration.mixed',
		defaultMessage: '{hours} {minutes}',
		description: 'An exam’s length in hours and minutes, as in "1 hour 30 minutes".'
	}),
	daysOne: defineMessage({
		id: 'activity.clock.days.one',
		defaultMessage: '{count} day',
		description: 'The countdown when the exam opens more than a day from now. One.'
	}),
	days: defineMessage({
		id: 'activity.clock.days',
		defaultMessage: '{count} days',
		description: 'The countdown when the exam opens more than a day from now.'
	}),
	untilOpens: defineMessage({
		id: 'activity.clock.until.opens',
		defaultMessage: 'until it opens',
		description: 'After the countdown to when the student can start.'
	}),
	untilStarts: defineMessage({
		id: 'activity.clock.until.starts',
		defaultMessage: 'until it starts',
		description: 'After the countdown while the student may check their computer.'
	}),
	left: defineMessage({
		id: 'activity.clock.left',
		defaultMessage: 'left',
		description: 'After the time remaining in the exam.'
	}),
	leftRunning: defineMessage({
		id: 'activity.clock.left.running',
		defaultMessage: 'left · still running',
		description: 'After the time remaining while the student’s exam is stopped.'
	}),
	leftPaused: defineMessage({
		id: 'activity.clock.left.paused',
		defaultMessage: 'left · paused',
		description: 'After the time remaining while the exam is paused for everyone.'
	}),
	clockLabel: defineMessage({
		id: 'activity.clock.label',
		defaultMessage: '{time} {state}',
		description: 'Accessible name of the exam clock, as in "08:12:40 until it opens".'
	}),
	startFrom: defineMessage({
		id: 'activity.meta.start.from',
		defaultMessage: 'You can start from {time}',
		description: 'When a scheduled exam opens.'
	}),
	startFromDay: defineMessage({
		id: 'activity.meta.start.from.day',
		defaultMessage: 'You can start from {day}, {time}',
		description: 'When a scheduled exam opens on another day.'
	}),
	checkNow: defineMessage({
		id: 'activity.meta.check.now',
		defaultMessage: 'You can check your computer now',
		description: 'While the join window is open before the exam starts.'
	}),
	startUntil: defineMessage({
		id: 'activity.meta.start.until',
		defaultMessage: 'You can start until {time}',
		description: 'When first entry to an open exam closes.'
	}),
	savedAt: defineMessage({
		id: 'activity.meta.saved',
		defaultMessage: 'Your work was saved at {time}',
		description: 'When the student’s work in an unfinished exam was last saved.'
	}),
	stoppedAt: defineMessage({
		id: 'activity.meta.stopped',
		defaultMessage: 'Stopped at {time}',
		description: 'When the student’s exam stopped.'
	}),
	reallowedAt: defineMessage({
		id: 'activity.meta.reallowed',
		defaultMessage: 'Let back in at {time}',
		description: 'When an invigilator let the student back in.'
	}),
	pausedForEveryone: defineMessage({
		id: 'activity.meta.paused',
		defaultMessage: 'Paused for everyone',
		description: 'The exam is paused for every student.'
	}),
	messageCheckToday: defineMessage({
		id: 'activity.message.check.today',
		defaultMessage:
			'Check your computer now, so there are no surprises at {time}. It takes about a minute.',
		description: 'Advice under an exam that opens later today.'
	}),
	messageCheckLater: defineMessage({
		id: 'activity.message.check.later',
		defaultMessage:
			'Check your computer the evening before, so there are no surprises at {time}.',
		description: 'Advice under an exam that opens on a later day.'
	}),
	messageWaiting: defineMessage({
		id: 'activity.message.waiting',
		defaultMessage:
			'Check your computer and read the instructions now. The exam starts at {time}.',
		description: 'Advice while the join window is open before the exam starts.'
	}),
	messageOpen: defineMessage({
		id: 'activity.message.open',
		defaultMessage: 'Proctor checks your computer first; then the exam opens full-screen.',
		description: 'What happens when the student starts an open exam.'
	}),
	messageInProgress: defineMessage({
		id: 'activity.message.in.progress',
		defaultMessage:
			'Proctor closed before you handed in. Nothing is lost: continue where you left off.',
		description: 'An unfinished exam the student can continue.'
	}),
	messageStopped: defineMessage({
		id: 'activity.message.stopped',
		defaultMessage:
			'Your exam stopped, and your work is saved. Tell your invigilator: when they let you back in, Go back in appears here.',
		description: 'The student’s exam stopped and waits for an invigilator.'
	}),
	messageReallowed: defineMessage({
		id: 'activity.message.reallowed',
		defaultMessage:
			'Proctor checks your computer again, then you continue from your saved work.',
		description: 'The student may go back into a stopped exam.'
	}),
	messagePaused: defineMessage({
		id: 'activity.message.paused',
		defaultMessage:
			'Your invigilator paused the exam for everyone, and your time stops with it. Stay where you are: it carries on from here.',
		description: 'The exam is paused for every student.'
	}),
	messageBlocked: defineMessage({
		id: 'activity.message.blocked',
		defaultMessage:
			'{title} is still in progress. You can be in one exam at a time: hand it in, or ask your invigilator to end it.',
		description: 'Another unfinished exam keeps the student from starting this one.'
	}),
	messageBlockedUnnamed: defineMessage({
		id: 'activity.message.blocked.unnamed',
		defaultMessage:
			'Another exam is still in progress. You can be in one exam at a time: hand it in, or ask your invigilator to end it.',
		description: 'Another unfinished exam, not in the loaded list, keeps the student out.'
	}),
	checkComputer: defineMessage({
		id: 'activity.action.check',
		defaultMessage: 'Check your computer',
		description: 'Runs the checks before an exam.'
	}),
	start: defineMessage({
		id: 'activity.action.start',
		defaultMessage: 'Start',
		description: 'Starts an open exam.'
	}),
	continue: defineMessage({
		id: 'activity.action.continue',
		defaultMessage: 'Continue',
		description: 'Continues an unfinished exam.'
	}),
	goBackIn: defineMessage({
		id: 'activity.action.go.back.in',
		defaultMessage: 'Go back in',
		description: 'Re-enters an exam after an invigilator let the student back in.'
	}),
	openOther: defineMessage({
		id: 'activity.action.open.other',
		defaultMessage: 'Open {title}',
		description: 'Opens the unfinished exam that keeps the student out of another.'
	}),
	open: defineMessage({
		id: 'activity.action.open',
		defaultMessage: 'Open',
		description: 'Opens an exam from its row menu.'
	}),
	viewResult: defineMessage({
		id: 'activity.action.view.result',
		defaultMessage: 'View result',
		description: 'Opens an exam’s released result.'
	}),
	allExams: defineMessage({
		id: 'activity.action.all.exams',
		defaultMessage: 'All exams',
		description: 'Opens the list of every exam from Home.'
	}),
	examActions: defineMessage({
		id: 'activity.action.menu',
		defaultMessage: 'Actions for {title}',
		description: 'Accessible name of an exam row’s menu.'
	}),
	takingUnavailable: defineMessage({
		id: 'activity.taking.unavailable',
		defaultMessage: 'Taking exams isn’t available in this version of Proctor Desktop yet',
		description: 'Shown when the student starts an exam before secure entry is built.'
	}),
	comingUp: defineMessage({
		id: 'activity.section.coming.up',
		defaultMessage: 'Coming up',
		description: 'Heading over the scheduled exams after the next one.'
	}),
	recently: defineMessage({
		id: 'activity.section.recently',
		defaultMessage: 'Recently',
		description: 'Heading over the exams the student handed in lately.'
	}),
	columnExam: defineMessage({
		id: 'activity.column.exam',
		defaultMessage: 'Exam',
		description: 'Column heading: the exam and its class.'
	}),
	columnWhen: defineMessage({
		id: 'activity.column.when',
		defaultMessage: 'When',
		description: 'Column heading: when the exam runs.'
	}),
	columnHandedIn: defineMessage({
		id: 'activity.column.handed.in',
		defaultMessage: 'Handed in',
		description: 'Column heading: when the student handed the exam in.'
	}),
	columnStatus: defineMessage({
		id: 'activity.column.status',
		defaultMessage: 'Status',
		description: 'Column heading: the exam’s status word.'
	}),
	nothingComingUp: defineMessage({
		id: 'activity.empty.coming.up',
		defaultMessage: 'Nothing coming up',
		description: 'Home when no exam is scheduled.'
	}),
	nothingComingUpDetail: defineMessage({
		id: 'activity.empty.coming.up.detail',
		defaultMessage:
			'When a teacher schedules an exam for one of your classes, it appears here with a countdown.',
		description: 'Explains where scheduled exams come from.'
	}),
	nothingHandedIn: defineMessage({
		id: 'activity.empty.recently',
		defaultMessage: 'Exams you hand in appear here.',
		description: 'Recently, before the student has handed anything in.'
	}),
	failedExams: defineMessage({
		id: 'activity.failed.exams',
		defaultMessage: 'Couldn’t load your exams',
		description: 'The student’s exams could not be read.'
	}),
	done: defineMessage({
		id: 'activity.tab.done',
		defaultMessage: 'Done',
		description: 'All exams tab: exams handed in, over or cancelled.'
	}),
	getReady: defineMessage({
		id: 'activity.action.get.ready',
		defaultMessage: 'Get ready',
		description: 'Opens the checks before an open exam.'
	}),
	view: defineMessage({
		id: 'activity.action.view',
		defaultMessage: 'View',
		description: 'Opens a released result.'
	}),
	close: defineMessage({
		id: 'activity.action.close',
		defaultMessage: 'Close',
		description: 'Closes the result dialog.'
	}),
	columnReleased: defineMessage({
		id: 'activity.column.released',
		defaultMessage: 'Released',
		description: 'Column heading: when the result was released.'
	}),
	noExams: defineMessage({
		id: 'activity.empty.exams',
		defaultMessage: 'No exams yet',
		description: 'All exams when the student is part of no sitting.'
	}),
	noExamsDetail: defineMessage({
		id: 'activity.empty.exams.detail',
		defaultMessage:
			'Exams for your classes appear here as soon as a teacher schedules them, with everything you need to get ready.',
		description: 'Explains where exams come from.'
	}),
	nothingDone: defineMessage({
		id: 'activity.empty.done',
		defaultMessage: 'Exams you’ve handed in, and those that are over, appear here.',
		description: 'The Done tab before any exam is over.'
	}),
	noResults: defineMessage({
		id: 'activity.empty.results',
		defaultMessage: 'No results yet',
		description: 'Results before any is released.'
	}),
	noResultsDetail: defineMessage({
		id: 'activity.empty.results.detail',
		defaultMessage:
			'Teachers release results after reviewing. When one is released, it appears here.',
		description: 'Explains when results appear.'
	}),
	loadingResult: defineMessage({
		id: 'activity.result.loading',
		defaultMessage: 'Loading the result…',
		description: 'While a released result is read.'
	}),
	releasedOn: defineMessage({
		id: 'activity.result.released',
		defaultMessage: 'Released {when}',
		description: 'When the result was released, as in "Released Today, 14:02".'
	}),
	noRemarks: defineMessage({
		id: 'activity.result.no.remarks',
		defaultMessage: 'Your teacher released this result without remarks.',
		description: 'A released result with no remarks.'
	}),
	fromTeacher: defineMessage({
		id: 'activity.exam.teacher',
		defaultMessage: 'From your teacher',
		description: 'Heading over the remarks a teacher released with a result.'
	}),
	fromTeacherDescription: defineMessage({
		id: 'activity.exam.teacher.description',
		defaultMessage: 'Released {when}. This is everything your teacher chose to share.',
		description: 'Under the result heading, as in "Released 23 Nov, 14:02. …".'
	}),
	yourWork: defineMessage({
		id: 'activity.exam.work',
		defaultMessage: 'Your work',
		description: 'Heading over when and how the student’s work was handed in.'
	}),
	yourWorkDescription: defineMessage({
		id: 'activity.exam.work.description',
		defaultMessage: 'Keep the receipt: it identifies exactly what was sealed.',
		description: 'Why the receipt matters.'
	}),
	handedIn: defineMessage({
		id: 'activity.exam.handed.in',
		defaultMessage: 'Handed in',
		description: 'Label: when the work was handed in.'
	}),
	how: defineMessage({
		id: 'activity.exam.how',
		defaultMessage: 'How',
		description: 'Label: how the work was handed in.'
	}),
	receipt: defineMessage({
		id: 'activity.exam.receipt',
		defaultMessage: 'Receipt',
		description: 'Label: the submission’s receipt code.'
	}),
	howYou: defineMessage({
		id: 'activity.exam.how.you',
		defaultMessage: 'You handed it in',
		description: 'The student handed the work in.'
	}),
	howInvigilator: defineMessage({
		id: 'activity.exam.how.invigilator',
		defaultMessage: 'Ended by your invigilator',
		description: 'An invigilator ended the exam and handed in the saved work.'
	}),
	howClosed: defineMessage({
		id: 'activity.exam.how.closed',
		defaultMessage: 'Handed in when the exam ended',
		description: 'The sitting closed and handed in the saved work.'
	}),
	endedBanner: defineMessage({
		id: 'activity.exam.ended.banner',
		defaultMessage:
			'Your invigilator ended your exam at {time} and handed in your work as it was last saved.',
		description: 'Banner on an exam an invigilator ended.'
	}),
	resultPending: defineMessage({
		id: 'activity.exam.result.pending',
		defaultMessage: 'Result not released yet',
		description: 'An exam handed in, waiting for its result.'
	}),
	resultPendingDetail: defineMessage({
		id: 'activity.exam.result.pending.detail',
		defaultMessage:
			'Your teacher releases results after reviewing. It appears here when they do.',
		description: 'When a result appears.'
	}),
	missedTitle: defineMessage({
		id: 'activity.exam.missed',
		defaultMessage: 'You didn’t join this sitting',
		description: 'An exam the student never joined.'
	}),
	missedDetail: defineMessage({
		id: 'activity.exam.missed.detail',
		defaultMessage:
			'It ran {when}, and nothing was handed in. If you think that’s wrong, talk to your teacher.',
		description: 'An exam the student never joined, as in "It ran 6 Nov, 09:00–11:00, …".'
	}),
	canceledTitle: defineMessage({
		id: 'activity.exam.canceled',
		defaultMessage: 'This sitting was cancelled',
		description: 'A cancelled sitting.'
	}),
	canceledDetail: defineMessage({
		id: 'activity.exam.canceled.detail',
		defaultMessage:
			'Nothing was handed in and nothing is needed from you. If it’s rescheduled, the new sitting appears in Your exams.',
		description: 'What a cancelled sitting means for the student.'
	}),
	notEligibleTitle: defineMessage({
		id: 'activity.exam.not.eligible',
		defaultMessage: 'You’re not on this sitting’s list',
		description: 'The student cannot take part.'
	}),
	notEligibleDetail: defineMessage({
		id: 'activity.exam.not.eligible.detail',
		defaultMessage:
			'You can’t take part in this sitting, for example because you’re no longer in its class. If that’s wrong, ask your teacher or the department office.',
		description: 'Why a student may not take part.'
	}),
	stoppedBanner: defineMessage({
		id: 'activity.exam.stopped.banner',
		defaultMessage:
			'Your exam stopped at {time}. Tell your invigilator: when they let you back in, Go back in appears here and on Your exams.',
		description: 'Banner on a stopped exam.'
	}),
	whatHappened: defineMessage({
		id: 'activity.exam.what.happened',
		defaultMessage: 'What happened',
		description: 'Heading over why an exam stopped.'
	}),
	whyStopped: defineMessage({
		id: 'activity.exam.why',
		defaultMessage: 'Why it stopped',
		description: 'Label: why the exam stopped.'
	}),
	workSaved: defineMessage({
		id: 'activity.exam.work.saved',
		defaultMessage: 'Saved at {time}. Nothing is lost.',
		description: 'When the stopped exam’s work was last saved.'
	}),
	workSavedUnknown: defineMessage({
		id: 'activity.exam.work.saved.unknown',
		defaultMessage: 'Saved as you worked. Nothing is lost.',
		description: 'A stopped exam whose last save time is unknown.'
	}),
	whatNext: defineMessage({
		id: 'activity.exam.what.next',
		defaultMessage: 'What happens next',
		description: 'Label: what happens after an exam stopped.'
	}),
	whatNextDetail: defineMessage({
		id: 'activity.exam.what.next.detail',
		defaultMessage:
			'Your invigilator decides. If they let you back in, Proctor checks your computer again and you continue.',
		description: 'What happens after an exam stopped.'
	}),
	reasonConnection: defineMessage({
		id: 'activity.exam.reason.connection',
		defaultMessage: 'Proctor lost its secure connection to your institution.',
		description: 'Why an exam stopped: the connection was lost.'
	}),
	reasonFocus: defineMessage({
		id: 'activity.exam.reason.focus',
		defaultMessage: 'You left the exam window more often than this exam allows.',
		description: 'Why an exam stopped: the exam window lost focus too often.'
	}),
	reasonComputer: defineMessage({
		id: 'activity.exam.reason.computer',
		defaultMessage: 'Something on your computer broke one of this exam’s rules.',
		description: 'Why an exam stopped: a computer rule.'
	}),
	reasonManager: defineMessage({
		id: 'activity.exam.reason.manager',
		defaultMessage: 'Your invigilator stopped it.',
		description: 'Why an exam stopped: an invigilator stopped it.'
	}),
	reasonUnknown: defineMessage({
		id: 'activity.exam.reason.unknown',
		defaultMessage: 'Your institution hasn’t said why.',
		description: 'Why an exam stopped, when no reason is given.'
	}),
	examNotFound: defineMessage({
		id: 'activity.exam.not.found',
		defaultMessage: 'This exam is no longer in your list',
		description: 'An exam page whose sitting is not in the student’s list.'
	}),
	wordScheduled: defineMessage({
		id: 'activity.word.scheduled',
		defaultMessage: 'Scheduled',
		description: 'Status word: the exam is not open yet.'
	}),
	wordOpensAt: defineMessage({
		id: 'activity.word.opens.at',
		defaultMessage: 'Opens at {time}',
		description: 'Status word: the exam opens later today, as in "Opens at 17:50".'
	}),
	wordOpen: defineMessage({
		id: 'activity.word.open',
		defaultMessage: 'Open',
		description: 'Status word: the exam can be started.'
	}),
	wordInProgress: defineMessage({
		id: 'activity.word.in.progress',
		defaultMessage: 'In progress',
		description: 'Status word: the student’s exam is under way.'
	}),
	wordStopped: defineMessage({
		id: 'activity.word.stopped',
		defaultMessage: 'Stopped',
		description:
			'Status word: the student’s exam stopped until an invigilator lets them back in.'
	}),
	wordPaused: defineMessage({
		id: 'activity.word.paused',
		defaultMessage: 'Paused',
		description: 'Status word: the exam is paused for everyone.'
	}),
	wordReallowed: defineMessage({
		id: 'activity.word.reallowed',
		defaultMessage: 'You can go back in',
		description: 'Status word: an invigilator let the student back in.'
	}),
	wordBlocked: defineMessage({
		id: 'activity.word.blocked',
		defaultMessage: 'Can’t start yet',
		description: 'Status word: another unfinished exam is in the way.'
	}),
	wordWaitingForResult: defineMessage({
		id: 'activity.word.waiting.result',
		defaultMessage: 'Waiting for result',
		description: 'Status word: handed in, result not released.'
	}),
	wordResultReady: defineMessage({
		id: 'activity.word.result.ready',
		defaultMessage: 'Result ready',
		description: 'Status word: the result was released.'
	}),
	wordEnded: defineMessage({
		id: 'activity.word.ended',
		defaultMessage: 'Ended',
		description: 'Status word: the exam is over.'
	}),
	wordMissed: defineMessage({
		id: 'activity.word.missed',
		defaultMessage: 'Missed',
		description: 'Status word: the exam ended without the student handing in.'
	}),
	wordCanceled: defineMessage({
		id: 'activity.word.canceled',
		defaultMessage: 'Cancelled',
		description: 'Status word: the exam was canceled.'
	}),
	wordNotEligible: defineMessage({
		id: 'activity.word.not.eligible',
		defaultMessage: 'Can’t take part',
		description: 'Status word: the student cannot take part.'
	})
});

export type ActivityMessage = keyof typeof activityMessages;
