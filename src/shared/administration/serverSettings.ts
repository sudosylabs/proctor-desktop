/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { AdministrationValue, SettingsCategory } from './administrationProtocol.js';
import type { ValueRange, ValueScale } from '../values/valueScale.js';

export type SettingsSchema = AdministrationValue<'settingsSchema'>;
export type SettingsCategorySchema = SettingsSchema['categories'][number];
export type SettingField = SettingsCategorySchema['fields'][number];
/** One category's settings, as the server writes them: nested objects keyed by field name. */
export type SettingsDocument = Readonly<Record<string, unknown>>;

/** How the server reads back a stored secret. Sent back unchanged, it keeps the stored value. */
export const SETTING_MASK = '********';

/** What a change to a setting does beyond applying, in the order the page names them. */
export const settingEffects = [
	'restart',
	'exams',
	'lockout',
	'reauthenticate',
	'notify'
] as const;
export type SettingEffect = (typeof settingEffects)[number];

/** The groups the settings aside lists, by Desktop; a category it doesn't name goes last. */
export const settingsAside: readonly (readonly [
	SettingsAsideGroup,
	readonly SettingsCategory[]
])[] = [
		['signIn', ['Authentication']],
		['messages', ['Mail', 'Localization']],
		['exams', ['Execution', 'Assistant', 'FileContent']],
		['files', ['VFS']],
		['server', ['Server', 'Cluster', 'Database', 'Cache']],
		['monitoring', ['Log', 'Metrics', 'Tracing']],
		['other', ['Plugins']]
	];
export type SettingsAsideGroup =
	| 'signIn'
	| 'messages'
	| 'exams'
	| 'files'
	| 'server'
	| 'monitoring'
	| 'other';

/** The aside's groups with the categories the schema has, every category once. */
export function asideGroups(
	schema: SettingsSchema
): readonly { readonly group: SettingsAsideGroup; readonly categories: readonly SettingsCategorySchema[] }[] {
	const known = new Map(schema.categories.map((category) => [category.category, category]));
	const named = new Set(settingsAside.flatMap(([, categories]) => categories));
	const rest = schema.categories.filter((category) => !named.has(category.category));

	return settingsAside
		.map(([group, categories]) => ({
			group,
			categories: [
				...categories.flatMap((id) => {
					const category = known.get(id);

					return category === undefined ? [] : [category];
				}),
				...(group === 'other' ? rest : [])
			]
		}))
		.filter((entry) => entry.categories.length > 0);
}

/** The field's path without its category, as keys into the category's document. */
function keys(path: string): readonly string[] {
	return path.split('.').slice(1);
}

/** The value at a field's path in a category's document, or undefined. */
export function settingValue(document: SettingsDocument, path: string): unknown {
	let value: unknown = document;

	for (const key of keys(path)) {
		if (value === null || typeof value !== 'object' || Array.isArray(value)) { return undefined; }
		value = (value as Record<string, unknown>)[key];
	}

	return value;
}

/** A copy of the document with the value at a field's path replaced. */
export function withSetting(
	document: SettingsDocument,
	path: string,
	value: unknown
): SettingsDocument {
	const [first, ...rest] = keys(path);
	if (first === undefined) { return document; }

	if (rest.length === 0) { return { ...document, [first]: value }; }

	const inner = document[first];
	const child =
		inner !== null && typeof inner === 'object' && !Array.isArray(inner)
			? (inner as SettingsDocument)
			: {};

	return { ...document, [first]: withSetting(child, `_.${rest.join('.')}`, value) };
}

/** A field of the category itself, rather than of one item of a list or one entry of a map. */
export function isTopField(field: SettingField): boolean {
	return !field.path.includes('[]') && !field.path.includes('.*');
}

/** The fields of one item of a list of objects, such as a log target's. */
export function itemFields(
	fields: readonly SettingField[],
	list: SettingField
): readonly SettingField[] {
	const prefix = `${list.path}[].`;

	return fields.filter(
		(field) => field.path.startsWith(prefix) && !field.path.slice(prefix.length).includes('.')
	);
}

/** An item field's key within its item. */
export function itemKey(field: SettingField): string {
	return field.path.slice(field.path.lastIndexOf('.') + 1);
}

/** Whether the field shows for the document: its condition holds, or it has none. */
export function isShown(field: SettingField, document: SettingsDocument): boolean {
	const when = field.visibleWhen;
	if (when === undefined || when.path.includes('[]')) { return true; }

	return when.values.includes(String(settingValue(document, when.path)));
}

/**
 * The group a field sits in: its path's segment after the category when it has more below it,
 * such as `SMTP` for `Mail.SMTP.Address`; the category's own fields are in the group `''`.
 */
export function groupOf(field: SettingField): string {
	const segments = keys(field.path);

	return segments.length >= 2 ? segments[0]! : '';
}

/** The category's fields grouped as the page shows them, groups in the order they first come. */
export function settingGroups(
	category: SettingsCategorySchema
): readonly { readonly key: string; readonly fields: readonly SettingField[] }[] {
	const groups: { key: string; fields: SettingField[] }[] = [];

	for (const field of category.fields.filter(isTopField)) {
		const key = groupOf(field);
		let group = groups.find((candidate) => candidate.key === key);

		if (group === undefined) {
			group = { key, fields: [] };
			groups.push(group);
		}

		group.fields.push(field);
	}

	return groups;
}

/** What a change to the field does, in the order the page names them. */
export function effectsOf(field: {
	readonly apply: 'live' | 'restart';
	readonly affectsExams: boolean;
	readonly lockoutRisk: boolean;
	readonly reauthenticate: boolean;
	readonly notifyAdministrators: boolean;
}): readonly SettingEffect[] {
	return settingEffects.filter((effect) => {
		switch (effect) {
			case 'restart':
				return field.apply === 'restart';
			case 'exams':
				return field.affectsExams;
			case 'lockout':
				return field.lockoutRisk;
			case 'reauthenticate':
				return field.reauthenticate;
			case 'notify':
				return field.notifyAdministrators;
		}
	});
}

/** The effects every field of the category shares: said once for the page, not on each row. */
export function commonEffects(category: SettingsCategorySchema): readonly SettingEffect[] {
	const fields = category.fields.filter(isTopField);
	if (fields.length === 0) { return []; }

	return settingEffects.filter((effect) =>
		fields.every((field) => effectsOf(field).includes(effect))
	);
}

/** The paths of the top fields whose value differs between the saved document and the draft. */
export function changedPaths(
	category: SettingsCategorySchema,
	saved: SettingsDocument,
	draft: SettingsDocument
): readonly string[] {
	return category.fields
		.filter(isTopField)
		.filter(
			(field) =>
				JSON.stringify(settingValue(saved, field.path)) !==
				JSON.stringify(settingValue(draft, field.path))
		)
		.map((field) => field.path);
}

/** Reads a category's JSON text; anything but an object reads as empty. */
export function readSettingsDocument(text: string): SettingsDocument {
	try {
		const value: unknown = JSON.parse(text);

		return value !== null && typeof value === 'object' && !Array.isArray(value)
			? (value as SettingsDocument)
			: {};
	} catch {
		return {};
	}
}

const durationUnits: readonly (readonly [string, number])[] = [
	['h', 3_600_000_000_000],
	['m', 60_000_000_000],
	['s', 1_000_000_000],
	['ms', 1_000_000],
	['µs', 1_000],
	['us', 1_000],
	['ns', 1]
];

/** A duration as the server writes it, in nanoseconds; undefined for anything else. */
export function durationNanoseconds(text: string): number | undefined {
	const trimmed = text.trim();
	if (trimmed === '0') { return 0; }
	const pattern = /([0-9]+(?:\.[0-9]+)?)(h|ms|m|s|µs|us|ns)/gu;
	let total = 0;
	let consumed = 0;

	for (const match of trimmed.matchAll(pattern)) {
		if (match.index !== consumed) { return undefined; }
		const unit = durationUnits.find(([name]) => name === match[2])!;
		total += Number(match[1]) * unit[1];
		consumed += match[0].length;
	}

	return consumed > 0 && consumed === trimmed.length ? total : undefined;
}

/** A setting that is an amount, as the value picker offers it. */
export interface SettingMeasure {
	readonly scale: ValueScale;
	readonly range: ValueRange;
	/** The stored value as the picker's number, or undefined when it isn't one. */
	read(stored: unknown): number | undefined;
	/** The picker's number as the server stores it, or undefined when the setting can't hold it. */
	write(value: number): unknown;
}

const MEBIBYTE = 1024 * 1024;

/** The last part of a setting's path, as `MaxSizeMB` in `Log.Targets[].MaxSizeMB`. */
function settingName(path: string): string {
	return path.slice(path.lastIndexOf('.') + 1);
}

/** The server lists that settings choose from, by the settings that take one of them. */
const settingServerLists: Readonly<Record<string, 'locale' | 'timezone'>> = {
	'Localization.DefaultLocale': 'locale',
	'Mail.DisplayTimezone': 'timezone'
};

/** The server list a setting's value comes from, so it is chosen rather than typed. */
export function settingServerList(field: SettingField): 'locale' | 'timezone' | undefined {
	return field.type === 'string' ? settingServerLists[field.path] : undefined;
}

/**
 * How an integer or a duration setting is offered: a duration in seconds; an integer named for
 * bytes, KiB or MB as a size; one named for days as days; any other integer as a count. A number
 * that isn't whole stays typed.
 */
export function settingMeasure(field: SettingField): SettingMeasure | undefined {
	if (field.type === 'duration') {
		const bound = (text: string | undefined, fallback: number): number => {
			const nanoseconds = text === undefined ? undefined : durationNanoseconds(text);

			return nanoseconds === undefined ? fallback : nanoseconds / 1e9;
		};

		return {
			scale: 'seconds',
			range: {
				minimum: bound(field.minimumDuration, 0),
				maximum: bound(field.maximumDuration, Number.POSITIVE_INFINITY)
			},
			read: (stored) => {
				const nanoseconds = typeof stored === 'string' ? durationNanoseconds(stored) : undefined;

				return nanoseconds === undefined ? undefined : nanoseconds / 1e9;
			},
			write: (value) => durationText(value)
		};
	}

	if (field.type !== 'integer') { return undefined; }

	const name = settingName(field.path);
	const [scale, factor]: readonly [ValueScale, number] = /Bytes$/u.test(name)
		? ['bytes', 1]
		: /KiB$/u.test(name)
			? ['bytes', 1024]
			: /MB$/u.test(name)
				? ['bytes', MEBIBYTE]
				: /Days$/u.test(name)
					? ['days', 1]
					: ['count', 1];

	return {
		scale,
		range: {
			minimum: (field.minimum ?? 0) * factor,
			maximum: (field.maximum ?? Number.POSITIVE_INFINITY) * factor
		},
		read: (stored) => (typeof stored === 'number' && Number.isFinite(stored) ? stored * factor : undefined),
		write: (value) => {
			const stored = value / factor;

			return Number.isSafeInteger(stored) ? stored : undefined;
		}
	};
}

/** Seconds as the server writes a duration: "90s" as "1m30s", "0.25" as "250ms". */
export function durationText(seconds: number): string {
	if (!Number.isInteger(seconds)) { return `${Math.round(seconds * 1000)}ms`; }
	if (seconds === 0) { return '0s'; }

	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const rest = seconds % 60;

	return `${hours > 0 ? `${hours}h` : ''}${minutes > 0 ? `${minutes}m` : ''}${rest > 0 ? `${rest}s` : ''}`;
}

/** Help that only named the unit a bare number was in, which the picker now says itself. */
export function helpWithoutUnit(help: string | undefined): string | undefined {
	if (help === undefined) { return undefined; }

	const rest = help.replace(/^In (?:bytes|KiB|MiB|MB|seconds|days)[.,]\s*/u, '');
	if (rest === '') { return undefined; }

	return rest === help ? help : rest.charAt(0).toUpperCase() + rest.slice(1);
}
