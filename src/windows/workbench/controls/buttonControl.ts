/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import './buttonControl.css';

/**
 * `brand` (and its alias `primary`) is the one main action on a surface; `secondary` an ordinary
 * action; `ghost` a quiet one; `danger` only the confirming action of a destructive dialog;
 * `dangerGhost` a destructive action that opens such a dialog.
 */
export type ButtonVariant = 'primary' | 'brand' | 'secondary' | 'ghost' | 'danger' | 'dangerGhost';
export type ButtonSize = 'small' | 'default' | 'large';
export interface ButtonIcon {
	readonly element: HTMLElement;
	dispose(): void;
}
export interface ButtonState {
	readonly label: string;
	readonly accessibleLabel?: string;
	readonly disabled?: boolean;
	readonly busy?: boolean;
	readonly icon?: (document: Document) => ButtonIcon;
	/** A small mark after the label, such as a lock; decorative, so `accessibleLabel` says what it means. */
	readonly trailingIcon?: (document: Document) => ButtonIcon;
}
export interface ButtonOptions extends ButtonState {
	readonly variant: ButtonVariant;
	readonly size?: ButtonSize;
	readonly type?: 'button' | 'submit';
}

export class ButtonControl extends Disposable {
	readonly element: HTMLButtonElement;
	private readonly intent = this._register(new Emitter<void>());
	readonly onDidRequest: Event<void> = this.intent.event;
	private icon: ButtonIcon | undefined;
	private trailing: ButtonIcon | undefined;
	private disposed = false;

	constructor(host: HTMLElement, options: ButtonOptions) {
		super();
		const document = host.ownerDocument;
		this.element = document.createElement('button');
		this.element.className = 'prctr-button';
		this.element.type = options.type ?? 'button';
		this.element.dataset.variant = options.variant;
		this.element.dataset.size = options.size ?? 'default';
		this._register(
			addDisposableListener(this.element, 'click', (event) => {
				if (this.element.disabled || this.element.dataset.busy === 'true') {
					event.preventDefault();

					return;
				}

				this.intent.fire();
			})
		);
		host.append(this.element);
		this.setState(options);
	}

	setState(state: ButtonState): void {
		if (this.disposed) { throw new Error('ButtonControl is disposed'); }
		const document = this.element.ownerDocument;
		const nextIcon = state.icon?.(document);
		const content = document.createDocumentFragment();
		if (nextIcon !== undefined) { content.append(nextIcon.element); }
		const label = document.createElement('span');
		label.className = 'prctr-button__label';
		label.textContent = state.label;
		content.append(label);
		const nextTrailing = state.trailingIcon?.(document);

		if (nextTrailing !== undefined) {
			nextTrailing.element.classList.add('prctr-button__trailing');
			nextTrailing.element.setAttribute('aria-hidden', 'true');
			content.append(nextTrailing.element);
		}

		const busy = state.busy === true;
		this.element.disabled = state.disabled === true || busy;
		this.element.dataset.busy = String(busy);
		this.element.setAttribute('aria-busy', String(busy));

		if (state.accessibleLabel === undefined) { this.element.removeAttribute('aria-label'); }
		else { this.element.setAttribute('aria-label', state.accessibleLabel); }

		if (busy) {
			const progress = document.createElement('span');
			progress.className = 'prctr-button__busy';
			progress.setAttribute('aria-hidden', 'true');
			content.append(progress);
		}

		this.icon?.dispose();
		this.icon = nextIcon;
		this.trailing?.dispose();
		this.trailing = nextTrailing;
		this.element.replaceChildren(content);
	}

	focus(): void {
		this.element.focus();
	}

	override dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.icon?.dispose();
		this.trailing?.dispose();
		super.dispose();
		this.element.remove();
	}
}
