/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { PagerLabels } from '../../workbench/controls/pagerControl.js';
import { relativeDay } from '../../../shared/calendarDays.js';
import type { LocalizationValue } from '../../../shared/localization.js';
import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import { ILocalizationService } from '../../../shared/localization/localization.js';
import { IWorkbenchWindowService } from '../../workbench/workbenchServices.js';
import { pageMessages, type PageMessage } from './pageMessages.js';

export const IPageFormatService = createDecorator<IPageFormatService>('pageFormatService');

/** How every AuthenticatedWindow page writes shared text, numbers, dates and list labels. */
export interface PageFormat {
	/** The institution's name, when the window knows it. */
	readonly institution: string | undefined;
	/** The current time, against which relative dates and expiries are shown. */
	now(): number;
	join(first: string, second: string): string;
	/** Names in a sentence: "Firefox, Lab PC 14 and Proctor CLI". */
	list(items: readonly string[]): string;
	/** Items side by side, with no joining word: "376 students, 36 staff". */
	listPlain(items: readonly string[]): string;
	/** Choices in a sentence: "a unit or a class". */
	listOr(items: readonly string[]): string;
	/** A whole number with the locale's grouping, as in "10,000". */
	count(value: number): string;
	/** The locale's plural category for a count, as in "one" for 1 in English. */
	plural(count: number): Intl.LDMLPluralRule;
	date(time: number): string;
	/** "4 September 2025": a date written out in full. */
	longDate(time: number): string;
	/** "27 Oct" within this year, "27 Oct 2025" otherwise. */
	shortDate(time: number): string;
	/** Two days as one compact range: "15 Sep – 12 Dec 2026", "16 – 27 Aug 2027". */
	dateRange(start: number, end: number): string;
	/** A range as a filter pill names it: "1 – 14 Nov" within this year, with the year otherwise. */
	shortDateRange(start: number, end: number): string;
	/** The time of day, as "09:12". */
	time(time: number): string;
	/** "Tuesday 24 November", as a schedule heads a day. */
	longDay(time: number): string;
	dateTime(time: number): string;
	/** "today, 08:41", "yesterday, 17:20", or a date, for use inside a sentence. */
	relative(time: number): string;
	/** "Today, 08:41", "Yesterday, 17:20", or a date, for a value shown on its own. */
	relativeStandalone(time: number): string;
	/** "Today, 08:41", "Yesterday, 17:20" or "5 Nov, 21:03": a moment shown on its own. */
	momentStandalone(time: number): string;
	languageName(locale: string): string;
	/** The text of a pager under the list called `list`. */
	pagerLabels(list: string): PagerLabels;
}

/** Page text in the window's locale, shared by every product area's pages. */
export interface IPageFormatService extends PageFormat {
	readonly _serviceBrand: undefined;
	text(key: PageMessage, values?: Readonly<Record<string, LocalizationValue>>): string;
	/** Uses the institution-named message when the institution is known, else its generic form. */
	institutionText(named: PageMessage, generic: PageMessage): string;
	/** When something happened, compactly: "10:42" today, "Mon" within the week, else "3 Nov". */
	stamp(time: number): string;
	/** The window's locale, for dates the page lays out itself, such as a calendar's. */
	readonly locale: string;
	/** "Mon 14 Dec 2026": a day as a date field shows it. */
	dayDate(time: number): string;
	/** Whether a time falls on today's date. */
	isToday(time: number): boolean;
}

export class PageFormatService implements IPageFormatService {
	declare readonly _serviceBrand: undefined;

	readonly institution: string | undefined;

	constructor(
		private readonly clock: () => number,
		@ILocalizationService private readonly localization: ILocalizationService,
		@IWorkbenchWindowService windowService: IWorkbenchWindowService
	) {
		const binding = windowService.binding;
		const name =
			binding.kind === 'authenticated' ? binding.identity?.institutionName.trim() : '';
		this.institution = name ? name : undefined;
	}

	now(): number {
		return this.clock();
	}

	text(key: PageMessage, values?: Readonly<Record<string, LocalizationValue>>): string {
		return this.localization.format(pageMessages[key], values);
	}

	institutionText(named: PageMessage, generic: PageMessage): string {
		const institution = this.institution;

		return institution === undefined ? this.text(generic) : this.text(named, { institution });
	}

	/** "A · B", where B starts with a capital, as every part of a detail line does. */
	join(first: string, second: string): string {
		return this.text('detailSeparator', { first, second: capitalize(second, this.locale) });
	}

	list(items: readonly string[]): string {
		return new Intl.ListFormat(this.locale, { type: 'conjunction' }).format(items);
	}

	listPlain(items: readonly string[]): string {
		return new Intl.ListFormat(this.locale, { type: 'unit' }).format(items);
	}

	listOr(items: readonly string[]): string {
		return new Intl.ListFormat(this.locale, { type: 'disjunction' }).format(items);
	}

	count(value: number): string {
		return new Intl.NumberFormat(this.locale).format(value);
	}

	plural(count: number): Intl.LDMLPluralRule {
		return new Intl.PluralRules(this.locale).select(count);
	}

	date(time: number): string {
		return new Intl.DateTimeFormat(this.locale, { dateStyle: 'medium' }).format(time);
	}

	dayDate(time: number): string {
		return this.text('dayDate', {
			weekday: new Intl.DateTimeFormat(this.locale, { weekday: 'short' }).format(time),
			date: this.date(time)
		});
	}

	longDate(time: number): string {
		return new Intl.DateTimeFormat(this.locale, { dateStyle: 'long' }).format(time);
	}

	dateTime(time: number): string {
		return new Intl.DateTimeFormat(this.locale, {
			dateStyle: 'long',
			timeStyle: 'short'
		}).format(time);
	}

	relative(time: number): string {
		return this.relativeTime(time, 'relativeToday', 'relativeYesterday');
	}

	relativeStandalone(time: number): string {
		return this.relativeTime(time, 'relativeTodayStandalone', 'relativeYesterdayStandalone');
	}

	momentStandalone(time: number): string {
		if (relativeDay(time, this.now()) !== 'other') { return this.relativeStandalone(time); }
		const clock = new Intl.DateTimeFormat(this.locale, { timeStyle: 'short' }).format(time);

		return this.text('dateAtTime', { date: this.shortDate(time), time: clock });
	}

	languageName(locale: string): string {
		try {
			const names = new Intl.DisplayNames([this.locale], {
				type: 'language',
				languageDisplay: 'standard'
			});

			return names.of(locale) ?? locale;
		} catch {
			return locale;
		}
	}

	pagerLabels(list: string): PagerLabels {
		return {
			name: this.text('pagerName', { list }),
			previous: this.text('pagerPrevious'),
			next: this.text('pagerNext'),
			page: (page) => this.text('pagerPage', { page }),
			range: (first, last, total, atLeast) =>
				total === undefined
					? this.text('pagerRangeOpen', { first, last })
					: this.text(atLeast ? 'pagerRangeAtLeast' : 'pagerRange', {
						first,
						last,
						total: this.count(total)
					}),
			compact: (page, count) =>
				count === undefined
					? this.text('pagerCompactOpen', { page })
					: this.text('pagerCompact', { page, count })
		};
	}

	time(time: number): string {
		return new Intl.DateTimeFormat(this.locale, { timeStyle: 'short' }).format(time);
	}

	stamp(time: number): string {
		if (this.isToday(time)) { return this.time(time); }
		const today = new Date(this.now());
		today.setHours(0, 0, 0, 0);
		const days = (today.getTime() - time) / 86_400_000;

		if (days >= 0 && days < 6) { return new Intl.DateTimeFormat(this.locale, { weekday: 'short' }).format(time); }

		return this.shortDate(time);
	}

	isToday(time: number): boolean {
		return new Date(time).toDateString() === new Date(this.now()).toDateString();
	}

	longDay(time: number): string {
		return new Intl.DateTimeFormat(this.locale, {
			weekday: 'long',
			day: 'numeric',
			month: 'long'
		}).format(time);
	}

	dateRange(start: number, end: number): string {
		return new Intl.DateTimeFormat(this.locale, {
			day: 'numeric',
			month: 'short',
			year: 'numeric'
		}).formatRange(start, end);
	}

	shortDateRange(start: number, end: number): string {
		const year = new Date(this.now()).getFullYear();
		const thisYear = new Date(start).getFullYear() === year && new Date(end).getFullYear() === year;

		return new Intl.DateTimeFormat(this.locale, {
			day: 'numeric',
			month: 'short',
			...(thisYear ? {} : { year: 'numeric' as const })
		}).formatRange(start, end);
	}

	shortDate(time: number): string {
		const sameYear = new Date(time).getFullYear() === new Date(this.now()).getFullYear();

		return sameYear
			? new Intl.DateTimeFormat(this.locale, { day: 'numeric', month: 'short' }).format(time)
			: this.date(time);
	}

	private relativeTime(
		time: number,
		today: 'relativeToday' | 'relativeTodayStandalone',
		yesterday: 'relativeYesterday' | 'relativeYesterdayStandalone'
	): string {
		const day = relativeDay(time, this.now());
		if (day === 'other') { return this.shortDate(time); }
		const clock = new Intl.DateTimeFormat(this.locale, { timeStyle: 'short' }).format(time);

		return this.text(day === 'today' ? today : yesterday, { time: clock });
	}

	/**
	 * Numbers and dates follow the person's regional format: a window shown in plain "en" on a
	 * British system writes "12 Nov 2026", not "Nov 12, 2026". Another language keeps its own.
	 */
	get locale(): string {
		const language = this.localization.locale === 'pseudo' ? 'en' : this.localization.locale;
		if (language.includes('-')) { return language; }
		const regional = new Intl.DateTimeFormat().resolvedOptions().locale;

		return regional.split('-')[0] === language ? regional : language;
	}
}

/**
 * The text with its first letter in upper case, as each part of a detail line starts. A name
 * that sets its own case inside its first word, such as "macOS", is left as it is.
 */
export function capitalize(text: string, locale?: string): string {
	const first = text.codePointAt(0);
	if (first === undefined) { return text; }
	const word = text.split(/\s/u, 1)[0] ?? '';
	if (/\p{Lu}/u.test(word.slice(String.fromCodePoint(first).length))) { return text; }
	const letter = String.fromCodePoint(first);

	return letter.toLocaleUpperCase(locale) + text.slice(letter.length);
}
