/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { onUnexpectedError } from '../../../vs/base/common/errors.js';
import { Event } from '../../../vs/base/common/event.js';
import {
	InMemoryStorageDatabase,
	Storage,
	StorageHint,
	type IStorage,
	type IStorageDatabase,
	type IStorageItemsChangeEvent,
	type IUpdateRequest
} from '../../../vs/base/parts/storage/common/storage.js';
import { AbstractStorageService, StorageScope } from '../../../vs/platform/storage/common/storage.js';
import type { StorageClient } from '../../../shared/storage/storageProtocol.js';
import { acceptsStoredValue, storedKey, type StoredScope } from '../../../shared/storage/storedKeys.js';
import type { ProductWindowKind } from '../../../shared/windows/windowProtocol.js';

/**
 * VS Code's storage for a Proctor window. Application values belong to this computer and profile
 * values to the person signed in; both are kept by main, which hands the window what it may read
 * when it starts. Only declared keys this window may keep, with values they accept, ever leave
 * the window; anything else, and every workspace value, lives as long as the window.
 */
export class ProctorStorageService extends AbstractStorageService {
	private readonly applicationStorage: Storage;
	private readonly profileStorage: Storage;
	private readonly applicationSharedStorage = this._register(new Storage(new InMemoryStorageDatabase(), { hint: StorageHint.STORAGE_IN_MEMORY }));
	private readonly workspaceStorage = this._register(new Storage(new InMemoryStorageDatabase(), { hint: StorageHint.STORAGE_IN_MEMORY }));

	/** `client` undefined keeps everything in the window, as for a fixture. */
	static async open(client: StorageClient | undefined, window: ProductWindowKind): Promise<ProctorStorageService> {
		const snapshot = client === undefined ? { device: {}, person: {} } : await client.read();
		const storage = new ProctorStorageService(
			new MainStorageDatabase(snapshot.device, 'device', window, client),
			new MainStorageDatabase(snapshot.person, 'person', window, client)
		);

		try {
			await storage.initialize();
		} catch (error) {
			storage.dispose();
			throw error;
		}

		return storage;
	}

	private constructor(device: IStorageDatabase, person: IStorageDatabase) {
		super();

		this.applicationStorage = this._register(new Storage(device));
		this.profileStorage = this._register(new Storage(person));

		this._register(this.applicationStorage.onDidChangeStorage((event) => this.emitDidChangeValue(StorageScope.APPLICATION, event)));
		this._register(this.profileStorage.onDidChangeStorage((event) => this.emitDidChangeValue(StorageScope.PROFILE, event)));
		this._register(this.applicationSharedStorage.onDidChangeStorage((event) => this.emitDidChangeValue(StorageScope.APPLICATION_SHARED, event)));
		this._register(this.workspaceStorage.onDidChangeStorage((event) => this.emitDidChangeValue(StorageScope.WORKSPACE, event)));
	}

	hasScope(): boolean {
		return false;
	}

	protected async doInitialize(): Promise<void> {
		await Promise.all([
			this.applicationStorage.init(),
			this.profileStorage.init(),
			this.applicationSharedStorage.init(),
			this.workspaceStorage.init()
		]);
	}

	protected getStorage(scope: StorageScope): IStorage {
		switch (scope) {
			case StorageScope.APPLICATION:
				return this.applicationStorage;
			case StorageScope.PROFILE:
				return this.profileStorage;
			case StorageScope.APPLICATION_SHARED:
				return this.applicationSharedStorage;
			default:
				return this.workspaceStorage;
		}
	}

	protected getLogDetails(): string | undefined {
		return undefined;
	}

	protected async switchToProfile(): Promise<void> { }

	protected async switchToWorkspace(): Promise<void> { }

	protected override shouldFlushWhenIdle(): boolean {
		return false;
	}
}

/** One scope's values: read once from main, then each change to a key this window may keep. */
class MainStorageDatabase implements IStorageDatabase {
	readonly onDidChangeItemsExternal: Event<IStorageItemsChangeEvent> = Event.None;

	constructor(
		private readonly items: Readonly<Record<string, string>>,
		private readonly scope: StoredScope,
		private readonly window: ProductWindowKind,
		private readonly client: StorageClient | undefined
	) { }

	async getItems(): Promise<Map<string, string>> {
		return new Map(Object.entries(this.items));
	}

	async updateItems(request: IUpdateRequest): Promise<void> {
		const writes: Promise<void>[] = [];

		for (const [key, value] of request.insert ?? []) {
			if (this.keeps(key, value)) { writes.push(this.client!.write(key, value)); }
		}

		for (const key of request.delete ?? []) {
			if (this.keeps(key)) { writes.push(this.client!.write(key, undefined)); }
		}

		for (const result of await Promise.allSettled(writes)) {
			if (result.status === 'rejected') { onUnexpectedError(result.reason); }
		}
	}

	async optimize(): Promise<void> { }

	async close(): Promise<void> { }

	private keeps(key: string, value?: string): boolean {
		const declared = storedKey(key);

		return (
			this.client !== undefined &&
			declared?.scope === this.scope &&
			declared.windows.includes(this.window) &&
			(value === undefined || acceptsStoredValue(declared, value))
		);
	}
}
