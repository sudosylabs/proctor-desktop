/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IServerDataService } from '../../../../shared/serverData/serverData.js';
import type { PageFindEntry } from '../../pages/pageFindList.js';
import type { PageFormField } from '../../pages/pageFormDialog.js';
import { loadPickerList, type PageListPickerOptions } from '../../pages/pageListPicker.js';
import type { IAdministrationFormatService } from '../administrationFormat.js';
import { readOnce } from './adminReads.js';

interface ServerListField {
	readonly id: string;
	readonly label: string;
	/** The stored value; empty follows the institution. */
	readonly value: string | undefined;
	/** The first choice, which stores nothing and follows the institution. */
	readonly followLabel: string;
	readonly half?: boolean;
	readonly hint?: string;
}

/** A language's name in that language, as "Français (Canada)", or its tag if unknown. */
export function languageAutonym(tag: string): string {
	try {
		const name = new Intl.DisplayNames([tag], { type: 'language', languageDisplay: 'standard' }).of(tag) ?? tag;

		return name.charAt(0).toLocaleUpperCase(tag) + name.slice(1);
	} catch {
		return tag;
	}
}

/** A zone's name as people read it, as "America/New York". */
export function timezoneLabel(zone: string): string {
	return zone.replaceAll('_', ' ');
}

/** A zone's offset from GMT at `now`, as "+1", "+5:30" or "−5"; "+0" for GMT itself. */
export function gmtOffset(zone: string, now: number): string {
	try {
		const name = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'shortOffset' })
			.formatToParts(now)
			.find((part) => part.type === 'timeZoneName')?.value;
		const offset = (name ?? 'GMT').replace(/^GMT/u, '');

		return offset === '' ? '+0' : offset.replace('-', '−');
	} catch {
		return '';
	}
}

/** The follow-the-institution choice, then a separator, while nothing is typed. */
function followEntries(text: string, label: string, value: string | undefined): readonly PageFindEntry[] {
	return text === ''
		? [{ kind: 'choice', id: '', label, checked: (value ?? '') === '' }, { kind: 'separator' }]
		: [];
}

/** Where a list picker's value may follow the institution, its words; otherwise nothing. */
interface ListPickerSpec {
	readonly value: string | undefined;
	readonly followLabel?: string;
	readonly emptyText: string;
}

/** A language picker over `tags`, which the caller loads. */
export function languagePicker(
	format: IAdministrationFormatService,
	spec: ListPickerSpec,
	tags: () => readonly string[]
): Omit<PageListPickerOptions, 'label' | 'describedBy' | 'width'> {
	return {
		placeholder: format.text('languageFind'),
		emptyText: spec.emptyText,
		icon: 'object.language',
		...(spec.value === undefined ? {} : { value: spec.value }),
		textFor: (value) => (value === '' ? spec.followLabel ?? spec.emptyText : languageAutonym(value)),
		entries: (text, value) => {
			const wanted = text.toLocaleLowerCase();
			const listed = tags();
			// A language already chosen stays offered, though the server no longer lists it.
			const all = value !== undefined && value !== '' && !listed.includes(value) ? [value, ...listed] : listed;
			const found = all.filter(
				(tag) =>
					wanted === '' ||
					tag.toLocaleLowerCase().startsWith(wanted) ||
					languageAutonym(tag).toLocaleLowerCase().includes(wanted)
			);
			const note: readonly PageFindEntry[] =
				listed.length === 0
					? [{ kind: 'note', text: format.text('languageNone') }]
					: found.length === 0
						? [{ kind: 'note', text: format.text('languageNoMatch', { text }) }]
						: [];

			return [
				...(spec.followLabel === undefined ? [] : followEntries(text, spec.followLabel, value)),
				...found.map((tag): PageFindEntry => ({
					kind: 'choice',
					id: tag,
					label: languageAutonym(tag),
					hint: tag,
					checked: tag === value
				})),
				...note
			];
		}
	};
}

/** A time zone picker over `names`, which the caller loads, each with its offset from GMT now. */
export function timezonePicker(
	format: IAdministrationFormatService,
	spec: ListPickerSpec,
	names: () => readonly string[]
): Omit<PageListPickerOptions, 'label' | 'describedBy' | 'width'> {
	const offsets = new Map<string, string>();

	const offsetOf = (zone: string): string => {
		let offset = offsets.get(zone);

		if (offset === undefined) {
			offset = gmtOffset(zone, format.now());
			offsets.set(zone, offset);
		}

		return offset;
	};

	return {
		placeholder: format.text('timezoneFind'),
		emptyText: spec.emptyText,
		icon: 'object.timezone',
		...(spec.value === undefined ? {} : { value: spec.value }),
		popoverWidth: 300,
		textFor: (value) => (value === '' ? spec.followLabel ?? spec.emptyText : timezoneLabel(value)),
		entries: (text, value) => {
			const wanted = text.toLocaleLowerCase();
			const listed = names();
			const all = value !== undefined && value !== '' && !listed.includes(value) ? [value, ...listed] : listed;
			const found = all.filter((zone) => wanted === '' || timezoneLabel(zone).toLocaleLowerCase().includes(wanted));
			const note: readonly PageFindEntry[] =
				listed.length === 0
					? [{ kind: 'note', text: format.text('timezoneNone') }]
					: found.length === 0
						? [{ kind: 'note', text: format.text('timezoneNoMatch', { text }) }]
						: [];

			return [
				...(spec.followLabel === undefined ? [] : followEntries(text, spec.followLabel, value)),
				...found.map((zone): PageFindEntry => {
					const offset = offsetOf(zone);

					return {
						kind: 'choice',
						id: zone,
						label: timezoneLabel(zone),
						...(offset === '' ? {} : { hint: format.text('timezoneOffset', { offset }) }),
						checked: zone === value
					};
				}),
				...note
			];
		}
	};
}

/** The person's language, from the server's list, or the institution's. */
export function languageField(
	serverData: IServerDataService,
	format: IAdministrationFormatService,
	field: ServerListField
): PageFormField {
	let tags: readonly string[] = [];

	return {
		kind: 'list',
		id: field.id,
		label: field.label,
		...(field.half === undefined ? {} : { half: field.half }),
		...(field.hint === undefined ? {} : { hint: field.hint }),
		picker: languagePicker(
			format,
			{ value: field.value ?? '', followLabel: field.followLabel, emptyText: format.text('listChoose') },
			() => tags
		),
		bind: (picker, below) =>
			loadPickerList(
				picker,
				below,
				{ loading: format.text('languageLoading'), emptyText: format.text('listChoose'), retry: format.text('retry') },
				async () => {
					const read = await readOnce(serverData, { kind: 'systemLocales' });
					if (read.kind === 'failure') { return format.text('languageFailed'); }
					tags = read.value.items;

					return undefined;
				}
			)
	};
}

/** The person's time zone, from the server's list with each zone's offset now, or the institution's. */
export function timezoneField(
	serverData: IServerDataService,
	format: IAdministrationFormatService,
	field: ServerListField
): PageFormField {
	let names: readonly string[] = [];

	return {
		kind: 'list',
		id: field.id,
		label: field.label,
		...(field.half === undefined ? {} : { half: field.half }),
		...(field.hint === undefined ? {} : { hint: field.hint }),
		picker: timezonePicker(
			format,
			{ value: field.value ?? '', followLabel: field.followLabel, emptyText: format.text('listChoose') },
			() => names
		),
		bind: (picker, below) =>
			loadPickerList(
				picker,
				below,
				{ loading: format.text('timezoneLoading'), emptyText: format.text('listChoose'), retry: format.text('retry') },
				async () => {
					const read = await readOnce(serverData, { kind: 'systemTimezones' });
					if (read.kind === 'failure') { return format.text('timezoneFailed'); }
					names = read.value.items;

					return undefined;
				}
			)
	};
}
