/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	SelectControl,
	type SelectChoice
} from '../../../../base/browser/ui/select/selectControl.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import { PageDateMenu } from '../../../browser/authenticated/pages/pageDateMenu.js';
import { PageDialog } from '../../../browser/authenticated/pages/pageDialog.js';
import { IPageFormatService } from '../../../browser/authenticated/pages/pageFormat.js';
import { PageFeedback } from '../../../browser/authenticated/pages/pageFeedback.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { pageField } from '../../../browser/authenticated/pages/pageForm.js';
import { readClassChoices, type AdminClassChoice } from '../widgets/adminReads.js';

const NONE = '';

/**
 * Starts a progression: the class students are in now, the class they move on to and the day
 * they move. The server checks who moves first; the review page opens with what it found.
 */
export class NewProgressionDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly from: SelectControl<string>;
	private readonly to: SelectControl<string>;
	private readonly toHint: HTMLElement;
	private readonly when: PageDateMenu;
	private readonly feedback: PageFeedback;
	private readonly check: ButtonControl;
	private readonly cancel: ButtonControl;
	private readonly changes: AdminChanges;
	private classes: readonly AdminClassChoice[] = [];
	private working = false;

	constructor(
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPageFormatService pageFormat: IPageFormatService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.dialog = this._register(
			new PageDialog(pane, {
				title: format.text('newTitle'),
				description: format.text('newBody'),
				size: 'medium'
			})
		);
		const body = this.dialog.body;
		// As the board draws it: each class chosen from every unit, then the day they move.
		this.from = this.select(pageField(body, format.text('newFrom')), format.text('newFrom'));
		const toField = pageField(body, format.text('newTo'), format.text('newToHint'));
		this.to = this.select(toField, format.text('newTo'));
		toField.element.append(toField.hint);
		this.toHint = toField.hint;
		this._register(this.from.onDidChange(() => this.update()));
		this._register(this.to.onDidChange(() => this.destinationChanged()));
		const whenField = pageField(body, format.text('newWhen'));
		this.when = this._register(
			new PageDateMenu(
				whenField.element,
				{ label: format.text('newWhen'), value: today(format.now()), required: true },
				pageFormat
			)
		);
		this._register(this.when.onDidChange(() => this.update()));
		this.feedback = this._register(new PageFeedback(body));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this.check = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'brand',
				label: format.text('newCheck'),
				icon: proctorIconFactory('action.search'),
				disabled: true
			})
		);
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.check.onDidRequest(() => void this.submit()));
		this.dialog.show(this.from.select);
		void this.loadClasses();
	}

	private select(field: ReturnType<typeof pageField>, label: string): SelectControl<string> {
		return this._register(
			new SelectControl<string>(field.element, {
				label,
				choices: [{ value: NONE, label: this.format.text('inviteLoading') }],
				value: NONE,
				icon: proctorIconFactory('object.class', 16),
				caret: proctorIconFactory('action.expand', 14),
				disabled: true
			})
		);
	}

	private fill(
		select: SelectControl<string>,
		choices: readonly SelectChoice<string>[] | undefined,
		failure?: string
	): void {
		if (choices === undefined) {
			select.setChoices(
				[{ value: NONE, label: this.format.failure(failure ?? 'unavailable') }],
				NONE
			);
			select.setDisabled(true);
			return;
		}
		select.setChoices(
			[{ value: NONE, label: this.format.text('inviteChoose') }, ...choices],
			NONE
		);
		select.setDisabled(choices.length === 0);
	}

	private async loadClasses(): Promise<void> {
		const classes = await readClassChoices(this.serverData);
		if (this._store.isDisposed) return;
		if (classes.kind === 'failure') {
			this.fill(this.from, undefined, classes.reason);
			this.fill(this.to, undefined, classes.reason);
			return;
		}
		this.classes = classes.value;
		const choices = this.classes.map((klass) => ({
			value: klass.id,
			label:
				klass.period === undefined
					? klass.name
					: this.format.text('classChoice', { name: klass.name, period: klass.period })
		}));
		this.fill(this.from, choices);
		this.fill(this.to, choices);
		this.update();
	}

	/** The day they move is offered as the start of the new class's period. */
	private destinationChanged(): void {
		const destination = this.classes.find((klass) => klass.id === this.to.select.value);
		const start = destination?.periodStart;
		if (destination !== undefined && start !== undefined && destination.period !== undefined) {
			this.when.setPresets([
				{
					time: start,
					label: this.format.text('newWhenStart', {
						date: this.format.date(start),
						period: destination.period
					})
				}
			]);
			if (start > this.format.now()) this.when.setValue(start);
		}
		this.update();
	}

	private update(): boolean {
		const from = this.from.select.value;
		const to = this.to.select.value;
		const same = from !== NONE && from === to;
		const source = this.classes.find((klass) => klass.id === from);
		this.toHint.textContent = same
			? this.format.text('newSame')
			: source === undefined
				? this.format.text('newToHint')
				: this.format.text('newToHintNamed', { name: source.name });
		this.dialog.setFootnote(
			source?.students === undefined
				? undefined
				: this.format.counted('newStudentsIn', source.students, {
						count: this.format.count(source.students),
						name: source.name
					})
		);
		this.toHint.dataset.error = String(same);
		this.to.select.setAttribute('aria-invalid', String(same));
		const ready =
			!this.working && from !== NONE && to !== NONE && !same && this.when.value !== undefined;
		this.check.setState({
			label: this.format.text('newCheck'),
			icon: proctorIconFactory('action.search'),
			disabled: !ready,
			busy: this.working
		});
		return ready;
	}

	private async submit(): Promise<void> {
		if (!this.update()) return;
		const source = this.classes.find((klass) => klass.id === this.from.select.value);
		const destination = this.classes.find((klass) => klass.id === this.to.select.value);
		const effectiveAt = this.when.value;
		if (source === undefined || destination === undefined || effectiveAt === undefined) return;
		this.working = true;
		this.feedback.set();
		this.cancel.setState({
			label: this.format.text('cancel'),
			disabled: true
		});
		this.update();
		const result = await this.changes.send(
			{
				kind: 'checkProgression',
				sourceClassId: source.id,
				sourcePeriodId: source.periodId,
				destinationClassId: destination.id,
				destinationPeriodId: destination.periodId,
				effectiveAt
			},
			[
				this.format.text('progressionPair', {
					source: source.name,
					destination: destination.name
				})
			]
		);
		if (this._store.isDisposed) return;
		this.working = false;
		this.cancel.setState({
			label: this.format.text('cancel')
		});
		this.update();
		if (result !== 'busy' && result.kind === 'created') {
			this.pane.toast(this.format.text('newChecking'));
			this.dispose();
			this.navigation.selectAdministrationPage('progressionReview', result.id);
			return;
		}
		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') return;
		this.feedback.set(this.changes.describe(result), 'error');
	}

	private close(): void {
		if (this.working) return;
		this.dispose();
	}
}

/** The local midnight of the day `time` falls in. */
function today(time: number): number {
	const date = new Date(time);
	return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
