/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../workbench/documentElements.js';
import { addDisposableListener } from '../../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { TextFieldControl } from '../../../workbench/controls/textField.js';
import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { PageDialog } from '../../pages/pageDialog.js';
import { renderDetails, type PageDetail } from '../../pages/pageDetails.js';
import { pageField } from '../../pages/pageForm.js';
import { PageFeedback } from '../../pages/pageFeedback.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IAdministrationFormatService } from '../administrationFormat.js';

const NAME_LIMIT = 60;

/** Names the current Users filters as a view, kept in the person's settings, listing them. */
export class SaveViewDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly input: HTMLInputElement;
	private readonly feedback: PageFeedback;
	private readonly save: ButtonControl;
	private working = false;

	private readonly saveLabel: string;

	/** With `rename`, names a view that exists: its name filled in, and no filters to show. */
	constructor(
		filters: readonly PageDetail[],
		private readonly onSave: (name: string) => Promise<boolean>,
		rename: string | undefined,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super();
		this.saveLabel = format.text(rename === undefined ? 'viewsSave' : 'viewsRenameSave');
		this.dialog = this._register(
			new PageDialog(pane, {
				title: format.text(rename === undefined ? 'viewsSaveTitle' : 'viewsRenameTitle'),
				...(rename === undefined ? { description: format.text('viewsSaveBody') } : {}),
				size: 'small'
			})
		);
		const field = this._register(
			new TextFieldControl(this.dialog.body, {
				label: format.text('viewsName'),
				value: rename ?? '',
				required: true
			})
		);
		this.input = field.input;
		this.input.maxLength = NAME_LIMIT;

		if (rename === undefined) {
			// What the view keeps, one filter a line on a tinted panel, as the board draws it.
			const kept = pageField(this.dialog.body, format.text('viewsFilters'));
			const details = createElementFactory(this.dialog.body.ownerDocument)('div');
			renderDetails(details, filters, 'panel');
			kept.element.append(...details.childNodes);
		}

		this.feedback = this._register(new PageFeedback(this.dialog.body));
		const cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this.save = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'brand',
				label: this.saveLabel,
				icon: proctorIconFactory(rename === undefined ? 'action.saveView' : 'action.edit'),
				disabled: rename === undefined
			})
		);
		this._register(cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.save.onDidRequest(() => void this.submit()));
		this._register(addDisposableListener(this.input, 'input', () => this.update()));
		this._register(
			addDisposableListener(this.input, 'keydown', (event) => {
				if (event.key !== 'Enter') { return; }
				event.preventDefault();
				void this.submit();
			})
		);
		this.dialog.show(this.input);

		if (rename !== undefined) { this.input.select(); }
	}

	private update(): void {
		this.save.setState({
			label: this.saveLabel,
			disabled: this.working || this.input.value.trim() === '',
			busy: this.working
		});
	}

	private async submit(): Promise<void> {
		const name = this.input.value.trim();
		if (name === '' || this.working) { return; }
		this.working = true;
		this.update();
		const saved = await this.onSave(name);
		if (this._store.isDisposed) { return; }
		this.working = false;

		if (saved) {
			this.dispose();

			return;
		}

		this.update();
		this.feedback.set(this.format.text('viewsNotSaved'), 'error');
	}

	private close(): void {
		if (!this.working) { this.dispose(); }
	}
}
