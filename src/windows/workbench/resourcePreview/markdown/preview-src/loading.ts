/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode extensions/markdown-language-features/preview-src/loading.ts at 0611f3a8.

import { MessagePoster } from './messaging.js';

export class StyleLoadingMonitor {
	readonly #unloadedStyles: string[] = [];
	#finishedLoading: boolean = false;

	#poster?: MessagePoster;

	constructor() {
		const onStyleLoadError = (event: Event | string) => {
			if (!(event instanceof Event)) {
				return;
			}
			const source = (event.target as HTMLElement | null)?.dataset.source;
			if (source) {
				this.#unloadedStyles.push(source);
			}
		};

		window.addEventListener('DOMContentLoaded', () => {
			for (const link of document.getElementsByClassName(
				'code-user-style'
			) as HTMLCollectionOf<HTMLElement>) {
				if (link.dataset.source) {
					link.onerror = onStyleLoadError;
				}
			}
		});

		window.addEventListener('load', () => {
			if (!this.#unloadedStyles.length) {
				return;
			}
			this.#finishedLoading = true;
			this.#poster?.postMessage('previewStyleLoadError', {
				unloadedStyles: this.#unloadedStyles
			});
		});
	}

	public setPoster(poster: MessagePoster): void {
		this.#poster = poster;
		if (this.#finishedLoading) {
			poster.postMessage('previewStyleLoadError', { unloadedStyles: this.#unloadedStyles });
		}
	}
}
