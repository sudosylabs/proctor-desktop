/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../shared/localization.js';

/** Text every AuthenticatedWindow page shares: read states, lists, pagers and confirmation. */
export const pageMessages = Object.freeze({
	loading: defineMessage({
		id: 'page.state.loading',
		defaultMessage: 'Loading…',
		description: 'A section is reading its information from the server.'
	}),
	stillWaiting: defineMessage({
		id: 'page.state.still.waiting',
		defaultMessage: 'Still waiting for {institution}…',
		description: 'A read is slow; institution is the server’s name.'
	}),
	stillWaitingGeneric: defineMessage({
		id: 'page.state.still.waiting.generic',
		defaultMessage: 'Still waiting for the server…',
		description: 'A read is slow and the institution name is unknown.'
	}),
	loadFailed: defineMessage({
		id: 'page.state.load.failed',
		defaultMessage: 'This couldn’t be loaded. {reason}',
		description: 'A section read failed and nothing is shown; reason explains why.'
	}),
	staleSince: defineMessage({
		id: 'page.state.stale.since',
		defaultMessage:
			'Showing what Proctor last read {when}. It refreshes when the server answers again.',
		description:
			'Note above a list the server couldn\'t refresh; when is a time such as "today, 09:12".'
	}),
	staleSinceNamed: defineMessage({
		id: 'page.state.stale.since.named',
		defaultMessage:
			'Showing what Proctor last read {when}. It refreshes when {institution} answers again.',
		description: "Note above a list the server couldn't refresh, naming the institution."
	}),
	staleData: defineMessage({
		id: 'page.state.stale',
		defaultMessage: 'This couldn’t be refreshed, so it may be out of date. {reason}',
		description: 'A refresh failed; earlier information stays shown.'
	}),
	closeDialog: defineMessage({
		id: 'page.dialog.close',
		defaultMessage: 'Close',
		description: 'The × button in a dialog’s header, which closes it without changing anything.'
	}),
	retry: defineMessage({
		id: 'page.state.retry',
		defaultMessage: 'Try again',
		description: 'Retry reading a section.'
	}),
	busy: defineMessage({
		id: 'page.state.busy',
		defaultMessage: 'Another change is being applied. Try again when it finishes.',
		description: 'Account changes run one at a time.'
	}),
	sideOpenFull: defineMessage({
		id: 'page.side.open',
		defaultMessage: 'Open full page',
		description: 'In a record’s panel beside its list: opens the record’s own page.'
	}),
	chipRemove: defineMessage({
		id: 'page.chip.remove',
		defaultMessage: 'Remove {name}',
		description: 'Accessible name of the × on a chosen person’s chip.'
	}),
	sideClose: defineMessage({
		id: 'page.side.close',
		defaultMessage: 'Close',
		description: 'Accessible name of the × that closes a record’s panel.'
	}),
	dateToday: defineMessage({
		id: 'page.date.today',
		defaultMessage: 'Today · {date}',
		description: 'A date choice that is today, as Today · 22 Nov 2026.'
	}),
	dayDate: defineMessage({
		id: 'page.day.date',
		defaultMessage: '{weekday} {date}',
		description: 'A day as a date field shows it, as Mon 14 Dec 2026: the short weekday, then the date.'
	}),
	dateNone: defineMessage({
		id: 'page.date.none',
		defaultMessage: 'No end date',
		description: 'The choice of no date in a date menu that may be left open.'
	}),
	dateChoose: defineMessage({
		id: 'page.date.choose',
		defaultMessage: 'Choose a date…',
		description: 'The last choice of a date menu: opens a calendar to pick any day.'
	}),
	datePlaceholder: defineMessage({
		id: 'page.date.placeholder',
		defaultMessage: 'Choose a date',
		description: 'A required date field with no date chosen yet.'
	}),
	datePreviousMonth: defineMessage({
		id: 'page.date.previous.month',
		defaultMessage: 'Previous month',
		description: 'Accessible name of the calendar button that shows the month before.'
	}),
	dateNextMonth: defineMessage({
		id: 'page.date.next.month',
		defaultMessage: 'Next month',
		description: 'Accessible name of the calendar button that shows the month after.'
	}),
	datePreviousYear: defineMessage({
		id: 'page.date.previous.year',
		defaultMessage: 'Previous year',
		description: 'Accessible name of the button that shows the year before, while months are chosen.'
	}),
	dateNextYear: defineMessage({
		id: 'page.date.next.year',
		defaultMessage: 'Next year',
		description: 'Accessible name of the button that shows the year after, while months are chosen.'
	}),
	dateChooseMonth: defineMessage({
		id: 'page.date.choose.month',
		defaultMessage: 'Choose a month and year',
		description: 'Accessible name of the calendar title, which opens the months of the year.'
	}),
	dateMonthsOf: defineMessage({
		id: 'page.date.months.of',
		defaultMessage: 'Months of {year}',
		description: 'Accessible name of the grid of months of one year.'
	}),
	dateCalendar: defineMessage({
		id: 'page.date.calendar',
		defaultMessage: 'Choose a date',
		description: 'Accessible name of the calendar that opens from a date field.'
	}),
	dateTodayAction: defineMessage({
		id: 'page.date.today.action',
		defaultMessage: 'Today',
		description: 'Calendar footer button that picks today.'
	}),
	dateUnreadable: defineMessage({
		id: 'page.date.unreadable',
		defaultMessage: 'Type a date as dd/mm/yyyy.',
		description: 'Said in place of a date field’s hint when what was typed is not a date.'
	}),
	dateNoSuchDay: defineMessage({
		id: 'page.date.no.such.day',
		defaultMessage: '{month} has {days} days.',
		description: 'Said when a typed day does not exist, as February 2027 has 28 days.'
	}),
	dateTooLate: defineMessage({
		id: 'page.date.too.late',
		defaultMessage: 'Choose {date} or earlier.',
		description: 'Said when a typed date is later than the field allows.'
	}),
	rangePlaceholder: defineMessage({
		id: 'page.range.placeholder',
		defaultMessage: 'Choose the first and last day',
		description: 'A dates field with no range chosen yet.'
	}),
	rangeChooseFirst: defineMessage({
		id: 'page.range.choose.first',
		defaultMessage: 'Choose the first day',
		description: 'Footer of a range calendar before any day is picked.'
	}),
	rangeChooseLast: defineMessage({
		id: 'page.range.choose.last',
		defaultMessage: '{start} – choose the last day',
		description: 'Footer of a range calendar once the first day is picked, as 14 Sep – choose the last day.'
	}),
	rangeDone: defineMessage({
		id: 'page.range.done',
		defaultMessage: 'Done',
		description: 'Button that keeps the range chosen in a calendar.'
	}),
	rangeDays: defineMessage({
		id: 'page.range.days',
		defaultMessage: '{count} days',
		description: 'How long a range is, in days.'
	}),
	rangeDaysOne: defineMessage({
		id: 'page.range.days.one',
		defaultMessage: '{count} day',
		description: 'A range of one day.'
	}),
	rangeWeeks: defineMessage({
		id: 'page.range.weeks',
		defaultMessage: '{count} weeks',
		description: 'How long a range is, in weeks, as 14 weeks.'
	}),
	filtersClear: defineMessage({
		id: 'page.filters.clear',
		defaultMessage: 'Clear filters',
		description: 'Sets every filter of a list back to showing everything.'
	}),
	filtersClearOne: defineMessage({
		id: 'page.filters.clear.one',
		defaultMessage: 'Clear {name}',
		description: 'The accessible name of the × that sets one filter back, as in "Clear Period".'
	}),
	filtersCustomRange: defineMessage({
		id: 'page.filters.custom.range',
		defaultMessage: 'Custom range…',
		description: 'The last choice of a period filter: two days chosen on a calendar.'
	}),
	filtersApply: defineMessage({
		id: 'page.filters.apply',
		defaultMessage: 'Apply',
		description: 'Confirms a custom range for a period filter.'
	}),
	filtersRemove: defineMessage({
		id: 'page.filters.remove',
		defaultMessage: 'Remove the {name} filter',
		description: 'The accessible name of the × that takes a filter out of the bar.'
	}),
	filtersNoMatch: defineMessage({
		id: 'page.filters.no.match',
		defaultMessage: 'Nothing matches “{text}”.',
		description: 'Said in a filter’s long list when what is typed finds nothing.'
	}),
	textCount: defineMessage({
		id: 'page.text.count',
		defaultMessage: '{length} / {maximum}',
		description: 'How many characters a long text has of the most it may have, as 420 / 500.'
	}),
	textTooLong: defineMessage({
		id: 'page.text.too.long',
		defaultMessage: '{name} can be at most {maximum} characters.',
		description: 'Said when a long text has more characters than the server keeps.'
	}),
	fieldRequired: defineMessage({
		id: 'page.field.required',
		defaultMessage: 'This is required.',
		description: 'Shown under a required form field left empty.'
	}),
	fieldRefused: defineMessage({
		id: 'page.field.refused',
		defaultMessage: 'The server didn’t accept this. Check it and try again.',
		description: 'Shown under a form field the server refused.'
	}),
	cancel: defineMessage({
		id: 'page.action.cancel',
		defaultMessage: 'Cancel',
		description: 'Close a dialog without changing anything.'
	}),
	secretShow: defineMessage({
		id: 'page.secret.show',
		defaultMessage: 'Show',
		description: 'Shows a hidden secret being typed, to check it.'
	}),
	secretHide: defineMessage({
		id: 'page.secret.hide',
		defaultMessage: 'Hide',
		description: 'Hides a secret being typed again.'
	}),
	undo: defineMessage({
		id: 'page.action.undo',
		defaultMessage: 'Undo',
		description: 'Takes back the change a toast reports, such as disabling an account.'
	}),
	dismiss: defineMessage({
		id: 'page.dismiss',
		defaultMessage: 'Dismiss',
		description: 'Closes a toast.'
	}),
	relativeToday: defineMessage({
		id: 'page.time.today',
		defaultMessage: 'today, {time}',
		description: 'A time earlier today, as in "last active today, 08:41".'
	}),
	relativeYesterday: defineMessage({
		id: 'page.time.yesterday',
		defaultMessage: 'yesterday, {time}',
		description: 'A time yesterday, as in "last active yesterday, 17:20".'
	}),
	dateAtTime: defineMessage({
		id: 'page.time.date.at',
		defaultMessage: '{date}, {time}',
		description: 'A day and a time of day shown on their own, as in "5 Nov, 21:03".'
	}),
	relativeTodayStandalone: defineMessage({
		id: 'page.time.today.standalone',
		defaultMessage: 'Today, {time}',
		description: 'A time earlier today, shown on its own in a table cell.'
	}),
	relativeYesterdayStandalone: defineMessage({
		id: 'page.time.yesterday.standalone',
		defaultMessage: 'Yesterday, {time}',
		description: 'A time yesterday, shown on its own in a table cell.'
	}),
	detailSeparator: defineMessage({
		id: 'page.detail.separator',
		defaultMessage: '{first} · {second}',
		description: 'Joins two parts of a row description.'
	}),
	rowActions: defineMessage({
		id: 'page.row.actions',
		defaultMessage: 'Actions for {name}',
		description: 'Accessible name of a row’s actions menu button and menu.'
	}),
	pagerName: defineMessage({
		id: 'page.pager.name',
		defaultMessage: '{list} pages',
		description: 'Accessible name of a list\'s pager, such as "Active pages".'
	}),
	pagerPrevious: defineMessage({
		id: 'page.pager.previous',
		defaultMessage: 'Previous',
		description: 'Goes to the previous page of a list.'
	}),
	pagerNext: defineMessage({
		id: 'page.pager.next',
		defaultMessage: 'Next',
		description: 'Goes to the next page of a list.'
	}),
	pagerPage: defineMessage({
		id: 'page.pager.page',
		defaultMessage: 'Page {page}',
		description: 'Accessible name of one numbered page button.'
	}),
	pagerRange: defineMessage({
		id: 'page.pager.range',
		defaultMessage: '{first}–{last} of {total}',
		description: 'Which items a page shows, as in "11–20 of 248".'
	}),
	pagerRangeAtLeast: defineMessage({
		id: 'page.pager.range.at.least',
		defaultMessage: '{first}–{last} of {total}+',
		description:
			'Which items a page shows when the count stopped at its ceiling, as in "11–20 of 10,000+".'
	}),
	pagerRangeOpen: defineMessage({
		id: 'page.pager.range.open',
		defaultMessage: '{first}–{last}',
		description: 'Which items a page shows when the total is not known.'
	}),
	pagerCompact: defineMessage({
		id: 'page.pager.compact',
		defaultMessage: 'Page {page} of {count}',
		description: 'The pager\'s narrow form, as in "Page 12 of 25".'
	}),
	pagerCompactOpen: defineMessage({
		id: 'page.pager.compact.open',
		defaultMessage: 'Page {page}',
		description: "The pager's narrow form when the number of pages is not known."
	}),
	pageShown: defineMessage({
		id: 'page.pager.shown',
		defaultMessage: 'Page {page} of {count}, items {first} to {last}',
		description: 'Announced after moving to another page of a list.'
	}),
	pageShownOpen: defineMessage({
		id: 'page.pager.shown.open',
		defaultMessage: 'Page {page}, items {first} to {last}',
		description: 'Announced after moving to another page when the number of pages is not known.'
	}),
	pageTrail: defineMessage({
		id: 'page.trail',
		defaultMessage: 'Breadcrumb',
		description: 'Accessible name of the trail of pages above a record’s page.'
	}),
	fewerChips: defineMessage({
		id: 'page.row.chips.fewer',
		defaultMessage: 'Show fewer',
		description: 'Folds the labels a row opened in place back behind "N more".'
	}),
	moreChips: defineMessage({
		id: 'page.row.chips.more',
		defaultMessage: 'and {count} more',
		description: 'Opens the labels not shown in the row, such as "7 more".'
	}),
	confirmItsYouTitle: defineMessage({
		id: 'page.confirm.title',
		defaultMessage: 'Confirm it’s you',
		description:
			'Title of the dialog asking the person to sign in again before a guarded change.'
	}),
	confirmItsYouBody: defineMessage({
		id: 'page.confirm.body',
		defaultMessage: '{institution} asks you to sign in again before this change.',
		description: 'First sentence of Confirm it’s you; {institution} is the institution’s name.'
	}),
	confirmItsYouBodyGeneric: defineMessage({
		id: 'page.confirm.body.generic',
		defaultMessage: 'Your institution asks you to sign in again before this change.',
		description: 'First sentence of Confirm it’s you when the institution’s name is unknown.'
	}),
	confirmItsYouStep: defineMessage({
		id: 'page.confirm.step',
		defaultMessage: 'It opens in your browser.',
		description: 'Second sentence of Confirm it’s you when the sign-in method is unknown.'
	}),
	confirmItsYouStepPassword: defineMessage({
		id: 'page.confirm.step.password',
		defaultMessage: 'It opens in your browser: sign in with your password.',
		description: 'Second sentence of Confirm it’s you for a password sign-in.'
	}),
	confirmItsYouStepPasswordCode: defineMessage({
		id: 'page.confirm.step.password.code',
		defaultMessage:
			'It opens in your browser: sign in with your password, then enter the code from your authenticator app.',
		description:
			'Second sentence of Confirm it’s you for a password sign-in that hasn’t used two-step verification yet.'
	}),
	confirmItsYouStepProvider: defineMessage({
		id: 'page.confirm.step.provider',
		defaultMessage: 'It opens in your browser: sign in with single sign-on.',
		description:
			'Second sentence of Confirm it’s you for a single sign-on (CAS or OpenID Connect).'
	}),
	confirmItsYouStepProviderCode: defineMessage({
		id: 'page.confirm.step.provider.code',
		defaultMessage:
			'It opens in your browser: sign in with single sign-on, then enter the code from your authenticator app.',
		description:
			'Second sentence of Confirm it’s you for a single sign-on that hasn’t used two-step verification yet.'
	}),
	confirmItsYouDone: defineMessage({
		id: 'page.confirm.done',
		defaultMessage: 'The change is made as soon as you’re back.',
		description: 'Last sentence of Confirm it’s you.'
	}),
	confirmItsYouFootnote: defineMessage({
		id: 'page.confirm.footnote',
		defaultMessage: 'The page in your browser stays open for 5 minutes.',
		description: 'Note under Confirm it’s you, before the browser step starts.'
	}),
	confirmItsYouStopNote: defineMessage({
		id: 'page.confirm.stop',
		defaultMessage: 'Cancel stops the browser step. Nothing has changed yet.',
		description: 'Note under Confirm it’s you while the browser step is open.'
	}),
	confirmItsYouContinue: defineMessage({
		id: 'page.confirm.continue',
		defaultMessage: 'Continue in browser',
		description: 'Opens the institution’s sign-in page in the system browser.'
	}),
	confirmItsYouWaitingButton: defineMessage({
		id: 'page.confirm.waiting.button',
		defaultMessage: 'Waiting for your browser…',
		description: 'The Continue button while the browser step is open.'
	}),
	confirmItsYouWaiting: defineMessage({
		id: 'page.confirm.waiting',
		defaultMessage: 'Finish in your browser. This continues by itself when you’re done.',
		description: 'Shown while the person signs in again in the browser.'
	}),
	twoStepNeededTitle: defineMessage({
		id: 'page.twostep.needed.title',
		defaultMessage: 'Turn on two-step verification first',
		description:
			'Title of the dialog shown when a change needs a two-step sign-in and the account has no two-step verification.'
	}),
	twoStepNeededBody: defineMessage({
		id: 'page.twostep.needed.body',
		defaultMessage:
			'This change needs your own sign-in to use two-step verification, and your account doesn’t have two-step verification yet.',
		description: 'Why the change can’t be made yet.'
	}),
	twoStepNeededFirstLabel: defineMessage({
		id: 'page.twostep.needed.first.label',
		defaultMessage: 'First',
		description: 'Label of the first of two steps.'
	}),
	twoStepNeededFirst: defineMessage({
		id: 'page.twostep.needed.first',
		defaultMessage: 'Turn it on, on {institution}’s security page in your browser.',
		description: 'The first step; {institution} is the institution’s name.'
	}),
	twoStepNeededFirstGeneric: defineMessage({
		id: 'page.twostep.needed.first.generic',
		defaultMessage: 'Turn it on, on your institution’s security page in your browser.',
		description: 'The first step, when the institution’s name is unknown.'
	}),
	twoStepNeededThenLabel: defineMessage({
		id: 'page.twostep.needed.then.label',
		defaultMessage: 'Then',
		description: 'Label of the second of two steps.'
	}),
	twoStepNeededThen: defineMessage({
		id: 'page.twostep.needed.then',
		defaultMessage:
			'Come back here and confirm it’s you with the new code. The change opens then.',
		description: 'The second step.'
	}),
	twoStepNeededOpen: defineMessage({
		id: 'page.twostep.needed.open',
		defaultMessage: 'Open security page',
		description: 'Opens the institution’s security page in the system browser.'
	}),
	twoStepUnavailableTitle: defineMessage({
		id: 'page.twostep.unavailable.title',
		defaultMessage: 'This change isn’t available here',
		description:
			'Title of the dialog shown when a change needs two-step verification and the installation doesn’t offer it.'
	}),
	twoStepUnavailableBody: defineMessage({
		id: 'page.twostep.unavailable.body',
		defaultMessage:
			'This change needs a sign-in that used two-step verification, and {institution}’s Proctor doesn’t offer it.',
		description: 'Why the change can’t be made; {institution} is the institution’s name.'
	}),
	twoStepUnavailableBodyGeneric: defineMessage({
		id: 'page.twostep.unavailable.body.generic',
		defaultMessage:
			'This change needs a sign-in that used two-step verification, and your institution’s Proctor doesn’t offer it.',
		description: 'Why the change can’t be made, when the institution’s name is unknown.'
	}),
	twoStepUnavailableNote: defineMessage({
		id: 'page.twostep.unavailable.note',
		defaultMessage:
			'The people who run Proctor for {institution} can turn two-step verification on. Until then, nobody can make this change.',
		description: 'Who can fix it; {institution} is the institution’s name.'
	}),
	twoStepUnavailableNoteGeneric: defineMessage({
		id: 'page.twostep.unavailable.note.generic',
		defaultMessage:
			'The people who run Proctor for your institution can turn two-step verification on. Until then, nobody can make this change.',
		description: 'Who can fix it, when the institution’s name is unknown.'
	}),
	twoStepLockLabel: defineMessage({
		id: 'page.twostep.lock',
		defaultMessage: '{label}, needs two-step verification on your account',
		description:
			'Accessible name of an action marked with a lock; {label} is the action’s own label.'
	}),
	twoStepLockTitle: defineMessage({
		id: 'page.twostep.lock.title',
		defaultMessage: 'Needs two-step verification on your account',
		description: 'Tooltip of the lock after an action’s label.'
	}),
	valueCustom: defineMessage({
		id: 'page.value.custom',
		defaultMessage: 'Custom value…',
		description: 'Last choice of a value picker: type a value of your own.'
	}),
	valueCustomMark: defineMessage({
		id: 'page.value.custom.mark',
		defaultMessage: 'Custom',
		description: 'Quiet word beside a value someone typed rather than chose.'
	}),
	valueLargest: defineMessage({
		id: 'page.value.largest',
		defaultMessage: 'Largest allowed',
		description: 'Quiet word beside the largest value a field allows.'
	}),
	valueTooLarge: defineMessage({
		id: 'page.value.too.large',
		defaultMessage: '{name} can be at most {maximum}.',
		description: 'A typed value is above the largest allowed; name is the setting, maximum a value such as "1 GiB".'
	}),
	valueTooSmall: defineMessage({
		id: 'page.value.too.small',
		defaultMessage: '{name} must be at least {minimum}.',
		description: 'A typed value is below the smallest allowed; name is the setting, minimum a value such as "1 MiB".'
	}),
	valueNotNumber: defineMessage({
		id: 'page.value.not.number',
		defaultMessage: '{name} needs a number, such as {example}.',
		description: 'A typed value isn’t a number; name is the setting, example a value such as "10".'
	}),
	valueUnit: defineMessage({
		id: 'page.value.unit',
		defaultMessage: 'Unit',
		description: 'Accessible name of the unit chooser beside a typed value.'
	}),
	valueSecondsOne: defineMessage({
		id: 'page.value.seconds.one',
		defaultMessage: '{amount} second',
		description: 'A duration of one; amount is the number.'
	}),
	valueSecondsOther: defineMessage({
		id: 'page.value.seconds.other',
		defaultMessage: '{amount} seconds',
		description: 'A duration of several; amount is the number.'
	}),
	valueMinutesOne: defineMessage({
		id: 'page.value.minutes.one',
		defaultMessage: '{amount} minute',
		description: 'A duration of one; amount is the number.'
	}),
	valueMinutesOther: defineMessage({
		id: 'page.value.minutes.other',
		defaultMessage: '{amount} minutes',
		description: 'A duration of several; amount is the number.'
	}),
	valueHoursOne: defineMessage({
		id: 'page.value.hours.one',
		defaultMessage: '{amount} hour',
		description: 'A duration of one; amount is the number.'
	}),
	valueHoursOther: defineMessage({
		id: 'page.value.hours.other',
		defaultMessage: '{amount} hours',
		description: 'A duration of several; amount is the number.'
	}),
	valueDaysOne: defineMessage({
		id: 'page.value.days.one',
		defaultMessage: '{amount} day',
		description: 'A duration of one; amount is the number.'
	}),
	valueDaysOther: defineMessage({
		id: 'page.value.days.other',
		defaultMessage: '{amount} days',
		description: 'A duration of several; amount is the number.'
	}),
	valueYearsOne: defineMessage({
		id: 'page.value.years.one',
		defaultMessage: '{amount} year',
		description: 'A duration of one; amount is the number.'
	}),
	valueYearsOther: defineMessage({
		id: 'page.value.years.other',
		defaultMessage: '{amount} years',
		description: 'A duration of several; amount is the number.'
	}),
	valueBytesOne: defineMessage({
		id: 'page.value.bytes.one',
		defaultMessage: '{amount} byte',
		description: 'A size of one byte; amount is the number.'
	}),
	valueBytesOther: defineMessage({
		id: 'page.value.bytes.other',
		defaultMessage: '{amount} bytes',
		description: 'A size in bytes; amount is the number.'
	}),
	valueRange: defineMessage({
		id: 'page.value.range',
		defaultMessage: '{minimum} to {maximum}.',
		description: 'The values a setting takes, as "1 KiB to 2 MiB." or "1 to 30 seconds."'
	}),
	valueAtMost: defineMessage({
		id: 'page.value.at.most',
		defaultMessage: 'At most {maximum}.',
		description: 'The largest value a setting takes.'
	}),
	valueAtLeast: defineMessage({
		id: 'page.value.at.least',
		defaultMessage: 'At least {minimum}.',
		description: 'The smallest value a setting takes.'
	}),
	valueKibibytes: defineMessage({
		id: 'page.value.kibibytes',
		defaultMessage: '{amount} KiB',
		description: 'A size; amount is the number.'
	}),
	valueMebibytes: defineMessage({
		id: 'page.value.mebibytes',
		defaultMessage: '{amount} MiB',
		description: 'A size; amount is the number.'
	}),
	valueGibibytes: defineMessage({
		id: 'page.value.gibibytes',
		defaultMessage: '{amount} GiB',
		description: 'A size; amount is the number.'
	}),
	valueUnitSeconds: defineMessage({
		id: 'page.value.unit.seconds',
		defaultMessage: 'seconds',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitMinutes: defineMessage({
		id: 'page.value.unit.minutes',
		defaultMessage: 'minutes',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitHours: defineMessage({
		id: 'page.value.unit.hours',
		defaultMessage: 'hours',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitDays: defineMessage({
		id: 'page.value.unit.days',
		defaultMessage: 'days',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitYears: defineMessage({
		id: 'page.value.unit.years',
		defaultMessage: 'years',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitBytes: defineMessage({
		id: 'page.value.unit.bytes',
		defaultMessage: 'bytes',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitKibibytes: defineMessage({
		id: 'page.value.unit.kibibytes',
		defaultMessage: 'KiB',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitMebibytes: defineMessage({
		id: 'page.value.unit.mebibytes',
		defaultMessage: 'MiB',
		description: 'A unit in the unit chooser beside a typed value.'
	}),
	valueUnitGibibytes: defineMessage({
		id: 'page.value.unit.gibibytes',
		defaultMessage: 'GiB',
		description: 'A unit in the unit chooser beside a typed value.'
	})
});

export type PageMessage = keyof typeof pageMessages;
