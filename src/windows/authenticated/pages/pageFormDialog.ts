/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../workbench/documentElements.js';
import { ButtonControl } from '../../workbench/controls/buttonControl.js';
import { TextFieldControl } from '../../workbench/controls/textField.js';
import { SelectControl, type SelectChoice } from '../../workbench/controls/selectControl.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { SegmentedControl } from '../../workbench/controls/segmentedControl.js';
import { onUnexpectedError } from '../../../vs/base/common/errors.js';
import { Disposable, type IDisposable } from '../../../vs/base/common/lifecycle.js';
import { createProctorIcon, proctorIconFactory } from '../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../shared/theme/proctorIcons.js';
import type { PageChanges } from './pageChanges.js';
import { changeFailureNeedsRead } from './pageConfirmation.js';
import { PageDatePicker } from './pageDatePicker.js';
import { PageRangePicker } from './pageRangePicker.js';
import { renderDetails, type PageDetail } from './pageDetails.js';
import { PageDialog } from './pageDialog.js';
import { PagePeoplePicker, type PagePerson } from './pagePeoplePicker.js';
import { PageListPicker, type PageListPickerOptions } from './pageListPicker.js';
import { PageFeedback } from './pageFeedback.js';
import { PageValuePicker, valueWords, type PageValueNamed } from './pageValuePicker.js';
import {
	parseValue,
	valueProblem,
	type ValueRange,
	type ValueScale
} from '../../../shared/values/valueScale.js';
import { pageField } from './pageForm.js';
import { TextAreaControl } from '../../workbench/controls/textAreaControl.js';
import { SecretFieldControl } from '../../workbench/controls/secretFieldControl.js';
import { IPageFormatService } from './pageFormat.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import { IPagePaneContext } from './pagePaneContext.js';

/** How a field sits: alone across the form, or `half`, beside the next half field. */
interface PageFormPlacement {
	readonly half?: boolean;
	/** Shown only while another field has this value; a hidden field sends nothing. */
	readonly visibleWhen?: { readonly field: string; readonly value: string };
}

/** One choice in a `choices` field: a title and the line under it. */
export interface PageFormChoice {
	readonly value: string;
	readonly label: string;
	readonly detail?: string;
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
			/** Shown for reference and not sent, as a current address beside a new one. */
			readonly readOnly?: boolean;
		}
		| {
			/** A secret, hidden with Show and Hide; never filled with a stored value. */
			readonly kind: 'secret';
			readonly id: string;
			readonly label: string;
			readonly hint?: string;
			readonly required?: boolean;
			/** Shown while empty, such as "Kept as it is". */
			readonly placeholder?: string;
			/** A key in PEM, over several lines. */
			readonly pem?: boolean;
			/** Said under the field from the start, as when a change needs it typed again. */
			readonly error?: string;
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
			/** Certificates and JSON: mono, unwrapped. */
			readonly mono?: boolean;
			/** The most characters the server keeps; a count shows from 80% of it. */
			readonly maximum?: number;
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
			/** A hint under the choices for the one chosen, such as when a change will apply. */
			readonly hints?: Readonly<Record<string, string>>;
		}
		/**
		 * A calendar day, read as local midnight, chosen from a calendar or typed: the chosen day
		 * in words, any `presets`, and No end date when it may be left open.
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
		/**
		 * A first and last day in one field, chosen on two months. The form's values carry the
		 * days under `startId` and `endId`, each at local midnight.
		 */
		| {
			readonly kind: 'dates';
			readonly id: string;
			readonly startId: string;
			readonly endId: string;
			readonly label: string;
			readonly start?: number;
			readonly end?: number;
			readonly hint?: string;
			readonly required?: boolean;
		}
		/** Facts the change keeps, on a tinted panel; nothing to edit. */
		| {
			readonly kind: 'details';
			readonly id: string;
			readonly rows: readonly PageDetail[];
		}
		/**
		 * How much, how long or how many, chosen from suggested values or typed with its unit; the
		 * value is the stored number. A typed value out of range is refused when the form is sent.
		 */
		| {
			readonly kind: 'value';
			readonly id: string;
			readonly label: string;
			readonly scale: ValueScale;
			readonly range: ValueRange;
			readonly value: number;
			readonly suggestions?: readonly number[];
			readonly named?: readonly PageValueNamed[];
			/** A count in its own words, as "40 turns". */
			readonly count?: (amount: string, value: number) => string;
			readonly hint?: string;
		}
		/**
		 * One choice from a list the server gives, found by typing; the value is the choice's id.
		 * `bind` gets the picker and a place under its hint, to show the list loading or failing.
		 */
		| {
			readonly kind: 'list';
			readonly id: string;
			readonly label: string;
			readonly picker: Omit<PageListPickerOptions, 'label' | 'describedBy' | 'width'>;
			readonly hint?: string;
			readonly required?: boolean;
			readonly bind?: (picker: PageListPicker, below: HTMLElement) => IDisposable | undefined;
		}
		/** People found by name and kept as chips; the value is their ids. */
		| {
			readonly kind: 'people';
			readonly id: string;
			readonly label: string;
			readonly placeholder: string;
			readonly noMatch: string;
			readonly search: (text: string) => Promise<readonly PagePerson[]>;
			readonly value?: readonly PagePerson[];
			readonly hint?: string;
			readonly required?: boolean;
		}
		| {
			readonly kind: 'check';
			readonly id: string;
			readonly label: string;
			readonly value?: boolean;
			readonly hint?: string;
		}
		/**
		 * One record chosen from a list the page finds, such as the exam to copy: a find box
		 * above, each choice with a line under it.
		 */
		| {
			readonly kind: 'choices';
			readonly id: string;
			readonly label: string;
			readonly findLabel: string;
			readonly hint?: string;
			readonly required?: boolean;
			/** Whatever matches the text, or everything for empty text; undefined if unread. */
			find(text: string): Promise<readonly PageFormChoice[] | undefined>;
			/** Said in the list when nothing matches, or the list couldn't be read. */
			readonly empty: string;
			readonly failed: string;
		}
		/** A sentence on a tint with an icon, such as what a copy brings with it. */
		| {
			readonly kind: 'note';
			readonly id: string;
			readonly text: string;
			readonly icon: ProctorIconId;
			/** A line of text with its icon, without the panel, as under a review's choices. */
			readonly plain?: boolean;
			/** The icon in the attention colour, as a warning. */
			readonly tone?: 'attention';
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
	/** The confirm button's label as the values change, such as "Enrol 2 students". */
	readonly confirmLabelFor?: (values: PageFormValues) => string;
	readonly confirmIcon: ProctorIconId;
	readonly destructive?: boolean;
	/**
	 * 560 pixels wide unless the form is short: `small` is 480 and `compact` 520; `wide` is
	 * 680, for a form with a table.
	 */
	readonly size?: 'small' | 'compact' | 'medium' | 'wide' | 'large';
	/** Whether the values are complete enough to send; the confirm button waits until they are. */
	readonly ready?: (values: PageFormValues) => boolean;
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
	/** What the field added to the form, hidden while its condition doesn't hold. */
	elements?: readonly Element[];
	value(): string | number | boolean | readonly string[] | undefined;
	/** Values the field adds under names of its own, as a range adds its start and end. */
	extra?(): Readonly<Record<string, number | undefined>>;
	/** Why the field can't be sent as it is, checked before the form's own checks. */
	problem?(): string | undefined;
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
		@IPagePaneContext pane: IPagePaneContext,
		@IInstantiationService private readonly instantiationService: IInstantiationService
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

		for (const spec of options.fields) {
			const before = new Set(this.dialog.body.children);
			const view = this.createField(spec);
			view.elements = [...this.dialog.body.children].filter((child) => !before.has(child));
			this.fields.push(view);
		}

		// A field that depends on another shows only while that one has its value.
		if (this.fields.some((field) => field.spec.visibleWhen !== undefined)) {
			const update = (): void => this.updateVisibility();
			this._register(addDisposableListener(this.dialog.body, 'input', update));
			this._register(addDisposableListener(this.dialog.body, 'change', update));
			this._register(addDisposableListener(this.dialog.body, 'click', update));
			update();
		}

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

		if (options.footnote !== undefined || options.confirmLabelFor !== undefined || options.ready !== undefined) {
			const { footnote } = options;

			const update = (): void => {
				const values = this.values();
				if (footnote !== undefined) { this.dialog.setFootnote(footnote(values)); }
				if (!this.working) { this.confirm.setState(this.confirmState(values, false)); }
			};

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
				if (spec.placeholder !== undefined) { control.input.placeholder = spec.placeholder; }
				if (spec.mono === true) { control.input.classList.add('prctr-page-form__mono'); }
				if (spec.readOnly === true) { control.input.readOnly = true; }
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

			case 'secret': {
				const field = pageField(host, spec.label, spec.hint);
				const control = this._register(
					new SecretFieldControl(field.element, {
						pem: spec.pem === true,
						showLabel: this.format.text('secretShow'),
						hideLabel: this.format.text('secretHide'),
						id: field.id,
						describedBy: field.hint.id,
						...(spec.placeholder === undefined ? {} : { placeholder: spec.placeholder }),
						required: spec.required === true
					})
				);
				field.element.append(field.hint);

				if (spec.error !== undefined) { this.setHint(field.hint, control.input, spec.hint, spec.error); }

				return {
					spec,
					value: () => (control.value.trim() === '' ? undefined : control.value.trim()),
					setError: (error) => this.setHint(field.hint, control.input, spec.hint, error),
					focus: () => control.focus()
				};
			}

			case 'longText': {
				const field = pageField(host, spec.label, spec.hint);
				const control = this._register(
					new TextAreaControl(field.element, {
						value: spec.value ?? '',
						rows: spec.rows ?? 3,
						id: field.id,
						describedBy: field.hint.id,
						...(spec.mono === undefined ? {} : { mono: spec.mono }),
						...(spec.maximum === undefined ? {} : { maximum: spec.maximum }),
						...(spec.placeholder === undefined ? {} : { placeholder: spec.placeholder }),
						required: spec.required === true,
						count: (length, maximum) =>
							this.format.text('textCount', { length: this.format.count(length), maximum: this.format.count(maximum) })
					})
				);
				field.element.append(field.hint);
				const area = control.input;

				return {
					spec,
					value: () => area.value.trim() || undefined,
					problem: () =>
						spec.maximum !== undefined && area.value.trim().length > spec.maximum
							? this.format.text('textTooLong', { name: spec.label, maximum: this.format.count(spec.maximum) })
							: undefined,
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
				const field = pageField(host, spec.label, spec.hints?.[spec.value]);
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

				if (spec.hints !== undefined) {
					const hints = spec.hints;
					field.element.append(field.hint);
					control.element.setAttribute('aria-describedby', field.hint.id);
					this._register(control.onDidChange((value) => this.setHint(field.hint, control.element, hints[value], undefined)));
				}

				return {
					spec,
					value: () => control.value,
					setError: () => undefined,
					focus: () => control.element.querySelector<HTMLElement>('button')?.focus()
				};
			}

			case 'date':
				return this.createDate(host, spec);

			case 'value':
				return this.createValue(host, spec);

			case 'dates':
				return this.createDates(host, spec);

			case 'details': {
				const panel = $('div.prctr-page-form');
				renderDetails(panel, spec.rows, 'panel');
				host.append(panel);

				return {
					spec,
					value: () => undefined,
					setError: () => undefined,
					focus: () => undefined
				};
			}

			case 'list': {
				const field = pageField(host, spec.label, spec.hint);
				const picker = this._register(
					this.instantiationService.createInstance(PageListPicker, field.element, {
						...spec.picker,
						label: spec.label,
						describedBy: field.hint.id,
						width: 'fill'
					})
				);
				const below = $('div.prctr-page-form__below');
				field.element.append(field.hint, below);
				// A choice is made in a popover outside the form; the form hears it as a change.
				this._register(
					picker.onDidChange(() =>
						picker.element.dispatchEvent(new Event('change', { bubbles: true }))
					)
				);
				const bound = spec.bind?.(picker, below);
				if (bound !== undefined) { this._register(bound); }

				return {
					spec,
					value: () => picker.value || undefined,
					setError: (error) => {
						picker.setInvalid(error !== undefined);
						this.setHint(field.hint, picker.element.querySelector('button') ?? picker.element, spec.hint, error);
					},
					focus: () => picker.focus()
				};
			}

			case 'people': {
				const field = pageField(host, spec.label, spec.hint);
				const picker = this._register(
					new PagePeoplePicker(field.element, {
						label: spec.label,
						placeholder: spec.placeholder,
						noMatch: spec.noMatch,
						removeLabel: (person) =>
							this.format.text('chipRemove', { name: person.name }),
						search: spec.search,
						describedBy: field.hint.id
					})
				);
				if (spec.value !== undefined) { picker.set(spec.value); }
				field.element.append(field.hint);

				return {
					spec,
					value: () =>
						picker.people.length === 0
							? undefined
							: picker.people.map((person) => person.id),
					setError: (error) => {
						picker.setInvalid(error !== undefined);
						this.setHint(field.hint, picker.element.querySelector('button') ?? picker.element, spec.hint, error);
					},
					focus: () => picker.focus()
				};
			}

			case 'checklist': {
				const field = pageField(host, spec.label, spec.hint);
				const boxes: HTMLInputElement[] = [];
				const list = $('div.prctr-page-form__checklist', {
					attrs: { role: 'group', 'aria-labelledby': `${field.id}-label` }
				});
				field.element.querySelector('label')?.setAttribute('id', `${field.id}-label`);
				spec.groups.forEach((group, index) => {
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
					// Each group under its own tinted heading, as the boards draw a table's head; its
					// choices fill two columns top to bottom, so related ones stay together.
					const titleId = `${field.id}-group-${index}`;
					list.append(
						$(
							'div.prctr-page-form__group',
							{ attrs: { role: 'group', 'aria-labelledby': titleId } },
							$('span.prctr-page-form__group-title', {
								id: titleId,
								textContent: group.label
							}),
							$('div.prctr-page-form__group-items', {}, ...items)
						)
					);
				});
				field.element.append(list, field.hint);

				return {
					spec,
					value: () => boxes.filter((box) => box.checked).map((box) => box.value),
					setError: (error) => this.setHint(field.hint, list, spec.hint, error),
					focus: () => boxes[0]?.focus()
				};
			}

			case 'choices':
				return this.createChoices(host, spec);

			case 'note': {
				const note = $(
					'div.prctr-page-form__note',
					{ attrs: { role: 'note' }, data: { plain: String(spec.plain === true), tone: spec.tone ?? '' } },
					this.store(createProctorIcon(host.ownerDocument, { id: spec.icon, size: 16 }))
						.element,
					$('span', { textContent: spec.text })
				);
				host.append($('div.prctr-page-form', {}, note));

				return {
					spec,
					value: () => undefined,
					setError: () => undefined,
					focus: () => undefined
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
						if (error !== undefined) { this.feedback.set(error, 'error'); }
					},
					focus: () => input.focus()
				};
			}
		}
	}

	/** A day in words that opens a calendar, or is typed in place. */
	private createDate(
		host: HTMLElement,
		spec: Extract<PageFormField, { readonly kind: 'date' }>
	): FieldView {
		const field = pageField(host, spec.label, spec.hint);
		const picker = this._register(
			this.instantiationService.createInstance(PageDatePicker, field.element, {
				label: spec.label,
				width: 'fill',
				...(spec.value === undefined ? {} : { value: spec.value }),
				...(spec.required === undefined ? {} : { required: spec.required }),
				...(spec.presets === undefined ? {} : { presets: spec.presets }),
				...(spec.emptyLabel === undefined ? {} : { emptyLabel: spec.emptyLabel })
			})
		);
		field.element.append(field.hint);
		picker.describeWith(field.hint.id);
		const setError = (error: string | undefined): void =>
			this.setHint(field.hint, picker.focusTarget, spec.hint, error);
		this._register(picker.onDidChangeProblem((problem) => setError(problem)));

		return {
			spec,
			value: () => picker.value,
			problem: () => picker.problem,
			setError,
			focus: () => picker.focus()
		};
	}

	/** The first and last day in one field, as the boards draw a period's dates. */
	private createDates(
		host: HTMLElement,
		spec: Extract<PageFormField, { readonly kind: 'dates' }>
	): FieldView {
		const field = pageField(host, spec.label, spec.hint);
		const picker = this._register(
			this.instantiationService.createInstance(PageRangePicker, field.element, {
				label: spec.label,
				width: 'fill',
				...(spec.start === undefined || spec.end === undefined
					? {}
					: { range: { start: spec.start, end: spec.end } })
			})
		);
		field.element.append(field.hint);
		picker.trigger.setAttribute('aria-describedby', field.hint.id);

		return {
			spec,
			value: () => (picker.value === undefined ? undefined : [String(picker.value.start), String(picker.value.end)]),
			extra: () => ({ [spec.startId]: picker.value?.start, [spec.endId]: picker.value?.end }),
			setError: (error) => this.setHint(field.hint, picker.trigger, spec.hint, error),
			focus: () => picker.focus()
		};
	}

	private store<T extends { dispose(): void }>(value: T): T {
		return this._register(value);
	}

	/**
	 * A find box over a list with one choice: the list follows the text, a little after typing
	 * stops, and a later answer replaces an earlier one.
	 */
	private createChoices(
		host: HTMLElement,
		spec: Extract<PageFormField, { readonly kind: 'choices' }>
	): FieldView {
		const $ = createElementFactory(host.ownerDocument);
		const field = pageField(host, spec.label, spec.hint);
		// The field's label names the find box; the list is a radio group under the same name.
		const input = $('input.prctr-page-form__choices-input', {
			id: field.id,
			type: 'search',
			attrs: { placeholder: spec.findLabel, 'aria-describedby': field.hint.id }
		});
		field.element.append(
			$(
				'span.prctr-page-form__choices-find',
				{},
				this.store(createProctorIcon(host.ownerDocument, { id: 'action.search', size: 14 }))
					.element,
				input
			)
		);
		const list = $('div.prctr-page-form__choices', {
			attrs: { role: 'radiogroup', 'aria-label': spec.label }
		});
		const message = $('p.prctr-page-form__choices-message', { attrs: { role: 'status' } });
		field.element.append(list, message, field.hint);
		let chosen: string | undefined;
		let sequence = 0;
		const window = host.ownerDocument.defaultView;
		let timer: number | undefined;

		const show = (choices: readonly PageFormChoice[] | undefined): void => {
			message.textContent =
				choices === undefined ? spec.failed : choices.length === 0 ? spec.empty : '';
			message.hidden = message.textContent === '';
			const name = `${field.id}-choice`;
			list.replaceChildren(
				...(choices ?? []).map((choice) => {
					const radio = $('input.prctr-page-form__radio', {
						type: 'radio',
						name,
						value: choice.value
					});
					radio.checked = choice.value === chosen;
					this.store(
						addDisposableListener(radio, 'change', () => {
							chosen = choice.value;
						})
					);

					return $(
						'label.prctr-page-form__choice',
						{},
						radio,
						$(
							'span.prctr-page-form__choice-text',
							{},
							$('span.prctr-page-form__choice-title', { textContent: choice.label }),
							...(choice.detail === undefined
								? []
								: [
									$('span.prctr-page-form__choice-detail', {
										textContent: choice.detail
									})
								])
						)
					);
				})
			);
			list.hidden = (choices ?? []).length === 0;
		};

		const load = (): void => {
			const current = ++sequence;
			void spec.find(input.value.trim()).then(
				(choices) => {
					if (current === sequence && !this._store.isDisposed) { show(choices); }
				},
				(error: unknown) => {
					onUnexpectedError(error);
					if (current === sequence && !this._store.isDisposed) { show(undefined); }
				}
			);
		};

		this.store(
			addDisposableListener(input, 'input', () => {
				if (window === null) { return load(); }
				if (timer !== undefined) { window.clearTimeout(timer); }
				timer = window.setTimeout(load, 250);
			})
		);
		this.store({
			dispose: () => {
				if (timer !== undefined) { window?.clearTimeout(timer); }
			}
		});
		load();

		return {
			spec,
			value: () => chosen,
			setError: (error) => this.setHint(field.hint, list, spec.hint, error),
			focus: () => input.focus()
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

	private visible(field: FieldView): boolean {
		const when = field.spec.visibleWhen;
		if (when === undefined) { return true; }

		return this.fields.find((other) => other.spec.id === when.field)?.value() === when.value;
	}

	private updateVisibility(): void {
		for (const field of this.fields) {
			for (const element of field.elements ?? []) { (element as HTMLElement).hidden = !this.visible(field); }
		}
	}

	private values(): PageFormValues {
		const values: Record<string, string | number | boolean | readonly string[] | undefined> =
			{};

		for (const field of this.fields) {
			const visible = this.visible(field);
			values[field.spec.id] = visible ? field.value() : undefined;
			for (const [key, value] of Object.entries(field.extra?.() ?? {})) { values[key] = visible ? value : undefined; }
		}

		return values;
	}

	private createValue(
		host: HTMLElement,
		spec: Extract<PageFormField, { readonly kind: 'value' }>
	): FieldView {
		const field = pageField(host, spec.label, spec.hint);
		const picker = this._register(
			this.instantiationService.createInstance(PageValuePicker, field.element, {
				label: spec.label,
				scale: spec.scale,
				range: spec.range,
				value: spec.value,
				...(spec.suggestions === undefined ? {} : { suggestions: spec.suggestions }),
				...(spec.named === undefined ? {} : { named: spec.named }),
				...(spec.count === undefined ? {} : { count: spec.count }),
				width: 'fill'
			})
		);
		field.element.append(field.hint);
		// The field's name already says what is counted, as "Turns can be at most 2,000."
		const words = (value: number): string => valueWords(this.format, spec.scale, value);

		const problem = (): string | undefined => {
			const typing = picker.typedValue;
			if (typing === undefined) { return undefined; }

			const value = parseValue(spec.scale, typing.text, typing.unit);
			if (value === undefined) { return this.format.text('valueNotNumber', { name: spec.label, example: '10' }); }

			switch (valueProblem(value, spec.range)) {
				case 'tooLarge':
					return this.format.text('valueTooLarge', { name: spec.label, maximum: words(spec.range.maximum) });
				case 'tooSmall':
					return this.format.text('valueTooSmall', { name: spec.label, minimum: words(spec.range.minimum) });
				default:
					return undefined;
			}
		};

		const input = (): HTMLElement =>
			picker.element.querySelector<HTMLElement>('input') ?? picker.element;

		return {
			spec,
			value: () => {
				const typing = picker.typedValue;

				return typing === undefined
					? picker.chosenValue
					: parseValue(spec.scale, typing.text, typing.unit) ?? picker.chosenValue;
			},
			problem,
			setError: (error) => {
				picker.setInvalid(error !== undefined);
				this.setHint(field.hint, input(), spec.hint, error);
			},
			focus: () => picker.focus()
		};
	}

	private async submit(): Promise<void> {
		if (this.working) { return; }
		for (const field of this.fields) { field.setError(undefined); }
		this.feedback.set();
		const values = this.values();
		// A field hidden by its condition is never required.
		const refused = this.fields.find((field) => this.visible(field) && field.problem?.() !== undefined);

		if (refused !== undefined) {
			refused.setError(refused.problem!());
			refused.focus();

			return;
		}

		const missing = this.fields.find(
			(field) =>
				this.visible(field) &&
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
		if (this._store.isDisposed) { return; }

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
		if (this._store.isDisposed) { return; }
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

		if (failure.reason === 'cancelled') { return; }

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
		this.confirm.setState(this.confirmState(this.values(), working));
	}

	private confirmState(values: PageFormValues, busy: boolean) {
		return {
			label: this.options.confirmLabelFor?.(values) ?? this.options.confirmLabel,
			icon: proctorIconFactory(this.options.confirmIcon),
			busy,
			disabled: !busy && this.options.ready?.(values) === false
		};
	}

	private close(): void {
		if (this.working) { return; }
		this.dispose();
	}
}

/** A reply's failure reason and the request fields it names, or nothing for a success. */
function failureOf(result: {
	readonly kind: string;
}): { readonly reason: string; readonly fields?: readonly string[] } | undefined {
	if (result.kind !== 'error' || !('reason' in result) || typeof result.reason !== 'string') { return undefined; }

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
