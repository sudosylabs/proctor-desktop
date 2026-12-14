/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { Disposable, DisposableStore } from '../../../vs/base/common/lifecycle.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { layoutMenuBeside, layoutMenuPopup } from './menuPopupLayout.js';
import { WorkbenchMotion } from '../workbenchMotion.js';
import './menuControl.css';
export interface MenuEffects {
	readonly onActionError: () => void;
	readonly canInteract: () => boolean;
	readonly onDidChangeInteraction: Event<void>;
	readonly restoreFocus: () => void;
}

export interface MenuEntry {
	readonly label: string;
	readonly separatorBefore?: boolean;
	readonly enabled?: boolean;
	readonly checked?: boolean;
	/** Removes or ends something; presented in the error colour, after a separator, last. */
	readonly destructive?: boolean;
	/** The entry's icon, created when the menu shows it and disposed with the row. */
	readonly icon?: (document: Document) => { readonly element: HTMLElement; dispose(): void };
	/** A small decorative mark after the label, such as a lock; `accessibleLabel` says what it means. */
	readonly trailingIcon?: (document: Document) => {
		readonly element: HTMLElement;
		dispose(): void;
	};
	/** A quiet word after the label, such as "Largest allowed". */
	readonly hint?: string;
	/** An action among choices, such as "Custom value…", drawn in the accent colour. */
	readonly accent?: boolean;
	/** The entry's accessible name when it says more than the label. */
	readonly accessibleLabel?: string;
	readonly children?: readonly MenuEntry[];
	readonly run?: () => void | Promise<void>;
}
/** Window-owned nonmodal menu, including submenu, typeahead and focus restoration. */
export class MenuControl extends Disposable {
	private readonly visibility = this._register(new Emitter<boolean>());
	readonly onDidChangeVisibility = this.visibility.event;
	private readonly active = this._register(new DisposableStore());
	private root: HTMLElement | undefined;
	private readonly motion: WorkbenchMotion;
	constructor(
		private readonly host: HTMLElement,
		private readonly effects: MenuEffects
	) {
		super();
		this.motion = this._register(new WorkbenchMotion(host.ownerDocument));
		this._register(
			effects.onDidChangeInteraction(() => {
				// A menu inside a dialog closes with it; any other closes when an overlay covers the page.
				if (!effects.canInteract() || this.root?.isConnected === false) { this.hide(false); }
			})
		);
	}

	get visible(): boolean {
		return this.root !== undefined;
	}

	/**
	 * `matchWidth` makes the menu at least as wide as its anchor, as a field's choices are;
	 * `minWidth` sets a wider floor, and `alignEnd` lines the menu up with the anchor's end.
	 * `beside` opens the menu past that element's edge, level with the anchor, as a sidebar's
	 * menus do. `title` is a quiet heading above the entries, and `header` an element shown
	 * there instead; neither is one of the entries.
	 */
	show(
		anchor: HTMLElement,
		entries: readonly MenuEntry[],
		label: string,
		options: {
			readonly matchWidth?: boolean;
			readonly minWidth?: number;
			readonly alignEnd?: boolean;
			readonly beside?: HTMLElement;
			readonly title?: string;
			readonly header?: HTMLElement;
		} = {}
	): void {
		this.hide(false);
		// A modal dialog sits in the top layer above the page, so its menus open inside it, and
		// stay usable while the dialog keeps the page itself out of reach.
		const dialog = anchor.closest<HTMLElement>('dialog[open]');
		const canInteract = (): boolean => dialog !== null || this.effects.canInteract();
		if (!canInteract()) { return; }
		const host = dialog ?? this.host;
		const root = host.ownerDocument.createElement('div');
		root.className = 'prctr-menu';
		root.dataset.input = 'pointer';
		root.role = 'menu';
		root.setAttribute('aria-label', label);
		root.tabIndex = -1;
		const minWidth = Math.max(options.matchWidth ? anchor.offsetWidth : 0, options.minWidth ?? 0);
		if (minWidth > 0) { root.style.minInlineSize = `${minWidth}px`; }
		this.root = root;
		this.visibility.fire(true);
		host.append(root);
		const beside = options.beside;
		let header = options.header;

		if (header === undefined && options.title !== undefined) {
			header = host.ownerDocument.createElement('div');
			header.className = 'prctr-menu__title';
			header.textContent = options.title;
			header.setAttribute('aria-hidden', 'true');
		}

		const position = (): void =>
			beside === undefined
				? layoutMenuPopup(host, root, anchor, false, anchor, options.alignEnd === true)
				: layoutMenuBeside(host, root, anchor, beside);

		const render = (items: readonly MenuEntry[], back?: () => void, focusedIndex = 0): void => {
			const rowStore = new DisposableStore();
			this.active.add(rowStore);
			root.replaceChildren();
			if (header !== undefined && back === undefined) { root.append(header); }
			const buttons: HTMLButtonElement[] = [];

			for (const item of items) {
				if (item.separatorBefore) {
					const separator = root.ownerDocument.createElement('div');
					separator.role = 'separator';
					root.append(separator);
				}

				const button = root.ownerDocument.createElement('button');
				button.type = 'button';
				button.role = item.checked === undefined ? 'menuitem' : 'menuitemcheckbox';

				if (item.icon !== undefined) {
					const icon = item.icon(root.ownerDocument);
					rowStore.add(icon);
					button.append(icon.element);
				}

				const text = root.ownerDocument.createElement('span');
				text.className = 'prctr-menu__label';
				text.textContent = item.label;
				button.append(text);

				if (item.hint !== undefined) {
					const hint = root.ownerDocument.createElement('span');
					hint.className = 'prctr-menu__hint';
					hint.textContent = item.hint;
					button.append(hint);
				}

				if (item.trailingIcon !== undefined) {
					const trailing = item.trailingIcon(root.ownerDocument);
					rowStore.add(trailing);
					trailing.element.classList.add('prctr-menu__trailing');
					trailing.element.setAttribute('aria-hidden', 'true');
					button.append(trailing.element);
				}

				if (item.accessibleLabel !== undefined) { button.setAttribute('aria-label', item.accessibleLabel); }

				button.tabIndex = -1;
				button.setAttribute('aria-disabled', String(item.enabled === false));
				if (item.destructive) { button.dataset.destructive = 'true'; }
				if (item.accent) { button.dataset.accent = 'true'; }

				if (item.checked !== undefined) { button.setAttribute('aria-checked', String(item.checked)); }

				if (item.children) { button.setAttribute('aria-haspopup', 'menu'); }
				root.append(button);
				buttons.push(button);
				rowStore.add(
					addDisposableListener(button, 'pointermove', () => {
						root.dataset.input = 'pointer';
						button.focus({ preventScroll: true });
					})
				);
				rowStore.add(
					addDisposableListener(button, 'click', () => {
						if (item.enabled === false || !canInteract()) { return; }

						if (item.children) {
							rowStore.dispose();
							render(item.children, () => {
								render(items, back, items.indexOf(item));
							});

							return;
						}

						this.hide();
						Promise.resolve()
							.then(() => {
								if (canInteract()) { return item.run?.(); }
							})
							.catch(() => this.effects.onActionError());
					})
				);
			}

			let search = '';
			let last = 0;
			rowStore.add(
				addDisposableListener(root, 'keydown', (event) => {
					root.dataset.input = 'keyboard';
					let index = buttons.indexOf(
						root.ownerDocument.activeElement as HTMLButtonElement
					);

					if (event.key === 'Escape' || event.key === 'Tab') {
						if (event.key === 'Escape') { event.preventDefault(); }
						event.stopPropagation();
						this.hide();

						return;
					}

					const rtl = root.ownerDocument.documentElement.dir === 'rtl';

					if (event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') && back) {
						event.preventDefault();
						event.stopPropagation();
						rowStore.dispose();
						back();

						return;
					}

					if (
						event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') &&
						items[index]?.children
					) {
						event.preventDefault();
						event.stopPropagation();
						buttons[index]?.click();

						return;
					}

					if (event.key === 'ArrowDown') { index = (index + 1) % buttons.length; }
					else if (event.key === 'ArrowUp') { index = (index - 1 + buttons.length) % buttons.length; }
					else if (event.key === 'Home') { index = 0; }
					else if (event.key === 'End') { index = buttons.length - 1; }
					else if (
						event.key.length === 1 &&
						!event.ctrlKey &&
						!event.metaKey &&
						event.key !== ' '
					) {
						const now = Date.now();
						search = (now - last > 800 ? '' : search) + event.key.toLocaleLowerCase();
						last = now;
						const match = buttons.findIndex((button) =>
							button.textContent?.toLocaleLowerCase().startsWith(search)
						);
						if (match >= 0) { index = match; }
					} else { return; }

					event.preventDefault();
					event.stopPropagation();
					buttons[index]?.focus();
				})
			);
			position();
			(buttons[focusedIndex] ?? root).focus();
		};

		render(entries);
		this.attach(root, anchor, host, position);
	}

	/**
	 * Shows a panel of the caller's own, such as a calendar, where a menu would be: beside its
	 * anchor, closed by Escape, a click outside or `hide`. The caller focuses inside it.
	 */
	showPanel(
		anchor: HTMLElement,
		panel: HTMLElement,
		label: string,
		onHide?: () => void
	): void {
		this.hide(false);
		const dialog = anchor.closest<HTMLElement>('dialog[open]');
		if (dialog === null && !this.effects.canInteract()) { return; }
		const host = dialog ?? this.host;
		const root = host.ownerDocument.createElement('div');
		root.className = 'prctr-menu';
		root.dataset.kind = 'panel';
		root.role = 'dialog';
		root.setAttribute('aria-label', label);
		root.append(panel);
		// The panel joins the top layer, above a dialog it may be taller than, and is placed
		// against the window rather than inside the dialog's bounds.
		root.popover = 'manual';
		this.root = root;
		this.visibility.fire(true);
		host.append(root);
		root.showPopover();
		const viewport = host.ownerDocument.documentElement;
		const position = (): void => layoutMenuPopup(viewport, root, anchor, false);
		this.active.add(
			addDisposableListener(root, 'keydown', (event) => {
				if (event.key !== 'Escape') { return; }
				event.preventDefault();
				event.stopPropagation();
				this.hide();
			})
		);
		if (onHide !== undefined) { this.active.add({ dispose: onHide }); }
		this.attach(root, anchor, host, position);
	}

	/** Places a shown menu or panel and closes it on a click outside it and its anchor. */
	private attach(root: HTMLElement, anchor: HTMLElement, host: HTMLElement, position: () => void): void {
		position();
		this.motion.pop(root, anchor);
		this.active.add(
			addDisposableListener(
				root.ownerDocument,
				'pointerdown',
				(event) => {
					if (
						!root.contains(event.target as Node) &&
						!anchor.contains(event.target as Node)
					) { this.hide(false); }
				},
				true
			)
		);
		const observer = new ResizeObserver(position);
		observer.observe(host);
		observer.observe(anchor);
		observer.observe(root);
		this.active.add({ dispose: () => observer.disconnect() });
		this.active.add({
			dispose: () => {
				if (this.root === root) { this.root = undefined; }
				this.motion.leave(root, () => root.remove(), { toward: anchor });
			}
		});

		this.restore = () => {
			if (anchor.isConnected && !anchor.closest('[inert],[hidden]')) { anchor.focus(); }
			else { this.effects.restoreFocus(); }
		};
	}

	private restore: (() => void) | undefined;
	hide(restore = true): void {
		const focus = this.restore;
		this.restore = undefined;
		this.active.clear();
		this.visibility.fire(false);
		if (restore) { focus?.(); }
	}

	override dispose(): void {
		this.hide(false);
		super.dispose();
	}
}

