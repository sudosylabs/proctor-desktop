/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * A plugin's settings form, read from the JSON Schema the plugin publishes. Only a flat object
 * of strings, numbers, booleans, choices and lists of strings becomes a form; anything else is
 * edited as JSON text, so no setting is ever out of reach.
 */
export type PluginSetting =
	| {
		readonly key: string;
		readonly kind: 'text' | 'number' | 'integer' | 'list';
		readonly title: string;
		readonly description?: string;
	}
	| {
		readonly key: string;
		readonly kind: 'flag';
		readonly title: string;
		readonly description?: string;
	}
	| {
		readonly key: string;
		readonly kind: 'choice';
		readonly title: string;
		readonly description?: string;
		readonly choices: readonly string[];
	};

function record(value: unknown): Record<string, unknown> | undefined {
	return value !== null && typeof value === 'object' && !Array.isArray(value)
		? (value as Record<string, unknown>)
		: undefined;
}

/** "client_id" or "clientId" as "Client id". */
function titleOf(key: string): string {
	const words = key
		.replace(/([a-z0-9])([A-Z])/gu, '$1 $2')
		.replace(/[_-]+/gu, ' ')
		.trim()
		.toLowerCase();

	return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The settings a schema describes, in its order; undefined when it can't be drawn as a form. */
export function readPluginSchema(schema: string | undefined): readonly PluginSetting[] | undefined {
	if (schema === undefined) { return []; }
	let root: Record<string, unknown> | undefined;

	try {
		root = record(JSON.parse(schema));
	} catch {
		return undefined;
	}

	if (root === undefined) { return undefined; }
	if (root.type !== undefined && root.type !== 'object') { return undefined; }
	const properties = record(root.properties);
	if (properties === undefined) { return root.properties === undefined ? [] : undefined; }
	const settings: PluginSetting[] = [];

	for (const [key, raw] of Object.entries(properties)) {
		const property = record(raw);
		if (property === undefined) { return undefined; }
		const title = typeof property.title === 'string' ? property.title : titleOf(key);
		const description =
			typeof property.description === 'string' ? property.description : undefined;
		const base = { key, title, ...(description === undefined ? {} : { description }) };
		const choices = property.enum;

		if (Array.isArray(choices)) {
			if (!choices.every((choice) => typeof choice === 'string')) { return undefined; }
			settings.push({ ...base, kind: 'choice', choices: choices as string[] });
			continue;
		}

		switch (property.type) {
			case 'string':
				settings.push({ ...base, kind: 'text' });
				break;
			case 'boolean':
				settings.push({ ...base, kind: 'flag' });
				break;
			case 'number':
			case 'integer':
				settings.push({ ...base, kind: property.type });
				break;
			case 'array':
				if (record(property.items)?.type !== 'string') { return undefined; }
				settings.push({ ...base, kind: 'list' });
				break;
			default:
				return undefined;
		}
	}

	return settings;
}

/** A setting's value as its form field shows it. */
export function settingText(setting: PluginSetting, value: unknown): string {
	if (setting.kind === 'list') { return Array.isArray(value) ? value.filter((v) => typeof v === 'string').join(', ') : ''; }

	if (value === undefined || value === null) { return ''; }

	return typeof value === 'string' ? value : String(value);
}

/** What a field's text saves as; undefined for text a number setting can't hold. */
export function settingValue(setting: PluginSetting, text: string): unknown {
	const trimmed = text.trim();

	switch (setting.kind) {
		case 'list':
			return trimmed === ''
				? []
				: trimmed
					.split(',')
					.map((part) => part.trim())
					.filter((part) => part !== '');
		case 'number':

		case 'integer': {
			if (trimmed === '') { return null; }
			const number = Number(trimmed);

			if (
				!Number.isFinite(number) ||
				(setting.kind === 'integer' && !Number.isInteger(number))
			) { return undefined; }

			return number;
		}

		default:
			return text;
	}
}

/** The settings document as an object, or empty when the saved text isn't one. */
export function settingsObject(settings: string): Record<string, unknown> {
	try {
		return record(JSON.parse(settings)) ?? {};
	} catch {
		return {};
	}
}

/** The setting a server's refused field names, as "settings.issuer" or "issuer". */
export function refusedSetting(
	field: string,
	settings: readonly PluginSetting[]
): string | undefined {
	const keys = new Set(settings.map((setting) => setting.key));

	return field
		.split(/[.[\]]/u)
		.filter((part) => part !== '')
		.reverse()
		.find((part) => keys.has(part));
}
