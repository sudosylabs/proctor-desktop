/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { IdGenerator } from '../../../vs/base/common/idGenerator.js';
import { Disposable, DisposableStore, toDisposable } from '../../../vs/base/common/lifecycle.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import './media/pageFindList.css';

/** One line of a find list: a choice, a heading over a group, or a sentence in place of choices. */
export type PageFindEntry =
	| {
		readonly kind: 'choice';
		readonly id: string;
		readonly label: string;
		/** A second line, such as an email or the unit a unit belongs to. */
		readonly detail?: string;
		/** A person's picture, or their initials until it arrives. */
		readonly photo?: { readonly src?: string; readonly initials: string };
		/** The current choice, ticked. */
		readonly checked?: boolean;
		/** One quiet word or code at the row's end, such as a language tag or "Newest". */
		readonly hint?: string;
		/** Listed but not choosable now, dimmed; the hint says why. */
		readonly disabled?: boolean;
	}
	| { readonly kind: 'heading'; readonly text: string }
	| { readonly kind: 'separator' }
	| { readonly kind: 'note'; readonly text: string };

export interface PageFindListOptions {
	/** The list's accessible name, as "People". */
	readonly label: string;
	/** What the field finds, shown while it is empty, as "Find a person". */
	readonly placeholder: string;
	/**
	 * The lines for what is typed. A promise is a search: the list shows it is finding after a
	 * short settle, and an answer to older text is dropped.
	 */
	entries(text: string): readonly PageFindEntry[] | Promise<readonly PageFindEntry[]>;
	/** Whether a choice shows a photo place, as people do. */
	readonly people?: boolean;
	/** What a search that is still out says, as "Loading releases…"; people show grey rows instead. */
	readonly finding?: string;
	/** A quiet line under the list, such as how it is ordered. */
	readonly foot?: string;
	/** The popover's width in pixels, when it matches the field it opens from. */
	readonly width?: number;
	pick(id: string): void;
}

/** Typing settles for this long before a search is sent. */
const SETTLE_MS = 250;
const listIds = new IdGenerator('prctr-find-list-');

/**
 * A field that narrows a list under it as it is typed, for a popover from a filter pill: the
 * arrow keys move through the choices, Enter picks one, Escape closes. The field is a combobox
 * and the list its listbox, so a screen reader follows the active choice.
 */
export class PageFindList extends Disposable {
	readonly element: HTMLElement;
	readonly input: HTMLInputElement;
	private readonly list: HTMLElement;
	private readonly rows = this._register(new DisposableStore());
	private choices: readonly Extract<PageFindEntry, { kind: 'choice' }>[] = [];
	private active = -1;
	private serial = 0;
	private timer: ReturnType<typeof setTimeout> | undefined;

	constructor(
		host: HTMLElement,
		private readonly options: PageFindListOptions
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		const id = listIds.nextId();
		const icon = this._register(createProctorIcon(document, { id: 'action.search', size: 16 }));
		this.input = $('input.prctr-find-list__input', {
			type: 'text',
			placeholder: options.placeholder,
			attrs: {
				role: 'combobox',
				'aria-label': options.placeholder,
				'aria-controls': id,
				'aria-expanded': 'true',
				'aria-autocomplete': 'list',
				autocomplete: 'off',
				spellcheck: 'false',
				maxlength: '100'
			}
		});
		this.list = $('div.prctr-find-list__list', {
			id,
			attrs: { role: 'listbox', 'aria-label': options.label }
		});
		this.element = $(
			'div.prctr-find-list',
			{ data: { people: String(options.people === true) } },
			$('label.prctr-find-list__field', {}, icon.element, this.input),
			this.list,
			...(options.foot === undefined ? [] : [$('div.prctr-find-list__foot', { textContent: options.foot })])
		);
		if (options.width !== undefined) { this.element.style.inlineSize = `${options.width}px`; }
		host.append(this.element);
		this._register(toDisposable(() => clearTimeout(this.timer)));
		this._register(addDisposableListener(this.input, 'input', () => this.update()));
		this._register(addDisposableListener(this.input, 'keydown', (event) => this.onKey(event)));
		this.update();
	}

	focus(): void {
		this.input.focus();
	}

	private update(): void {
		const serial = ++this.serial;
		// The foot says how the whole list is ordered; a search has its own order.
		const foot = this.element.querySelector<HTMLElement>('.prctr-find-list__foot');
		if (foot !== null) { foot.hidden = this.input.value.trim() !== ''; }
		clearTimeout(this.timer);
		const answer = this.options.entries(this.input.value.trim());

		if (!(answer instanceof Promise)) {
			this.render(answer);

			return;
		}

		this.timer = setTimeout(() => {
			if (serial === this.serial) { this.renderFinding(); }
		}, SETTLE_MS);
		void answer.then((entries) => {
			if (serial !== this.serial || this._store.isDisposed) { return; }
			clearTimeout(this.timer);
			this.render(entries);
		});
	}

	/** Grey rows shaped like the people to come, while the search is out. */
	private renderFinding(): void {
		const $ = createElementFactory(this.list.ownerDocument);
		this.rows.clear();
		this.choices = [];
		this.active = -1;
		this.input.removeAttribute('aria-activedescendant');
		this.list.setAttribute('aria-busy', 'true');

		if (this.options.finding !== undefined) {
			const spinner = this.rows.add(createProctorIcon(this.list.ownerDocument, { id: 'status.busy', size: 16 }));
			spinner.element.classList.add('prctr-find-list__spinner');
			this.list.replaceChildren(
				$('div.prctr-find-list__note', { attrs: { role: 'presentation' }, data: { busy: 'true' } }, spinner.element, $('span', { textContent: this.options.finding }))
			);

			return;
		}

		this.list.replaceChildren(
			...[0, 1, 2].map(() =>
				$(
					'div.prctr-find-list__finding',
					{ attrs: { 'aria-hidden': 'true' } },
					$('span.prctr-find-list__photo'),
					$('span.prctr-find-list__bars', {}, $('span'), $('span'))
				)
			)
		);
	}

	private render(entries: readonly PageFindEntry[]): void {
		const document = this.list.ownerDocument;
		const $ = createElementFactory(document);
		this.rows.clear();
		this.list.removeAttribute('aria-busy');
		const choices: Extract<PageFindEntry, { kind: 'choice' }>[] = [];
		const checkIcon = proctorIconFactory('action.confirm', 16);

		this.list.replaceChildren(
			...entries.map((entry) => {
				if (entry.kind === 'heading') { return $('div.prctr-find-list__heading', { textContent: entry.text, attrs: { role: 'presentation' } }); }

				if (entry.kind === 'note') { return $('div.prctr-find-list__note', { textContent: entry.text, attrs: { role: 'presentation' } }); }

				if (entry.kind === 'separator') { return $('div.prctr-find-list__separator', { attrs: { role: 'separator' } }); }

				const index = choices.push(entry) - 1;
				const tick = $('span.prctr-find-list__tick', { attrs: { 'aria-hidden': 'true' } });

				if (entry.checked === true) { tick.append(this.rows.add(checkIcon(document)).element); }

				const option = $(
					'div.prctr-find-list__choice',
					{
						id: `${this.list.id}-${index}`,
						attrs: {
							role: 'option',
							'aria-selected': 'false',
							'aria-checked': String(entry.checked === true),
							...(entry.disabled === true ? { 'aria-disabled': 'true' } : {})
						},
						data: { detail: String(entry.detail !== undefined) }
					},
					tick,
					...(entry.photo === undefined
						? []
						: [
							$(
								'span.prctr-find-list__photo',
								{ attrs: { 'aria-hidden': 'true' } },
								entry.photo.src === undefined
									? entry.photo.initials
									: $('img', { alt: '', src: entry.photo.src, draggable: false })
							)
						]),
					$(
						'span.prctr-find-list__text',
						{},
						$('span.prctr-find-list__label', { textContent: entry.label }),
						...(entry.detail === undefined ? [] : [$('span.prctr-find-list__detail', { textContent: entry.detail })])
					),
					...(entry.hint === undefined ? [] : [$('span.prctr-find-list__hint', { textContent: entry.hint })])
				);

				if (entry.disabled === true) { return option; }

				// Pressed, not clicked, so the field keeps focus until the popover closes.
				this.rows.add(
					addDisposableListener(option, 'mousedown', (event) => {
						event.preventDefault();
						this.options.pick(entry.id);
					})
				);
				this.rows.add(
					addDisposableListener(option, 'pointermove', () => {
						if (this.active === index) { return; }
						this.active = index;
						this.highlight(false);
					})
				);

				return option;
			})
		);
		this.choices = choices;
		const checked = choices.findIndex((choice) => choice.checked === true && choice.disabled !== true);
		const first = choices.findIndex((choice) => choice.disabled !== true);
		this.active = this.input.value.trim() === '' && checked >= 0 ? checked : first;
		this.highlight(true);
	}

	private onKey(event: KeyboardEvent): void {
		const count = this.choices.length;

		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;

			// Rows that can't be chosen are passed over.
			for (let tried = 0; tried < count; tried++) {
				this.active = (this.active + step + count) % count;
				if (this.choices[this.active]?.disabled !== true) { break; }
			}

			if (this.choices[this.active]?.disabled === true) { this.active = -1; }
			this.highlight(true);

			return;
		}

		if (event.key === 'Enter') {
			event.preventDefault();
			const choice = this.choices[this.active];
			if (choice !== undefined && choice.disabled !== true) { this.options.pick(choice.id); }
		}
	}

	private highlight(scroll: boolean): void {
		const options = this.list.querySelectorAll<HTMLElement>('[role="option"]');
		options.forEach((option, index) => option.setAttribute('aria-selected', String(index === this.active)));
		const current = options[this.active];

		if (current === undefined) {
			this.input.removeAttribute('aria-activedescendant');

			return;
		}

		this.input.setAttribute('aria-activedescendant', current.id);
		if (scroll) { current.scrollIntoView({ block: 'nearest' }); }
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
