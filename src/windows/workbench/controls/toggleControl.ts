/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { IdGenerator } from '../../../vs/base/common/idGenerator.js';
import './toggleControl.css';

export interface ToggleState {
	readonly checked: boolean;
	readonly disabled?: boolean;
	readonly readOnly?: boolean;
	readonly readOnlyMessage?: string;
}
export interface ToggleOptions extends ToggleState {
	readonly label: string;
	readonly description?: string;
}
const toggleIds = new IdGenerator('prctr-toggle-');

export class ToggleControl extends Disposable {
	readonly element: HTMLDivElement;
	readonly input: HTMLInputElement;
	private readonly intent = this._register(new Emitter<boolean>());
	readonly onDidRequestChange: Event<boolean> = this.intent.event;
	private readonly status: HTMLSpanElement;
	private readOnly = false;
	private disposed = false;
	constructor(host: HTMLElement, options: ToggleOptions) {
		super();
		const document = host.ownerDocument;
		const id = toggleIds.nextId();
		this.element = document.createElement('div');
		this.element.className = 'prctr-toggle';
		this.input = document.createElement('input');
		this.input.className = 'prctr-toggle__input';
		this.input.id = id;
		this.input.type = 'checkbox';
		const content = document.createElement('div');
		content.className = 'prctr-toggle__content';
		const label = document.createElement('label');
		label.className = 'prctr-toggle__label';
		label.htmlFor = id;
		label.textContent = options.label;
		const description = document.createElement('p');
		description.className = 'prctr-toggle__description';
		description.id = `${id}-description`;
		description.textContent = options.description ?? '';
		this.status = document.createElement('span');
		this.status.className = 'prctr-toggle__status';
		this.status.id = `${id}-status`;
		this.input.setAttribute('aria-describedby', `${description.id} ${this.status.id}`);
		content.append(label, description, this.status);
		this.element.append(this.input, content);
		host.append(this.element);
		this._register(
			addDisposableListener(this.input, 'click', (event) => {
				const requested = this.input.checked;
				event.preventDefault();
				if (this.readOnly) { return; }
				this.intent.fire(requested);
			})
		);
		this.setState(options);
	}

	setState(state: ToggleState): void {
		if (this.disposed) { throw new Error('ToggleControl is disposed'); }

		if (state.readOnly && !state.readOnlyMessage) { throw new Error('Read-only Toggle state requires a localized message'); }

		this.readOnly = state.readOnly === true;
		this.input.checked = state.checked;
		this.input.disabled = state.disabled === true;
		this.status.textContent = state.readOnly ? (state.readOnlyMessage ?? '') : '';
		this.status.hidden = !state.readOnly;
		this.input.setAttribute('aria-readonly', String(this.readOnly));
		this.element.dataset.state = state.disabled
			? 'disabled'
			: this.readOnly
				? 'readonly'
				: 'ready';
	}

	focus(): void {
		this.input.focus();
	}

	override dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		super.dispose();
		this.element.remove();
	}
}
