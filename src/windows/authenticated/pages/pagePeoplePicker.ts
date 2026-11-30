/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, DisposableStore, toDisposable } from '../../../vs/base/common/lifecycle.js';
import { PageChips } from './pageChips.js';
import './media/pagePeoplePicker.css';

/** Typing settles for this long before people are searched. */
const SETTLE_MS = 250;

/** One person the picker offers or holds. */
export interface PagePerson {
	readonly id: string;
	readonly name: string;
	/** A second line in the results, such as their email. */
	readonly detail?: string;
	readonly photo?: { readonly src?: string; readonly initials: string };
	/** Why choosing them changes nothing, such as Already enrolled; shown in amber. */
	readonly note?: string;
}

export interface PagePeoplePickerOptions {
	/** The field's accessible name. */
	readonly label: string;
	readonly placeholder: string;
	/** Shown when a search finds nobody. */
	readonly noMatch: string;
	/** The accessible name of a chip's ×, as in "Remove Mei Chen". */
	removeLabel(person: PagePerson): string;
	/** People matching `text`; a later search makes an earlier one's answer stale. */
	search(text: string): Promise<readonly PagePerson[]>;
	/** The id of the hint under the field, read with it. */
	readonly describedBy?: string;
}

/**
 * People chosen by name: chips in one box, and as the person types, the people who match listed
 * under it to pick with the pointer or the arrow keys and Enter. The input is a combobox; the
 * list is its listbox, so a screen reader follows the active choice.
 */
export class PagePeoplePicker extends Disposable {
	readonly element: HTMLElement;
	private readonly chips: PageChips;
	private readonly input: HTMLInputElement;
	private readonly results: HTMLUListElement;
	private readonly resultStore = this._register(new DisposableStore());
	private readonly known = new Map<string, PagePerson>();
	private offered: readonly PagePerson[] = [];
	private active = -1;
	private serial = 0;
	private readonly changeEmitter = this._register(new Emitter<readonly PagePerson[]>());
	/** The chosen people changed. */
	readonly onDidChange: Event<readonly PagePerson[]> = this.changeEmitter.event;
	private static sequence = 0;

	constructor(
		host: HTMLElement,
		private readonly options: PagePeoplePickerOptions
	) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		const id = `prctr-page-people-${++PagePeoplePicker.sequence}`;
		this.element = $('div.prctr-page-people');
		this.chips = this._register(
			new PageChips(this.element, {
				label: options.label,
				removeLabel: (chip) => options.removeLabel(this.known.get(chip.id)!),
				input: { placeholder: options.placeholder, parse: () => [], mode: 'search' },
				...(options.describedBy === undefined ? {} : { describedBy: options.describedBy })
			})
		);
		this.input = this.chips.input!;
		this.results = $('ul.prctr-page-people__results', {
			id: `${id}-results`,
			hidden: true,
			attrs: { role: 'listbox', 'aria-label': options.label }
		});
		this.element.append(this.results);
		this.input.setAttribute('role', 'combobox');
		this.input.setAttribute('aria-autocomplete', 'list');
		this.input.setAttribute('aria-expanded', 'false');
		this.input.setAttribute('aria-controls', this.results.id);
		host.append(this.element);

		this._register(
			this.chips.onDidChange(() => {
				this.changeEmitter.fire(this.people);
				// The form around it follows its fields' change events.
				const view = this.element.ownerDocument.defaultView;

				if (view !== null) { this.element.dispatchEvent(new view.Event('change', { bubbles: true })); }
			})
		);
		let timer: ReturnType<typeof setTimeout> | undefined;
		this._register(toDisposable(() => clearTimeout(timer)));
		this._register(
			addDisposableListener(this.input, 'input', () => {
				clearTimeout(timer);
				timer = setTimeout(() => void this.search(this.input.value.trim()), SETTLE_MS);
			})
		);
		this._register(
			addDisposableListener(this.input, 'keydown', (event) => this.onKeyDown(event))
		);
		this._register(
			addDisposableListener(this.input, 'blur', () => {
				// A choice made with the pointer lands before the list closes.
				setTimeout(() => {
					if (this.element.ownerDocument.activeElement !== this.input) { this.close(); }
				}, 150);
			})
		);
	}

	get people(): readonly PagePerson[] {
		return this.chips.chips.map((chip) => this.known.get(chip.id)!);
	}

	set(people: readonly PagePerson[]): void {
		for (const person of people) { this.known.set(person.id, person); }
		this.chips.set(people.map((person) => this.chipOf(person)));
	}

	focus(): void {
		this.input.focus();
	}

	setInvalid(invalid: boolean): void {
		this.chips.setInvalid(invalid);
	}

	private chipOf(person: PagePerson): {
		readonly id: string;
		readonly label: string;
		readonly note?: string;
		readonly photo?: { readonly src?: string; readonly initials: string };
	} {
		return {
			id: person.id,
			label: person.name,
			...(person.note === undefined ? {} : { note: person.note }),
			...(person.photo === undefined ? {} : { photo: person.photo })
		};
	}

	private async search(text: string): Promise<void> {
		const serial = ++this.serial;

		if (text.length < 2) {
			this.close();

			return;
		}

		const found = await this.options.search(text);
		if (serial !== this.serial || this._store.isDisposed) { return; }
		const chosen = new Set(this.chips.chips.map((chip) => chip.id));
		this.offered = found.filter((person) => !chosen.has(person.id));
		this.render();
	}

	private render(): void {
		this.resultStore.clear();
		const $ = createElementFactory(this.results.ownerDocument);
		this.active = this.offered.length > 0 ? 0 : -1;

		if (this.offered.length === 0) {
			this.results.replaceChildren(
				$('li.prctr-page-people__empty', {
					textContent: this.options.noMatch,
					attrs: { role: 'presentation' }
				})
			);
		} else {
			this.results.replaceChildren(
				...this.offered.map((person, index) => {
					const option = $(
						'li.prctr-page-people__option',
						{
							id: `${this.results.id}-${index}`,
							attrs: { role: 'option', 'aria-selected': 'false' }
						},
						$(
							'span.prctr-page-people__photo',
							{ attrs: { 'aria-hidden': 'true' } },
							person.photo?.src === undefined
								? (person.photo?.initials ?? '')
								: $('img', { alt: '', src: person.photo.src, draggable: false })
						),
						$(
							'span.prctr-page-people__text',
							{},
							$('span.prctr-page-people__name', { textContent: person.name }),
							...(person.detail === undefined
								? []
								: [
									$('span.prctr-page-people__detail', {
										textContent: person.detail
									})
								])
						),
						...(person.note === undefined
							? []
							: [$('span.prctr-page-people__note', { textContent: person.note })])
					);
					// Pressed, not clicked, so the input keeps focus and the list stays open.
					this.resultStore.add(
						addDisposableListener(option, 'mousedown', (event) => {
							event.preventDefault();
							this.pick(index);
						})
					);

					return option;
				})
			);
		}

		this.results.hidden = false;
		this.input.setAttribute('aria-expanded', 'true');
		this.highlight();
	}

	private highlight(): void {
		const options = this.results.querySelectorAll<HTMLElement>('[role="option"]');
		options.forEach((option, index) =>
			option.setAttribute('aria-selected', String(index === this.active))
		);
		const current = options[this.active];

		if (current === undefined) { this.input.removeAttribute('aria-activedescendant'); }
		else {
			this.input.setAttribute('aria-activedescendant', current.id);
			current.scrollIntoView({ block: 'nearest' });
		}
	}

	private pick(index: number): void {
		const person = this.offered[index];
		if (person === undefined) { return; }
		this.known.set(person.id, person);
		this.input.value = '';
		this.close();
		this.chips.append([this.chipOf(person)]);
		this.input.focus();
	}

	private close(): void {
		this.serial++;
		this.offered = [];
		this.active = -1;
		this.resultStore.clear();
		this.results.replaceChildren();
		this.results.hidden = true;
		this.input.setAttribute('aria-expanded', 'false');
		this.input.removeAttribute('aria-activedescendant');
	}

	private onKeyDown(event: KeyboardEvent): void {
		const open = !this.results.hidden && this.offered.length > 0;

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (!open) { return; }
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			this.active = (this.active + step + this.offered.length) % this.offered.length;
			this.highlight();
		} else if (event.key === 'Enter') {
			// Enter picks; it never submits the dialog with a half-typed name.
			if (this.input.value.trim() === '') { return; }
			event.preventDefault();
			event.stopPropagation();
			if (open) { this.pick(this.active); }
		} else if (event.key === 'Escape' && !this.results.hidden) {
			// The first Escape closes the list; the next closes the dialog.
			event.preventDefault();
			event.stopPropagation();
			this.close();
		}
	}
}
