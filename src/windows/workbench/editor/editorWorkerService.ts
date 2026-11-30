/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { EditorWorkerService } from '../../../vs/editor/browser/services/editorWorkerService.js';
import { WebWorkerService } from '../../../vs/platform/webWorker/browser/webWorkerServiceImpl.js';
import type { WebWorkerDescriptor } from '../../../vs/platform/webWorker/browser/webWorkerDescriptor.js';
import { ThreadedBackgroundTokenizerFactory } from '../../../vs/workbench/services/textMate/browser/backgroundTokenization/threadedBackgroundTokenizerFactory.js';

/** Upstream worker lifecycle with a closed mapping to the packaged editor entrypoint. */
export class PackagedEditorWorkerService extends WebWorkerService {
	private readonly workerUrl: string;
	private readonly textMateWorkerUrl: string;
	constructor(document: Document) {
		super();
		this.workerUrl = new URL('./editorWorker.js', document.location.href).href;
		this.textMateWorkerUrl = new URL('./textMateWorker.js', document.location.href).href;
	}

	override getWorkerUrl(descriptor: WebWorkerDescriptor): string {
		if (descriptor === EditorWorkerService.workerDescriptor) { return this.workerUrl; }

		if (descriptor === ThreadedBackgroundTokenizerFactory.workerDescriptor) { return this.textMateWorkerUrl; }

		throw new Error('Worker descriptor is not packaged for this window.');
	}
}
