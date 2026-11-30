/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../vs/base/browser/documentElements.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import './media/unavailablePage.css';

/** The content shown for a product area whose capability this window was not given. */
export class UnavailablePage extends Disposable {
	readonly element: HTMLElement;
	private readonly heading: HTMLElement;

	constructor(host: HTMLElement, message: string) {
		super();
		const $ = createElementFactory(host.ownerDocument);
		this.heading = $('h1.prctr-unavailable-page__title', { tabIndex: -1 });
		this.element = $(
			'section.prctr-unavailable-page',
			{},
			this.heading,
			$('p.prctr-unavailable-page__message', { textContent: message })
		);
		this.element.hidden = true;
		host.append(this.element);
	}

	show(title: string | undefined): void {
		this.element.hidden = title === undefined;
		this.heading.textContent = title ?? '';
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
