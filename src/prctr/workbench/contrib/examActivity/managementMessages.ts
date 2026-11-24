/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../base/common/localization.js';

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
	liveCountLabel: defineMessage({
		id: 'management.count.live',
		defaultMessage: '{count} sittings running',
		description: 'Screen-reader name of the Live now count.'
	}),
	reviewCountLabel: defineMessage({
		id: 'management.count.review',
		defaultMessage: '{count} submissions to review',
		description: 'Screen-reader name of the To review count.'
	})
});

export type ManagementMessage = keyof typeof managementMessages;
