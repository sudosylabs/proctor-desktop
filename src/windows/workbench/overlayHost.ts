/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ControlIconFactory } from './controls/controlIcon.js';
import {
	Disposable,
	DisposableStore,
	toDisposable,
	type IDisposable
} from '../../vs/base/common/lifecycle.js';
import { Emitter, type Event } from '../../vs/base/common/event.js';
import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { ButtonControl } from './controls/buttonControl.js';
import type { IWorkbenchOverlayService } from './workbenchServices.js';
import './overlayHost.css';

export interface OverlayAction {
	readonly id: string;
	readonly label: string;
	readonly variant: 'danger' | 'primary' | 'secondary';
	/** The action's icon; every labelled action in sign-in and the signed-in window has one. */
	readonly icon?: ControlIconFactory;
	readonly onRequest: () => void;
}
export interface ModalOverlayOptions {
	readonly kind: 'dialog' | 'gate';
	readonly title: string;
	readonly message: string;
	readonly accessibleLabel: string;
	/** A dialog's second sentence, quieter, under its message. */
	readonly note?: string;
	/** A dialog that asks before something consequential, read out as an alert dialog. */
	readonly alert?: boolean;
	readonly actions: readonly OverlayAction[];
	readonly dismissOnEscape?: boolean;
	/** A dialog's × in its header, which closes it as Escape does. */
	readonly close?: { readonly label: string; readonly icon: ControlIconFactory };
}

export class WorkbenchOverlayHost extends Disposable implements IWorkbenchOverlayService {
	declare readonly _serviceBrand: undefined;
	readonly element: HTMLDivElement;
	readonly notificationLayer: HTMLDivElement;
	private readonly visibility = this._register(new Emitter<boolean>());
	readonly onDidChangeVisibility: Event<boolean> = this.visibility.event;
	private active: IDisposable | undefined;
	private _visible = false;
	private externalModals = 0;
	private replacing = false;
	private readonly inertRoot: HTMLElement;
	constructor(host: HTMLElement, inertRoot: HTMLElement) {
		super();
		this.inertRoot = inertRoot;
		this.inertRoot.tabIndex = -1;
		this.element = host.ownerDocument.createElement('div');
		this.element.className = 'prctr-overlay-host';
		this.element.hidden = true;
		host.append(this.element);
		this.notificationLayer = host.ownerDocument.createElement('div');
		this.notificationLayer.className = 'prctr-notification-layer';
		host.append(this.notificationLayer);
	}

	get visible(): boolean {
		return this._visible || this.externalModals > 0;
	}

	/** A source-owned modal shares global gating without replacing its DOM or focus owner. */
	acquireExternalModal(): IDisposable {
		this.externalModals++;
		this.notificationLayer.inert = true;
		this.visibility.fire(this.visible);

		return toDisposable(() => {
			this.externalModals--;
			this.notificationLayer.inert = this.visible;
			this.visibility.fire(this.visible);
		});
	}

	show(options: ModalOverlayOptions): IDisposable {
		if (options.actions.length === 0 && options.kind === 'dialog') { throw new Error('A dialog requires at least one bounded action'); }

		if (this.active !== undefined) {
			this.replacing = true;

			try {
				this.active.dispose();
			} finally {
				this.replacing = false;
			}
		}

		const store = new DisposableStore();
		const document = this.element.ownerDocument;
		const priorFocus =
			document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
		const surface = document.createElement('section');
		surface.className = 'prctr-overlay-host__surface';
		surface.role = options.kind === 'gate' || options.alert === true ? 'alertdialog' : 'dialog';
		surface.setAttribute('aria-modal', 'true');
		surface.setAttribute('aria-label', options.accessibleLabel);
		surface.tabIndex = -1;
		const title = document.createElement('h2');
		title.className = 'prctr-overlay-host__title';
		title.textContent = options.title;
		const message = document.createElement('p');
		message.className = 'prctr-overlay-host__message';
		message.textContent = options.message;
		const actions = document.createElement('div');
		actions.className = 'prctr-overlay-host__actions';
		const close = (): void => disposable.dispose();

		for (const action of options.actions) {
			const button = store.add(
				new ButtonControl(actions, {
					label: action.label,
					variant: action.variant,
					...(action.icon === undefined ? {} : { icon: action.icon })
				})
			);
			store.add(
				button.onDidRequest(() => {
					action.onRequest();
					if (options.kind === 'dialog') { close(); }
				})
			);
		}

		surface.dataset.kind = options.kind;

		if (options.kind === 'dialog') {
			// A dialog reads as a page dialog: a header with ×, then its actions.
			const heading = document.createElement('div');
			heading.className = 'prctr-overlay-host__heading';
			heading.append(title, message);

			if (options.note !== undefined) {
				const note = document.createElement('p');
				note.className = 'prctr-overlay-host__note';
				note.textContent = options.note;
				heading.append(note);
			}

			const header = document.createElement('div');
			header.className = 'prctr-overlay-host__header';
			header.append(heading);

			if (options.close !== undefined) {
				const closeButton = document.createElement('button');
				closeButton.type = 'button';
				closeButton.className = 'prctr-overlay-host__close';
				closeButton.setAttribute('aria-label', options.close.label);
				closeButton.title = options.close.label;
				const icon = store.add(options.close.icon(document));
				closeButton.append(icon.element);
				store.add(addDisposableListener(closeButton, 'click', () => close()));
				header.append(closeButton);
			}

			surface.append(header, actions);
		} else { surface.append(title, message, actions); }

		this.element.replaceChildren(surface);
		this.element.hidden = false;
		this.inertRoot.inert = true;
		this.notificationLayer.inert = true;
		this.setVisible(true);
		store.add(
			addDisposableListener(document, 'keydown', (event) => {
				if (
					event.key === 'Escape' &&
					options.dismissOnEscape === true &&
					options.kind === 'dialog'
				) {
					event.preventDefault();
					close();

					return;
				}

				if (event.key !== 'Tab') { return; }
				const focusable = [
					...surface.querySelectorAll<HTMLElement>(
						'button:not(:disabled),[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])'
					)
				];

				if (focusable.length === 0) {
					event.preventDefault();
					surface.focus();

					return;
				}

				const first = focusable[0] as HTMLElement;
				const last = focusable.at(-1) as HTMLElement;

				if (event.shiftKey && document.activeElement === first) {
					event.preventDefault();
					last.focus();
				} else if (!event.shiftKey && document.activeElement === last) {
					event.preventDefault();
					first.focus();
				}
			})
		);
		const disposable: IDisposable = {
			dispose: () => {
				if (this.active !== disposable) { return; }
				this.active = undefined;
				store.dispose();
				this.element.replaceChildren();
				this.element.hidden = true;
				this.inertRoot.inert = false;
				this.notificationLayer.inert = this.externalModals > 0;
				if (!this.replacing) { this.setVisible(false); }
				this.restoreFocus(priorFocus);
			}
		};
		this.active = disposable;
		queueMicrotask(() => {
			(
				actions.querySelector<HTMLElement>('button:not(:disabled)') ??
				surface.querySelector<HTMLElement>('button:not(:disabled)') ??
				surface
			).focus();
		});

		return disposable;
	}

	private restoreFocus(priorFocus: HTMLElement | undefined): void {
		if (priorFocus !== undefined && isRestorableFocusTarget(priorFocus)) {
			priorFocus.focus();

			return;
		}

		const fallback = [
			...this.inertRoot.querySelectorAll<HTMLElement>(
				'button:not(:disabled),[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex]:not([tabindex="-1"])'
			)
		].find(isRestorableFocusTarget);
		(fallback ?? this.inertRoot).focus();
	}

	private setVisible(visible: boolean): void {
		if (this._visible === visible) { return; }
		this._visible = visible;
		this.visibility.fire(this.visible);
	}

	override dispose(): void {
		this.active?.dispose();
		super.dispose();
		this.element.remove();
		this.notificationLayer.remove();
	}
}

function isRestorableFocusTarget(element: HTMLElement): boolean {
	if (
		!element.isConnected ||
		element.matches(':disabled,[aria-disabled="true"]') ||
		element.closest('[hidden],[inert],[aria-hidden="true"]') !== null ||
		element.getClientRects().length === 0
	) { return false; }

	const style = element.ownerDocument.defaultView?.getComputedStyle(element);

	return style === undefined || (style.display !== 'none' && style.visibility !== 'hidden');
}
