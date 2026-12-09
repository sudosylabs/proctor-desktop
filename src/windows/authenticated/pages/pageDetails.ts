/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import type { StatusBadgeTone } from '../../workbench/controls/statusBadge.js';
import './media/pageDetails.css';

export interface PageDetail {
	readonly label: string;
	readonly value: string;
	/** The value is missing, shown in the quiet colour. */
	readonly empty?: boolean;
	/** An identifier, such as a receipt, in mono. */
	readonly mono?: boolean;
	/** A badge after the value, such as Verified. */
	readonly note?: { readonly text: string; readonly tone: StatusBadgeTone };
	/** The value names a problem, such as Refused, or something to look at, such as a flag. */
	readonly tone?: 'failure' | 'attention';
	/** What the value was, shown quietly before it with an arrow, as a change under review. */
	readonly before?: string;
}

/**
 * Replaces `host`'s content with a list of labelled values, one per line. In a dialog, `panel`
 * sets the facts on a tinted panel with a narrower label column.
 */
export function renderDetails(
	host: HTMLElement,
	details: readonly PageDetail[],
	variant: 'page' | 'panel' | 'side' = 'page'
): void {
	const $ = createElementFactory(host.ownerDocument);
	host.replaceChildren(
		$(
			'dl.prctr-page-details',
			{ data: { variant } },
			...details.map((detail) =>
				$(
					'div.prctr-page-details__row',
					{},
					$('dt.prctr-page-details__label', { textContent: detail.label }),
					$(
						'dd.prctr-page-details__value',
						{
							data: {
								empty: String(detail.empty === true),
								mono: String(detail.mono === true),
								tone: detail.tone ?? ''
							}
						},
						...(detail.before === undefined
							? []
							: [
								$('span.prctr-page-details__before', { textContent: detail.before }),
								$('span.prctr-page-details__arrow', { textContent: '→', attrs: { 'aria-hidden': 'true' } })
							]),
						detail.value,
						// A note is a word after the value, such as Verified, as the boards draw it.
						...(detail.note === undefined
							? []
							: [
								$('span.prctr-page-details__note', {
									textContent: detail.note.text,
									data: { tone: detail.note.tone }
								})
							])
					)
				)
			)
		)
	);
}
