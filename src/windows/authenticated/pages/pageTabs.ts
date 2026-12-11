/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { WorkbenchMotion } from '../../workbench/workbenchMotion.js';
import './media/pageTabs.css';

export interface PageTab<T extends string> {
	readonly id: T;
	readonly label: string;
}

/**
 * Views of one record side by side, such as a unit's programmes and its members: an underlined
 * tab strip. Arrow keys, Home and End move between tabs and choose; only the chosen tab is in
 * the tab order. The owner shows the chosen view; a view named with `setPanel` fades in as it
 * is chosen, while the underline moves at once.
 */
export class PageTabs<T extends string> extends Disposable {
	readonly element: HTMLElement;
	private readonly tabs: readonly { readonly id: T; readonly button: HTMLButtonElement }[];
	private readonly counts = new Map<T, HTMLElement>();
	private readonly marks = new Map<T, HTMLElement>();
	private readonly panels = new Map<T, HTMLElement>();
	private readonly motion: WorkbenchMotion;
	private current: T;
	private static next = 0;
	private readonly prefix = `prctr-page-tabs-${PageTabs.next++}`;
	private readonly changeEmitter = this._register(new Emitter<T>());
	readonly onDidChange: Event<T> = this.changeEmitter.event;
	private readonly menuEmitter = this._register(new Emitter<{ readonly id: T; readonly anchor: HTMLElement }>());
	/**
	 * A tab's menu is asked for: a click on the chosen tab, a right click, or Shift+F10. Only tabs
	 * marked with `setHasMenu` ask.
	 */
	readonly onDidRequestMenu: Event<{ readonly id: T; readonly anchor: HTMLElement }> = this.menuEmitter.event;

	constructor(host: HTMLElement, label: string, tabs: readonly PageTab<T>[], value: T) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.motion = this._register(new WorkbenchMotion(host.ownerDocument));
		this.current = value;
		this.tabs = tabs.map((tab) => {
			const count = $('span.prctr-page-tabs__count', { hidden: true });
			this.counts.set(tab.id, count);
			const mark = $('span.prctr-page-tabs__mark', { hidden: true, attrs: { role: 'img' } });
			this.marks.set(tab.id, mark);
			const button = $(
				'button.prctr-page-tabs__tab',
				{ type: 'button', id: `${this.prefix}-${tab.id}`, attrs: { role: 'tab' } },
				$('span', { textContent: tab.label }),
				count,
				mark
			);
			this._register(
				addDisposableListener(button, 'click', () => {
					if (tab.id === this.current) { this.requestMenu(tab.id); }
					else { this.choose(tab.id, false); }
				})
			);
			this._register(
				addDisposableListener(button, 'contextmenu', (event) => {
					if (!button.hasAttribute('aria-haspopup')) { return; }
					event.preventDefault();
					this.choose(tab.id, true);
					this.requestMenu(tab.id);
				})
			);

			return { id: tab.id, button };
		});
		this.element = $(
			'div.prctr-page-tabs',
			{ attrs: { role: 'tablist', 'aria-label': label } },
			...this.tabs.map((tab) => tab.button)
		);
		this._register(
			addDisposableListener(this.element, 'keydown', (event) => {
				if ((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') {
					event.preventDefault();
					this.requestMenu(this.current);

					return;
				}

				const index = this.tabs.findIndex((tab) => tab.id === this.current);
				const last = this.tabs.length - 1;
				const next =
					event.key === 'ArrowRight'
						? index === last
							? 0
							: index + 1
						: event.key === 'ArrowLeft'
							? index === 0
								? last
								: index - 1
							: event.key === 'Home'
								? 0
								: event.key === 'End'
									? last
									: undefined;
				if (next === undefined) { return; }
				event.preventDefault();
				this.choose(this.tabs[next]!.id, true);
			})
		);
		host.append(this.element);
		this.render();
	}

	get value(): T {
		return this.current;
	}

	/** A quiet count after a tab's label, such as how many members a unit has. */
	setCount(id: T, text: string | undefined): void {
		const count = this.counts.get(id);
		if (count === undefined) { return; }
		count.textContent = text ?? '';
		count.hidden = text === undefined;
	}

	/** A dot after a tab's count, named for assistive technology, such as a view changed since it was saved. */
	setMark(id: T, label: string | undefined): void {
		const mark = this.marks.get(id);
		if (mark === undefined) { return; }
		mark.hidden = label === undefined;

		if (label === undefined) { mark.removeAttribute('aria-label'); }
		else { mark.setAttribute('aria-label', label); }
	}

	/** Gives a tab a menu, asked for through `onDidRequestMenu`. */
	setHasMenu(id: T, label: string | undefined): void {
		const tab = this.tabs.find((candidate) => candidate.id === id);
		if (tab === undefined) { return; }

		if (label === undefined) {
			tab.button.removeAttribute('aria-haspopup');
			tab.button.removeAttribute('aria-description');
		} else {
			tab.button.setAttribute('aria-haspopup', 'menu');
			tab.button.setAttribute('aria-description', label);
		}
	}

	/** Names the element a tab shows, so assistive technology can tie the two together. */
	setPanel(id: T, panel: HTMLElement): void {
		const tab = this.tabs.find((candidate) => candidate.id === id);
		if (tab === undefined) { return; }
		this.panels.set(id, panel);
		panel.id ||= `${this.prefix}-${id}-panel`;
		panel.setAttribute('role', 'tabpanel');
		panel.setAttribute('aria-labelledby', tab.button.id);
		tab.button.setAttribute('aria-controls', panel.id);
	}

	choose(id: T, focus: boolean): void {
		const changed = id !== this.current;
		this.current = id;
		this.render();
		if (focus) { this.tabs.find((tab) => tab.id === id)?.button.focus(); }
		if (!changed) { return; }
		this.changeEmitter.fire(id);
		const panel = this.panels.get(id);
		if (panel !== undefined) { this.motion.fadeIn(panel); }
	}

	private requestMenu(id: T): void {
		const tab = this.tabs.find((candidate) => candidate.id === id);
		if (tab === undefined || !tab.button.hasAttribute('aria-haspopup')) { return; }
		this.menuEmitter.fire({ id, anchor: tab.button });
	}

	private render(): void {
		for (const tab of this.tabs) {
			const on = tab.id === this.current;
			tab.button.setAttribute('aria-selected', String(on));
			tab.button.tabIndex = on ? 0 : -1;
		}
	}
}
