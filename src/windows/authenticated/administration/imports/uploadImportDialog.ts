/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../workbench/documentElements.js';
import { addDisposableListener } from '../../../../vs/base/browser/dom.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { SelectControl, type SelectChoice } from '../../../workbench/controls/selectControl.js';
import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import type { importModes } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { createProctorIcon, proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { PageDialog } from '../../pages/pageDialog.js';
import { PageFeedback } from '../../pages/pageFeedback.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { IMPORT_MODE_TEXT } from './importText.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { pageField } from '../../pages/pageForm.js';
import {
	readClassChoices,
	type AdminClassChoice,
	readOnce,
	readPages,
	readUnitTree,
	unitLabel
} from '../widgets/adminReads.js';
import './media/uploadImportDialog.css';

type Mode = (typeof importModes)[number];
const NONE = '';
const MAXIMUM_BYTES = 10 * 1024 * 1024;

/**
 * Uploads a CSV file for one kind of onboarding. The server checks every row first; the
 * import's own page opens with the result and imports only when the person chooses to.
 */
export class UploadImportDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly mode: SelectControl<Mode>;
	private readonly unit: SelectControl<string>;
	private readonly unitField: HTMLElement;
	private readonly pair: HTMLElement;
	private classes: readonly AdminClassChoice[] | undefined;
	private classFailure: string | undefined;
	private readonly klass: SelectControl<string>;
	private readonly classField: HTMLElement;
	private readonly role: SelectControl<string>;
	private readonly roleField: HTMLElement;
	private readonly fileInput: HTMLInputElement;
	private readonly fileCard: HTMLElement;
	private readonly fileName: HTMLElement;
	private readonly fileMeta: HTMLElement;
	private readonly fileHint: HTMLElement;
	private readonly choose: ButtonControl;
	/** The chosen file's rows, counted when it is chosen, so the card can say how many. */
	private rows: number | undefined;
	private readonly upload: ButtonControl;
	private readonly cancel: ButtonControl;
	private readonly feedback: PageFeedback;
	private readonly changes: AdminChanges;
	private institutionId: string | undefined;
	private working = false;

	constructor(
		@IInstantiationService instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.dialog = this._register(
			new PageDialog(pane, {
				title: format.text('importsUpload'),
				description: format.text('importsUploadDescription'),
				size: 'medium'
			})
		);
		const $ = createElementFactory(this.dialog.body.ownerDocument);
		const form = $('div.prctr-admin-import-form');
		this.dialog.body.append(form);

		const modeField = pageField(form, format.text('importsMode'));
		// What the file adds, from a menu: four kinds do not fit side by side.
		this.mode = this._register(
			new SelectControl<Mode>(modeField.element, {
				label: format.text('importsMode'),
				value: 'student_class',
				choices: (
					[
						'student_class',
						'teacher_academic_unit',
						'institution',
						'academic_administration'
					] as const
				).map((mode) => ({ value: mode, label: format.text(IMPORT_MODE_TEXT[mode]) })),
				caret: proctorIconFactory('action.expand', 14)
			})
		);
		this._register(this.mode.onDidChange(() => this.update()));

		// Students join a class of a unit, the two side by side; teachers join a unit.
		this.pair = $('div.prctr-admin-import-form__pair');
		form.append(this.pair);
		const unitField = pageField(this.pair, format.text('inviteUnit'));
		this.unitField = unitField.element;
		this.unit = this._register(this.picker(unitField.element, format.text('inviteUnit')));
		this._register(this.unit.onDidChange(() => {
			this.fillClasses();
			this.update();
		}));
		const classField = pageField(this.pair, format.text('inviteClass'));
		this.classField = classField.element;
		this.klass = this._register(
			this.picker(classField.element, format.text('inviteClass'), true)
		);
		this._register(this.klass.onDidChange(() => this.update()));
		const roleField = pageField(form, format.text('inviteRoleLabel'));
		this.roleField = roleField.element;
		this.role = this._register(this.picker(roleField.element, format.text('inviteRoleLabel')));
		this._register(this.role.onDidChange(() => this.update()));

		const fileField = pageField(
			form,
			format.text('importsFile'),
			format.text('importsFileHint')
		);
		this.fileInput = $('input.prctr-admin-import-form__file', {
			id: fileField.id,
			type: 'file',
			attrs: { accept: '.csv,text/csv', 'aria-describedby': fileField.hint.id }
		});
		// The file as a card, as the board draws it: its icon, its name and what it holds, and
		// the button that chooses it or another.
		this.fileName = $('span.prctr-admin-import-form__file-name', {
			textContent: format.text('importsNoFile')
		});
		this.fileMeta = $('span.prctr-admin-import-form__file-meta', {
			textContent: format.text('importsFileEmpty')
		});
		const icon = this._register(
			createProctorIcon(this.dialog.body.ownerDocument, { id: 'object.csv', size: 22 })
		);
		this.fileCard = $(
			'div.prctr-admin-import-form__file-card',
			{},
			$(
				'span.prctr-admin-import-form__file-icon',
				{ attrs: { 'aria-hidden': 'true' } },
				icon.element
			),
			$('span.prctr-admin-import-form__file-text', {}, this.fileName, this.fileMeta)
		);
		this.choose = this._register(
			new ButtonControl(this.fileCard, {
				variant: 'secondary',
				size: 'small',
				label: format.text('importsChooseFile'),
				icon: proctorIconFactory('action.upload', 14)
			})
		);
		// The visible button is what people reach; it carries the file name and the hint.
		this.fileName.id = `${fileField.id}-name`;
		this.choose.element.setAttribute(
			'aria-describedby',
			`${this.fileName.id} ${fileField.hint.id}`
		);
		this.chooseButton = this.choose.element;
		fileField.element.append(this.fileInput, this.fileCard, fileField.hint);
		this.fileHint = fileField.hint;
		this._register(this.choose.onDidRequest(() => this.fileInput.click()));
		this._register(addDisposableListener(this.fileInput, 'change', () => void this.chosen()));
		this.registerDrop();

		this.feedback = this._register(new PageFeedback(form));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this.upload = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'brand',
				label: format.text('importsUploadButton'),
				icon: proctorIconFactory('action.upload'),
				disabled: true
			})
		);
		this._register(this.upload.onDidRequest(() => void this.send()));
		this.update();
		this.dialog.show(this.mode.select);
		void this.loadChoices();
	}

	/** A file was chosen: the card names it, counts its rows and gives its size. */
	private async chosen(): Promise<void> {
		const file = this.fileInput.files?.[0];
		this.rows = undefined;
		// A file too large to send says so at once, rather than when Upload is pressed.
		this.setFileError(
			file !== undefined && file.size > MAXIMUM_BYTES
				? this.format.text('importsFileTooLarge')
				: undefined,
			false
		);
		this.renderFile();
		this.update();
		if (file === undefined || file.size > MAXIMUM_BYTES) { return; }
		const text = await file.text();
		if (this._store.isDisposed || this.fileInput.files?.[0] !== file) { return; }
		// The header row names the columns; every other line with something on it is a row.
		this.rows = Math.max(
			0,
			text.split(/\r\n|\n|\r/u).filter((line) => line.trim() !== '').length - 1
		);
		this.renderFile();
	}

	private renderFile(): void {
		const file = this.fileInput.files?.[0];
		this.fileCard.dataset.chosen = String(file !== undefined);
		this.fileName.textContent = file?.name ?? this.format.text('importsNoFile');
		this.fileMeta.textContent =
			file === undefined
				? this.format.text('importsFileEmpty')
				: this.rows === undefined
					? this.size(file.size)
					: this.format.text('importsFileMeta', {
						rows: this.format.counted('importsFileRows', this.rows, {
							count: this.format.count(this.rows)
						}),
						size: this.size(file.size)
					});
		this.choose.setState({
			label: this.format.text(
				file === undefined ? 'importsChooseFile' : 'importsReplaceFile'
			),
			icon: proctorIconFactory(file === undefined ? 'action.upload' : 'action.retry', 14)
		});
	}

	/** A file dropped on the card is chosen as if through the button. */
	private registerDrop(): void {
		const carriesFile = (event: DragEvent): boolean =>
			[...(event.dataTransfer?.types ?? [])].includes('Files');

		const leave = (): void => {
			delete this.fileCard.dataset.drop;
			this.renderFile();
		};

		this._register(addDisposableListener(this.fileCard, 'dragover', (event: DragEvent) => {
			if (this.working || !carriesFile(event)) { return; }
			event.preventDefault();
			if (event.dataTransfer !== null) { event.dataTransfer.dropEffect = 'copy'; }
			if (this.fileCard.dataset.drop === 'true') { return; }
			this.fileCard.dataset.drop = 'true';
			this.fileName.textContent = this.format.text('importsDropFile');
			this.fileMeta.textContent = this.format.text('importsFileEmpty');
		}));
		this._register(addDisposableListener(this.fileCard, 'dragleave', (event: DragEvent) => {
			if (event.relatedTarget instanceof Node && this.fileCard.contains(event.relatedTarget)) { return; }
			leave();
		}));
		this._register(addDisposableListener(this.fileCard, 'drop', (event: DragEvent) => {
			const files = event.dataTransfer?.files;
			if (this.working || files === undefined || files.length === 0) { return; }
			event.preventDefault();
			delete this.fileCard.dataset.drop;
			const chosen = new DataTransfer();
			chosen.items.add(files[0]!);
			this.fileInput.files = chosen.files;
			void this.chosen();
		}));
	}

	/** The classes of the chosen unit, or every class until a unit is chosen. */
	private fillClasses(): void {
		const unit = this.unit.select.value;
		this.fill(
			this.klass,
			this.classes
				?.filter((klass) => unit === NONE || klass.unitId === unit)
				.map((klass) => ({
					value: klass.id,
					label:
						klass.period === undefined
							? klass.name
							: this.format.text('classChoice', {
								name: klass.name,
								period: klass.period
							})
				})),
			this.classFailure
		);
	}

	/** A file's size as people read it: kilobytes under a megabyte, then megabytes. */
	private size(bytes: number): string {
		return bytes < 1024 * 1024
			? this.format.text('importsFileKilobytes', {
				size: this.format.count(Math.max(1, Math.round(bytes / 1024)))
			})
			: this.format.text('importsFileMegabytes', {
				size: this.format.count(Math.round((bytes / (1024 * 1024)) * 10) / 10)
			});
	}

	private picker(host: HTMLElement, label: string, classIcon = false): SelectControl<string> {
		return new SelectControl<string>(host, {
			label,
			...(classIcon ? { icon: proctorIconFactory('object.class', 16) } : {}),
			choices: [{ value: NONE, label: this.format.text('inviteLoading') }],
			value: NONE,
			caret: proctorIconFactory('action.expand', 14),
			disabled: true
		});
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

	private async loadChoices(): Promise<void> {
		const [units, classes, roles, institution] = await Promise.all([
			readUnitTree(this.serverData),
			readClassChoices(this.serverData),
			readPages(this.serverData, 'roles', {}),
			readOnce(this.serverData, { kind: 'institution' })
		]);
		if (this._store.isDisposed) { return; }
		if (institution.kind === 'data') { this.institutionId = institution.value.id; }
		this.fill(
			this.unit,
			units.kind === 'data'
				? units.value.map((unit) => ({ value: unit.id, label: unitLabel(unit) }))
				: undefined,
			units.kind === 'failure' ? units.reason : undefined
		);
		this.fill(
			this.role,
			roles.kind === 'data'
				? roles.value.items
					.filter((r) => r.archivedAt === undefined)
					.map((r) => ({ value: r.id, label: r.displayName }))
				: undefined,
			roles.kind === 'failure' ? roles.reason : undefined
		);
		this.classes = classes.kind === 'data' ? classes.value : undefined;
		this.classFailure = classes.kind === 'failure' ? classes.reason : undefined;
		this.fillClasses();
		this.update();
	}

	/** The scope the chosen mode imports into, when it is chosen. */
	private scope():
		| {
			readonly scopeType: 'institution' | 'academic_unit' | 'class';
			readonly scopeId: string;
		}
		| undefined {
		const mode = this.mode.value;

		if (mode === 'student_class') {
			return this.klass.select.value === NONE
				? undefined
				: { scopeType: 'class', scopeId: this.klass.select.value };
		}

		if (mode === 'teacher_academic_unit') {
			return this.unit.select.value === NONE
				? undefined
				: { scopeType: 'academic_unit', scopeId: this.unit.select.value };
		}

		return this.institutionId === undefined
			? undefined
			: { scopeType: 'institution', scopeId: this.institutionId };
	}

	private update(): void {
		const mode = this.mode.value;
		// Students join one class, chosen from them all; teachers join a unit with a role.
		this.unitField.hidden = mode !== 'teacher_academic_unit' && mode !== 'student_class';
		this.pair.dataset.pair = String(mode === 'student_class');
		if (this.fileHint.dataset.error !== 'true') { this.fileHint.textContent = this.hint(); }
		this.classField.hidden = mode !== 'student_class';
		this.roleField.hidden = mode !== 'teacher_academic_unit' && mode !== 'institution';
		const roleNeeded = mode === 'teacher_academic_unit';
		const ready =
			!this.working &&
			this.scope() !== undefined &&
			(!roleNeeded || this.role.select.value !== NONE) &&
			this.fileInput.files?.[0] !== undefined &&
			this.fileInput.files[0].size <= MAXIMUM_BYTES;
		this.upload.setState({
			label: this.format.text('importsUploadButton'),
			icon: proctorIconFactory('action.upload'),
			disabled: !ready,
			busy: this.working
		});
	}

	private hint(): string {
		return this.format.text(
			this.mode.value === 'academic_administration'
				? 'importsFileStructureHint'
				: 'importsFileHint'
		);
	}

	/** An error replaces the hint in red, is announced, and marks the file and its button. */
	private setFileError(error: string | undefined, focus = true): void {
		this.fileHint.textContent = error ?? this.hint();
		this.fileHint.dataset.error = String(error !== undefined);
		this.fileCard.dataset.error = String(error !== undefined);

		if (error === undefined) {
			this.fileHint.removeAttribute('role');
			this.chooseButton?.removeAttribute('aria-invalid');

			return;
		}

		this.fileHint.setAttribute('role', 'alert');
		this.chooseButton?.setAttribute('aria-invalid', 'true');
		if (focus) { this.chooseButton?.focus(); }
	}

	private chooseButton: HTMLElement | undefined;

	private async send(): Promise<void> {
		const file = this.fileInput.files?.[0];
		const scope = this.scope();

		if (file === undefined || scope === undefined) {
			this.setFileError(
				file === undefined ? this.format.text('importsFileRequired') : undefined
			);

			return;
		}

		if (file.size > MAXIMUM_BYTES) {
			this.setFileError(this.format.text('importsFileTooLarge'));

			return;
		}

		this.setFileError(undefined);
		this.feedback.set();
		this.working = true;
		this.dialog.setClosable(false);
		this.update();
		const csv = new Uint8Array(await file.arrayBuffer());
		if (this._store.isDisposed) { return; }
		const mode = this.mode.value;
		const roleId = this.role.select.value;
		const fileName = file.name.replace(/[\u0000-\u001f\u007f]/gu, '').slice(0, 255);
		const result = await this.changes.send(
			{
				kind: 'uploadImport',
				mode,
				...scope,
				...(roleId !== NONE && !this.roleField.hidden ? { roleId } : {}),
				...(fileName === '' ? {} : { fileName }),
				csv
			},
			[file.name, this.format.text(IMPORT_MODE_TEXT[mode])]
		);
		if (this._store.isDisposed) { return; }
		this.working = false;
		this.dialog.setClosable(true);
		this.update();

		if (result !== 'busy' && result.kind === 'created') {
			this.pane.toast(this.format.text('importsUploaded'));
			this.dispose();
			this.navigation.selectAdministrationPage('import', result.id);

			return;
		}

		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') { return; }
		this.feedback.set(this.changes.describe(result) || this.format.failure('invalid'), 'error');
	}

	private close(): void {
		if (this.working) { return; }
		this.dispose();
	}
}
