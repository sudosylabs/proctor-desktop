/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { isProfilePhotoDataUrl } from '../../shared/account/profilePhoto.js';
import './media/accountPhoto.css';

/** The signed-in person's picture: their initials until the photo arrives. Decorative. */
export class AccountPhoto {
	readonly element: HTMLElement;

	private readonly initials: string;

	constructor(document: Document, name: string, size: 28 | 36) {
		const $ = createElementFactory(document);
		this.initials = initialsOf(name);
		this.element = $('span.prctr-account-photo', {
			data: { size: String(size) },
			attrs: { 'aria-hidden': 'true' },
			textContent: this.initials
		});
	}

	setPhoto(dataUrl: string | undefined): void {
		if (dataUrl === undefined) {
			if (this.element.dataset.photo === 'true') {
				this.element.textContent = this.initials;
				delete this.element.dataset.photo;
			}

			return;
		}

		if (!isProfilePhotoDataUrl(dataUrl)) { return; }
		const $ = createElementFactory(this.element.ownerDocument);
		this.element.replaceChildren($('img', { alt: '', src: dataUrl, draggable: false }));
		this.element.dataset.photo = 'true';
	}
}

function initialsOf(name: string): string {
	return name
		.split(/\s+/u)
		.filter((part) => part.length > 0)
		.slice(0, 2)
		.map((part) => [...part][0] ?? '')
		.join('')
		.toUpperCase();
}
