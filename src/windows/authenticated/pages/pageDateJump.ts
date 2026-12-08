/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { dayOf, timeOf } from '../../../shared/values/calendarDays.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { openDayCalendar } from './pageDatePicker.js';
import { IPageFormatService } from './pageFormat.js';
import { IPagePaneContext } from './pagePaneContext.js';

/**
 * "Go to a date": a button that opens a calendar where the future can't be picked. A chosen
 * day names the button; Today goes back to the latest.
 */
export class PageDateJump extends Disposable {
	readonly button: ButtonControl;
	private readonly changeEmitter = this._register(new Emitter<number | undefined>());
	/** The first moment after the chosen day, so that day is included, or `undefined` for the latest. */
	readonly onDidChange: Event<number | undefined> = this.changeEmitter.event;
	private day: number | undefined;

	constructor(
		host: HTMLElement,
		private readonly label: string,
		@IPageFormatService private readonly format: IPageFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		this.button = this._register(
			new ButtonControl(host, {
				variant: 'secondary',
				size: 'small',
				label,
				icon: proctorIconFactory('action.goToDate', 14)
			})
		);
		this.button.element.setAttribute('aria-haspopup', 'dialog');
		this.button.element.setAttribute('aria-expanded', 'false');
		this._register(this.button.onDidRequest(() => this.open()));
	}

	/** The chosen day at local midnight, or `undefined` while the latest is shown. */
	get value(): number | undefined {
		return this.day;
	}

	/** Shows a day chosen elsewhere, or the latest, without reporting a change. */
	setValue(day: number | undefined): void {
		this.set(day === undefined ? undefined : timeOf(dayOf(day)), false);
	}

	private open(): void {
		openDayCalendar(this.instantiationService, this.pane.menu, this.button.element, {
			label: this.label,
			...(this.day === undefined ? {} : { value: this.day }),
			latest: this.format.now()
		}, (day) => this.choose(day));
	}

	/** Today is the latest, so picking it shows the newest rows. */
	private choose(day: number | undefined): void {
		this.pane.menu.hide();
		this.set(day !== undefined && this.format.isToday(day) ? undefined : day, true);
	}

	private set(day: number | undefined, fire: boolean): void {
		if (day === this.day) { return; }
		this.day = day;
		const label = day === undefined ? this.label : this.format.dayDate(day);
		this.button.setState({
			label,
			accessibleLabel: day === undefined ? this.label : `${this.label}, ${label}`,
			icon: proctorIconFactory('action.goToDate', 14)
		});
		if (!fire) { return; }

		const next = day === undefined ? undefined : new Date(day);
		this.changeEmitter.fire(
			next === undefined ? undefined : new Date(next.getFullYear(), next.getMonth(), next.getDate() + 1).getTime()
		);
	}
}
