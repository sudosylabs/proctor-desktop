/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { LocalizationValue } from '../../../vs/base/common/localization.js';
import type { ExamActivity } from '../../../vs/platform/examActivity/common/examActivityProtocol.js';
import { IPageFormatService } from '../pages/pageFormat.js';
import { ILocalizationService } from '../../../vs/workbench/services/localization/common/localization.js';
import type {
	ManagedExam,
	ManagedSitting
} from '../../../vs/platform/examActivity/common/examManagementProtocol.js';
import { activityMessages, type ActivityMessage } from './activityMessages.js';
import { examNeed, sittingClock } from '../../../shared/examActivity/managementModel.js';
import { managementMessages, type ManagementMessage } from './managementMessages.js';
import {
	clockFigures,
	dayOf,
	examWord,
	type ExamWord,
	type ExamWordTone
} from '../../../shared/examActivity/activityModel.js';

const wordText: Readonly<Record<ExamWord, ActivityMessage>> = Object.freeze({
	scheduled: 'wordScheduled',
	open: 'wordOpen',
	inProgress: 'wordInProgress',
	stopped: 'wordStopped',
	paused: 'wordPaused',
	waitingForResult: 'wordWaitingForResult',
	resultReady: 'wordResultReady',
	ended: 'wordEnded',
	missed: 'wordMissed',
	canceled: 'wordCanceled',
	notEligible: 'wordNotEligible'
});

/**
 * How the exam areas write days, times, lengths, clocks and status words, from the shared page
 * format: Activity's words through `text`, the Exams area's through `m`.
 */
export class ActivityFormat {
	constructor(
		@IPageFormatService readonly page: IPageFormatService,
		@ILocalizationService private readonly localization: ILocalizationService
	) {}

	text(key: ActivityMessage, values?: Readonly<Record<string, LocalizationValue>>): string {
		return this.localization.format(activityMessages[key], values);
	}

	m(key: ManagementMessage, values?: Readonly<Record<string, LocalizationValue>>): string {
		return this.localization.format(managementMessages[key], values);
	}

	/** A sitting's clock: "01:12:40 left", "Opens in 8 h 12 min", "Opens tomorrow", "In 8 days". */
	clock(sitting: Pick<ManagedSitting, 'state' | 'startsAt' | 'endsAt'>, now: number): string {
		const clock = sittingClock(sitting, now);
		switch (clock.kind) {
			case 'left': {
				const figures = clockFigures(clock.remaining);
				return this.m('clockLeft', {
					time:
						figures.kind === 'clock' ? figures.text : this.counted('days', figures.days)
				});
			}
			case 'paused':
				return this.m('clockPaused');
			case 'closing':
				return this.m('clockClosing');
			case 'opensIn':
				return clock.hours === 0
					? this.m('clockOpensInMinutes', { minutes: this.page.count(clock.minutes) })
					: this.m('clockOpensIn', {
							hours: this.page.count(clock.hours),
							minutes: this.page.count(clock.minutes)
						});
			case 'opensTomorrow':
				return this.m('clockTomorrow');
			case 'inDays':
				return this.m(
					this.page.plural(clock.days) === 'one' ? 'clockInDaysOne' : 'clockInDays',
					{
						count: this.page.count(clock.days)
					}
				);
			case 'ended':
				return '—';
		}
	}

	/** The sitting an exam's row names: its clock or when, and its class. */
	examSitting(
		exam: ManagedExam,
		now: number
	): { readonly when: string; readonly className: string; readonly live: boolean } {
		const sitting = exam.sitting;
		if (sitting === null) return { when: '—', className: '', live: false };
		const start = Date.parse(sitting.startsAt);
		const end = Date.parse(sitting.endsAt);
		switch (sitting.state) {
			case 'open':
			case 'paused':
			case 'closing':
				return {
					when: this.clock(sitting, now),
					className: this.m('sittingLiveClass', { className: sitting.className }),
					live: true
				};
			case 'scheduled':
				return {
					// "Tomorrow 09:00", but "2 Dec, 14:00" after a date.
					when:
						dayOf(start, this.now()) === 'other'
							? this.text('dayAndTime', {
									day: this.day(start),
									time: this.time(start)
								})
							: this.m('sittingWhen', {
									day: this.day(start),
									time: this.time(start)
								}),
					className: sitting.className,
					live: false
				};
			case 'closed':
				return {
					when: this.m('sittingClosed', { date: this.page.shortDate(end) }),
					className: sitting.className,
					live: false
				};
			case 'canceled':
				return {
					when: this.m('sittingCanceled', { date: this.page.shortDate(start) }),
					className: sitting.className,
					live: false
				};
		}
	}

	/** What an exam needs from its manager, as a status word. */
	need(exam: ManagedExam): { readonly text: string; readonly tone: ExamWordTone } {
		const need = examNeed(exam);
		const count = (value: number, atLeast: boolean): string =>
			this.page.count(value) + (atLeast ? '+' : '');
		switch (need.kind) {
			case 'lookAt':
				return {
					text: this.m('needsLookAt', { count: count(need.count, need.atLeast) }),
					tone: 'attention'
				};
			case 'review':
				return {
					text: this.m('needsReview', { count: count(need.count, need.atLeast) }),
					tone: 'attention'
				};
			case 'nothing':
				return { text: '—', tone: 'neutral' };
		}
	}

	/** The `…One` form when the count is one in the person's language. */
	counted(key: 'hours' | 'minutes' | 'days', count: number): string {
		const value = this.page.count(count);
		return this.page.plural(count) === 'one'
			? this.text(`${key}One`, { count: value })
			: this.text(key, { count: value });
	}

	now(): number {
		return this.page.now();
	}

	/** "Today", "Tomorrow", "Yesterday", or "2 Dec". */
	day(time: number): string {
		const day = dayOf(time, this.now());
		return day === 'other' ? this.page.shortDate(time) : this.text(day);
	}

	time(time: number): string {
		return this.page.time(time);
	}

	/** "Today, 18:00–20:00". */
	when(exam: ExamActivity): string {
		const start = Date.parse(exam.startsAt);
		const end = Date.parse(exam.endsAt);
		return this.text('dayAndTimes', {
			day: this.day(start),
			times: `${this.time(start)}–${this.time(end)}`
		});
	}

	/** When the student can first start: the join window's opening, or the start. */
	opens(exam: ExamActivity): number {
		return Date.parse(exam.joinOpensAt ?? exam.startsAt);
	}

	/** A scheduled exam that opens later today, which the lists mark as "Opens at 17:50". */
	opensToday(exam: ExamActivity): boolean {
		return (
			exam.access === 'not_open' &&
			exam.sitting === 'scheduled' &&
			dayOf(this.opens(exam), this.now()) === 'today'
		);
	}

	/** "Tuesday 24 November". */
	longDay(time: number): string {
		return this.page.longDay(time);
	}

	/** "Today, 19:52". */
	moment(time: number): string {
		return this.text('dayAndTime', { day: this.day(time), time: this.time(time) });
	}

	/** "2 hours", "45 minutes", "1 hour 30 minutes". */
	length(exam: ExamActivity): string {
		const minutes = Math.round((Date.parse(exam.endsAt) - Date.parse(exam.startsAt)) / 60_000);
		const hours = Math.floor(minutes / 60);
		const rest = minutes % 60;
		if (hours === 0) return this.counted('minutes', rest);
		if (rest === 0) return this.counted('hours', hours);
		return this.text('hoursAndMinutes', {
			hours: this.counted('hours', hours),
			minutes: this.counted('minutes', rest)
		});
	}

	word(exam: ExamActivity): { readonly text: string; readonly tone: ExamWordTone } {
		if (this.opensToday(exam))
			return {
				text: this.text('wordOpensAt', { time: this.time(this.opens(exam)) }),
				tone: 'progress'
			};
		const { word, tone } = examWord(exam);
		return { text: this.text(wordText[word]), tone };
	}
}
