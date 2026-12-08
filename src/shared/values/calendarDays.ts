/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/** A calendar day; `month` counts from 0, as `Date` does. */
export interface CalendarDay {
	readonly year: number;
	readonly month: number;
	readonly day: number;
}

/** What a typed date reads as: a day, or why it isn't one. */
export type TypedDate =
	| { readonly kind: 'day'; readonly day: CalendarDay }
	| { readonly kind: 'unreadable' }
	/** A real month without that day, as 31/02/2027. */
	| { readonly kind: 'noSuchDay'; readonly year: number; readonly month: number; readonly days: number };

/** The day a local time falls on. */
export function dayOf(time: number): CalendarDay {
	const date = new Date(time);

	return { year: date.getFullYear(), month: date.getMonth(), day: date.getDate() };
}

/** The local midnight that starts a day. */
export function timeOf(day: CalendarDay): number {
	return new Date(day.year, day.month, day.day).getTime();
}

export function sameDay(first: CalendarDay, second: CalendarDay): boolean {
	return first.year === second.year && first.month === second.month && first.day === second.day;
}

/** Negative when `first` comes before `second`. */
export function compareDays(first: CalendarDay, second: CalendarDay): number {
	return timeOf(first) - timeOf(second);
}

export function daysInMonth(year: number, month: number): number {
	return new Date(year, month + 1, 0).getDate();
}

/** The day `count` days after (or before, when negative) `day`. */
export function addDays(day: CalendarDay, count: number): CalendarDay {
	return dayOf(new Date(day.year, day.month, day.day + count).getTime());
}

/** The same day `count` months on, kept inside the shorter month: 31 Jan + 1 is 28 Feb. */
export function addMonths(day: CalendarDay, count: number): CalendarDay {
	const first = new Date(day.year, day.month + count, 1);
	const year = first.getFullYear();
	const month = first.getMonth();

	return { year, month, day: Math.min(day.day, daysInMonth(year, month)) };
}

/**
 * A month as the calendar draws it, Monday first: each week has seven places, and a place
 * outside the month is `undefined`.
 */
export function monthWeeks(year: number, month: number): readonly (readonly (CalendarDay | undefined)[])[] {
	const lead = (new Date(year, month, 1).getDay() + 6) % 7;
	const length = daysInMonth(year, month);
	const weeks: (CalendarDay | undefined)[][] = [];
	let week: (CalendarDay | undefined)[] = Array.from({ length: lead }, () => undefined);

	for (let day = 1; day <= length; day++) {
		week.push({ year, month, day });

		if (week.length === 7) {
			weeks.push(week);
			week = [];
		}
	}

	if (week.length > 0) { weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => undefined)]); }

	return weeks;
}

/** How many days a range covers, both ends included. */
export function rangeDays(start: CalendarDay, end: CalendarDay): number {
	return Math.round((timeOf(end) - timeOf(start)) / 86_400_000) + 1;
}

/** A typed date, day first as dd/mm/yyyy; dots, dashes and spaces also separate. */
export function parseTypedDate(text: string): TypedDate {
	const match = /^\s*(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4})\s*$/u.exec(text);
	if (match === null) { return { kind: 'unreadable' }; }

	const day = Number(match[1]);
	const month = Number(match[2]) - 1;
	const year = Number(match[3]);
	if (month < 0 || month > 11 || day < 1) { return { kind: 'unreadable' }; }

	const days = daysInMonth(year, month);
	if (day > days) { return { kind: 'noSuchDay', year, month, days }; }

	return { kind: 'day', day: { year, month, day } };
}

/** A day as it is typed, dd/mm/yyyy. */
export function typedDate(day: CalendarDay): string {
	const pad = (value: number): string => String(value).padStart(2, '0');

	return `${pad(day.day)}/${pad(day.month + 1)}/${day.year}`;
}
