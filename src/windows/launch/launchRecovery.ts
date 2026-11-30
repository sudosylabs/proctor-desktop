/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../vs/base/browser/documentElements.js';
import type { LocalizationContext } from '../../vs/base/common/localization.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import { LaunchActions } from './launchActions.js';
import { LaunchHeader } from './launchHeader.js';
import { launchMessages } from './launchMessages.js';
import { LaunchStatus } from './launchStatus.js';

/**
 * What the LaunchWindow shows when it cannot start: the same window, header and footer, one
 * failure that says what to do, and a way to quit. It needs no services, so it still works when
 * the window's own composition is what failed.
 */
export class LaunchRecovery extends Disposable {
	readonly element: HTMLElement;

	constructor(document: Document, localization: LocalizationContext, quit: () => void) {
		super();
		const $ = createElementFactory(document);
		const content = $('main.prctr-launch-window__content', { role: 'alert' });
		this._register(new LaunchHeader(content, localization));
		const status = this._register(new LaunchStatus(content, localization));
		status.render(
			{
				tone: 'failed',
				head: { message: launchMessages.recoveryHead },
				body: { message: launchMessages.recoveryBody },
				canReopenBrowser: false
			},
			false
		);
		this.element = $(
			'div.prctr-launch-window',
			{ data: { state: 'recovery' } },
			$('header.prctr-launch-window__titlebar', { attrs: { 'aria-hidden': 'true' } }),
			$(
				'div.prctr-launch-window__scrollable',
				{},
				$('div.prctr-launch-window__page', {}, content)
			)
		);
		const actions = this._register(new LaunchActions(this.element, localization));
		actions.render(
			undefined,
			{ kind: 'quit', label: { message: launchMessages.quit }, enabled: true },
			false
		);
		this._register(actions.onDidRequest(() => quit()));
		this.actions = actions;
		this.titlebar = this.element.querySelector<HTMLElement>('.prctr-launch-window__titlebar')!;
	}

	/** Host for the window chrome, when it can still be created. */
	readonly titlebar: HTMLElement;
	private readonly actions: LaunchActions;

	focus(): void {
		this.actions.focusFirstAvailable();
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
