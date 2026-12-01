/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../../vs/base/common/event.js';
import { Disposable, DisposableMap } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { administrationRead } from './adminReads.js';

/** Pictures followed at once; each is a decoded image, so only the last few pages' worth. */
const PHOTO_CACHE = 200;

/**
 * People's pictures for a page's person cells, read through the one data path. Each picture is
 * followed while its person was shown recently, and a change is announced so the page can redraw
 * its rows.
 */
export class AdminPhotos extends Disposable {
	private readonly reads = this._register(
		new DisposableMap<string, ReturnType<typeof administrationRead<'userPhoto'>>>()
	);

	private readonly _onDidChange = this._register(new Emitter<void>());
	readonly onDidChange: Event<void> = this._onDidChange.event;

	constructor(@IInstantiationService private readonly instantiationService: IInstantiationService) {
		super();
	}

	/** The picture as a data URL, or nothing until it has been read. */
	get(userId: string): string | undefined {
		return this.reads.get(userId)?.data?.dataUrl;
	}

	/**
	 * Follows these people's pictures and settles once each has arrived, or after `waitMs`,
	 * so a short list, such as search results, can show them from the start.
	 */
	loaded(userIds: readonly string[], waitMs: number): Promise<void> {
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

	/** Follows the pictures of these people, letting go of the oldest beyond the limit. */
	load(userIds: readonly string[]): void {
		for (const userId of new Set(userIds)) {
			if (this.reads.has(userId)) { continue; }
			const read = administrationRead(this.instantiationService, { kind: 'userPhoto', userId });
			read.onDidChange(() => {
				if (read.data !== undefined) { this._onDidChange.fire(); }
			});
			this.reads.set(userId, read);
			read.setActive(true);
		}

		for (const userId of [...this.reads.keys()]) {
			if (this.reads.size <= PHOTO_CACHE) { break; }
			this.reads.deleteAndDispose(userId);
		}
	}
}
