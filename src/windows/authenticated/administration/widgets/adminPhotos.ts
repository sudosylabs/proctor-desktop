/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../../vs/base/common/event.js';
import { Disposable, DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { ADMINISTRATION_PHOTO_BATCH_SIZE } from '../../../../shared/administration/administrationProtocol.js';
import { administrationRead } from './adminReads.js';

/** Pictures followed at once; each is a decoded image, so only the last few pages' worth. */
const PHOTO_CACHE = 200;
type PhotoRead = ReturnType<typeof administrationRead<'userPhotos'>>;

/**
 * People's pictures for a page's person cells, read through the one data path. Each picture is
 * followed while its person was shown recently. A change names the person whose image changed.
 */
export class AdminPhotos extends Disposable {
	private readonly reads = this._register(new DisposableStore());
	private readonly batches = new Map<PhotoRead, readonly string[]>();
	private readonly byUser = new Map<string, PhotoRead>();
	private retained = 0;

	private readonly _onDidChange = this._register(new Emitter<string>());
	readonly onDidChange: Event<string> = this._onDidChange.event;

	constructor(@IInstantiationService private readonly instantiationService: IInstantiationService) {
		super();
	}

	/** The picture as a data URL, or nothing until it has been read. */
	get(userId: string): string | undefined {
		return this.byUser.get(userId)?.data?.items.find((item) => item.userId === userId)?.dataUrl;
	}

	forget(userId: string): void {
		const read = this.byUser.get(userId);
		if (read === undefined) { return; }
		this.byUser.delete(userId);
		if (this.batches.get(read)!.every((id) => this.byUser.get(id) !== read)) { this.removeBatch(read); }
	}

	/**
	 * Follows these people's custom pictures and settles once each has arrived, or after
	 * `waitMs`, so a short list, such as search results, can show them from the start. A
	 * default picture is never sent, so nothing waits for one.
	 */
	loaded(people: readonly { readonly id: string; readonly photoKind: 'custom' | 'default' }[], waitMs: number): Promise<void> {
		const userIds = people.filter((person) => person.photoKind === 'custom').map((person) => person.id);
		this.load(userIds);
		const ready = (): boolean => userIds.every((id) => this.get(id) !== undefined);
		if (ready()) { return Promise.resolve(); }

		return new Promise((resolve) => {
			const timer = setTimeout(finish, waitMs);
			const listener = this.onDidChange(() => {
				if (ready()) { finish(); }
			});

			function finish(): void {
				clearTimeout(timer);
				listener.dispose();
				resolve();
			}
		});
	}

	/** Follows the pictures of these people, letting go of those shown longest ago beyond the limit. */
	load(userIds: readonly string[]): void {
		const requested = [...new Set(userIds)].slice(-PHOTO_CACHE);
		this.touch(requested);
		let needed = requested.filter((id) => !this.byUser.has(id));

		while (this.retained + needed.length > PHOTO_CACHE) {
			this.removeBatch(this.batches.keys().next().value!);
			needed = requested.filter((id) => !this.byUser.has(id));
		}

		for (let start = 0; start < needed.length; start += ADMINISTRATION_PHOTO_BATCH_SIZE) {
			// The same people in a different table order can share the Session's cached read.
			const ids = needed.slice(start, start + ADMINISTRATION_PHOTO_BATCH_SIZE).sort();
			const read = this.reads.add(administrationRead(this.instantiationService, { kind: 'userPhotos', userIds: ids }));
			this.batches.set(read, ids);
			this.retained += ids.length;
			for (const id of ids) { this.byUser.set(id, read); }

			let shown = new Map<string, string>();
			read.onDidChange(() => {
				const next = new Map(read.data?.items.map((item) => [item.userId, item.dataUrl]));
				const previous = shown;
				shown = next;

				for (const id of ids) {
					if (this.byUser.get(id) === read && previous.get(id) !== next.get(id)) { this._onDidChange.fire(id); }
				}
			});

			read.setActive(true);
		}
	}

	/** Marks the batches holding these people as shown just now, so they are let go of last. */
	private touch(userIds: readonly string[]): void {
		for (const read of new Set(userIds.map((id) => this.byUser.get(id)))) {
			if (read === undefined) { continue; }
			const ids = this.batches.get(read)!;
			this.batches.delete(read);
			this.batches.set(read, ids);
		}
	}

	private removeBatch(read: PhotoRead): void {
		const ids = this.batches.get(read)!;
		this.batches.delete(read);
		this.retained -= ids.length;

		for (const id of ids) {
			if (this.byUser.get(id) === read) { this.byUser.delete(id); }
		}

		this.reads.delete(read);
	}
}
