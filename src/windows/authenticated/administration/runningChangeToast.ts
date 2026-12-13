/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable, MutableDisposable, type IDisposable } from '../../../vs/base/common/lifecycle.js';
import { autorun } from '../../../vs/base/common/observable.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { IAuthenticatedNavigationService } from '../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import type { ToastHandle } from '../../workbench/controls/toastHost.js';
import { IPagePaneContext } from '../pages/pagePaneContext.js';
import { IAdministrationFormatService } from './administrationFormat.js';
import { IRunningChangesService, type RunningChange } from './runningChanges.js';
import { AdminConfirmation } from './widgets/adminChanges.js';

/** How many running changes show a toast at once; the newest win. */
const SHOWN = 3;

/**
 * Shows each running change on every Administration page, one toast each, newest at the bottom:
 * how far it has come, with Stop, which asks first. Once a change ends, its toast says how.
 */
export class RunningChangeToast extends Disposable {
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	/** The changes given a toast; a dismissed one stays away until its change ends. */
	private readonly shown = new Map<string, ToastHandle>();

	constructor(
		@IRunningChangesService private readonly changes: IRunningChangesService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService private readonly navigation: IAuthenticatedNavigationService,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		this._register(autorun((reader) => this.render(this.changes.running.read(reader))));
		this._register(this.changes.onDidFinish((change) => this.finish(change)));
		void this.changes.refresh();
	}

	/** Running changes come newest first; the oldest is shown first so the newest sits lowest. */
	private render(running: readonly RunningChange[]): void {
		for (const change of running.slice(0, SHOWN).reverse()) { this.show(change); }
	}

	private show(change: RunningChange): void {
		const words = this.changes.describe(change);
		const progress = change.count === 0 ? 0 : change.processed / change.count;
		const handle = this.shown.get(change.id);

		if (handle !== undefined) {
			handle.update({ body: words.runningBody, progress });

			return;
		}

		this.shown.set(
			change.id,
			this.pane.notify({
				key: change.id,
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
		);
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

	/** The change's toast turns into how it ended, in its own place. */
	private finish(change: RunningChange): void {
		this.shown.delete(change.id);
		const words = this.changes.describe(change);
		if (change.state !== 'failed') { this.dialog.clear(); }

		if (change.state === 'canceled') {
			this.pane.notify({
				key: change.id,
				tone: 'neutral',
				icon: 'status.skipped',
				title: words.stoppedTitle,
				body: words.stoppedBody
			});

			return;
		}

		if (change.state === 'failed') {
			this.pane.notify({
				key: change.id,
				tone: 'failure',
				icon: 'status.attention',
				title: words.brokeTitle,
				body: words.stoppedBody,
				action: {
					label: this.format.text('changeOpenJobs'),
					icon: 'admin.jobs',
					run: () => this.navigation.selectAdministrationPage('jobs')
				}
			});

			return;
		}

		if (change.failed === 0) {
			this.pane.notify({
				key: change.id,
				tone: 'success',
				icon: 'status.success',
				title: words.doneTitle,
				...(words.doneBody === undefined ? {} : { body: words.doneBody })
			});

			return;
		}

		this.pane.notify({
			key: change.id,
			tone: 'attention',
			icon: 'status.attention',
			title: words.partTitle,
			body: words.partBody
		});
	}
}
