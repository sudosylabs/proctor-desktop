/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import { PageChips, type PageChip } from './pageChips.js';
import { renderDetails, type PageDetail } from './pageDetails.js';
import { PageDialog } from './pageDialog.js';
import { PageFeedback } from './pageFeedback.js';
import { IPageFormatService } from './pageFormat.js';
import { IPagePaneContext } from './pagePaneContext.js';

/** A change's reply as a page sees it: an answer, a closed failure, or busy. */
export type PageChangeResult<R> = R | 'busy';

/** A failure after which the page's data may be out of date, so it is read again. */
export function changeFailureNeedsRead(reason: string): boolean {
	return (
		reason === 'unconfirmed' ||
		reason === 'conflict' ||
		reason === 'notFound' ||
		// A server came back online while it was being removed from the list.
		reason === 'nodeOnline'
	);
}

/**
 * How a capability words a change's outcome. `describe` gives the sentence for a failure or for
 * busy, and nothing when there is nothing to say, such as a sign-in check the person stopped.
 */
export interface PageChangeWording<R> {
	describe(result: PageChangeResult<R>): string | undefined;
	/** The sentence for any failure or for busy, a stopped check included. */
	sentence(result: PageChangeResult<R>): string;
}

export interface PageConfirmationOptions<R extends { readonly kind: string }> {
	readonly title: string;
	readonly message: string;
	readonly confirmLabel: string;
	readonly confirmIcon: ProctorIconId;
	/** The button that leaves things as they are, when "Cancel" would misread, as "Keep running". */
	readonly cancelLabel?: string;
	/** A change that ends or removes something is red; others use the brand colour. */
	readonly destructive: boolean;
	/** What the change touches, line by line on a tinted panel, such as counts by kind. */
	readonly details?: readonly PageDetail[];
	/** A sentence of context under them on its own tint, such as how long a check holds. */
	readonly note?: string;
	/** Beside the buttons, such as "This can't be undone." */
	readonly footnote?: string;
	/** While the change runs: the button's label and the line beside it, as "Applying…". */
	readonly working?: { readonly label: string; readonly footnote?: string };
	/**
	 * The people the change is for, as chips the person can remove before confirming; there is no
	 * field to add one. The button counts who is left.
	 */
	readonly people?: {
		readonly label: string;
		readonly chips: readonly PageChip[];
		removeLabel(chip: PageChip): string;
		confirmLabel(count: number): string;
	};
	/** Makes the change once the person confirms, for the people left when there are chips. */
	readonly run: (people: readonly string[]) => Promise<PageChangeResult<R>>;
	/**
	 * Receives the result once the dialog has closed: on success, or on a failure that needs
	 * the page read again. Other failures stay in the dialog.
	 */
	readonly onDidComplete: (result: R) => void;
	readonly wording: PageChangeWording<R>;
}

/**
 * Confirms one consequential change. Cancel has initial focus; the confirming button makes the
 * change and the dialog stays open, locked, until the server replies.
 */
export class PageConfirmation<R extends { readonly kind: string }> extends Disposable {
	private readonly dialog: PageDialog;
	private readonly cancel: ButtonControl;
	private readonly confirm: ButtonControl;
	private readonly feedback: PageFeedback;
	private readonly chips: PageChips | undefined;
	private working = false;

	constructor(
		private readonly options: PageConfirmationOptions<R>,
		private readonly onDidClose: () => void,
		@IPageFormatService private readonly format: IPageFormatService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super();
		this.dialog = this._register(
			new PageDialog(pane, {
				title: options.title,
				description: options.message,
				role: 'alertdialog'
			})
		);
		const $ = createElementFactory(pane.document);

		if (options.details !== undefined) {
			const panel = $('div');
			renderDetails(panel, options.details, 'panel');
			this.dialog.body.append(...panel.childNodes);
		}

		if (options.note !== undefined) {
			this.dialog.body.append(
				$(
					'p.prctr-page-dialog__note',
					{},
					this._register(
						createProctorIcon(pane.document, { id: 'status.info', size: 16 })
					).element,
					$('span', { textContent: options.note })
				)
			);
		}

		if (options.footnote !== undefined) { this.dialog.setFootnote(options.footnote); }
		const people = options.people;

		if (people !== undefined) {
			const chips = this._register(
				new PageChips(this.dialog.body, {
					label: people.label,
					removeLabel: (chip) => people.removeLabel(chip)
				})
			);
			chips.set(people.chips);
			this.chips = chips;
			this._register(chips.onDidChange(() => this.setWorking(false)));
		}

		this.feedback = this._register(new PageFeedback(this.dialog.body));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: this.options.cancelLabel ?? this.format.text('cancel')
			})
		);
		this.confirm = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: options.destructive ? 'danger' : 'brand',
				label: options.confirmLabel,
				icon: proctorIconFactory(options.confirmIcon)
			})
		);
		this.registerListeners();
		this.dialog.show(this.cancel.element);
	}

	private registerListeners(): void {
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.confirm.onDidRequest(() => void this.run()));
	}

	private close(): void {
		if (this.working) { return; }
		this.dispose();
	}

	private setWorking(working: boolean): void {
		this.working = working;
		this.cancel.setState({ label: this.options.cancelLabel ?? this.format.text('cancel'), disabled: working });
		const left = this.chips?.chips.length;
		const during = working ? this.options.working : undefined;

		if (this.options.working?.footnote !== undefined || this.options.footnote !== undefined) { this.dialog.setFootnote(during?.footnote ?? this.options.footnote); }

		this.confirm.setState({
			label:
				during !== undefined
					? during.label
					: left === undefined
						? this.options.confirmLabel
						: this.options.people!.confirmLabel(left),
			busy: working,
			disabled: left === 0,
			icon: proctorIconFactory(this.options.confirmIcon)
		});
	}

	private async run(): Promise<void> {
		if (this.working) { return; }
		this.feedback.set();
		this.setWorking(true);
		const result = await this.options.run(this.chips?.chips.map((chip) => chip.id) ?? []);
		if (this._store.isDisposed) { return; }
		this.setWorking(false);

		if (result !== 'busy' && closesDialog(result)) {
			this.dispose();
			this.options.onDidComplete(result);

			return;
		}

		const sentence = this.options.wording.describe(result);
		if (sentence !== undefined) { this.feedback.set(sentence, 'error'); }
		this.confirm.focus();
	}

	override dispose(): void {
		if (this._store.isDisposed) { return; }
		super.dispose();
		this.onDidClose();
	}
}

/** Success closes the dialog, and so does a failure after which the page must read again. */
function closesDialog(result: { readonly kind: string }): boolean {
	if (result.kind !== 'error') { return true; }

	return 'reason' in result && typeof result.reason === 'string'
		? changeFailureNeedsRead(result.reason)
		: false;
}
