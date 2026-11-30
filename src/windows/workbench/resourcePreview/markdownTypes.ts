/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { URI } from '../../../vs/base/common/uri.js';

export interface MarkdownDocument {
	readonly uri: URI;
	readonly version: number;
	getText(): string;
}

export interface MarkdownEngineConfiguration {
	readonly breaks: boolean;
	readonly linkify: boolean;
	readonly typographer: boolean;
	readonly frontMatter: 'hide' | 'codeBlock' | 'table';
}

export interface MarkdownResourceProvider {
	resolve(source: URI, reference: string): string | undefined;
}

export const defaultMarkdownConfiguration: MarkdownEngineConfiguration = Object.freeze({
	breaks: false,
	linkify: true,
	typographer: false,
	frontMatter: 'table'
});
