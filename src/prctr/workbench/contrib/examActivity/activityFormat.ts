/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import type { LocalizationValue } from '../../../base/common/localization.js';
import type { ExamActivity } from '../../../platform/examActivity/common/examActivityProtocol.js';
import { IPageFormatService } from '../../browser/authenticated/pages/pageFormat.js';
import { ILocalizationService } from '../../services/localization/common/localization.js';
import { activityMessages, type ActivityMessage } from './activityMessages.js';
import { dayOf, examWord, type ExamWord, type ExamWordTone } from './common/activityModel.js';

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

/** How Activity writes days, times, lengths and status words, from the shared page format. */
export class ActivityFormat {
	constructor(
		@IPageFormatService readonly page: IPageFormatService,
		@ILocalizationService private readonly localization: ILocalizationService
	) {}

	text(key: ActivityMessage, values?: Readonly<Record<string, LocalizationValue>>): string {
		return this.localization.format(activityMessages[key], values);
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
