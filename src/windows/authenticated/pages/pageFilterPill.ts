/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable, MutableDisposable } from '../../../vs/base/common/lifecycle.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import { proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import { PageFindList, type PageFindEntry } from './pageFindList.js';
import './media/pageFilterPill.css';

export interface PageFilterChoice<T extends string> {
	readonly value: T;
	readonly label: string;
	/** A second line in a long list, such as the unit a unit belongs to. */
	readonly detail?: string;
}

export interface PageFilterPillOptions<T extends string> {
	/** The filter's name, before its value: "Status". */
	readonly label: string;
	readonly icon: ProctorIconId;
	readonly choices: readonly PageFilterChoice<T>[];
	readonly value: T;
	/** The no-filter choice: the pill is filled while any other is chosen. */
	readonly unset: T;
	readonly menu: MenuControl;
	/** A long list opens with a field to find a choice by typing; this is what it finds. */
	readonly find?: PageFilterFind;
	/** The accessible name of the × that takes the filter out of the bar, when it can leave. */
	readonly removeLabel?: string;
	/**
	 * The accessible name of the × that sets the filter back, shown while its value is one found
	 * outside the choices, as a person or a custom range is.
	 */
	readonly clearLabel?: string;
	/** A last entry after the choices that opens a chooser of its own, as Custom range… does. */
	readonly custom?: { readonly label: string; readonly icon: ProctorIconId; run(anchor: HTMLElement): void };
}

export interface PageFilterFind {
	readonly placeholder: string;
	/** Said when what is typed finds none of the choices. */
	noMatch?(text: string): string;
	/** Choices with photos, as people are. */
	readonly people?: boolean;
	/**
	 * Lines found elsewhere, such as people searched on the server, in place of narrowing the
	 * pill's own choices. A picked line's label becomes the pill's value.
	 */
	entries?(text: string, current: string): readonly PageFindEntry[] | Promise<readonly PageFindEntry[]>;
}

/**
 * A filter in a list's bar: its name and value in a pill that opens its choices, the current one
 * ticked. A long list opens with a field that narrows it. A filter added from More filters has an
 * × that takes it out of the bar again.
 */
export class PageFilterPill<T extends string> extends Disposable {
	readonly element: HTMLElement;
	private readonly button: HTMLButtonElement;
	private readonly valueText: HTMLElement;
	private remove: HTMLButtonElement | undefined;
	private readonly find = this._register(new MutableDisposable<PageFindList>());
	private choices: readonly PageFilterChoice<T>[];
	private current: T;
	/** Words for values found outside the choices, as a person picked from a search. */
	private readonly found = new Map<string, string>();
	private shown: readonly PageFindEntry[] = [];
	private readonly changeEmitter = this._register(new Emitter<T>());
	readonly onDidChange: Event<T> = this.changeEmitter.event;
	private readonly removeEmitter = this._register(new Emitter<void>());
	/** The × was pressed: the owner takes the filter out of the bar. */
	readonly onDidRemove: Event<void> = this.removeEmitter.event;

	constructor(
		host: HTMLElement,
		private readonly options: PageFilterPillOptions<T>
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.choices = options.choices;
		this.current = options.value;
		const icon = this._register(proctorIconFactory(options.icon, 14)(document));
		const caret = this._register(proctorIconFactory('action.expand', 12)(document));
		this.valueText = $('span.prctr-filter-pill__value');
		this.button = $(
			'button.prctr-filter-pill__button',
			{
				type: 'button',
				attrs: { 'aria-haspopup': options.find === undefined ? 'menu' : 'dialog', 'aria-expanded': 'false' }
			},
			icon.element,
			$('span.prctr-filter-pill__label', { textContent: options.label }),
			this.valueText,
			caret.element
		);
		this.element = $('span.prctr-filter-pill', {}, this.button);

		const xLabel = options.removeLabel ?? options.clearLabel;

		if (xLabel !== undefined) {
			const close = this._register(proctorIconFactory('action.close', 14)(document));
			this.remove = $(
				'button.prctr-filter-pill__remove',
				{ type: 'button', attrs: { 'aria-label': xLabel } },
				close.element
			);
			this.element.append(this.remove);
			this._register(
				addDisposableListener(this.remove, 'click', () => {
					if (options.removeLabel !== undefined) {
						this.removeEmitter.fire();

						return;
					}

					this.choose(options.unset);
					this.button.focus();
				})
			);
		}

		host.append(this.element);
		this._register(addDisposableListener(this.button, 'click', () => this.open()));
		this._register(
			options.menu.onDidChangeVisibility((visible) => {
				if (!visible) { this.button.setAttribute('aria-expanded', 'false'); }
			})
		);
		this.render();
	}

	get value(): T {
		return this.current;
	}

	/** The chosen value's words, as the pill shows them. */
	get valueLabel(): string {
		return this.choices.find((choice) => choice.value === this.current)?.label ?? this.found.get(this.current) ?? '';
	}

	/**
	 * Sets the value without reporting it, as a page opening on a saved view does; `label` names a
	 * value that isn't among the choices.
	 */
	setValue(value: T, label?: string): void {
		if (label !== undefined) { this.found.set(value, label); }
		this.current = value;
		this.render();
	}

	setChoices(choices: readonly PageFilterChoice<T>[], value: T): void {
		this.choices = choices;
		this.setValue(value);
	}

	setDisabled(disabled: boolean): void {
		this.button.disabled = disabled;
	}

	focus(): void {
		this.button.focus();
	}

	private render(): void {
		const set = this.current !== this.options.unset;
		this.valueText.textContent = this.valueLabel;
		this.element.dataset.set = String(set);

		// The × that sets the filter back shows only while it is set; it takes the caret's place.
		// Beside a custom chooser it shows only for a custom value, since a choice is changed in the menu.
		if (this.options.clearLabel !== undefined && this.remove !== undefined) {
			const clearable =
				this.options.custom === undefined ? set : !this.choices.some((choice) => choice.value === this.current);
			this.remove.hidden = !clearable;
			this.element.dataset.clearable = String(clearable);
		}
	}

	private open(): void {
		const { menu, label, find } = this.options;
		this.button.setAttribute('aria-expanded', 'true');

		if (find === undefined) {
			const custom = this.options.custom;
			menu.show(
				this.button,
				[
					...this.choices.map((choice) => ({
						label: choice.label,
						checked: choice.value === this.current,
						run: () => this.choose(choice.value)
					})),
					...(custom === undefined
						? []
						: [
							{
								label: custom.label,
								separatorBefore: true,
								accent: true,
								icon: proctorIconFactory(custom.icon, 16),
								run: () => custom.run(this.button)
							}
						])
				],
				label
			);

			return;
		}

		const panel = createElementFactory(this.element.ownerDocument)('div');
		const list = new PageFindList(panel, {
			label,
			placeholder: find.placeholder,
			...(find.people === undefined ? {} : { people: find.people }),
			entries: (text) => {
				const answer = find.entries?.(text, this.current) ?? this.entries(text, find.noMatch);

				const keep = (entries: readonly PageFindEntry[]) => {
					this.shown = entries;

					return entries;
				};

				return answer instanceof Promise ? answer.then(keep) : keep(answer);
			},
			pick: (value) => {
				const picked = this.shown.find((entry) => entry.kind === 'choice' && entry.id === value);
				if (picked?.kind === 'choice') { this.found.set(value, picked.label); }
				menu.hide();
				this.choose(value as T);
			}
		});
		this.find.value = list;
		menu.showPanel(this.button, panel, label, () => {
			if (this.find.value === list) { this.find.clear(); }
		});
		list.focus();
	}

	private entries(text: string, noMatch: ((text: string) => string) | undefined): readonly PageFindEntry[] {
		const wanted = text.toLocaleLowerCase();
		const found = this.choices.filter(
			(choice) =>
				wanted === '' ||
				(choice.value !== this.options.unset &&
					(choice.label.toLocaleLowerCase().includes(wanted) ||
						choice.detail?.toLocaleLowerCase().includes(wanted) === true))
		);

		if (found.length === 0) { return noMatch === undefined ? [] : [{ kind: 'note', text: noMatch(text) }]; }

		return found.map((choice) => ({
			kind: 'choice',
			id: choice.value,
			label: choice.label,
			...(choice.detail === undefined ? {} : { detail: choice.detail }),
			checked: choice.value === this.current
		}));
	}

	/** Chooses a value as a person would, reporting it. */
	pick(value: T): void {
		this.choose(value);
	}

	/** Sets a value found outside the choices, named by `label`, and reports it. */
	chooseFound(value: T, label: string): void {
		this.found.set(value, label);
		this.choose(value);
	}

	private choose(value: T): void {
		if (value === this.current) { return; }
		this.current = value;
		this.render();
		this.changeEmitter.fire(value);
	}
}
