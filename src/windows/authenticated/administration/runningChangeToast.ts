/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable, MutableDisposable, type IDisposable } from '../../../vs/base/common/lifecycle.js';
import { autorun } from '../../../vs/base/common/observable.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import type { ToastHandle } from '../../workbench/controls/toastHost.js';
import { IPagePaneContext } from '../pages/pagePaneContext.js';
import { IAdministrationFormatService } from './administrationFormat.js';
import { IRunningChangesService, type RunningChange } from './runningChanges.js';
import { AdminConfirmation } from './widgets/adminChanges.js';

/**
 * Shows the newest running change on every Administration page: how far it has come, with Stop,
 * which asks first. Once it ends, the toast says how it ended.
 */
export class RunningChangeToast extends Disposable {
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private shown: { readonly id: string; readonly handle: ToastHandle } | undefined;

	constructor(
		@IRunningChangesService private readonly changes: IRunningChangesService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		this._register(
			autorun((reader) => this.render(this.changes.running.read(reader)[0]))
		);
		this._register(this.changes.onDidFinish((change) => this.finish(change)));
		void this.changes.refresh();
	}

	private render(change: RunningChange | undefined): void {
		if (change === undefined) { return; }
		const words = this.changes.describe(change);
		const progress = change.count === 0 ? 0 : change.processed / change.count;

		if (this.shown?.id === change.id && this.shown.handle.isShown) {
			this.shown.handle.update({ body: words.runningBody, progress });

			return;
		}

		// Once dismissed, or replaced by another toast, it stays away until the change ends.
		if (this.shown?.id === change.id) { return; }
		this.shown = {
			id: change.id,
			handle: this.pane.notify({
				tone: 'progress',
				icon: 'status.busy',
				title: words.running,
				body: words.runningBody,
				progress,
				action: {
					label: this.format.text('changeStop'),
					icon: 'action.stop',
					keepsToast: true,
					run: () => this.confirmStop(change.id)
				}
			})
		};
	}

	private confirmStop(id: string): void {
		const change = this.changes.running.get().find((item) => item.id === id);
		if (change === undefined) { return; }
		const words = this.changes.describe(change);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: words.stopTitle,
				message: words.stopBody,
				confirmLabel: this.format.text('changeStop'),
				confirmIcon: 'action.stop',
				cancelLabel: this.format.text('changeKeepRunning'),
				destructive: true,
				working: { label: this.format.text('changeStopping') },
				run: async () => {
					const result = await this.changes.stop(id);

					// It finished while the person decided: the result toast says how.
					return result.kind === 'error' && result.reason === 'conflict'
						? { kind: 'success' }
						: result;
				},
				onDidComplete: () => undefined
			},
			() => this.pane.focusPage()
		);
	}

	private finish(change: RunningChange): void {
		if (this.shown?.id === change.id) { this.shown = undefined; }
		const words = this.changes.describe(change);

		if (change.state === 'canceled') {
			this.dialog.clear();
			this.pane.notify({
				tone: 'neutral',
				icon: 'status.skipped',
				title: words.stoppedTitle,
				body: words.stoppedBody
			});

			return;
		}

		if (change.state === 'failed') {
			this.pane.notify({
				tone: 'failure',
				icon: 'status.attention',
				title: this.format.text('changeBrokeTitle'),
				body: words.stoppedBody
			});

			return;
		}

		this.dialog.clear();
		this.pane.notify({
			tone: change.failed === 0 ? 'success' : 'neutral',
			icon: change.failed === 0 ? 'status.success' : 'status.attention',
			title: words.doneTitle,
			...(change.failed === 0
				? {}
				: {
					body: this.format.text('changeFailedBody', {
						failed: this.format.count(change.failed)
					})
				})
		});
	}
}
