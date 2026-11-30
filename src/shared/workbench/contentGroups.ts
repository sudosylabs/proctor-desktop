/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import type { WorkbenchItem } from './workbenchItem.js';

export interface WorkbenchGroupChange {
	readonly kind: 'active' | 'close' | 'open';
	readonly item: WorkbenchItem;
}

export class WorkbenchGroupModel extends Disposable {
	private readonly change = this._register(new Emitter<WorkbenchGroupChange>());
	readonly onDidChange: Event<WorkbenchGroupChange> = this.change.event;
	private readonly _items: WorkbenchItem[] = [];
	private readonly _history: WorkbenchItem[] = [];
	private _active: WorkbenchItem | undefined;
	get items(): readonly WorkbenchItem[] {
		return Object.freeze([...this._items]);
	}

	get active(): WorkbenchItem | undefined {
		return this._active;
	}

	get history(): readonly WorkbenchItem[] {
		return Object.freeze([...this._history]);
	}

	open(item: WorkbenchItem): WorkbenchItem {
		const existing = this._items.find((candidate) => candidate.matches(item));
		const target = existing ?? item;

		if (existing === undefined) {
			this._items.push(item);
			this.change.fire({ kind: 'open', item });
		}

		this.activate(target);

		return target;
	}

	activate(item: WorkbenchItem): void {
		const target = this._items.find((candidate) => candidate.matches(item));
		if (target === undefined) { throw new Error('Cannot activate an item outside this group'); }
		if (this._active === target) { return; }
		this._active = target;
		const prior = this._history.findIndex((candidate) => candidate.matches(target));
		if (prior >= 0) { this._history.splice(prior, 1); }
		this._history.unshift(target);
		this.change.fire({ kind: 'active', item: target });
	}

	close(item: WorkbenchItem, force = false): boolean {
		const index = this._items.findIndex((candidate) => candidate.matches(item));
		if (index < 0) { return false; }
		const target = this._items[index] as WorkbenchItem;
		if (!force && !target.closable) { return false; }
		this._items.splice(index, 1);
		const historyIndex = this._history.findIndex((candidate) => candidate.matches(target));
		if (historyIndex >= 0) { this._history.splice(historyIndex, 1); }

		if (this._active === target) {
			this._active =
				this._history.find((candidate) => this._items.includes(candidate)) ??
				this._items[Math.min(index, this._items.length - 1)];
		}

		this.change.fire({ kind: 'close', item: target });
		if (this._active !== undefined) { this.change.fire({ kind: 'active', item: this._active }); }

		return true;
	}
}

export type GroupSplitDirection = 'horizontal' | 'vertical';
export class WorkbenchContentModel extends Disposable {
	private readonly _groups: WorkbenchGroupModel[];
	readonly maxGroups: number;
	readonly allowedSplits: ReadonlySet<GroupSplitDirection>;
	constructor(maxGroups: number, allowedSplits: ReadonlySet<GroupSplitDirection>) {
		super();
		this.maxGroups = maxGroups;
		this.allowedSplits = allowedSplits;

		if (!Number.isSafeInteger(maxGroups) || maxGroups < 1 || maxGroups > 4) { throw new RangeError('maxGroups must be an integer from 1 to 4'); }

		this._groups = [this._register(new WorkbenchGroupModel())];
	}

	get groups(): readonly WorkbenchGroupModel[] {
		return Object.freeze([...this._groups]);
	}

	split(source: WorkbenchGroupModel, direction: GroupSplitDirection): WorkbenchGroupModel {
		if (!this._groups.includes(source)) { throw new Error('Source group does not belong to this workbench'); }

		if (!this.allowedSplits.has(direction)) { throw new Error(`${direction} content splits are not allowed by this composition`); }

		if (this._groups.length >= this.maxGroups) { throw new Error('The composition content-group limit has been reached'); }

		const group = this._register(new WorkbenchGroupModel());
		this._groups.splice(this._groups.indexOf(source) + 1, 0, group);

		return group;
	}

	remove(group: WorkbenchGroupModel): void {
		if (this._groups.length === 1) { throw new Error('The last content group cannot be removed'); }
		const index = this._groups.indexOf(group);
		if (index < 0) { throw new Error('Group does not belong to this workbench'); }
		this._groups.splice(index, 1);
		group.dispose();
	}
}
