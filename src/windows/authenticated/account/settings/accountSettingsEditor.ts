/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Queue, TimeoutTimer } from '../../../../vs/base/common/async.js';
import { onUnexpectedError } from '../../../../vs/base/common/errors.js';
import { Emitter, type Event } from '../../../../vs/base/common/event.js';
import { Disposable, MutableDisposable, toDisposable } from '../../../../vs/base/common/lifecycle.js';
import { createDecorator } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { SettingsDraft } from '../../../../shared/settings/settingsDraft.js';
import type { EffectiveSettingId } from '../../../../shared/settings/settingsManifest.js';
import { IUserSettingsService } from '../../../../shared/settings/settingsRendererClient.js';
import type { UserSettingsCommitIntent, UserSettingsCommitResponse, UserSettingsProjection } from '../../../../shared/settings/settingsRendererProtocol.js';
import { SETTINGS_SAVE_DELAY_MS, type SettingsSaveStatus } from '../../../../shared/account/settingsPresentation.js';

export const IAccountSettingsEditor = createDecorator<IAccountSettingsEditor>('accountSettingsEditor');

type SettingValue = string | number | boolean;

interface SettingsSave {
	readonly intent: UserSettingsCommitIntent;
	readonly edits: ReadonlyMap<EffectiveSettingId, SettingValue | undefined>;
}

/** The AuthenticatedWindow's Account draft, which survives navigation within that window. */
export interface IAccountSettingsEditor {
	readonly _serviceBrand: undefined;
	readonly source: string;
	readonly ready: boolean;
	readonly writable: boolean;
	readonly status: SettingsSaveStatus;
	readonly onDidChange: Event<void>;
	readonly onDidFail: Event<EffectiveSettingId | undefined>;
	pendingSettings(): readonly EffectiveSettingId[];
	change(id: EffectiveSettingId, value: SettingValue | undefined): Promise<boolean>;
	retry(): void;
}

export class AccountSettingsEditor extends Disposable implements IAccountSettingsEditor {
	declare readonly _serviceBrand: undefined;
	private readonly changed = this._register(new Emitter<void>());
	readonly onDidChange = this.changed.event;
	private readonly failed = this._register(new Emitter<EffectiveSettingId | undefined>());
	readonly onDidFail = this.failed.event;
	private readonly timer = this._register(new TimeoutTimer());
	private readonly edits = this._register(new Queue<void>());
	private readonly draft = this._register(new MutableDisposable<SettingsDraft>());
	private readonly pending = new Map<EffectiveSettingId, SettingValue | undefined>();
	private projection: UserSettingsProjection | undefined;
	private saveStatus: SettingsSaveStatus = 'idle';
	private saving = false;
	private hasSaved = false;
	private unresolved: SettingsSave | undefined;

	constructor(@IUserSettingsService private readonly client: IUserSettingsService) {
		super();
		const unsubscribe = client.onDidChange((projection) => this.receive(projection));
		this._register(toDisposable(unsubscribe));
		void client.projection().then(
			(projection) => this.receive(projection),
			() => {
				if (!this._store.isDisposed && !this.ready) { this.setStatus('failed'); }
			}
		);
	}

	get source(): string { return this.draft.value?.source ?? '{}'; }
	get ready(): boolean { return this.projection !== undefined; }
	get writable(): boolean { return this.projection?.writable === true && this.projection.availability === 'available'; }
	get status(): SettingsSaveStatus { return this.saveStatus; }

	pendingSettings(): readonly EffectiveSettingId[] { return [...this.pending.keys()]; }

	async change(id: EffectiveSettingId, value: SettingValue | undefined): Promise<boolean> {
		if (this._store.isDisposed) { return false; }
		let changed = false;
		await this.edits.queue(async () => {
			const draft = this.draft.value;
			if (draft === undefined || !this.writable) { return; }

			try {
				await draft.set(id, value);
			} catch {
				if (!this._store.isDisposed) { this.failed.fire(id); }

				return;
			}

			if (this._store.isDisposed) { return; }
			changed = true;
			this.pending.set(id, value);
			this.preview();
			this.setStatus('saving');
			this.scheduleSave();
		});

		return changed;
	}

	retry(): void {
		if (this._store.isDisposed || this.pending.size === 0 || this.saving) { return; }
		this.setStatus('saving');
		this.startSave();
	}

	private receive(projection: UserSettingsProjection): void {
		if (this._store.isDisposed) { return; }
		void this.edits.queue(async () => {
			if (this._store.isDisposed) { return; }
			const wasWritable = this.writable;
			this.projection = projection;

			if (this.saving || this.pending.size > 0) {
				if (wasWritable !== this.writable) { this.changed.fire(); }

				return;
			}

			this.adopt(projection);
			this.setStatus(this.writable ? (this.hasSaved ? 'saved' : 'idle') : 'readonly');
		}).catch(onUnexpectedError);
	}

	private adopt(projection: UserSettingsProjection): void {
		this.projection = projection;
		this.draft.value = new SettingsDraft(projection.source, projection.revision);
	}

	private preview(): void {
		if (this.writable) { void this.client.preview({ source: this.source }).catch(onUnexpectedError); }
	}

	private scheduleSave(): void {
		this.timer.cancelAndSet(() => this.startSave(), SETTINGS_SAVE_DELAY_MS);
	}

	private startSave(): void {
		void this.edits.queue(async () => {
			const draft = this.draft.value;
			if (this._store.isDisposed || this.saving || draft === undefined || this.pending.size === 0) { return; }
			this.saving = true;
			// An uncertain write must be settled with the same document, revision and key.
			const save = this.unresolved ?? {
				intent: {
					source: draft.source,
					expectedRevision: draft.baseRevision,
					idempotencyKey: crypto.randomUUID()
				},
				edits: new Map(this.pending)
			};
			this.unresolved = save;
			void this.client.commit(save.intent).catch((): UserSettingsCommitResponse => ({ kind: 'unavailable' }))
				.then(async (response) => {
					if (!this._store.isDisposed) { await this.edits.queue(() => this.finishSave(response, save)); }
				}).catch(onUnexpectedError);
		}).catch(onUnexpectedError);
	}

	private async finishSave(
		response: UserSettingsCommitResponse,
		save: SettingsSave
	): Promise<void> {
		const draft = this.draft.value;
		if (draft === undefined) { return; }
		this.saving = false;

		if (response.kind === 'success') {
			this.unresolved = undefined;
			draft.acknowledge(response.projection.source, response.projection.revision);
			this.projection = response.projection;

			for (const [id, value] of save.edits) { if (this.pending.get(id) === value) { this.pending.delete(id); } }

			if (this.pending.size === 0) {
				this.hasSaved = true;
				this.setStatus(this.writable ? 'saved' : 'readonly');
			}
			else {
				this.setStatus('saving');
				this.scheduleSave();
			}

			return;
		}

		if (response.kind === 'conflict') {
			this.unresolved = undefined;
			await this.reapply(response.projection);
			if (!this._store.isDisposed) { this.scheduleSave(); }

			return;
		}

		this.setStatus('failed');
		this.failed.fire(undefined);
	}

	private async reapply(projection: UserSettingsProjection): Promise<void> {
		this.adopt(projection);
		const draft = this.draft.value!;

		for (const [id, value] of this.pending) {
			try {
				await draft.set(id, value);
			} catch {
				if (this._store.isDisposed) { return; }
				this.pending.delete(id);
			}
		}

		if (this._store.isDisposed) { return; }
		this.preview();
		this.changed.fire();
	}

	private setStatus(status: SettingsSaveStatus): void {
		this.saveStatus = status;
		this.changed.fire();
	}
}
