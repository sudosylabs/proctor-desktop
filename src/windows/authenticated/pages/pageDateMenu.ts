/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { SelectControl, type SelectChoice } from '../../workbench/controls/selectControl.js';
import { Emitter, type Event } from '../../../vs/base/common/event.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import { IPageFormatService } from './pageFormat.js';

export interface PageDateMenuOptions {
	readonly label: string;
	/** The day chosen, at local midnight. */
	readonly value?: number;
	/** A day must be chosen: there is no No end date. */
	readonly required?: boolean;
	/** Days offered by name, such as the end of a period. */
	readonly presets?: readonly PageDatePreset[];
	/** The name of the open choice; No end date by default. */
	readonly emptyLabel?: string;
}

export interface PageDatePreset {
	readonly time: number;
	readonly label: string;
}

const NONE = 'none';
const PICK = 'pick';
const UNSET = '';

/**
 * A calendar day chosen from a menu, as the boards draw dates: the chosen day (Today · …), any
 * named days, No end date when it may be left open, and Choose a date…, which opens the
 * system's calendar. The host is a page field, which keeps its label and hint.
 */
export class PageDateMenu extends Disposable {
	readonly select: SelectControl<string>;
	private readonly picker: HTMLInputElement;
	private readonly changeEmitter = this._register(new Emitter<number | undefined>());
	/** The person chose a different day, or the open choice. */
	readonly onDidChange: Event<number | undefined> = this.changeEmitter.event;
	private current: number | undefined;
	private presets: readonly PageDatePreset[];

	constructor(
		host: HTMLElement,
		private readonly options: PageDateMenuOptions,
		@IPageFormatService private readonly format: IPageFormatService
	) {
		super();
		this.current = options.value;
		this.presets = options.presets ?? [];
		this.select = this._register(
			new SelectControl<string>(host, {
				label: options.label,
				choices: this.choices(),
				value: this.selected(),
				icon: proctorIconFactory('object.calendar', 16),
				caret: proctorIconFactory('action.expand', 14)
			})
		);
		// The calendar is the system's, opened from Choose a date…; it stays out of the tab order.
		this.picker = createElementFactory(host.ownerDocument)(
			'input.prctr-page-form__date-picker',
			{
				type: 'date',
				tabIndex: -1,
				attrs: { 'aria-hidden': 'true' }
			}
		);
		host.append(this.picker);
		this._register(this.select.onDidChange((next) => this.choose(next)));
		this._register(
			addDisposableListener(this.picker, 'change', () => {
				const chosen = fromDateValue(this.picker.value);
				if (chosen === undefined) { return; }
				this.set(chosen);
				this.select.focus();
			})
		);
	}

	get value(): number | undefined {
		return this.current;
	}

	/** Chooses a day from code, as when another field settles what it should be. */
	setValue(value: number | undefined): void {
		this.current = value;
		this.select.setChoices(this.choices(), this.selected());
	}

	/** Changes the named days offered, keeping the chosen one. */
	setPresets(presets: readonly PageDatePreset[]): void {
		this.presets = presets;
		this.select.setChoices(this.choices(), this.selected());
	}

	focus(): void {
		this.select.focus();
	}

	private choose(next: string): void {
		if (next !== PICK) {
			this.set(next === NONE || next === UNSET ? undefined : Number(next));

			return;
		}

		this.select.setChoices(this.choices(), this.selected());
		this.picker.value = this.current === undefined ? '' : toDateValue(this.current);

		try {
			this.picker.showPicker();
		} catch {
			// Without a calendar to open, the day is typed in the field instead.
			this.picker.dataset.open = 'true';
			this.picker.tabIndex = 0;
			this.picker.removeAttribute('aria-hidden');
			this.picker.setAttribute('aria-label', this.options.label);
			this.picker.focus();
		}
	}

	private set(value: number | undefined): void {
		this.current = value;
		this.select.setChoices(this.choices(), this.selected());
		this.changeEmitter.fire(value);
	}

	private selected(): string {
		return this.current === undefined
			? this.options.required === true
				? UNSET
				: NONE
			: String(this.current);
	}

	private label(time: number): string {
		const preset = this.presets.find((candidate) => candidate.time === time);
		if (preset !== undefined) { return preset.label; }

		return new Date(time).toDateString() === new Date(this.format.now()).toDateString()
			? this.format.text('dateToday', { date: this.format.date(time) })
			: this.format.date(time);
	}

	private choices(): SelectChoice<string>[] {
		const list: SelectChoice<string>[] = [];
		const seen = new Set<string>();

		const add = (value: string, label: string): void => {
			if (seen.has(value)) { return; }
			seen.add(value);
			list.push({ value, label });
		};

		if (this.current === undefined && this.options.required === true) { add(UNSET, this.format.text('datePlaceholder')); }

		if (this.current !== undefined) { add(String(this.current), this.label(this.current)); }
		for (const preset of this.presets) { add(String(preset.time), preset.label); }

		if (this.options.required !== true) { add(NONE, this.options.emptyLabel ?? this.format.text('dateNone')); }

		add(PICK, this.format.text('dateChoose'));

		return list;
	}
}

/** A day as the calendar field reads it, yyyy-mm-dd. */
function toDateValue(time: number): string {
	const date = new Date(time);
	const pad = (value: number): string => String(value).padStart(2, '0');

	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local midnight of a yyyy-mm-dd day, or nothing for anything else. */
function fromDateValue(value: string): number | undefined {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
	if (match === null) { return undefined; }

	return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}
