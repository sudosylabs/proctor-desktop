/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { status } from '../../../vs/base/browser/ui/aria/aria.js';
import type { StatusBadgeTone } from '../../workbench/controls/statusBadge.js';
import type { MenuControl } from '../../workbench/controls/menuControl.js';
import type { DisposableStore } from '../../../vs/base/common/lifecycle.js';
import type { ToastHandle, ToastHost, ToastTone } from '../../workbench/controls/toastHost.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { IWorkbenchOverlayService } from '../../workbench/workbenchServices.js';
import type { NotificationPost } from '../../../shared/notificationCenter/notificationCenter.js';
import { IdGenerator } from '../../../vs/base/common/idGenerator.js';

const toastIds = new IdGenerator('toast:');

export const IPagePaneContext = createDecorator<IPagePaneContext>('pagePaneContext');

/** A page's heading: its title and description, and for a record its trail and status. */
export interface PageHeading {
	readonly title: string;
	readonly description: string;
	/** The pages above this one, each opening its own list, as in Users › Daniel Mensah. */
	readonly trail?: readonly { readonly label: string; open(): void }[];
	/** A status word beside the title, coloured only when it needs attention. */
	readonly status?: { readonly text: string; readonly tone: StatusBadgeTone };
	/**
	 * The record line under the title: short facts joined by "·", such as an identifier in mono,
	 * a kind and when it was made. Shown in place of the description.
	 */
	readonly record?: readonly PageRecordPart[];
	/** Initials shown before the title, as for a person, until `photo` arrives. */
	readonly initials?: string;
	/** The person's picture as a data URL, shown in place of the initials. */
	readonly photo?: string;
}

/** One fact on a record line: plain text, an identifier in mono, or a status word in its tone. */
export type PageRecordPart =
	| string
	| { readonly text: string; readonly mono: true }
	| { readonly text: string; readonly tone: StatusBadgeTone };

/** A failed result's detail and, when it can be repeated, how to try again. */
export interface PageToastFailure {
	readonly body?: string;
	readonly retry?: () => void;
}

/**
 * Something running, ready or finished that the page tells the person about, with at most one
 * action. Every one but work in progress is kept in the notification center too.
 */
export interface PageToast {
	readonly tone: ToastTone;
	readonly icon: ProctorIconId;
	readonly title: string;
	readonly body?: string;
	readonly action?: {
		readonly label: string;
		readonly icon: ProctorIconId;
		readonly run: () => void;
		/** The toast stays after the action, as for Stop, which asks first. */
		readonly keepsToast?: boolean;
	};
	/** For work in progress: how much is done, from 0 to 1, as a bar under the body. */
	readonly progress?: number;
	/** The work it follows: toasts for different work show together, one above the other. */
	readonly key?: string;
}

/**
 * What one area's pane gives the page it shows: its document and the window's overlays,
 * the pane's row menu and toasts, announcements, focus, and how its failures read.
 */
export interface IPagePaneContext {
	readonly _serviceBrand: undefined;
	readonly document: Document;
	readonly overlays: IWorkbenchOverlayService;
	readonly menu: MenuControl;
	/** The accessible name of a dialog's × button. */
	readonly closeLabel: string;
	/** Moves focus to the page heading, as when a dialog closes without another target. */
	focusPage(): void;
	announce(text: string): void;
	/** The sentence for one of the area's failure reasons, as shown in a section or dialog. */
	describeFailure(reason: string): string;
	/** Renames the page, as a record's page does once it knows the record. */
	setHeading(heading: PageHeading): void;
	/**
	 * Reports the result of something the person just did. A success leaves on its own; a
	 * failure stays until dismissed and can offer to try again.
	 */
	toast(title: string, failure?: PageToastFailure): void;
	/** A change that can be taken back: the toast offers Undo and stays until dismissed. */
	toastUndo(title: string, undo: () => void): void;
	/**
	 * Work the page follows: running, ready to act on, or how it ended. The handle keeps work in
	 * progress current in place.
	 */
	notify(toast: PageToast): ToastHandle;
	/** Shows a record beside the page, as a row click does; a later one replaces it. */
	showSide(side: PageSide): void;
	/** Closes the record beside the page, when one is open. */
	closeSide(): void;
	/** Scrolls the page so the element starts near the top, as a jump to a section does. */
	reveal(element: HTMLElement): void;
}

/** A record shown beside its list, as the boards draw a row's panel. */
export interface PageSide {
	/** The panel's accessible name, such as the person's name. */
	readonly label: string;
	/** The record's own page, when it has one: Open full page goes there. */
	readonly openFull?: () => void;
	/** Builds the panel's content; the store is disposed when it closes or is replaced. */
	render(host: HTMLElement, store: DisposableStore): void;
	/** Called once it closes, by the person, the page or another record. */
	onDidClose?(): void;
}

/** What the pane does for its side panel. */
export interface PageSideHost {
	show(side: PageSide): void;
	close(): void;
}

export class PagePaneContext implements IPagePaneContext {
	declare readonly _serviceBrand: undefined;

	constructor(
		readonly document: Document,
		readonly menu: MenuControl,
		private readonly toasts: ToastHost,
		private readonly retryLabel: string,
		private readonly undoLabel: string,
		readonly closeLabel: string,
		private readonly focus: () => void,
		private readonly failureText: (reason: string) => string,
		private readonly heading: (heading: PageHeading) => void,
		/** Keeps each toast in the notification center once it has gone. */
		private readonly record: (notification: NotificationPost) => void,
		private readonly side: PageSideHost,
		private readonly scrollTo: (element: HTMLElement) => void,
		@IWorkbenchOverlayService readonly overlays: IWorkbenchOverlayService
	) { }

	showSide(side: PageSide): void {
		this.side.show(side);
	}

	closeSide(): void {
		this.side.close();
	}

	reveal(element: HTMLElement): void {
		this.scrollTo(element);
	}

	focusPage(): void {
		this.focus();
	}

	announce(text: string): void {
		status(text);
	}

	describeFailure(reason: string): string {
		return this.failureText(reason);
	}

	setHeading(heading: PageHeading): void {
		this.heading(heading);
	}

	toastUndo(title: string, undo: () => void): void {
		this.record({
			id: toastIds.nextId(),
			icon: 'status.success',
			title,
			read: true
		});
		this.toasts.show({
			tone: 'success',
			icon: proctorIconFactory('status.success', 20),
			title,
			persistent: true,
			action: {
				label: this.undoLabel,
				icon: proctorIconFactory('action.reset', 14),
				run: undo
			}
		});
	}

	notify(toast: PageToast): ToastHandle {
		if (toast.tone !== 'progress') {
			this.record({
				id: toastIds.nextId(),
				icon: toast.icon,
				title: toast.title,
				...(toast.body === undefined ? {} : { detail: toast.body }),
				failure: toast.tone === 'failure',
				read: toast.tone === 'success'
			});
		}

		return this.toasts.show({
			tone: toast.tone,
			icon: proctorIconFactory(toast.icon, 20),
			title: toast.title,
			...(toast.body === undefined ? {} : { body: toast.body }),
			...(toast.progress === undefined ? {} : { progress: toast.progress }),
			...(toast.key === undefined ? {} : { key: toast.key }),
			...(toast.action === undefined
				? {}
				: {
					action: {
						label: toast.action.label,
						icon: proctorIconFactory(toast.action.icon, 14),
						run: toast.action.run,
						...(toast.action.keepsToast === true ? { keepsToast: true } : {})
					}
				})
		});
	}

	toast(title: string, failure?: PageToastFailure): void {
		this.record({
			id: toastIds.nextId(),
			icon: failure === undefined ? 'status.success' : 'status.attention',
			title,
			...(failure?.body === undefined ? {} : { detail: failure.body }),
			failure: failure !== undefined,
			read: failure === undefined
		});

		if (failure === undefined) {
			this.toasts.show({
				tone: 'success',
				icon: proctorIconFactory('status.success', 20),
				title
			});

			return;
		}

		this.toasts.show({
			tone: 'failure',
			icon: proctorIconFactory('status.attention', 18),
			title,
			...(failure.body === undefined ? {} : { body: failure.body }),
			...(failure.retry === undefined
				? {}
				: {
					action: {
						label: this.retryLabel,
						icon: proctorIconFactory('action.retry', 14),
						run: failure.retry
					}
				})
		});
	}
}
