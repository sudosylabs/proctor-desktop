/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import type { ProctorIconId } from '../../../../shared/theme/proctorIcons.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IWorkbenchWindowService } from '../../../workbench/workbenchServices.js';
import type { PageFilters } from '../../pages/pageFilters.js';
import type { PageFindEntry } from '../../pages/pageFindList.js';
import { PageFilterPill } from '../../pages/pageFilterPill.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminPhotos } from './adminPhotos.js';
import { initialsOf } from './adminList.js';
import { readOnce } from './adminReads.js';

/** People listed for one search; a longer list asks for more of the name. */
const RESULTS = 10;
/** How long a search waits for the people's photos before listing them with initials. */
const PHOTO_WAIT_MS = 300;
/** People picked recently, kept for each filter while the window is open. */
const RECENT = 3;
const recent = new Map<string, AdminPerson[]>();

export interface AdminPerson {
	readonly id: string;
	readonly name: string;
}

export interface AdminPersonFilterOptions {
	/** What the filter is, as in "About" or "By". */
	readonly label: string;
	/** The filter's value while nobody is chosen, as in "Anyone". */
	readonly anyone: string;
	readonly icon: ProctorIconId;
	onChange(person: AdminPerson | undefined): void;
}

/**
 * A filter by one person, such as everything someone did: a pill in the filter bar that names the
 * chosen person, and a popover to find them. Before anything is typed it offers Anyone, You and
 * the people picked recently; two letters search everyone by name, email or username.
 */
export class AdminPersonFilter extends Disposable {
	private readonly pill: PageFilterPill<string>;
	private readonly photos: AdminPhotos;
	private readonly changed: () => void;
	private serial = 0;

	constructor(
		filters: PageFilters,
		private readonly options: AdminPersonFilterOptions,
		@IInstantiationService instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IWorkbenchWindowService private readonly window: IWorkbenchWindowService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super();
		this.photos = this._register(instantiationService.createInstance(AdminPhotos));
		this.pill = this._register(
			new PageFilterPill<string>(filters.addSlot(), {
				label: options.label,
				icon: options.icon,
				choices: [{ value: '', label: options.anyone }],
				value: '',
				unset: '',
				menu: pane.menu,
				clearLabel: format.text('personFilterClear', { filter: options.label }),
				find: {
					placeholder: format.text('personPickerFind'),
					people: true,
					entries: (text, current) => this.entries(text, current)
				}
			})
		);
		this.changed = filters.track({
			describe: () => (this.person === undefined ? undefined : `${options.label}: ${this.person.name}`),
			clear: () => {
				if (this.pill.value === '') { return; }
				this.pill.setValue('');
				options.onChange(undefined);
			}
		});
		this._register(
			this.pill.onDidChange((id) => {
				// You are named in the pill, as anyone else is.
				const self = this.self();
				if (self !== undefined && id === self.id) { this.pill.setValue(id, self.name); }
				const person = this.person;
				if (person !== undefined) { this.remember(person); }
				this.changed();
				options.onChange(id === '' ? undefined : person);
			})
		);
	}

	get person(): AdminPerson | undefined {
		const id = this.pill.value;

		return id === '' ? undefined : { id, name: this.pill.valueLabel };
	}

	/** Sets the person without reporting it, as a page showing a saved choice does. */
	setValue(person: AdminPerson | undefined): void {
		this.pill.setValue(person?.id ?? '', person?.name);
		this.changed();
	}

	private entries(text: string, current: string): readonly PageFindEntry[] | Promise<readonly PageFindEntry[]> {
		if (text.length >= 2) { return this.search(text, current); }

		const self = this.self();
		const others = (recent.get(this.options.label) ?? []).filter((person) => person.id !== self?.id);

		return [
			{ kind: 'choice', id: '', label: this.options.anyone, checked: current === '' },
			...(self === undefined
				? []
				: [this.choice(self, this.format.text('personFilterYou'), current, self.name)]),
			...(others.length === 0
				? []
				: [
					{ kind: 'heading' as const, text: this.format.text('personFilterRecent') },
					...others.map((person) => this.choice(person, person.name, current))
				])
		];
	}

	private async search(text: string, current: string): Promise<readonly PageFindEntry[]> {
		const serial = ++this.serial;
		const found = await readOnce(this.serverData, {
			kind: 'users',
			q: text,
			includeDisabled: true,
			limit: RESULTS
		});

		if (found.kind === 'failure') { return [{ kind: 'note', text: this.format.failure(found.reason) }]; }

		const people = found.value.items;
		if (people.length === 0) { return [{ kind: 'note', text: this.format.text('personFilterNone', { text }) }]; }

		await this.photos.loaded(people.map((person) => person.id), PHOTO_WAIT_MS);
		if (serial !== this.serial) { return []; }

		return [
			...people.map((user) =>
				this.choice({ id: user.id, name: user.displayName }, user.displayName, current, user.email ?? user.username)
			),
			...(found.value.cursor === undefined
				? []
				: [{ kind: 'note' as const, text: this.format.text('personPickerMore') }])
		];
	}

	private choice(person: AdminPerson, label: string, current: string, detail?: string): PageFindEntry {
		const src = this.photos.get(person.id);

		return {
			kind: 'choice',
			id: person.id,
			label,
			...(detail === undefined ? {} : { detail }),
			photo: { ...(src === undefined ? {} : { src }), initials: initialsOf(person.name) },
			checked: person.id === current
		};
	}

	/** The person signed in, offered as You. */
	private self(): AdminPerson | undefined {
		const binding = this.window.binding;
		const identity = binding.kind === 'authenticated' ? binding.identity : undefined;

		return identity === undefined ? undefined : { id: identity.principalId, name: identity.displayName };
	}

	private remember(person: AdminPerson): void {
		const list = (recent.get(this.options.label) ?? []).filter((known) => known.id !== person.id);
		recent.set(this.options.label, [person, ...list].slice(0, RECENT));
	}
}
