/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../vs/base/browser/documentElements.js';
import type { LocalizationContext, MessageDescriptor } from '../../vs/base/common/localization.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import {
	createSemanticIcon,
	type SemanticIconControl,
	type SemanticIconState
} from '../../vs/platform/theme/browser/semanticIcon.js';
import { checklistMessages as messages } from './launchMessages.js';
import type { LaunchMotion } from './launchMotion.js';
import { formatLaunchText, type CheckStatus, type ReadinessStep } from './launchPresentation.js';
import './readinessChecklist.css';

/** Each status has its own glyph shape, so the checklist never relies on color alone. */
const statusIcons: Readonly<Record<CheckStatus, SemanticIconState>> = {
	done: { id: 'state.success' },
	failed: { id: 'state.error' },
	attention: { id: 'state.warning' },
	active: { id: 'state.loading', modifier: 'spin' },
	pending: { id: 'state.pending' },
	skipped: { id: 'state.skipped' }
};

const statusWords: Readonly<Record<CheckStatus, MessageDescriptor>> = {
	done: messages.statusDone,
	failed: messages.statusFailed,
	attention: messages.statusAttention,
	active: messages.statusActive,
	pending: messages.statusPending,
	skipped: messages.statusSkipped
};

interface ChecklistRow {
	readonly element: HTMLLIElement;
	readonly glyph: HTMLElement;
	readonly icon: SemanticIconControl;
	readonly label: HTMLElement;
	readonly status: HTMLElement;
	readonly detail: HTMLElement;
}

/** The four checks Proctor runs before sign-in, showing which one a state reached or stopped at. */
export class ReadinessChecklist extends Disposable {
	readonly element: HTMLElement;

	private readonly title: HTMLElement;
	private readonly rows: readonly ChecklistRow[];
	private statuses: readonly CheckStatus[] = [];

	constructor(
		host: HTMLElement,
		private readonly localization: LocalizationContext,
		private readonly motion: LaunchMotion
	) {
		super();
		const document = host.ownerDocument;
		const $ = createElementFactory(document);
		this.title = $('h2.prctr-launch-checks__title', { id: 'prctr-launch-checks-title' });
		const list = $('ol.prctr-launch-checks__list');
		this.rows = [0, 1, 2, 3].map(() => {
			const icon = this._register(
				createSemanticIcon(document, { id: 'state.pending', size: 16 })
			);
			const label = $('span.prctr-launch-checks__label');
			const status = $('span.prctr-launch-checks__status');
			const detail = $('span.prctr-launch-checks__detail', { dir: 'auto' });
			const glyph = $('span.prctr-launch-checks__glyph', {}, icon.element);
			const element = $('li.prctr-launch-checks__row', {}, glyph, label, status, detail);
			list.append(element);
			return { element, glyph, icon, label, status, detail };
		});
		this.element = $(
			'section.prctr-launch-checks',
			{ attrs: { 'aria-labelledby': this.title.id } },
			this.title,
			list
		);
		host.append(this.element);
	}

	/**
	 * Shows the four checks, or hides the checklist when there are none to show. With `animate`,
	 * each check whose result just arrived crossfades in, in reading order, and a check that just
	 * started shows its spinner only once it has run long enough to need one. Returns how many
	 * results arrived, so what follows them can wait its turn.
	 */
	render(title: MessageDescriptor, steps: readonly ReadinessStep[], animate: boolean): number {
		this.element.hidden = steps.length === 0;
		this.title.textContent = this.localization.format(title);
		const previous = this.statuses;
		let arrived = 0;
		steps.forEach((step, index) => {
			const row = this.rows[index]!;
			this.renderRow(row, step);
			if (previous[index] === step.status) return;
			// A spinner always waits before showing, even as its step arrives, so quick checks never flash one.
			if (step.status === 'active') this.motion.appear(row.glyph);
			else if (animate && isResult(step.status)) this.motion.mark(row.glyph, arrived++);
			else this.motion.stop(row.glyph);
		});
		this.statuses = steps.map((step) => step.status);
		return arrived;
	}

	private renderRow(row: ChecklistRow, step: ReadinessStep): void {
		row.element.dataset.status = step.status;
		row.icon.setState({ ...statusIcons[step.status], size: 16 });
		row.label.textContent = this.localization.format(step.label);
		// Screen readers hear the status as a word; sighted users see the glyph.
		row.status.textContent = this.localization.format(statusWords[step.status]);
		row.detail.textContent =
			step.detail === undefined ? '' : formatLaunchText(this.localization, step.detail);
		// The dash of a step that has not run is visual; the status word already says so.
		const isQuiet = step.status === 'pending' || step.status === 'skipped';
		row.detail.toggleAttribute('aria-hidden', isQuiet);
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}

function isResult(status: CheckStatus): boolean {
	return status === 'done' || status === 'failed' || status === 'attention';
}
