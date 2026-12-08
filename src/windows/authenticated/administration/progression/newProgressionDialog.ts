/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { PageDatePicker } from '../../pages/pageDatePicker.js';
import { PageDialog } from '../../pages/pageDialog.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { PageFeedback } from '../../pages/pageFeedback.js';
import type { PageFindEntry } from '../../pages/pageFindList.js';
import { loadPickerList, PageListPicker } from '../../pages/pageListPicker.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { pageField } from '../../pages/pageForm.js';
import { createElementFactory } from '../../../workbench/documentElements.js';
import { readClassChoices, type AdminClassChoice } from '../widgets/adminReads.js';

/**
 * Starts a progression: the class students are in now, the class they move on to and the day
 * they move. The server checks who moves first; the review page opens with what it found.
 */
export class NewProgressionDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly from: PageListPicker;
	private readonly to: PageListPicker;
	private readonly toHint: HTMLElement;
	private readonly when: PageDatePicker;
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
		@IInstantiationService private readonly instantiationService: IInstantiationService,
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
		const $ = createElementFactory(body.ownerDocument);
		// As the boards draw it: each class found by name or unit, grouped by period, then the day.
		const fromField = pageField(body, format.text('newFrom'));
		this.from = this.picker(fromField, format.text('newFrom'), 'from');
		const fromBelow = $('div.prctr-page-form__below');
		fromField.element.append(fromBelow);
		const toField = pageField(body, format.text('newTo'), format.text('newToHint'));
		this.to = this.picker(toField, format.text('newTo'), 'to');
		toField.element.append(toField.hint);
		this.toHint = toField.hint;
		this._register(this.from.onDidChange(() => this.update()));
		this._register(this.to.onDidChange(() => this.destinationChanged()));
		this._register(
			loadPickerList(
				this.from,
				fromBelow,
				{ loading: format.text('inviteLoading'), emptyText: format.text('listChoose'), retry: format.text('retry') },
				() => this.loadClasses(),
				() => {
					this.to.setUnavailable(undefined);
					this.update();

					if (!this.dialog.element.contains(this.dialog.element.ownerDocument.activeElement) ||
						this.dialog.element.ownerDocument.activeElement === this.dialog.element) {
						this.from.focus();
					}
				}
			)
		);
		const whenField = pageField(body, format.text('newWhen'));
		this.when = this._register(
			instantiationService.createInstance(
				PageDatePicker,
				whenField.element,
				{ label: format.text('newWhen'), required: true, width: 'fill' }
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
		this.dialog.show(this.from.element.querySelector('button') ?? this.dialog.element);
	}

	private picker(field: ReturnType<typeof pageField>, label: string, side: 'from' | 'to'): PageListPicker {
		return this._register(
			this.instantiationService.createInstance(PageListPicker, field.element, {
				label,
				placeholder: this.format.text('newFind'),
				emptyText: this.format.text('listChoose'),
				icon: 'object.students',
				width: 'fill',
				describedBy: field.hint.id,
				textFor: (id) => {
					const klass = this.classes.find((candidate) => candidate.id === id);

					return klass === undefined
						? id
						: klass.period === undefined
							? klass.name
							: this.format.text('classChoice', { name: klass.name, period: klass.period });
				},
				entries: (text, value) => this.entries(side, text, value)
			})
		);
	}

	/**
	 * The classes grouped by period, earliest first, found by class or unit. To leaves out the
	 * class students are in now and offers the periods after it first.
	 */
	private entries(side: 'from' | 'to', text: string, value: string | undefined): readonly PageFindEntry[] {
		if (this.classes.length === 0) {
			return [{ kind: 'note', text: this.format.text('newNoClasses') }];
		}

		const wanted = text.trim().toLocaleLowerCase();
		const source = side === 'to' ? this.classes.find((klass) => klass.id === this.from.value) : undefined;
		const found = this.classes.filter(
			(klass) =>
				klass.id !== source?.id &&
				(wanted === '' ||
					klass.name.toLocaleLowerCase().includes(wanted) ||
					klass.unit.toLocaleLowerCase().includes(wanted))
		);

		if (found.length === 0) {
			return [{ kind: 'note', text: this.format.text('newNoMatch', { text: text.trim() }) }];
		}

		const groups = new Map<string, { readonly name: string | undefined; readonly start: number; readonly classes: AdminClassChoice[] }>();

		for (const klass of found) {
			const group = groups.get(klass.periodId) ?? {
				name: klass.period,
				start: klass.periodStart ?? Number.MAX_SAFE_INTEGER,
				classes: []
			};
			group.classes.push(klass);
			groups.set(klass.periodId, group);
		}

		const after = source?.periodStart;
		const ordered = [...groups.values()].sort((a, b) => {
			if (after !== undefined) {
				const laterA = a.start > after;
				const laterB = b.start > after;
				if (laterA !== laterB) { return laterA ? -1 : 1; }
			}

			return a.start - b.start;
		});
		const entries: PageFindEntry[] = [];

		for (const group of ordered) {
			entries.push(group.name === undefined ? { kind: 'separator' } : { kind: 'heading', text: group.name });

			for (const klass of group.classes) {
				entries.push({
					kind: 'choice',
					id: klass.id,
					label: klass.name,
					detail: klass.unit,
					checked: klass.id === value
				});
			}
		}

		// A separator never opens the list.
		return entries[0]?.kind === 'separator' ? entries.slice(1) : entries;
	}

	private async loadClasses(): Promise<string | undefined> {
		this.to.setUnavailable(this.format.text('inviteLoading'), true);
		const classes = await readClassChoices(this.serverData);
		if (this._store.isDisposed) { return undefined; }

		if (classes.kind === 'failure') {
			this.to.setUnavailable(this.format.text('listChoose'));

			return this.format.text('newLoadFailed');
		}

		this.classes = classes.value;

		return undefined;
	}

	/** The day they move is offered as the start of the new class's period. */
	private destinationChanged(): void {
		const destination = this.classes.find((klass) => klass.id === this.to.value);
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
			if (start > this.format.now()) { this.when.setValue(start); }
		}

		this.update();
	}

	private update(): boolean {
		const from = this.from.value;
		const to = this.to.value;
		const same = from !== undefined && from === to;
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
		this.to.setInvalid(same);
		const ready =
			!this.working && from !== undefined && to !== undefined && !same && this.when.value !== undefined;
		this.check.setState({
			label: this.format.text('newCheck'),
			icon: proctorIconFactory('action.search'),
			disabled: !ready,
			busy: this.working
		});

		return ready;
	}

	private async submit(): Promise<void> {
		if (!this.update()) { return; }
		const source = this.classes.find((klass) => klass.id === this.from.value);
		const destination = this.classes.find((klass) => klass.id === this.to.value);
		const effectiveAt = this.when.value;
		if (source === undefined || destination === undefined || effectiveAt === undefined) { return; }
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
		if (this._store.isDisposed) { return; }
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

		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') { return; }
		this.feedback.set(this.changes.describe(result), 'error');
	}

	private close(): void {
		if (this.working) { return; }
		this.dispose();
	}
}
