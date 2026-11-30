/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode extensions/markdown-language-features/preview-src/csp.ts at 0611f3a8.

import { MessagePoster } from './messaging.js';
import { SettingsManager } from './settings.js';
import { getStrings } from './strings.js';

/**
 * Shows an alert when there is a content security policy violation.
 */
export class CspAlerter {
	#didShow = false;
	#didHaveCspWarning = false;

	#messaging?: MessagePoster;

	readonly #settingsManager: SettingsManager;

	constructor(settingsManager: SettingsManager) {
		this.#settingsManager = settingsManager;

		document.addEventListener('securitypolicyviolation', () => {
			this.#onCspWarning();
		});

		window.addEventListener('message', (event) => {
			if (event?.data?.name === 'vscode-did-block-svg') {
				this.#onCspWarning();
			}
		});
	}

	public setPoster(poster: MessagePoster) {
		this.#messaging = poster;
		if (this.#didHaveCspWarning) {
			this.#showCspWarning();
		}
	}

	#onCspWarning() {
		this.#didHaveCspWarning = true;
		this.#showCspWarning();
	}

	#showCspWarning() {
		const strings = getStrings();
		const settings = this.#settingsManager.settings;

		if (this.#didShow || settings.disableSecurityWarnings || !this.#messaging) {
			return;
		}
		this.#didShow = true;

		const notification = document.createElement('a');
		notification.innerText = strings.cspAlertMessageText;
		notification.setAttribute('id', 'code-csp-warning');
		notification.setAttribute('title', strings.cspAlertMessageTitle);

		notification.setAttribute('role', 'button');
		notification.setAttribute('aria-label', strings.cspAlertMessageLabel);
		notification.onclick = () => {
			this.#messaging!.postMessage('previewStyleLoadError', { unloadedStyles: [] });
		};
		document.body.appendChild(notification);
	}
}
