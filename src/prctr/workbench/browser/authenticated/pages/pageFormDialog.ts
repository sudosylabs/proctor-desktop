/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { TextFieldControl } from '../../../../base/browser/ui/field/textField.js';
import {
	SelectControl,
	type SelectChoice
} from '../../../../base/browser/ui/select/selectControl.js';
import { addDisposableListener } from '../../../../base/browser/dom.js';
import { SegmentedControl } from '../../../../base/browser/ui/segmented/segmentedControl.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { ProctorIconId } from '../../../../platform/theme/common/proctorIcons.js';
import type { PageChanges } from './pageChanges.js';
import { changeFailureNeedsRead } from './pageConfirmation.js';
import { PageDialog } from './pageDialog.js';
import { PageFeedback } from './pageFeedback.js';
import { pageField, pageTextArea } from './pageForm.js';
import { IPageFormatService } from './pageFormat.js';
import { IPagePaneContext } from './pagePaneContext.js';

/** How a field sits: alone across the form, or `half`, beside the next half field. */
interface PageFormPlacement {
	readonly half?: boolean;
}

/** One field of a page form. */
export type PageFormField = PageFormPlacement &
	(
		| {
				readonly kind: 'text';
				readonly id: string;
				readonly label: string;
				readonly value?: string;
				readonly hint?: string;
				readonly required?: boolean;
				readonly inputMode?: HTMLInputElement['inputMode'];
				readonly placeholder?: string;
				/** An identifier, such as a username, in the monospace face. */
				readonly mono?: boolean;
		  }
		| {
				readonly kind: 'longText';
				readonly id: string;
				readonly label: string;
				readonly value?: string;
				readonly hint?: string;
				readonly required?: boolean;
				readonly placeholder?: string;
				readonly rows?: number;
		  }
		| {
				readonly kind: 'select';
				readonly id: string;
				readonly label: string;
				readonly choices: readonly SelectChoice<string>[];
				readonly value: string;
				readonly hint?: string;
				readonly icon?: ProctorIconId;
		  }
		/** A few short choices side by side, one chosen. */
		| {
				readonly kind: 'segmented';
				readonly id: string;
				readonly label: string;
				readonly choices: readonly SelectChoice<string>[];
				readonly value: string;
		  }
		/**
		 * A calendar day, read as local midnight, chosen from a menu: the chosen day (Today · …),
		 * any `presets`, No end date when it may be left open, and Choose a date…, which opens the
		 * calendar.
		 */
		| {
				readonly kind: 'date';
				readonly id: string;
				readonly label: string;
				readonly value?: number;
				readonly hint?: string;
				readonly required?: boolean;
				readonly presets?: readonly { readonly time: number; readonly label: string }[];
				readonly emptyLabel?: string;
		  }
		| {
				readonly kind: 'check';
				readonly id: string;
				readonly label: string;
				readonly value?: boolean;
				readonly hint?: string;
		  }
		/** Several choices at once, such as a role's permissions, grouped under headings. */
		| {
				readonly kind: 'checklist';
				readonly id: string;
				readonly label: string;
				readonly groups: readonly {
					readonly label: string;
					readonly choices: readonly SelectChoice<string>[];
				}[];
				readonly value: readonly string[];
				readonly hint?: string;
		  }
	);

export type PageFormValues = Readonly<
	Record<string, string | number | boolean | readonly string[] | undefined>
>;

export interface PageFormOptions<I extends { readonly kind: string }, R> {
	readonly title: string;
	readonly description?: string;
	readonly fields: readonly PageFormField[];
	readonly confirmLabel: string;
	readonly confirmIcon: ProctorIconId;
	readonly destructive?: boolean;
	/** 560 pixels wide unless the form is short. */
	readonly size?: 'small' | 'medium' | 'large';
	/** A line beside the buttons that follows the values, such as "3 permissions". */
	readonly footnote?: (values: PageFormValues) => string | undefined;
	/**
	 * Builds the change from the values, or names the field that needs fixing and why. Text
	 * values arrive trimmed; an empty optional field is undefined.
	 */
	submit(
		values: PageFormValues
	):
		| I
		| { readonly field: string; readonly error: string }
		| Promise<I | { readonly field: string; readonly error: string }>;
	/** What the change does, if the person must confirm it is them. */
	summary(values: PageFormValues): readonly string[];
	/** Called once the change succeeded, or failed in a way that needs a fresh read. */
	onDidComplete(result: R): void;
	/**
	 * Previews instead of changing: the dialog closes with the change it built, and the page
	 * shows its effect until the person applies or discards it.
	 */
	readonly preview?: (intent: I) => void;
}

interface FieldView {
	readonly spec: PageFormField;
	value(): string | number | boolean | readonly string[] | undefined;
	setError(error: string | undefined): void;
	focus(): void;
}

/**
 * A dialog that edits or creates one record from a few fields, then sends one change through
 * the page's change runner. A refused field shows its reason under it and the dialog stays open; a change that
 * needs a recent sign-in first asks the person to confirm it is them.
 */
export class PageFormDialog<
	I extends { readonly kind: string },
	R extends { readonly kind: string }
> extends Disposable {
	private readonly dialog: PageDialog;
	private readonly fields: FieldView[] = [];
	private readonly feedback: PageFeedback;
	private readonly cancel: ButtonControl;
	private readonly confirm: ButtonControl;
	private working = false;
	/** The row a half field joins when the field before it was half too. */
	private row: HTMLElement | undefined;

	constructor(
		private readonly options: PageFormOptions<I, R>,
		private readonly changes: PageChanges<I, R>,
		@IPageFormatService private readonly format: IPageFormatService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super();
		this._register(changes);
		this.dialog = this._register(
			new PageDialog(pane, {
				title: options.title,
				...(options.description === undefined ? {} : { description: options.description }),
				size: options.size ?? 'medium'
			})
		);
		for (const spec of options.fields) this.fields.push(this.createField(spec));
		this.feedback = this._register(new PageFeedback(this.dialog.body));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this.confirm = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: options.destructive === true ? 'danger' : 'brand',
				label: options.confirmLabel,
				icon: proctorIconFactory(options.confirmIcon)
			})
		);
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.confirm.onDidRequest(() => void this.submit()));
		if (options.footnote !== undefined) {
			const footnote = options.footnote;
			const update = (): void => this.dialog.setFootnote(footnote(this.values()));
			this._register(addDisposableListener(this.dialog.body, 'input', update));
			this._register(addDisposableListener(this.dialog.body, 'change', update));
			this._register(addDisposableListener(this.dialog.body, 'click', update));
			update();
		}
		const first = this.fields[0];
		this.dialog.show(this.confirm.element);
		first?.focus();
	}

	/** Where a field goes: the form, or beside the half field before it. */
	private hostFor(spec: PageFormField): HTMLElement {
		const $ = createElementFactory(this.dialog.body.ownerDocument);
		if (spec.half !== true) {
			this.row = undefined;
			return this.dialog.body;
		}
		if (this.row !== undefined && this.row.childElementCount === 1) {
			const row = this.row;
			this.row = undefined;
			return row;
		}
		this.row = $('div.prctr-page-form.prctr-page-form__row');
		this.dialog.body.append(this.row);
		return this.row;
	}

	private createField(spec: PageFormField): FieldView {
		const host = this.hostFor(spec);
		const $ = createElementFactory(host.ownerDocument);
		switch (spec.kind) {
			case 'text': {
				const control = this._register(
					new TextFieldControl(host, {
						label: spec.label,
						value: spec.value ?? '',
						required: spec.required === true,
						...(spec.hint === undefined ? {} : { description: spec.hint }),
						...(spec.inputMode === undefined ? {} : { inputMode: spec.inputMode })
					})
				);
				if (spec.placeholder !== undefined) control.input.placeholder = spec.placeholder;
				if (spec.mono === true) control.input.classList.add('prctr-page-form__mono');
				let error: string | undefined;
				return {
					spec,
					value: () => control.input.value.trim() || undefined,
					setError: (next) => {
						error = next;
						control.setState({
							value: control.input.value,
							required: spec.required === true,
							...(error === undefined ? {} : { error })
						});
					},
					focus: () => control.input.focus()
				};
			}
			case 'longText': {
				const field = pageField(host, spec.label, spec.hint);
				const area = pageTextArea(field, spec.rows ?? 3);
				area.value = spec.value ?? '';
				if (spec.placeholder !== undefined) area.placeholder = spec.placeholder;
				area.required = spec.required === true;
				return {
					spec,
					value: () => area.value.trim() || undefined,
					setError: (error) => this.setHint(field.hint, area, spec.hint, error),
					focus: () => area.focus()
				};
			}
			case 'select': {
				const field = pageField(host, spec.label, spec.hint);
				const select = this._register(
					new SelectControl<string>(field.element, {
						label: spec.label,
						choices: spec.choices,
						value: spec.value,
						caret: proctorIconFactory('action.expand', 14),
						...(spec.icon === undefined
							? {}
							: { icon: proctorIconFactory(spec.icon, 16) })
					})
				);
				field.element.append(field.hint);
				return {
					spec,
					value: () => select.select.value || undefined,
					setError: (error) => this.setHint(field.hint, select.select, spec.hint, error),
					focus: () => select.focus()
				};
			}
			case 'segmented': {
				const field = pageField(host, spec.label);
				const control = this._register(
					new SegmentedControl<string>(field.element, {
						label: spec.label,
						value: spec.value,
						options: spec.choices.map((choice) => ({
							value: choice.value,
							label: choice.label
						}))
					})
				);
				control.element.classList.add('prctr-page-form__segmented');
				return {
					spec,
					value: () => control.value,
					setError: () => undefined,
					focus: () => control.element.querySelector<HTMLElement>('button')?.focus()
				};
			}
			case 'date':
				return this.createDate(host, spec);
			case 'checklist': {
				const field = pageField(host, spec.label, spec.hint);
				const boxes: HTMLInputElement[] = [];
				const list = $('div.prctr-page-form__checklist', {
					attrs: { role: 'group', 'aria-labelledby': `${field.id}-label` }
				});
				field.element.querySelector('label')?.setAttribute('id', `${field.id}-label`);
				for (const group of spec.groups) {
					const items = group.choices.map((choice) => {
						const box = $('input.prctr-page-form__checkbox', {
							type: 'checkbox',
							value: choice.value
						});
						box.checked = spec.value.includes(choice.value);
						boxes.push(box);
						return $(
							'label.prctr-page-form__check',
							{},
							box,
							$('span', { textContent: choice.label })
						);
					});
					list.append(
						$(
							'fieldset.prctr-page-form__group',
							{},
							$('legend.prctr-page-form__group-title', { textContent: group.label }),
							...items
						)
					);
				}
				field.element.append(list, field.hint);
				return {
					spec,
					value: () => boxes.filter((box) => box.checked).map((box) => box.value),
					setError: (error) => this.setHint(field.hint, list, spec.hint, error),
					focus: () => boxes[0]?.focus()
				};
			}
			case 'check': {
				const input = $('input.prctr-page-form__checkbox', { type: 'checkbox' });
				input.checked = spec.value === true;
				const label = $(
					'label.prctr-page-form__check',
					{},
					input,
					$(
						'span.prctr-page-form__check-text',
						{},
						$('span', { textContent: spec.label }),
						...(spec.hint === undefined
							? []
							: [$('span.prctr-page-form__check-hint', { textContent: spec.hint })])
					)
				);
				const holder = $('div.prctr-page-form', {}, label);
				host.append(holder);
				return {
					spec,
					value: () => input.checked,
					setError: (error) => {
						input.setAttribute('aria-invalid', String(error !== undefined));
						if (error !== undefined) this.feedback.set(error, 'error');
					},
					focus: () => input.focus()
				};
			}
		}
	}

	/** A date as a menu, as the boards draw it; Choose a date… opens the calendar. */
	private createDate(
		host: HTMLElement,
		spec: Extract<PageFormField, { readonly kind: 'date' }>
	): FieldView {
		const $ = createElementFactory(host.ownerDocument);
		const field = pageField(host, spec.label, spec.hint);
		const NONE = 'none';
		const PICK = 'pick';
		const UNSET = '';
		let value = spec.value;
		const label = (time: number): string => {
			const preset = spec.presets?.find((candidate) => candidate.time === time);
			if (preset !== undefined) return preset.label;
			return new Date(time).toDateString() === new Date(this.format.now()).toDateString()
				? this.format.text('dateToday', { date: this.format.date(time) })
				: this.format.date(time);
		};
		const choices = (): SelectChoice<string>[] => {
			const list: SelectChoice<string>[] = [];
			const seen = new Set<string>();
			const add = (choice: string, text: string): void => {
				if (seen.has(choice)) return;
				seen.add(choice);
				list.push({ value: choice, label: text });
			};
			if (value === undefined && spec.required === true)
				add(UNSET, this.format.text('datePlaceholder'));
			if (value !== undefined) add(String(value), label(value));
			for (const preset of spec.presets ?? []) add(String(preset.time), preset.label);
			if (spec.required !== true) add(NONE, spec.emptyLabel ?? this.format.text('dateNone'));
			add(PICK, this.format.text('dateChoose'));
			return list;
		};
		const current = (): string =>
			value === undefined ? (spec.required === true ? UNSET : NONE) : String(value);
		const select = this._register(
			new SelectControl<string>(field.element, {
				label: spec.label,
				choices: choices(),
				value: current(),
				icon: proctorIconFactory('object.calendar', 16),
				caret: proctorIconFactory('action.expand', 14)
			})
		);
		// The calendar is the system's, opened from Choose a date…; it stays out of the tab order.
		const picker = $('input.prctr-page-form__date-picker', {
			type: 'date',
			tabIndex: -1,
			attrs: { 'aria-hidden': 'true' }
		});
		field.element.append(picker, field.hint);
		this._register(
			select.onDidChange((next) => {
				if (next === PICK) {
					select.setChoices(choices(), current());
					picker.value = value === undefined ? '' : toDateValue(value);
					try {
						picker.showPicker();
					} catch {
						// Without a calendar to open, the day is typed in the field instead.
						picker.dataset.open = 'true';
						picker.tabIndex = 0;
						picker.removeAttribute('aria-hidden');
						picker.setAttribute('aria-label', spec.label);
						picker.focus();
					}
					return;
				}
				value = next === NONE || next === UNSET ? undefined : Number(next);
				select.setChoices(choices(), current());
			})
		);
		this._register(
			addDisposableListener(picker, 'change', () => {
				const chosen = fromDateValue(picker.value);
				if (chosen === undefined) return;
				value = chosen;
				select.setChoices(choices(), current());
				select.focus();
			})
		);
		return {
			spec,
			value: () => value,
			setError: (error) => this.setHint(field.hint, select.select, spec.hint, error),
			focus: () => select.focus()
		};
	}

	private setHint(
		hint: HTMLElement,
		control: HTMLElement,
		text: string | undefined,
		error: string | undefined
	): void {
		hint.textContent = error ?? text ?? '';
		hint.hidden = hint.textContent === '';
		hint.dataset.error = String(error !== undefined);
		control.setAttribute('aria-invalid', String(error !== undefined));
	}

	private values(): PageFormValues {
		const values: Record<string, string | number | boolean | readonly string[] | undefined> =
			{};
		for (const field of this.fields) values[field.spec.id] = field.value();
		return values;
	}

	private async submit(): Promise<void> {
		if (this.working) return;
		for (const field of this.fields) field.setError(undefined);
		this.feedback.set();
		const values = this.values();
		const missing = this.fields.find(
			(field) =>
				'required' in field.spec &&
				field.spec.required === true &&
				values[field.spec.id] === undefined
		);
		if (missing !== undefined) {
			missing.setError(this.format.text('fieldRequired'));
			missing.focus();
			return;
		}
		this.setWorking(true);
		const intent = await this.options.submit(values);
		if (this._store.isDisposed) return;
		if ('field' in intent) {
			this.setWorking(false);
			const field = this.fields.find((candidate) => candidate.spec.id === intent.field);
			field?.setError(intent.error);
			field?.focus();
			return;
		}
		if (this.options.preview !== undefined) {
			const preview = this.options.preview;
			this.dispose();
			preview(intent);
			return;
		}
		const result = await this.changes.send(intent, this.options.summary(values));
		if (this._store.isDisposed) return;
		this.setWorking(false);
		if (result === 'busy') {
			this.feedback.set(this.changes.describe(result), 'error');
			this.confirm.focus();
			return;
		}
		const failure = failureOf(result);
		if (failure === undefined || changeFailureNeedsRead(failure.reason)) {
			this.dispose();
			this.options.onDidComplete(result);
			return;
		}
		if (failure.reason === 'cancelled') return;
		if (failure.reason === 'invalid' && failure.fields !== undefined) {
			const fields = failure.fields;
			const named = this.fields.find((field) =>
				fields.some((name) => sameField(name, field.spec.id))
			);
			if (named !== undefined) {
				named.setError(this.format.text('fieldRefused'));
				named.focus();
				return;
			}
		}
		this.feedback.set(this.changes.describe(result), 'error');
		this.confirm.focus();
	}

	private setWorking(working: boolean): void {
		this.working = working;
		this.dialog.setClosable(!working);
		this.cancel.setState({
			label: this.format.text('cancel'),
			disabled: working
		});
		this.confirm.setState({
			label: this.options.confirmLabel,
			icon: proctorIconFactory(this.options.confirmIcon),
			busy: working
		});
	}

	private close(): void {
		if (this.working) return;
		this.dispose();
	}
}

/** A reply's failure reason and the request fields it names, or nothing for a success. */
function failureOf(result: {
	readonly kind: string;
}): { readonly reason: string; readonly fields?: readonly string[] } | undefined {
	if (result.kind !== 'error' || !('reason' in result) || typeof result.reason !== 'string')
		return undefined;
	const fields =
		'fields' in result && Array.isArray(result.fields)
			? (result.fields as readonly string[])
			: undefined;
	return fields === undefined ? { reason: result.reason } : { reason: result.reason, fields };
}

/** Whether a field the server named, such as `display_name`, is the form field `id`. */
function sameField(serverName: string, id: string): boolean {
	return serverName.replaceAll('_', '').toLowerCase() === id.toLowerCase();
}

function toDateValue(time: number): string {
	const date = new Date(time);
	const pad = (value: number): string => String(value).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromDateValue(value: string): number | undefined {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value);
	if (match === null) return undefined;
	return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
}
