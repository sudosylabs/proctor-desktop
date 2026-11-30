/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../vs/base/common/localization.js';

/** The words of the review’s records, the transcript and a candidate’s timeline. */
export const recordsMessages = Object.freeze({
	reviewMore: defineMessage({
		id: 'management.records.review.more',
		defaultMessage: 'More actions for this review',
		description: 'Name of the review’s ⋯ button.'
	}),
	exportSubmission: defineMessage({
		id: 'management.records.review.export',
		defaultMessage: 'Export this submission',
		description: 'Menu item that exports one submission.'
	}),
	waiveReview: defineMessage({
		id: 'management.records.review.waive',
		defaultMessage: 'Mark review as not needed…',
		description: 'Menu item that marks a review as not needed.'
	}),
	assistantSection: defineMessage({
		id: 'management.records.review.assistant',
		defaultMessage: 'Assistant',
		description: 'Section of a review: how the candidate used the assistant.'
	}),
	assistantSectionDescription: defineMessage({
		id: 'management.records.review.assistant.description',
		defaultMessage:
			'What the candidate asked and what the assistant did. Using the assistant the exam allows never raises a flag.',
		description: 'Under the Assistant section.'
	}),
	assistantAsked: defineMessage({
		id: 'management.records.review.assistant.asked',
		defaultMessage: '{messages} questions, {replies} replies',
		description: 'How many questions and replies.'
	}),
	assistantAskedOne: defineMessage({
		id: 'management.records.review.assistant.asked.one',
		defaultMessage: '1 question, {replies} replies',
		description: 'One question.'
	}),
	assistantCommandsRun: defineMessage({
		id: 'management.records.review.assistant.commands',
		defaultMessage: '{count} commands, {approved} approved by the candidate',
		description: 'Commands the assistant ran.'
	}),
	assistantCommandsRunOne: defineMessage({
		id: 'management.records.review.assistant.commands.one',
		defaultMessage: '1 command, {approved} approved by the candidate',
		description: 'One command.'
	}),
	assistantNoCommands: defineMessage({
		id: 'management.records.review.assistant.nocommands',
		defaultMessage: 'No commands',
		description: 'The assistant ran no commands.'
	}),
	assistantEdits: defineMessage({
		id: 'management.records.review.assistant.edits',
		defaultMessage: '{proposed} edits proposed, {applied} applied',
		description: 'Edits the assistant proposed.'
	}),
	assistantNotUsed: defineMessage({
		id: 'management.records.review.assistant.notused',
		defaultMessage: 'The assistant wasn’t used in this attempt.',
		description: 'When the transcript is empty or absent.'
	}),
	openTranscript: defineMessage({
		id: 'management.records.review.assistant.open',
		defaultMessage: 'Open transcript',
		description: 'Button that opens the assistant transcript.'
	}),
	previewsSection: defineMessage({
		id: 'management.records.review.previews',
		defaultMessage: 'Previews',
		description: 'Section of a review: ports the candidate previewed.'
	}),
	previewsDescription: defineMessage({
		id: 'management.records.review.previews.description',
		defaultMessage:
			'Ports the candidate opened in a preview. What they showed is never recorded.',
		description: 'Under the Previews section.'
	}),
	columnPort: defineMessage({
		id: 'management.records.review.previews.port',
		defaultMessage: 'Port',
		description: 'Column heading: the port.'
	}),
	columnConnections: defineMessage({
		id: 'management.records.review.previews.connections',
		defaultMessage: 'Connections',
		description: 'Column heading: how many connections.'
	}),
	columnData: defineMessage({
		id: 'management.records.review.previews.data',
		defaultMessage: 'Data',
		description: 'Column heading: bytes in and out.'
	}),
	columnUsed: defineMessage({
		id: 'management.records.review.previews.used',
		defaultMessage: 'Used',
		description: 'Column heading: when it was used.'
	}),
	timeRange: defineMessage({
		id: 'management.records.review.previews.range',
		defaultMessage: '{from}–{until}',
		description: 'A span of time of day.'
	}),
	lateSection: defineMessage({
		id: 'management.records.review.late',
		defaultMessage: 'Late records',
		description: 'Section of a review: records that arrived late or never.'
	}),
	lateDescription: defineMessage({
		id: 'management.records.review.late.description',
		defaultMessage:
			'Records that arrived after collection ended, or never arrived. They are kept apart and never change a finalized review.',
		description: 'Under the Late records section.'
	}),
	lateFocusLoss: defineMessage({
		id: 'management.records.review.late.focusloss',
		defaultMessage: 'Left the exam window after collection ended',
		description: 'A late focus-loss record.'
	}),
	lateFocusGap: defineMessage({
		id: 'management.records.review.late.focusgap',
		defaultMessage: 'Exam window records are incomplete',
		description: 'A gap in focus-loss records.'
	}),
	lateBrowserGap: defineMessage({
		id: 'management.records.review.late.browsergap',
		defaultMessage: 'Browser activity is incomplete',
		description: 'A gap in browser activity.'
	}),
	lateCorrection: defineMessage({
		id: 'management.records.review.late.correction',
		defaultMessage: 'A correction was never acknowledged',
		description: 'A correction the candidate’s computer never acknowledged.'
	}),
	lateArrived: defineMessage({
		id: 'management.records.review.late.arrived',
		defaultMessage: 'Arrived {time}',
		description: 'When a late record arrived.'
	}),
	lateMissing: defineMessage({
		id: 'management.records.review.late.missing',
		defaultMessage: '{count} records never arrived',
		description: 'How many records never arrived.'
	}),
	lateMissingOne: defineMessage({
		id: 'management.records.review.late.missing.one',
		defaultMessage: '1 record never arrived',
		description: 'One record never arrived.'
	}),
	lateEarlier: defineMessage({
		id: 'management.records.review.late.earlier',
		defaultMessage: '{count} earlier signals never arrived',
		description: 'Earlier signals missing.'
	}),
	lateEarlierOne: defineMessage({
		id: 'management.records.review.late.earlier.one',
		defaultMessage: '1 earlier signal never arrived',
		description: 'One earlier signal missing.'
	}),
	waivedBanner: defineMessage({
		id: 'management.records.review.waived',
		defaultMessage: 'Marked as not needed {when}.',
		description: 'Banner on a waived review.'
	}),
	waiverUndone: defineMessage({
		id: 'management.records.review.waived.undone',
		defaultMessage:
			'Marked as not needed, then undone by a late record or a change. Decide again.',
		description: 'Banner when a waiver was invalidated.'
	}),
	waiveTitle: defineMessage({
		id: 'management.records.review.waive.title',
		defaultMessage: 'Mark this review as not needed?',
		description: 'Title of the waive confirmation.'
	}),
	waiveBody: defineMessage({
		id: 'management.records.review.waive.body',
		defaultMessage:
			'{name}’s submission is counted as reviewed with no result to release, so the sitting’s records can be completed.',
		description: 'Body of the waive confirmation.'
	}),
	waiveBodyGeneric: defineMessage({
		id: 'management.records.review.waive.body.generic',
		defaultMessage:
			'The submission is counted as reviewed with no result to release, so the sitting’s records can be completed.',
		description: 'Body of the waive confirmation when the candidate is not named.'
	}),
	waiveReason: defineMessage({
		id: 'management.records.review.waive.reason',
		defaultMessage: 'Reason',
		description: 'Field: why the review isn’t needed.'
	}),
	waiveReasonHint: defineMessage({
		id: 'management.records.review.waive.reason.hint',
		defaultMessage: 'Kept in the audit history as a reason, never with your words.',
		description: 'Under the Reason field.'
	}),
	reasonInstitution: defineMessage({
		id: 'management.records.review.waive.reason.institution',
		defaultMessage: 'The institution asked for it',
		description: 'Waiver reason.'
	}),
	reasonIntegrity: defineMessage({
		id: 'management.records.review.waive.reason.integrity',
		defaultMessage: 'The integrity review is complete',
		description: 'Waiver reason.'
	}),
	reasonRecords: defineMessage({
		id: 'management.records.review.waive.reason.records',
		defaultMessage: 'The records were reviewed',
		description: 'Waiver reason.'
	}),
	reasonNotRequired: defineMessage({
		id: 'management.records.review.waive.reason.notrequired',
		defaultMessage: 'The institution doesn’t require a review',
		description: 'Waiver reason.'
	}),
	reasonCaseClosed: defineMessage({
		id: 'management.records.review.waive.reason.caseclosed',
		defaultMessage: 'The case is closed',
		description: 'Waiver reason.'
	}),
	reasonMistake: defineMessage({
		id: 'management.records.review.waive.reason.mistake',
		defaultMessage: 'It was submitted by mistake',
		description: 'Waiver reason.'
	}),
	reasonOther: defineMessage({
		id: 'management.records.review.waive.reason.other',
		defaultMessage: 'Something else',
		description: 'Waiver reason.'
	}),
	waivePrivate: defineMessage({
		id: 'management.records.review.waive.private',
		defaultMessage: 'Private reason',
		description: 'Field: the private reason for the waiver.'
	}),
	waivePrivateHint: defineMessage({
		id: 'management.records.review.waive.private.hint',
		defaultMessage: 'Only managers of this exam can read it.',
		description: 'Under the Private reason field.'
	}),
	waiveFlags: defineMessage({
		id: 'management.records.review.waive.flags',
		defaultMessage: 'Flags',
		description: 'A fact in the waive dialog.'
	}),
	waiveFlagsAll: defineMessage({
		id: 'management.records.review.waive.flags.all',
		defaultMessage: 'All {count} decided',
		description: 'Every flag is decided.'
	}),
	waiveFlagsNone: defineMessage({
		id: 'management.records.review.waive.flags.none',
		defaultMessage: 'None',
		description: 'There are no flags.'
	}),
	waiveLate: defineMessage({
		id: 'management.records.review.waive.late',
		defaultMessage: 'Late records',
		description: 'A fact in the waive dialog.'
	}),
	waiveLateValue: defineMessage({
		id: 'management.records.review.waive.late.value',
		defaultMessage: '{count}, looked at',
		description: 'How many late records were looked at.'
	}),
	waiveFootnote: defineMessage({
		id: 'management.records.review.waive.footnote',
		defaultMessage: 'A late record arriving afterwards undoes this',
		description: 'Beside the waive dialog’s buttons.'
	}),
	waiveConfirm: defineMessage({
		id: 'management.records.review.waive.confirm',
		defaultMessage: 'Mark as not needed',
		description: 'Confirms the waiver.'
	}),
	waivedToast: defineMessage({
		id: 'management.records.review.waived.toast',
		defaultMessage: 'Review marked as not needed',
		description: 'Toast after a waiver.'
	}),
	waiveUndecided: defineMessage({
		id: 'management.records.review.waive.undecided',
		defaultMessage: 'Decide every flag before marking the review as not needed.',
		description: 'When flags are still undecided.'
	}),
	waiveFinalized: defineMessage({
		id: 'management.records.review.waive.finalized',
		defaultMessage: 'A finalized review is already complete.',
		description: 'When the review is already finalized.'
	}),
	exportTitle: defineMessage({
		id: 'management.records.review.export.title',
		defaultMessage: 'Export {name}’s submission',
		description: 'Title of the export dialog.'
	}),
	exportTitleGeneric: defineMessage({
		id: 'management.records.review.export.title.generic',
		defaultMessage: 'Export this submission',
		description: 'Title of the export dialog when the candidate is not named.'
	}),
	exportBody: defineMessage({
		id: 'management.records.review.export.body',
		defaultMessage:
			'A ZIP file Proctor prepares while you keep working. Only you can download it.',
		description: 'Body of the export dialog.'
	}),
	exportInclude: defineMessage({
		id: 'management.records.review.export.include',
		defaultMessage: 'What to include',
		description: 'Heading over the export choices.'
	}),
	exportWork: defineMessage({
		id: 'management.records.review.export.work',
		defaultMessage: 'Work',
		description: 'Export choice: the sealed work.'
	}),
	exportWorkHint: defineMessage({
		id: 'management.records.review.export.work.hint',
		defaultMessage: 'The files exactly as sealed',
		description: 'Under Work.'
	}),
	exportIntegrity: defineMessage({
		id: 'management.records.review.export.integrity',
		defaultMessage: 'Integrity records',
		description: 'Export choice: flags and evidence.'
	}),
	exportIntegrityHint: defineMessage({
		id: 'management.records.review.export.integrity.hint',
		defaultMessage: 'Flags, evidence, gaps and your decisions',
		description: 'Under Integrity records.'
	}),
	exportBrowser: defineMessage({
		id: 'management.records.review.export.browser',
		defaultMessage: 'Browser activity, on its own',
		description: 'Export choice: the exam browser’s pages.'
	}),
	exportBrowserHint: defineMessage({
		id: 'management.records.review.export.browser.hint',
		defaultMessage: 'The pages opened in the exam browser, as a separate file.',
		description: 'Under Browser activity.'
	}),
	exportWho: defineMessage({
		id: 'management.records.review.export.who',
		defaultMessage: 'Download',
		description: 'A fact in the export dialog.'
	}),
	exportWhoValue: defineMessage({
		id: 'management.records.review.export.who.value',
		defaultMessage: 'Only you',
		description: 'Who may download the export.'
	}),
	exportRecorded: defineMessage({
		id: 'management.records.review.export.recorded',
		defaultMessage: 'Recorded',
		description: 'A fact in the export dialog.'
	}),
	exportRecordedValue: defineMessage({
		id: 'management.records.review.export.recorded.value',
		defaultMessage: 'In this exam’s audit history',
		description: 'Where the export is recorded.'
	}),
	exportConfirm: defineMessage({
		id: 'management.records.review.export.confirm',
		defaultMessage: 'Export',
		description: 'Starts the export.'
	}),
	exportChoose: defineMessage({
		id: 'management.records.review.export.choose',
		defaultMessage: 'Choose what to include.',
		description: 'When nothing is chosen.'
	}),
	exportBrowserAlone: defineMessage({
		id: 'management.records.review.export.browseralone',
		defaultMessage: 'Browser activity is exported on its own.',
		description: 'When browser activity is chosen with something else.'
	}),
	exportPreparing: defineMessage({
		id: 'management.records.review.export.preparing',
		defaultMessage: 'Preparing the export',
		description: 'Toast while the export is built.'
	}),
	exportPreparingBody: defineMessage({
		id: 'management.records.review.export.preparing.body',
		defaultMessage: 'Keep working; Proctor says when it’s ready.',
		description: 'Under Preparing the export.'
	}),
	exportReady: defineMessage({
		id: 'management.records.review.export.ready',
		defaultMessage: 'Export ready',
		description: 'Toast when the export is ready.'
	}),
	exportReadyBody: defineMessage({
		id: 'management.records.review.export.ready.body',
		defaultMessage: '{size} · Available until {date}.',
		description: 'Under Export ready.'
	}),
	exportDownload: defineMessage({
		id: 'management.records.review.export.download',
		defaultMessage: 'Download',
		description: 'Saves the ready export.'
	}),
	exportFailed: defineMessage({
		id: 'management.records.review.export.failed',
		defaultMessage: 'The export couldn’t be prepared',
		description: 'Toast when building the export failed.'
	}),
	exportExpired: defineMessage({
		id: 'management.records.review.export.expired',
		defaultMessage: 'The export has expired. Export again.',
		description: 'Toast when the export expired.'
	}),
	exportSaved: defineMessage({
		id: 'management.records.review.export.saved',
		defaultMessage: 'Saved {file} in {folder}',
		description: 'Toast after saving the export.'
	}),
	transcriptTitle: defineMessage({
		id: 'management.records.transcript.title',
		defaultMessage: 'Assistant transcript',
		description: 'Heading of the assistant transcript.'
	}),
	transcriptDescription: defineMessage({
		id: 'management.records.transcript.description',
		defaultMessage:
			'In the order it happened, as sealed with the submission. Read it beside the candidate’s own work.',
		description: 'Under the transcript heading.'
	}),
	transcriptCandidate: defineMessage({
		id: 'management.records.transcript.candidate',
		defaultMessage: '{name} · {text}',
		description: 'A question the candidate asked.'
	}),
	transcriptAssistant: defineMessage({
		id: 'management.records.transcript.assistant',
		defaultMessage: 'Assistant · {text}',
		description: 'A reply from the assistant.'
	}),
	transcriptYou: defineMessage({
		id: 'management.records.transcript.you',
		defaultMessage: 'Candidate',
		description: 'Names the candidate when the list doesn’t.'
	}),
	transcriptTokens: defineMessage({
		id: 'management.records.transcript.tokens',
		defaultMessage: '{count} tokens',
		description: 'Tokens a reply used.'
	}),
	transcriptMissing: defineMessage({
		id: 'management.records.transcript.missing',
		defaultMessage: 'Records are missing here',
		description: 'A gap in the transcript.'
	}),
	transcriptMissingDetail: defineMessage({
		id: 'management.records.transcript.missing.detail',
		defaultMessage: 'The turn ended before its records were all kept',
		description: 'Under a gap.'
	}),
	toolRunCommand: defineMessage({
		id: 'management.records.transcript.tool.run',
		defaultMessage: 'Ran {subject}',
		description: 'The assistant ran a command.'
	}),
	toolStartSession: defineMessage({
		id: 'management.records.transcript.tool.start',
		defaultMessage: 'Started {subject}',
		description: 'The assistant started a session.'
	}),
	toolReadFile: defineMessage({
		id: 'management.records.transcript.tool.read',
		defaultMessage: 'Read {subject}',
		description: 'The assistant read a file.'
	}),
	toolListFiles: defineMessage({
		id: 'management.records.transcript.tool.list',
		defaultMessage: 'Listed the files',
		description: 'The assistant listed files.'
	}),
	toolSearch: defineMessage({
		id: 'management.records.transcript.tool.search',
		defaultMessage: 'Searched for {subject}',
		description: 'The assistant searched.'
	}),
	toolReadTerminal: defineMessage({
		id: 'management.records.transcript.tool.terminal',
		defaultMessage: 'Read the terminal',
		description: 'The assistant read the terminal.'
	}),
	toolSendInput: defineMessage({
		id: 'management.records.transcript.tool.input',
		defaultMessage: 'Sent input to a session',
		description: 'The assistant sent input.'
	}),
	toolStopSession: defineMessage({
		id: 'management.records.transcript.tool.stop',
		defaultMessage: 'Stopped a session',
		description: 'The assistant stopped a session.'
	}),
	toolProposeEdit: defineMessage({
		id: 'management.records.transcript.tool.propose',
		defaultMessage: 'Proposed an edit to {subject}',
		description: 'The assistant proposed an edit.'
	}),
	toolApplyEdit: defineMessage({
		id: 'management.records.transcript.tool.apply',
		defaultMessage: 'Applied an edit to {subject}',
		description: 'The assistant applied an edit.'
	}),
	toolOutputCheck: defineMessage({
		id: 'management.records.transcript.tool.check',
		defaultMessage: 'Checked its output',
		description: 'The assistant checked its output.'
	}),
	toolSomething: defineMessage({
		id: 'management.records.transcript.tool.something',
		defaultMessage: 'a file',
		description: 'What a tool acted on when it named nothing.'
	}),
	callApproved: defineMessage({
		id: 'management.records.transcript.approved',
		defaultMessage: 'Approved by the candidate',
		description: 'The candidate approved the call.'
	}),
	callDeclined: defineMessage({
		id: 'management.records.transcript.declined',
		defaultMessage: 'Declined by the candidate',
		description: 'The candidate declined the call.'
	}),
	callAuto: defineMessage({
		id: 'management.records.transcript.auto',
		defaultMessage: 'Allowed by the exam’s rules',
		description: 'The call ran without asking.'
	}),
	callFinished: defineMessage({
		id: 'management.records.transcript.finished',
		defaultMessage: 'Finished in {duration}',
		description: 'How long a call took.'
	}),
	callExited: defineMessage({
		id: 'management.records.transcript.exited',
		defaultMessage: 'Exited with {code}',
		description: 'A command’s exit code.'
	}),
	sealedSection: defineMessage({
		id: 'management.records.transcript.sealed',
		defaultMessage: 'Sealed record',
		description: 'Section: the transcript’s inventory.'
	}),
	sealedRecords: defineMessage({
		id: 'management.records.transcript.records',
		defaultMessage: 'Records',
		description: 'How many records the transcript holds.'
	}),
	sealedGaps: defineMessage({
		id: 'management.records.transcript.gaps',
		defaultMessage: 'Gaps',
		description: 'How many gaps the transcript has.'
	}),
	sealedDigest: defineMessage({
		id: 'management.records.transcript.digest',
		defaultMessage: 'Digest',
		description: 'The transcript’s digest.'
	}),
	showMore: defineMessage({
		id: 'management.records.transcript.more',
		defaultMessage: 'Show more',
		description: 'Reads the next page of the transcript or timeline.'
	}),
	transcriptEmpty: defineMessage({
		id: 'management.records.transcript.empty',
		defaultMessage: 'No transcript',
		description: 'When there is no transcript.'
	}),
	timelineAction: defineMessage({
		id: 'management.records.timeline.action',
		defaultMessage: 'Timeline',
		description: 'Row action that opens a candidate’s timeline.'
	}),
	timelineTitle: defineMessage({
		id: 'management.records.timeline.title',
		defaultMessage: 'What happened',
		description: 'Section of a candidate’s timeline.'
	}),
	timelineNote: defineMessage({
		id: 'management.records.timeline.note',
		defaultMessage:
			'Flags, their evidence and the computer checks, newest first. Reading it is recorded, as any evidence is.',
		description: 'Note in a candidate’s timeline.'
	}),
	timelineFlag: defineMessage({
		id: 'management.records.timeline.flag',
		defaultMessage: 'Flag raised · {summary}',
		description: 'A flag in the timeline.'
	}),
	timelineFocus: defineMessage({
		id: 'management.records.timeline.focus',
		defaultMessage: 'Left the exam window for {duration}',
		description: 'Focus-loss evidence.'
	}),
	timelineConnection: defineMessage({
		id: 'management.records.timeline.connection',
		defaultMessage: 'Lost the connection',
		description: 'Connection-loss evidence.'
	}),
	timelineBrowser: defineMessage({
		id: 'management.records.timeline.browser',
		defaultMessage: 'Opened a blocked page',
		description: 'Browser evidence.'
	}),
	timelineEvidence: defineMessage({
		id: 'management.records.timeline.evidence',
		defaultMessage: 'Evidence kept',
		description: 'Other evidence.'
	}),
	timelineMet: defineMessage({
		id: 'management.records.timeline.met',
		defaultMessage: '{check} · met',
		description: 'A computer check met.'
	}),
	timelineNotMet: defineMessage({
		id: 'management.records.timeline.notmet',
		defaultMessage: '{check} · not met',
		description: 'A computer check not met.'
	}),
	timelineUnknown: defineMessage({
		id: 'management.records.timeline.unknown',
		defaultMessage: '{check} · can’t tell',
		description: 'A computer check that can’t be read.'
	}),
	timelineEmpty: defineMessage({
		id: 'management.records.timeline.empty',
		defaultMessage: 'Nothing has happened yet.',
		description: 'When the timeline is empty.'
	}),
	timelineFailed: defineMessage({
		id: 'management.records.timeline.failed',
		defaultMessage: 'The timeline couldn’t be read.',
		description: 'When the timeline can’t be read.'
	}),
	timelineComplete: defineMessage({
		id: 'management.records.timeline.complete',
		defaultMessage: 'The attempt is sealed; nothing more will arrive.',
		description: 'When the timeline is complete.'
	})
});
