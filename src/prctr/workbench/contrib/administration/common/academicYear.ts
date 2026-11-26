/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

/** The academic year a day falls in, named by the year it starts: from 1 September. */
export function academicYear(day: Date): number {
	return day.getMonth() >= 8 ? day.getFullYear() : day.getFullYear() - 1;
}

/** An academic year as the overlap range the server filters by, in this device's time. */
export function yearRange(start: number): { overlapsFrom: number; overlapsUntil: number } {
	return {
		overlapsFrom: new Date(start, 8, 1).getTime(),
		overlapsUntil: new Date(start + 1, 8, 1).getTime()
	};
}
