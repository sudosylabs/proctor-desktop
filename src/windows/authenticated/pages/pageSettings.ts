/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { Disposable, DisposableStore } from '../../../vs/base/common/lifecycle.js';
import { IdGenerator } from '../../../vs/base/common/idGenerator.js';
import './media/pageSettings.css';

/** One setting a page edits in place: what it is, and the control that changes it. */
export interface PageSettingRow {
	readonly id: string;
	readonly title: string;
	readonly description?: string;
	/** Differs from what the server has: the row is marked until it is saved or discarded. */
	readonly changed?: boolean;
	/** Why the server refused this setting, shown in place of the description. */
	readonly error?: string;
	/** The value is a name or a number a person types exactly: drawn in the mono face. */
	readonly mono?: boolean;
	/**
	 * A short value takes a narrower field: `true` (160) for a number with its unit, `choice`
	 * (200) for one that may also be empty and say so, as a choice's width.
	 */
	readonly short?: boolean | 'choice';
	/** A field's width in pixels, when the value's form sets it, as a URL's or a number's. */
	readonly width?: PageSettingWidth;
	/** Long text: the control sits under the title and description, as wide as the row. */
	readonly stacked?: boolean;
	/** What changing it does, in a quiet line under the description. */
	readonly tags?: string;
	/** Replaces "Changed" beside the title, as "Replaced" for a secret. */
	readonly mark?: string;
	/** Builds the row's control in `host`; what it creates belongs to `store`. */
	control(host: HTMLElement, store: DisposableStore): void;
}

/** The widths a setting's field takes, as the boards draw them. */
export type PageSettingWidth = 140 | 180 | 216 | 240 | 260 | 300 | 320 | 340 | 380;

const settingIds = new IdGenerator('prctr-page-setting-');

/**
 * Settings a page edits in place, one per row: its title and description, its control on the
 * right, and while it differs from the server an accent edge and "Changed" beside the title.
 * The page keeps the draft and saves it; this only draws it.
 */
export class PageSettings extends Disposable {
	readonly element: HTMLElement;
	private readonly controls = this._register(new DisposableStore());

	constructor(
		host: HTMLElement,
		private readonly changedLabel: string
	) {
		super();
		this.element = createElementFactory(host.ownerDocument)('div.prctr-page-settings');
		host.append(this.element);
	}

	render(rows: readonly PageSettingRow[]): void {
		const $ = createElementFactory(this.element.ownerDocument);
		this.controls.clear();
		this.element.replaceChildren(
			...rows.map((row) => {
				const id = settingIds.nextId();
				const host = $('div.prctr-page-settings__control');
				const element = $(
					'div.prctr-page-settings__row',
					{
						data: {
							setting: row.id,
							changed: String(row.changed === true),
							mono: String(row.mono === true),
							short: row.short === 'choice' ? 'choice' : String(row.short === true),
							error: String(row.error !== undefined),
							stacked: String(row.stacked === true),
							...(row.width === undefined ? {} : { width: String(row.width) })
						}
					},
					$(
						'div.prctr-page-settings__text',
						{},
						$(
							'span.prctr-page-settings__title-line',
							{},
							$('span.prctr-page-settings__title', { id, textContent: row.title }),
							row.changed === true
								? $('span.prctr-page-settings__changed', {
									textContent: row.mark ?? this.changedLabel
								})
								: ''
						),
						row.error !== undefined
							? $('span.prctr-page-settings__description', {
								textContent: row.error,
								data: { tone: 'failure' }
							})
							: row.description === undefined
								? ''
								: $('span.prctr-page-settings__description', {
									textContent: row.description
								}),
						row.tags === undefined || row.tags === ''
							? ''
							: $('span.prctr-page-settings__tags', { textContent: row.tags })
					),
					host
				);
				row.control(host, this.controls);

				return element;
			})
		);
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}
