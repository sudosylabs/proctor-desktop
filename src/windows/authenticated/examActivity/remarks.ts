/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { renderMarkdown } from '../../../vs/base/browser/markdownRenderer.js';
import { MarkdownString } from '../../../vs/base/common/htmlContent.js';
import type { IDisposable } from '../../../vs/base/common/lifecycle.js';

/** Tags a teacher's remarks may use; scripts, images and anything fetched stay out. */
const REMARK_TAGS = [
	'p',
	'br',
	'strong',
	'em',
	'del',
	'ul',
	'ol',
	'li',
	'blockquote',
	'pre',
	'code',
	'h1',
	'h2',
	'h3',
	'h4',
	'hr',
	'table',
	'thead',
	'tbody',
	'tr',
	'th',
	'td'
];

/** A teacher's released remarks as sanitised prose. */
export function renderRemarks(markdown: string): IDisposable & { readonly element: HTMLElement } {
	return renderMarkdown(new MarkdownString(markdown), {
		sanitizerConfig: {
			allowedTags: { override: REMARK_TAGS },
			remoteImageIsAllowed: () => false
		}
	});
}
