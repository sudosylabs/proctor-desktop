/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../vs/base/browser/documentElements.js';
import { ButtonControl } from '../../../vs/base/browser/ui/button/buttonControl.js';
import type { DisposableStore } from '../../../vs/base/common/lifecycle.js';
import {
	createProctorIcon,
	proctorIconFactory
} from '../../../vs/platform/theme/browser/proctorIcon.js';
import type { ProctorIconId } from '../../../vs/platform/theme/common/proctorIcons.js';
import { renderDetails, type PageDetail } from './pageDetails.js';
import './media/pageSideRecord.css';

/** One record as its panel beside a list shows it, as the boards draw a row opened. */
export interface PageSideRecord {
	/** A person's picture, or initials until it arrives. */
	readonly photo?: { readonly src?: string; readonly initials: string };
	/** An event's glyph on a tinted circle, used when there is no photo. */
	readonly glyph?: { readonly icon: ProctorIconId; readonly tone?: 'failure' | 'neutral' };
	readonly title: string;
	/** Under the title: the record line, or when it happened. */
	readonly subtitle?: string;
	/** A sentence on its own tint, such as why a sign-in failed. */
	readonly note?: { readonly text: string; readonly tone?: 'failure' | 'neutral' };
	readonly sections: readonly {
		readonly title: string;
		readonly rows: readonly PageDetail[];
	}[];
	readonly actions?: readonly {
		readonly label: string;
		readonly icon: ProctorIconId;
		run(): void;
	}[];
}

/** Draws a record into a side panel's body; its controls belong to `store`. */
export function renderSideRecord(
	host: HTMLElement,
	store: DisposableStore,
	record: PageSideRecord
): void {
	const document = host.ownerDocument;
	const $ = createElementFactory(document);
	const visual =
		record.photo !== undefined
			? $(
					'span.prctr-page-side-record__photo',
					{ attrs: { 'aria-hidden': 'true' } },
					record.photo.src === undefined
						? record.photo.initials
						: $('img', { alt: '', src: record.photo.src, draggable: false })
				)
			: record.glyph !== undefined
				? $(
						'span.prctr-page-side-record__glyph',
						{
							data: { tone: record.glyph.tone ?? 'neutral' },
							attrs: { 'aria-hidden': 'true' }
						},
						store.add(createProctorIcon(document, { id: record.glyph.icon, size: 18 }))
							.element
					)
				: undefined;
	const head = $(
		'div.prctr-page-side-record__head',
		{},
		...(visual === undefined ? [] : [visual]),
		$(
			'div.prctr-page-side-record__heading',
			{},
			$('h2.prctr-page-side-record__title', { textContent: record.title }),
			...(record.subtitle === undefined
				? []
				: [$('p.prctr-page-side-record__subtitle', { textContent: record.subtitle })])
		)
	);
	const root = $('div.prctr-page-side-record', {}, head);
	if (record.note !== undefined) {
		const note = $(
			'p.prctr-page-side-record__note',
			{ data: { tone: record.note.tone ?? 'neutral' } },
			store.add(
				createProctorIcon(document, {
					id: record.note.tone === 'failure' ? 'status.attention' : 'status.info',
					size: 16
				})
			).element,
			$('span', { textContent: record.note.text })
		);
		root.append(note);
	}
	for (const section of record.sections) {
		const rows = $('div');
		renderDetails(rows, section.rows, 'side');
		root.append(
			$(
				'section.prctr-page-side-record__section',
				{},
				$('h3.prctr-page-side-record__section-title', { textContent: section.title }),
				...rows.childNodes
			)
		);
	}
	if (record.actions !== undefined && record.actions.length > 0) {
		const actions = $('div.prctr-page-side-record__actions');
		for (const action of record.actions) {
			const button = store.add(
				new ButtonControl(actions, {
					variant: 'secondary',
					size: 'small',
					label: action.label,
					icon: proctorIconFactory(action.icon, 14)
				})
			);
			store.add(button.onDidRequest(() => action.run()));
		}
		root.append(actions);
	}
	host.replaceChildren(root);
}
