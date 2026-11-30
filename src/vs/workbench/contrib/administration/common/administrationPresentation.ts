/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { AdministrationFailure } from '../../../../platform/administration/common/administrationProtocol.js';

/** The shown data no longer belongs here, so it is withdrawn rather than kept as stale. */
export function administrationFailureWithdraws(reason: AdministrationFailure): boolean {
	return (
		reason === 'sessionEnded' ||
		reason === 'noAccess' ||
		reason === 'denied' ||
		reason === 'notFound'
	);
}

/** The outcome is unknown or the record changed, so it must be read again before a retry. */
export function administrationFailureNeedsRead(reason: AdministrationFailure): boolean {
	return reason === 'unconfirmed' || reason === 'conflict' || reason === 'notFound';
}

const EMAIL = /^[^\s@,;]{1,64}@[^\s@,;]+\.[^\s@,;]+$/u;

/**
 * The addresses in what the person typed: one per line or separated by commas or semicolons.
 * Repeats count once, compared without case; anything else that is not an address is listed.
 */
export function parseEmails(text: string): {
	readonly valid: readonly string[];
	readonly invalid: readonly string[];
} {
	const valid: string[] = [];
	const invalid: string[] = [];
	const seen = new Set<string>();
	for (const part of text.split(/[\s,;]+/u)) {
		const entry = part.trim();
		if (entry === '') continue;
		if (!EMAIL.test(entry) || entry.length > 254) {
			invalid.push(entry);
			continue;
		}
		const key = entry.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		valid.push(entry);
	}
	return { valid, invalid };
}

/**
 * A server action or resource name, such as `user.disable` or `role_binding`, as words to read
 * until the catalogue gives it a sentence: "User disable", "Role binding".
 */
export function readableCode(code: string): string {
	const words = code.replace(/[._:/-]+/gu, ' ').trim();
	return words === '' ? code : words[0]!.toLocaleUpperCase() + words.slice(1);
}

/**
 * A short identifier made from a name, as the server's names are: lowercase letters, digits,
 * hyphens and underscores, at most 64 characters. "Teaching assistant" becomes
 * `teaching_assistant`; a name with nothing usable becomes `fallback`.
 */
export function codeName(name: string, fallback: string): string {
	const code = name
		.normalize('NFKD')
		.replace(/\p{M}+/gu, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/gu, '_')
		.replace(/^_+|_+$/gu, '')
		.slice(0, 64)
		.replace(/_+$/u, '');
	return code === '' ? fallback : code;
}

/** One permission as the server's catalogue names it. */
export interface PermissionEntry {
	readonly name: string;
	readonly title: string;
	readonly description?: string;
	readonly area: string;
	/** For an override, the permission it widens. */
	readonly overrideOf?: string;
}

export interface PermissionGroup {
	/** The server's area, or undefined for permissions its catalogue doesn't list. */
	readonly area: string | undefined;
	readonly title: string;
	readonly items: readonly (PermissionEntry & { readonly held: boolean })[];
}

/**
 * A role's permissions grouped as the server's catalogue groups them, in its area order, each
 * held or not, and each override right after what it widens. Permissions the role holds that the catalogue doesn't list follow under
 * `otherTitle`, read from their code, so nothing a role holds is hidden.
 */
export function permissionGroups(
	areas: readonly { readonly area: string; readonly title: string }[],
	entries: readonly PermissionEntry[],
	held: readonly string[],
	otherTitle: string
): readonly PermissionGroup[] {
	const holds = new Set(held);
	const groups: PermissionGroup[] = areas
		.map((area) => ({
			area: area.area,
			title: area.title,
			items: withOverrides(entries.filter((entry) => entry.area === area.area)).map(
				(entry) => ({ ...entry, held: holds.has(entry.name) })
			)
		}))
		.filter((group) => group.items.length > 0);
	const listed = new Set(groups.flatMap((group) => group.items.map((item) => item.name)));
	const other = [...new Set(held)]
		.filter((name) => !listed.has(name))
		.sort()
		.map((name) => ({ name, title: readableCode(name), area: '', held: true }));
	if (other.length > 0) groups.push({ area: undefined, title: otherTitle, items: other });
	return groups;
}

/** `entries` in their order, with each override moved to follow the permission it widens. */
function withOverrides(entries: readonly PermissionEntry[]): readonly PermissionEntry[] {
	const names = new Set(entries.map((entry) => entry.name));
	const placed = (entry: PermissionEntry): boolean =>
		entry.overrideOf !== undefined && names.has(entry.overrideOf);
	return entries
		.filter((entry) => !placed(entry))
		.flatMap((entry) => [
			entry,
			...entries.filter((other) => placed(other) && other.overrideOf === entry.name)
		]);
}
