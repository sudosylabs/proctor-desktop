/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * How much, how long and how many, as a value picker offers them: a few sensible values from one
 * ladder per kind of quantity, cut to the field's range, and the units a custom value is typed in.
 * Values are stored as the server stores them: bytes, seconds, days or a plain count.
 */
export type ValueScale = 'count' | 'bytes' | 'seconds' | 'days';

export type ValueUnit =
	| 'count'
	| 'kibibytes'
	| 'mebibytes'
	| 'gibibytes'
	| 'seconds'
	| 'minutes'
	| 'hours'
	| 'days'
	| 'years';

const KIB = 1024;
const MIB = KIB * 1024;
const GIB = MIB * 1024;
const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const YEAR_IN_DAYS = 365;

const unitSizes: Readonly<Record<ValueUnit, number>> = Object.freeze({
	count: 1,
	kibibytes: KIB,
	mebibytes: MIB,
	gibibytes: GIB,
	seconds: 1,
	minutes: MINUTE,
	hours: HOUR,
	days: DAY,
	years: YEAR_IN_DAYS
});

/** What one of `unit` is in the scale's stored value; a retention period counts whole days. */
export function valueUnitSize(scale: ValueScale, unit: ValueUnit): number {
	return scale === 'days' && unit === 'days' ? 1 : unitSizes[unit];
}

/** The units a custom value may be typed in, smallest first. */
const scaleUnits: Readonly<Record<ValueScale, readonly ValueUnit[]>> = Object.freeze({
	count: ['count'],
	bytes: ['kibibytes', 'mebibytes', 'gibibytes'],
	seconds: ['seconds', 'minutes', 'hours', 'days'],
	days: ['days', 'years']
});

const ladders: Readonly<Record<ValueScale, readonly number[]>> = Object.freeze({
	count: [1, 5, 10, 20, 50, 100, 200, 500, 1000, 5000, 10_000, 50_000, 100_000, 1_000_000],
	bytes: [
		KIB,
		4 * KIB,
		16 * KIB,
		64 * KIB,
		256 * KIB,
		512 * KIB,
		MIB,
		5 * MIB,
		10 * MIB,
		25 * MIB,
		50 * MIB,
		100 * MIB,
		250 * MIB,
		512 * MIB,
		GIB,
		2 * GIB,
		5 * GIB,
		10 * GIB
	],
	seconds: [
		1,
		5,
		10,
		15,
		30,
		MINUTE,
		5 * MINUTE,
		15 * MINUTE,
		30 * MINUTE,
		HOUR,
		4 * HOUR,
		8 * HOUR,
		24 * HOUR,
		7 * DAY,
		30 * DAY,
		90 * DAY,
		365 * DAY
	],
	days: [7, 30, 90, 180, YEAR_IN_DAYS, 2 * YEAR_IN_DAYS, 5 * YEAR_IN_DAYS, 7 * YEAR_IN_DAYS]
});

/** The most suggestions a menu lists before Custom value. */
const MOST_SUGGESTIONS = 7;

export interface ValueRange {
	readonly minimum: number;
	readonly maximum: number;
}

/**
 * The suggestions for a field: its own list when it names one, otherwise its scale's ladder, cut
 * to its range. The maximum is always offered, so the largest allowed value is one click away.
 */
export function valueSuggestions(
	scale: ValueScale,
	range: ValueRange,
	own?: readonly number[]
): readonly number[] {
	const inRange = (own ?? ladders[scale]).filter(
		(value) => value >= range.minimum && value <= range.maximum
	);

	if (own === undefined && !inRange.includes(range.maximum) && Number.isFinite(range.maximum)) { inRange.push(range.maximum); }

	return thin(inRange);
}

/** Keeps the smallest and the largest and spreads the rest evenly between them. */
function thin(values: readonly number[]): readonly number[] {
	if (values.length <= MOST_SUGGESTIONS) { return values; }

	const kept: number[] = [];

	for (let index = 0; index < MOST_SUGGESTIONS; index++) {
		const at = Math.round((index * (values.length - 1)) / (MOST_SUGGESTIONS - 1));
		kept.push(values[at]!);
	}

	return kept;
}

/** The list a menu shows: the suggestions, with a value that is none of them in its sorted place. */
export function valueChoices(
	suggestions: readonly number[],
	current: number | undefined
): readonly number[] {
	if (current === undefined || suggestions.includes(current)) { return suggestions; }

	return [...suggestions, current].sort((a, b) => a - b);
}

export interface ValueAmount {
	readonly amount: number;
	readonly unit: ValueUnit;
}

/**
 * A stored value as a person reads it: 25 MiB, 15 minutes, 2 years. A duration takes the largest
 * unit that holds it whole, with hours running to 24 before days take over; a size takes the
 * largest unit it reaches, to one decimal place.
 */
export function valueAmount(scale: ValueScale, value: number): ValueAmount {
	const units = [...scaleUnits[scale]].reverse();
	const smallest = scaleUnits[scale][0]!;

	if (scale === 'bytes') {
		const unit =
			units.find((candidate) => value >= valueUnitSize(scale, candidate)) ?? smallest;

		return { amount: Math.round((value / valueUnitSize(scale, unit)) * 10) / 10, unit };
	}

	for (const unit of units) {
		const size = valueUnitSize(scale, unit);
		if (unit === 'days' && scale === 'seconds' && value < 2 * DAY) { continue; }

		if (value >= size && value % size === 0) { return { amount: value / size, unit }; }
	}

	return { amount: value / valueUnitSize(scale, smallest), unit: smallest };
}

/** The units a custom value of this scale may be typed in. */
export function valueUnits(scale: ValueScale, range: ValueRange): readonly ValueUnit[] {
	const units = scaleUnits[scale];
	// A unit too large for the range, or too small to type its smallest value sensibly, is left out.
	const fitting = units.filter((unit, index) => {
		const next = units[index + 1];

		return (
			valueUnitSize(scale, unit) <= range.maximum &&
			(next === undefined || valueUnitSize(scale, next) > range.minimum)
		);
	});

	return fitting.length === 0 ? [units[0]!] : fitting;
}

/** What a person typed, in the stored value, or undefined when it isn't a number. */
export function parseValue(scale: ValueScale, text: string, unit: ValueUnit): number | undefined {
	const trimmed = text.trim().replace(/[\s,]/gu, '');
	if (!/^\d+(?:\.\d+)?$/u.test(trimmed)) { return undefined; }

	return Math.round(Number(trimmed) * valueUnitSize(scale, unit));
}

export type ValueProblem = 'tooSmall' | 'tooLarge';

export function valueProblem(value: number, range: ValueRange): ValueProblem | undefined {
	if (value < range.minimum) { return 'tooSmall'; }

	if (value > range.maximum) { return 'tooLarge'; }

	return undefined;
}
