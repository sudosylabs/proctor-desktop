/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode src/vs/base/test/browser/ui/selectBox/selectBox.test.ts at 0611f3a8.

import assert from '../assert.ts';
import { IContextViewProvider, IDelegate } from '../../../../src/vs/base/browser/ui/contextview/contextview.js';
import { ISelectOptionItem, unthemedSelectBoxStyles } from '../../../../src/vs/base/browser/ui/selectBox/selectBox.js';
import { SelectBoxList } from '../../../../src/vs/base/browser/ui/selectBox/selectBoxCustom.js';
import { Disposable, IDisposable, MutableDisposable, toDisposable } from '../../../../src/vs/base/common/lifecycle.js';
import { ensureNoDisposablesAreLeakedInTestSuite } from '../upstreamTestUtils.ts';

class TestContextViewProvider extends Disposable implements IContextViewProvider {

	readonly container = document.createElement('div');

	private readonly view = this._register(new MutableDisposable<IDisposable>());
	private delegate: IDelegate | undefined;

	constructor() {
		super();
		document.body.appendChild(this.container);
		this._register(toDisposable(() => this.container.remove()));
	}

	showContextView(delegate: IDelegate): void {
		this.view.clear();
		this.container.replaceChildren();
		this.delegate = delegate;
		this.view.value = delegate.render(this.container) ?? undefined;
		delegate.layout?.();
	}

	hideContextView(): void {
		this.view.clear();
		this.delegate?.onHide?.();
		this.delegate = undefined;
	}

	layout(): void {
		this.delegate?.layout?.();
	}
}

suite('SelectBoxList', () => {
	const disposables = ensureNoDisposablesAreLeakedInTestSuite();

	test('hides disabled options from the custom dropdown while retaining the closed value', () => {
		const options: ISelectOptionItem[] = [
			{ text: 'Pick an option', isDisabled: true },
			{ text: 'None', description: 'Do not show external sessions.' },
			{ text: 'All', description: 'Show all external sessions.' },
		];
		const contextViewProvider = disposables.add(new TestContextViewProvider());
		const selectBox = disposables.add(new SelectBoxList(
			options,
			0,
			contextViewProvider,
			unthemedSelectBoxStyles,
			{ hideDisabledOptions: true, showOptionDescriptionHovers: true }
		));
		const container = document.createElement('div');
		container.style.position = 'absolute';
		container.style.top = '100px';
		document.body.appendChild(container);
		disposables.add(toDisposable(() => container.remove()));
		selectBox.render(container);
		const closedText = container.querySelector('select')?.selectedOptions[0]?.text;
		container.querySelector('select')?.click();
		const openText = container.querySelector('select')?.selectedOptions[0]?.text;
		const optionTexts = Array.from(contextViewProvider.container.querySelectorAll('.option-text'), element => element.textContent);
		const detailsDisplay = contextViewProvider.container.querySelector<HTMLElement>('.select-box-details-pane')?.style.display;
		container.querySelector('select')?.click();

		assert.deepStrictEqual({
			closedText,
			openText,
			optionTexts,
			detailsDisplay,
			cancelledText: container.querySelector('select')?.selectedOptions[0]?.text,
		}, {
			closedText: 'Pick an option',
			openText: 'None',
			optionTexts: ['None', 'All'],
			detailsDisplay: 'none',
			cancelledText: 'Pick an option',
		});
	});
});

import { suite, test } from '../testAdapter.ts';
