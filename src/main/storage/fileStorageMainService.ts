/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { StorageSnapshot } from '../../shared/storage/storageProtocol.js';
import { acceptsStoredValue, storedKey, type StoredKey } from '../../shared/storage/storedKeys.js';
import type { ProductWindowKind } from '../../shared/windows/windowProtocol.js';
import type { IStorageMainService, StoredPerson } from './storageMain.js';

type Values = Map<string, string>;

/** People beyond this many, least recently changed first, are forgotten. */
export const MAX_STORED_PEOPLE = 32;

/**
 * One JSON file under the application's state directory, read once when Proctor starts. A
 * missing or damaged file, an unknown key or a refused value is simply left out. People are kept
 * under a hash of their server and account id, so the file names nobody. Writes are queued,
 * coalesced and atomic, and never block a window.
 */
export class FileStorageMainService implements IStorageMainService {
	declare readonly _serviceBrand: undefined;

	private writing: Promise<void> = Promise.resolve();
	private writeQueued = false;

	private constructor(
		private readonly path: string,
		private readonly device: Values,
		private readonly people: Map<string, Values>
	) { }

	static async open(path: string): Promise<FileStorageMainService> {
		let content: unknown;

		try {
			content = JSON.parse(await readFile(path, 'utf8'));
		} catch {
			// A missing or damaged file keeps nothing.
		}

		const file = isRecord(content) ? content : {};
		const people = new Map<string, Values>();

		if (isRecord(file.people)) {
			for (const [id, values] of Object.entries(file.people)) {
				const kept = valuesOf(values, 'person');

				if (/^[0-9a-f]{64}$/u.test(id) && kept.size > 0 && people.size < MAX_STORED_PEOPLE) { people.set(id, kept); }
			}
		}

		return new FileStorageMainService(path, valuesOf(file.device, 'device'), people);
	}

	get(key: string, person?: StoredPerson): string | undefined {
		const declared = this.declared(key);

		return this.valuesFor(declared, person, false)?.get(key);
	}

	set(key: string, value: string | undefined, person?: StoredPerson): void {
		const declared = this.declared(key);

		if (value !== undefined && !acceptsStoredValue(declared, value)) { throw new TypeError('Refused stored value'); }

		const values = this.valuesFor(declared, person, value !== undefined);
		if (values === undefined || values.get(key) === value) { return; }

		if (value === undefined) { values.delete(key); } else { values.set(key, value); }

		if (declared.scope === 'person') { this.touch(personId(person!), values); }

		this.schedule();
	}

	snapshot(window: ProductWindowKind, person?: StoredPerson): StorageSnapshot {
		const device: Record<string, string> = {};
		const personal: Record<string, string> = {};
		const own = person === undefined ? undefined : this.people.get(personId(person));

		for (const [key, value] of this.device) {
			if (storedKey(key)?.windows.includes(window) === true) { device[key] = value; }
		}

		for (const [key, value] of own ?? []) {
			if (storedKey(key)?.windows.includes(window) === true) { personal[key] = value; }
		}

		return Object.freeze({ device: Object.freeze(device), person: Object.freeze(personal) });
	}

	flush(): Promise<void> {
		return this.writing;
	}

	private declared(key: string): StoredKey {
		const declared = storedKey(key);
		if (declared === undefined) { throw new TypeError('Unknown stored key'); }

		return declared;
	}

	private valuesFor(declared: StoredKey, person: StoredPerson | undefined, create: boolean): Values | undefined {
		if (declared.scope === 'device') { return this.device; }

		if (person === undefined) { throw new TypeError('A person-scoped key needs a person'); }

		const id = personId(person);
		let values = this.people.get(id);

		if (values === undefined && create) {
			values = new Map();
			this.people.set(id, values);
		}

		return values;
	}

	/** Moves a person to the most recent end, and forgets the oldest beyond the limit. */
	private touch(id: string, values: Values): void {
		this.people.delete(id);

		if (values.size > 0) { this.people.set(id, values); }

		while (this.people.size > MAX_STORED_PEOPLE) {
			this.people.delete(this.people.keys().next().value!);
		}
	}

	private schedule(): void {
		if (this.writeQueued) { return; }

		this.writeQueued = true;
		this.writing = this.writing.then(() => {
			this.writeQueued = false;

			return this.persist();
		});
	}

	private async persist(): Promise<void> {
		const people: Record<string, Record<string, string>> = {};

		for (const [id, values] of this.people) { people[id] = Object.fromEntries(values); }

		try {
			await mkdir(dirname(this.path), { recursive: true });
			const temporary = `${this.path}.tmp`;
			await writeFile(temporary, JSON.stringify({ device: Object.fromEntries(this.device), people }) + '\n', { mode: 0o600 });
			await rename(temporary, this.path);
		} catch {
			// Values still hold until Proctor quits; the next change writes them again.
		}
	}
}

function personId(person: StoredPerson): string {
	return createHash('sha256').update(JSON.stringify([person.institutionOrigin, person.principalId])).digest('hex');
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function valuesOf(value: unknown, scope: 'device' | 'person'): Values {
	const values: Values = new Map();
	if (!isRecord(value)) { return values; }

	for (const [key, stored] of Object.entries(value)) {
		const declared = storedKey(key);

		if (declared?.scope === scope && typeof stored === 'string' && acceptsStoredValue(declared, stored)) {
			values.set(key, stored);
		}
	}

	return values;
}
