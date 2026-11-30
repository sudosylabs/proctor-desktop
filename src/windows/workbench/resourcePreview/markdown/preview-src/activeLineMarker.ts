/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode extensions/markdown-language-features/preview-src/activeLineMarker.ts at 0611f3a8.

import { getElementsForSourceLine } from './scroll-sync.js';

export class ActiveLineMarker {
	#current: HTMLElement | undefined;

	onDidChangeTextEditorSelection(line: number, documentVersion: number) {
		const { previous } = getElementsForSourceLine(line, documentVersion);
		this.#update(previous && (previous.codeElement || previous.element));
	}

	#update(before: HTMLElement | undefined) {
		this.#unmarkActiveElement(this.#current);
		this.#markActiveElement(before);
		this.#current = before;
	}

	#unmarkActiveElement(element: HTMLElement | undefined) {
		if (!element) {
			return;
		}
		element.classList.toggle('code-active-line', false);
	}

	#markActiveElement(element: HTMLElement | undefined) {
		if (!element) {
			return;
		}

		element.classList.toggle('code-active-line', true);
	}
}
