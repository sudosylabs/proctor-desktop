/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode extensions/markdown-language-features/preview-src/settings.ts at 0611f3a8.

import type { DiffScrollSyncData, MarkdownPreviewLineChanges } from '../../../../../vs/workbench/services/resourcePreview/browser/markdown/types/previewMessaging.js';

export interface PreviewSettings {
	readonly source: string;
	readonly line?: number;
	readonly fragment?: string;
	readonly selectedLine?: number;
	readonly lineChanges?: MarkdownPreviewLineChanges;
	readonly diffScrollSync?: DiffScrollSyncData;

	readonly scrollPreviewWithEditor?: boolean;
	readonly scrollEditorWithPreview: boolean;
	readonly disableSecurityWarnings: boolean;
	readonly doubleClickToSwitchToEditor: boolean;
	readonly webviewResourceRoot: string;
}

export function getRawData(key: string): string {
	const element = document.getElementById('vscode-markdown-preview-data');
	if (element) {
		const data = element.getAttribute(key);
		if (data) {
			return data;
		}
	}

	throw new Error(`Could not load data for ${key}`);
}

export function getData<T = {}>(key: string): T {
	return JSON.parse(getRawData(key));
}

export class SettingsManager {
	#settings: PreviewSettings = getData('data-settings');

	public get settings(): PreviewSettings {
		return this.#settings;
	}

	public updateSettings(newSettings: PreviewSettings) {
		this.#settings = newSettings;
	}
}
