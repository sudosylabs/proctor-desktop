/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { renderMarkdown } from '../../../base/browser/markdownRenderer.js';
import { MarkdownString } from '../../../base/common/htmlContent.js';
import type { IDisposable } from '../../../base/common/lifecycle.js';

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
