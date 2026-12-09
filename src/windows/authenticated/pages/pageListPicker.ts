/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, DisposableStore, MutableDisposable, type IDisposable } from '../../../vs/base/common/lifecycle.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import { createElementFactory } from '../../workbench/documentElements.js';
import type { MenuEntry } from '../../workbench/controls/menuControl.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { PageFindList, type PageFindEntry } from './pageFindList.js';
import { IPagePaneContext } from './pagePaneContext.js';
import './media/pageListPicker.css';

export interface PageListPickerOptions {
	/** The field's accessible name, and the popover's. */
	readonly label: string;
	/** What the find field finds, as "Find a language". */
	readonly placeholder: string;
	/** What the closed field says while nothing is chosen, as "Choose…". */
	readonly emptyText: string;
	readonly icon?: ProctorIconId;
	readonly value?: string;
	/** The closed field's words for a chosen value. */
	textFor(value: string): string;
	/** The lines for what is typed, the current value ticked; a promise is a search. */
	entries(text: string, value: string | undefined): readonly PageFindEntry[] | Promise<readonly PageFindEntry[]>;
	/** What a search still out says, as "Loading releases…". */
	readonly finding?: string;
	/** A quiet line under the list, such as how it is ordered. */
	readonly foot?: string;
	/** The field's width in pixels, or the row it sits in. */
	readonly width?: number | 'fill';
	/** The popover's width when it is wider than the field. */
	readonly popoverWidth?: number;
	/** The id of the hint under the field, read with it. */
	readonly describedBy?: string;
	/** A short list opens as a plain menu, with no find field. */
	readonly find?: false;
}

/**
 * One choice from a list the server gives, closed like a select and opened as a find field over
 * the list. While the list can't be offered, the field says why and can't be opened.
 */
export class PageListPicker extends Disposable {
	readonly element: HTMLElement;
	private readonly trigger: HTMLButtonElement;
	private readonly text: HTMLElement;
	private readonly lead: HTMLElement;
	private readonly find = this._register(new MutableDisposable<PageFindList>());
	private readonly changeEmitter = this._register(new Emitter<string>());
	/** A value was chosen. */
	readonly onDidChange: Event<string> = this.changeEmitter.event;
	private current: string | undefined;
	private unavailable: { readonly text: string; readonly busy: boolean } | undefined;
	private ownsMenu = false;

	constructor(
		host: HTMLElement,
		private readonly options: PageListPickerOptions,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.current = options.value;
		const caret = this._register(createProctorIcon(document, { id: 'action.expand', size: 14 }));
		caret.element.classList.add('prctr-list-picker__caret');
		this.lead = $('span.prctr-list-picker__lead', { attrs: { 'aria-hidden': 'true' } });
		this.text = $('span.prctr-list-picker__text');
		this.trigger = $(
			'button.prctr-list-picker__trigger',
			{
				type: 'button',
				attrs: {
					'aria-haspopup': 'dialog',
					'aria-expanded': 'false',
					...(options.describedBy === undefined ? {} : { 'aria-describedby': options.describedBy })
				}
			},
			this.lead,
			this.text,
			caret.element
		);
		this.element = $('span.prctr-list-picker', {}, this.trigger);

		if (options.width === 'fill') { this.element.dataset.fill = 'true'; }
		else if (options.width !== undefined) { this.element.style.inlineSize = `${options.width}px`; }

		host.append(this.element);
		this._register(addDisposableListener(this.trigger, 'click', () => this.open()));
		this._register(
			addDisposableListener(this.trigger, 'keydown', (event) => {
				if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
					event.preventDefault();
					this.open();
				}
			})
		);
		this._register(
			this.pane.menu.onDidChangeVisibility((visible) => {
				if (!visible) { this.ownsMenu = false; }

				this.trigger.setAttribute('aria-expanded', String(visible && this.ownsMenu));
			})
		);
		this.render();
	}

	/** The chosen value, if any. */
	get value(): string | undefined {
		return this.current;
	}

	/** Chooses a value from outside, such as a field that depends on another being reset. */
	set(value: string | undefined): void {
		this.current = value;
		this.render();
	}

	/** Shows why the list can't be offered, as "Loading models…", or offers it again with `undefined`. */
	setUnavailable(text: string | undefined, busy = false): void {
		this.unavailable = text === undefined ? undefined : { text, busy };
		if (text !== undefined && this.ownsMenu) { this.pane.menu.hide(); }
		this.render();
	}

	/** Draws the field in the error colour, for a form that checks its fields when it is sent. */
	setInvalid(invalid: boolean): void {
		this.trigger.setAttribute('aria-invalid', String(invalid));
	}

	focus(): void {
		this.trigger.focus();
	}

	private render(): void {
		const document = this.element.ownerDocument;
		const unavailable = this.unavailable;
		const icon = unavailable?.busy === true ? 'status.busy' : this.options.icon;
		this.lead.replaceChildren();

		if (icon !== undefined) {
			const glyph = createProctorIcon(document, { id: icon, size: 16 });
			this.lead.append(glyph.element);
		}

		this.lead.hidden = icon === undefined;
		const words =
			unavailable?.text ??
			(this.current === undefined ? this.options.emptyText : this.options.textFor(this.current));
		this.text.textContent = words;
		this.trigger.dataset.empty = String(unavailable === undefined && this.current === undefined);
		this.trigger.disabled = unavailable !== undefined;
		this.trigger.setAttribute('aria-label', `${this.options.label}, ${words}`);

		if (unavailable?.busy === true) { this.trigger.setAttribute('aria-busy', 'true'); }
		else { this.trigger.removeAttribute('aria-busy'); }
	}

	private open(): void {
		if (this.unavailable !== undefined) { return; }

		if (this.options.find === false) {
			this.openMenu();

			return;
		}

		const $ = createElementFactory(this.element.ownerDocument);
		const panel = $('div');
		const list = new PageFindList(panel, {
			label: this.options.label,
			placeholder: this.options.placeholder,
			entries: (text) => this.options.entries(text, this.current),
			pick: (value) => {
				this.pane.menu.hide();
				this.current = value;
				this.render();
				this.trigger.focus();
				this.changeEmitter.fire(value);
			},
			width: this.options.popoverWidth ?? this.element.getBoundingClientRect().width,
			...(this.options.finding === undefined ? {} : { finding: this.options.finding }),
			...(this.options.foot === undefined ? {} : { foot: this.options.foot })
		});
		this.find.value = list;
		this.ownsMenu = true;
		this.pane.menu.showPanel(this.trigger, panel, this.options.label, () => {
			if (this.find.value === list) { this.find.clear(); }
		});
		this.trigger.setAttribute('aria-expanded', 'true');
		list.focus();
	}

	/** The few choices as a menu, as a select opens. */
	private openMenu(): void {
		const answer = this.options.entries('', this.current);
		if (answer instanceof Promise) { return; }
		const entries: MenuEntry[] = [];
		let separator = false;

		for (const entry of answer) {
			if (entry.kind === 'separator') {
				separator = true;
				continue;
			}

			if (entry.kind !== 'choice') { continue; }
			entries.push({
				label: entry.label,
				checked: entry.checked === true,
				...(entry.hint === undefined ? {} : { hint: entry.hint }),
				...(entry.disabled === true ? { enabled: false } : {}),
				...(separator ? { separatorBefore: true } : {}),
				run: () => {
					this.current = entry.id;
					this.render();
					this.changeEmitter.fire(entry.id);
				}
			});
			separator = false;
		}

		this.ownsMenu = true;
		this.pane.menu.show(this.trigger, entries, this.options.label, { matchWidth: true });
		this.trigger.setAttribute('aria-expanded', 'true');
	}
}

/**
 * Loads a picker's list: the field says it is loading, then opens, or stays shut with why under
 * it and Try again. `load` answers undefined once the list is ready, or what went wrong.
 */
export function loadPickerList(
	picker: PageListPicker,
	below: HTMLElement,
	texts: { readonly loading: string; readonly emptyText: string; readonly retry: string },
	load: () => Promise<string | { readonly text: string; readonly final: true } | undefined>,
	loaded?: () => void
): IDisposable {
	const store = new DisposableStore();
	const line = store.add(new DisposableStore());
	let disposed = false;
	store.add({ dispose: () => (disposed = true) });

	const run = async (): Promise<void> => {
		line.clear();
		below.replaceChildren();
		below.removeAttribute('data-error');
		picker.setUnavailable(texts.loading, true);
		const failure = await load();
		if (disposed) { return; }

		if (failure === undefined) {
			picker.setUnavailable(undefined);
			loaded?.();

			return;
		}

		picker.setUnavailable(texts.emptyText);
		const $ = createElementFactory(below.ownerDocument);
		const warning = line.add(createProctorIcon(below.ownerDocument, { id: 'status.attention', size: 16 }));
		below.dataset.error = 'true';
		below.setAttribute('role', 'alert');
		below.append(warning.element, $('span', { textContent: typeof failure === 'string' ? failure : failure.text }));

		// A failure that trying again can't mend, such as a provider that was removed.
		if (typeof failure !== 'string') { return; }

		const retry = line.add(
			new ButtonControl(below, {
				variant: 'ghost',
				size: 'small',
				label: texts.retry,
				icon: proctorIconFactory('action.retry', 16)
			})
		);
		line.add(retry.onDidRequest(() => void run()));
	};

	void run();

	return store;
}
