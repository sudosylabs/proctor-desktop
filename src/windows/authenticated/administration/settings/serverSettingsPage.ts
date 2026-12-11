/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener, AnimationFrameScheduler, isHTMLElement } from '../../../../vs/base/browser/dom.js';
import { Disposable, DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import {
	settingsCategories,
	type AdministrationChangeIntent,
	type AdministrationResponse,
	type AdministrationValue,
	type SettingsCategory
} from '../../../../shared/administration/administrationProtocol.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import {
	asideGroups,
	changedPaths as changedFieldPaths,
	commonEffects,
	helpWithoutUnit,
	settingMeasure,
	settingServerList,
	type SettingMeasure,
	effectsOf,
	isShown,
	itemFields,
	itemKey,
	readSettingsDocument,
	settingGroups,
	settingValue,

	withSetting,
	type SettingEffect,
	type SettingField,
	type SettingsAsideGroup,
	type SettingsCategorySchema,
	type SettingsDocument
} from '../../../../shared/administration/serverSettings.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import type { MenuEntry } from '../../../workbench/controls/menuControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { SegmentedControl } from '../../../workbench/controls/segmentedControl.js';
import { SelectControl } from '../../../workbench/controls/selectControl.js';
import { SwitchControl } from '../../../workbench/controls/switchControl.js';
import { TextFieldControl } from '../../../workbench/controls/textField.js';
import { TextAreaControl } from '../../../workbench/controls/textAreaControl.js';
import { createElementFactory } from '../../../workbench/documentElements.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { PageFormDialog, type PageFormField } from '../../pages/pageFormDialog.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import {
	PageValuePicker,
	valueRangeWords,
	valueWords,
	type PageValueNamed,
	type PageValuePickerOptions,
	type PageValueTyping
} from '../../pages/pageValuePicker.js';
import { parseValue, valueProblem } from '../../../../shared/values/valueScale.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext, type PageRecordPart } from '../../pages/pagePaneContext.js';
import { PageSection, type PageEmpty } from '../../pages/pageSection.js';
import { PageSettings, type PageSettingRow, type PageSettingWidth } from '../../pages/pageSettings.js';
import { renderSideRecord } from '../../pages/pageSideRecord.js';
import { PageTable } from '../../pages/pageTable.js';
import type { ServerRead } from '../../pages/serverRead.js';
import { PageListPicker } from '../../pages/pageListPicker.js';
import { languagePicker, timezonePicker } from '../widgets/serverLists.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import type { AdministrationMessage } from '../administrationMessages.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';
import { administrationRead, readOnce } from '../widgets/adminReads.js';
import './media/serverSettingsPage.css';

type Saved = AdministrationValue<'settings'>['categories'][number];
type HistoryItem = AdministrationValue<'settingsHistory'>['items'][number];
type ListItem = Readonly<Record<string, unknown>>;

/**
 * What the person changed in one category, by field path. Kept apart from the saved value, so a
 * save by someone else shows under the edits instead of being undone by them.
 */
/** The picker's value for a setting with none: no amount a setting takes is negative. */
const NOT_SET = -1;

interface Draft {
	readonly overrides: Map<string, unknown>;
	/** Secrets the person typed a new value for. */
	readonly replaced: Set<string>;
	/** Each refused setting with the server's words, from the last check. */
	errors: ReadonlyMap<string, string>;
	/** The revision the first edit was made on. */
	revision: number;
}

/** One block of a group: a run of setting rows, or one list of objects as a table. */
type Block =
	| {
		readonly kind: 'rows';
		readonly group: string;
		readonly section: PageSection;
		readonly rows: PageSettings;
		readonly fields: readonly SettingField[];
	}
	| {
		readonly kind: 'list';
		readonly group: string;
		readonly section: PageSection;
		readonly table: PageTable<ListItem>;
		readonly field: SettingField;
	};

const effectText: Readonly<Record<SettingEffect, AdministrationMessage>> = {
	restart: 'serverSettingsEffectRestart',
	exams: 'serverSettingsEffectExams',
	lockout: 'serverSettingsEffectLockout',
	reauthenticate: 'serverSettingsEffectReauthenticate',
	notify: 'serverSettingsEffectNotify'
};

const asideText: Readonly<Record<SettingsAsideGroup, AdministrationMessage | undefined>> = {
	signIn: 'serverSettingsGroupSignIn',
	messages: 'serverSettingsGroupMessages',
	exams: 'serverSettingsGroupExams',
	files: 'serverSettingsGroupFiles',
	server: 'serverSettingsGroupServer',
	monitoring: 'serverSettingsGroupMonitoring',
	other: undefined
};

/** Desktop's titles for the groups a path's segment makes; the server names fields, not groups. */
const groupText: Readonly<Partial<Record<SettingsCategory, Readonly<Record<string, AdministrationMessage>>>>> = {
	Server: { TLS: 'serverSettingsSectionTLS' },
	Metrics: { TLS: 'serverSettingsSectionListenerTLS' },
	Cache: { Memory: 'serverSettingsSectionMemory', Redis: 'serverSettingsSectionRedis' },
	Cluster: { Memberlist: 'serverSettingsSectionMemberlist' },
	Mail: { SMTP: 'serverSettingsSectionSMTP', SecretSealing: 'serverSettingsSectionSealing' },
	VFS: { Local: 'serverSettingsSectionLocal', S3: 'serverSettingsSectionS3' },
	Authentication: {
		'': 'serverSettingsSectionRecent',
		Bootstrap: 'serverSettingsSectionBootstrap',
		Password: 'serverSettingsSectionPassword',
		Sessions: 'serverSettingsSectionSessions',
		LoginRateLimit: 'serverSettingsSectionRateLimit',
		AccountRecovery: 'serverSettingsSectionRecovery',
		PersonalAccessTokens: 'serverSettingsSectionTokens',
		MFA: 'serverSettingsSectionMfa',
		External: 'serverSettingsSectionExternal'
	}
};

/** A string's field width by the form the schema says it takes. */
interface EmptyListWords {
	readonly title: AdministrationText;
	readonly add: AdministrationText;
	readonly readOnly: AdministrationText;
	readonly action: AdministrationText;
}

const EMPTY_LIST: EmptyListWords = {
	title: 'serverSettingsListEmpty',
	add: 'serverSettingsListEmptyAdd',
	readOnly: 'serverSettingsListEmptyReadOnly',
	action: 'serverSettingsAddItem'
};

/** The lists a feature needs say what is missing without them. */
const EMPTY_LISTS: Readonly<Record<string, EmptyListWords>> = {
	'Assistant.Providers': {
		title: 'serverSettingsNoProviders',
		add: 'serverSettingsNoProvidersAdd',
		readOnly: 'serverSettingsNoProvidersReadOnly',
		action: 'serverSettingsAddProvider'
	},
	'Execution.Hosts': {
		title: 'serverSettingsNoHosts',
		add: 'serverSettingsNoHostsAdd',
		readOnly: 'serverSettingsNoHostsReadOnly',
		action: 'serverSettingsAddHost'
	}
};

/** A certificate the server names by its PEM form: typed or pasted in full, in the mono face. */
/** Whether two list items are the same: the document is read afresh, so they are compared by content. */
function sameItem(a: ListItem, b: ListItem): boolean {
	return JSON.stringify(a) === JSON.stringify(b);
}

/** A label inside a sentence: "Address" becomes "address", while "CA PEM" stays as it is. */
function inSentence(label: string): string {
	const second = label.charAt(1);

	return second !== '' && second === second.toLowerCase() && second !== second.toUpperCase()
		? label.charAt(0).toLowerCase() + label.slice(1)
		: label;
}

function isPem(field: SettingField): boolean {
	return field.type === 'string' && !field.secret && field.path.endsWith('PEM');
}

function textWidth(format: string | undefined): PageSettingWidth {
	return format === 'url' ? 380 : format === 'host:port' ? 260 : 300;
}

/**
 * The server's own settings, one category at a time, drawn from the server's settings schema:
 * each field's label, help, type, limits, condition and what changing it does. Desktop adds only
 * the grouping. Edits stay a draft until Review, which asks the server what they would do, then
 * saves them as one revision; Test tries the draft, and History restores an earlier revision.
 */
export class ServerSettingsPage extends Disposable implements PageView {
	private readonly schema: ServerRead<'administration', AdministrationValue<'settingsSchema'>>;
	private readonly values: ServerRead<'administration', AdministrationValue<'settings'>>;
	private readonly pending: ServerRead<'administration', AdministrationValue<'settingsStatus'>>;
	private readonly renderSoon: AnimationFrameScheduler;
	private visible = false;
	private readonly lists = new Map<'locale' | 'timezone', ServerRead<'administration', { readonly items: readonly string[] }>>();
	private readonly changes: AdminChanges;
	private readonly aside: HTMLElement;
	private readonly main: HTMLElement;
	private readonly banner: BannerControl;
	private readonly bannerStore = this._register(new DisposableStore());
	private readonly state: PageSection;
	private readonly blockStore = this._register(new DisposableStore());
	private readonly asideStore = this._register(new DisposableStore());
	/** Stands in for the aside when the page is too narrow for it, or a side panel is open. */
	private readonly picker: HTMLButtonElement;
	private readonly pickerValue: HTMLElement;
	private readonly discard: ButtonControl;
	private readonly history: ButtonControl;
	private readonly test: ButtonControl;
	private readonly review: ButtonControl;
	private blocks: readonly Block[] = [];
	private category: SettingsCategory = 'Mail';
	/** The category the blocks were built for. */
	private built: SettingsCategory | undefined;
	private readonly drafts = new Map<SettingsCategory, Draft>();
	/** Each category's latest saves, for the record line, and the names of who made them. */
	private readonly latest = new Map<SettingsCategory, HistoryItem | null>();
	private readonly names = new Map<string, string>();
	/** Problems Desktop found before asking the server, by path. */
	private local = new Map<string, string>();

	/** Amounts being typed as custom values, by path, kept across a redraw until they're finished. */
	private readonly typing = new Map<string, PageValueTyping>();
	private working = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService,
		@IPageFormatService private readonly pageFormat: IPageFormatService
	) {
		super();
		// Opened from Server status at the category a check or a server names.
		const subject = navigation.administration.subject;

		if (
			navigation.administration.page === 'serverSettings' &&
			settingsCategories.includes(subject as SettingsCategory)
		) {
			this.category = subject as SettingsCategory;
		}

		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.discard = this._register(
			new ButtonControl(headerActions, { variant: 'ghost', label: format.text('settingsDiscard') })
		);
		this.history = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('serverSettingsHistory'),
				icon: proctorIconFactory('action.history')
			})
		);
		this.test = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('serverSettingsTest'),
				icon: proctorIconFactory('action.test')
			})
		);
		this.review = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('serverSettingsReview'),
				icon: proctorIconFactory('action.confirm'),
				disabled: true
			})
		);

		const $ = createElementFactory(body.ownerDocument);
		this.aside = $('nav.prctr-admin-settings__aside', {
			attrs: { 'aria-label': format.text('serverSettingsAside') }
		});
		this.main = $('div.prctr-admin-settings__main');
		this.pickerValue = $('span.prctr-admin-settings__picker-value');
		this.picker = $(
			'button.prctr-admin-settings__picker',
			{ type: 'button', attrs: { 'aria-haspopup': 'menu' } },
			this.pickerIcon('admin.settings'),
			$('span.prctr-admin-settings__picker-label', { textContent: format.text('serverSettingsAside') }),
			this.pickerValue,
			this.pickerIcon('action.expand')
		);
		this._register(addDisposableListener(this.picker, 'click', () => this.showPicker()));
		// The page's scroll area takes every wheel inside it; a list that can scroll keeps its own.
		this._register(
			addDisposableListener(this.aside, 'wheel', (event) => {
				if (this.aside.scrollHeight > this.aside.clientHeight) { event.stopPropagation(); }
			}, { passive: true })
		);
		body.append(
			$(
				'div.prctr-admin-settings',
				{},
				$('div.prctr-admin-settings__layout', {}, this.picker, this.aside, this.main)
			)
		);
		this.banner = this._register(new BannerControl(this.main));
		this.state = this._register(
			instantiationService.createInstance(PageSection, this.main, {
				title: '',
				plain: true,
				skeleton: { kind: 'details', count: 6 }
			})
		);

		this.schema = this._register(administrationRead(instantiationService, { kind: 'settingsSchema' }));
		this.values = this._register(administrationRead(instantiationService, { kind: 'settings' }));
		this.pending = this._register(
			administrationRead(instantiationService, { kind: 'settingsStatus' })
		);
		this.renderSoon = this._register(new AnimationFrameScheduler(body, () => this.render()));

		const onReadChange = () => {
			// The first usable view can be drawn as soon as its schema and values arrive.
			if (this.built === undefined && this.schema.data !== undefined && this.values.data !== undefined) { this.render(); }
			else { this.renderSoon.schedule(); }
		};

		this._register(this.schema.onDidChange(onReadChange));
		this._register(this.values.onDidChange(onReadChange));
		this._register(this.pending.onDidChange(onReadChange));
		this._register(
			this.discard.onDidRequest(() => {
				this.drafts.delete(this.category);
				this.local.clear();
				this.typing.clear();
				this.render();
			})
		);
		this._register(this.history.onDidRequest(() => void this.showHistory()));
		this._register(this.test.onDidRequest(() => void this.runTest()));
		this._register(this.review.onDidRequest(() => void this.startReview()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.schema.setActive(visible);
		this.values.setActive(visible);
		this.pending.setActive(visible);
		this.visible = visible;
		for (const list of this.lists.values()) { list.setActive(visible); }
	}

	// #region Reading

	private categorySchema(): SettingsCategorySchema | undefined {
		return this.schema.data?.categories.find((category) => category.category === this.category);
	}

	private saved(): Saved | undefined {
		return this.values.data?.categories.find((category) => category.category === this.category);
	}

	private draft(): Draft | undefined {
		return this.drafts.get(this.category);
	}

	/** The category as the draft would save it: the saved value with the person's edits. */
	private document(saved: Saved): SettingsDocument {
		let document = readSettingsDocument(saved.value);

		for (const [path, value] of this.draft()?.overrides ?? []) {
			document = withSetting(document, path, value);
		}

		return document;
	}

	private changedPaths(category: SettingsCategorySchema, saved: Saved): readonly string[] {
		return changedFieldPaths(category, readSettingsDocument(saved.value), this.document(saved));
	}

	private editable(category: SettingsCategorySchema): boolean {
		return category.editable && !this.working;
	}

	// #endregion

	// #region Drawing

	private render(): void {
		this.renderSoon.cancel();
		const format = this.format;
		const schema = this.schema.data;
		const values = this.values.data;
		const failed = this.schema.state.kind === 'failed' ? this.schema.state : this.values.state;

		if (schema === undefined || values === undefined) {
			this.pane.setHeading({ title: format.text('serverSettingsTitle'), description: '' });
			this.state.element.hidden = false;
			this.state.setState(
				failed.kind === 'failed' ? failed : { kind: 'loading' },
				false,
				() => {
					void this.schema.refresh();
					void this.values.refresh();
				}
			);
			this.updateButtons(undefined, undefined);

			return;
		}

		if (!schema.categories.some((category) => category.category === this.category)) {
			this.category = schema.categories[0]?.category ?? this.category;
		}

		const category = this.categorySchema();
		const saved = this.saved();
		this.state.element.hidden = category !== undefined && saved !== undefined;
		this.state.setState({ kind: 'ready' }, category === undefined || saved === undefined
			? { text: format.text('serverSettingsLoadingFailed') }
			: false);
		this.renderAside(category);

		if (category === undefined || saved === undefined) {
			this.updateButtons(undefined, undefined);

			return;
		}

		// A save by someone else replaces an unchanged draft; edits stay on the new revision.
		const draft = this.draft();

		if (draft !== undefined && this.changedPaths(category, saved).length === 0) {
			this.drafts.delete(this.category);
		}

		this.renderHeading(category, saved);
		this.renderBanner(category, saved);

		if (this.built !== this.category) {
			this.buildBlocks(category);
		}

		this.renderBlocks(category, saved);
		this.updateButtons(category, saved);
		void this.readLatest(category.category);
	}

	private renderAside(open: SettingsCategorySchema | undefined): void {
		const schema = this.schema.data;
		if (schema === undefined) { return; }
		const format = this.format;
		const $ = createElementFactory(this.aside.ownerDocument);
		this.asideStore.clear();
		const items: HTMLElement[] = [
			$('span.prctr-admin-settings__aside-title', { textContent: format.text('serverSettingsAside') })
		];

		for (const { group, categories } of asideGroups(schema)) {
			const heading = asideText[group];

			if (heading !== undefined) {
				items.push($('span.prctr-admin-settings__aside-group', { textContent: format.text(heading) }));
			}

			for (const category of categories) {
				const current = category.category === open?.category;
				const link = $('button.prctr-admin-settings__aside-item', {
					type: 'button',
					textContent: category.label,
					attrs: current ? { 'aria-current': 'page' } : {}
				});
				this.asideStore.add(
					addDisposableListener(link, 'click', () => this.open(category.category))
				);
				items.push(link);

				if (current) {
					items.push(...this.groupLinks(category));
				}
			}
		}

		this.aside.replaceChildren(...items);
		this.pickerValue.textContent = open?.label ?? '';
	}

	private pickerIcon(id: 'admin.settings' | 'action.expand'): HTMLElement {
		const icon = this._register(
			proctorIconFactory(id, id === 'admin.settings' ? 16 : 14)(this.aside.ownerDocument)
		);

		return icon.element;
	}

	/** The categories as a menu, grouped as the aside groups them, the open one checked. */
	private showPicker(): void {
		const schema = this.schema.data;
		if (schema === undefined) { return; }
		const entries: MenuEntry[] = asideGroups(schema).flatMap(({ categories }, index) =>
			categories.map((category, position) => ({
				label: category.label,
				checked: category.category === this.category,
				separatorBefore: index > 0 && position === 0,
				run: () => this.open(category.category)
			}))
		);
		this.pane.menu.show(this.picker, entries, this.format.text('serverSettingsAside'));
	}

	/** The open category's titled groups, so a long category can be jumped through. */
	private groupLinks(category: SettingsCategorySchema): readonly HTMLElement[] {
		const $ = createElementFactory(this.aside.ownerDocument);

		return settingGroups(category).flatMap((group) => {
			const title = this.groupTitle(category.category, group.key);
			if (title === '') { return []; }
			const link = $('button.prctr-admin-settings__aside-part', { type: 'button', textContent: title });
			this.asideStore.add(
				addDisposableListener(link, 'click', () => {
					const block = this.blocks.find((candidate) => candidate.group === group.key);
					if (block === undefined) { return; }
					this.pane.reveal(block.section.element);
					block.section.focusHeading({ preventScroll: true });
				})
			);

			return [link];
		});
	}

	private groupTitle(category: SettingsCategory, key: string): string {
		const message = groupText[category]?.[key];
		if (message !== undefined) { return this.format.text(message); }

		return key;
	}

	private open(category: SettingsCategory): void {
		if (category === this.category) { return; }
		this.category = category;
		this.local.clear();
		this.typing.clear();
		this.pane.closeSide();
		this.render();
		this.pane.focusPage();
	}

	private renderHeading(category: SettingsCategorySchema, saved: Saved): void {
		const format = this.format;
		const latest = this.latest.get(category.category);
		const date = format.shortDate(latest?.createdAt ?? saved.updatedAt);
		const name = latest?.authorId === undefined ? undefined : this.names.get(latest.authorId);
		const changed =
			latest?.authorKind === 'operator'
				? format.text('serverSettingsChangedByOperator', { date })
				: name !== undefined
					? format.text('serverSettingsChangedBy', { name, date })
					: format.text('serverSettingsChangedOn', { date });
		const effects = commonEffects(category);
		const record: PageRecordPart[] = [
			format.text('serverSettingsRevision', { revision: format.count(saved.revision) }),
			changed,
			...(effects.length === 0
				? [format.text('serverSettingsAppliesAtOnce')]
				: effects.map((effect) => format.text(effectText[effect])))
		];
		this.pane.setHeading({ title: category.label, description: category.help, record });
	}

	private renderBanner(category: SettingsCategorySchema, saved: Saved): void {
		const format = this.format;
		this.bannerStore.clear();
		const draft = this.draft();
		const refused = (draft?.errors.size ?? 0) + this.local.size;
		const waiting = this.pending.data?.pending.find((item) => item.category === category.category);

		if (!category.editable) {
			this.banner.show({
				tone: 'info',
				icon: proctorIconFactory('status.locked', 18),
				text: format.text('serverSettingsReadOnly')
			});
		} else if (refused > 0) {
			this.banner.show({
				tone: 'failure',
				icon: proctorIconFactory('status.attention', 18),
				text: format.counted('serverSettingsNotSaved', refused)
			});
		} else if (
			draft !== undefined &&
			draft.revision !== saved.revision &&
			this.changedPaths(category, saved).length > 0
		) {
			this.banner.show({
				tone: 'warning',
				icon: proctorIconFactory('status.attention', 18),
				text: format.text('serverSettingsChangedElsewhere', { category: category.label })
			});
		} else if (waiting !== undefined) {
			this.banner.show({
				tone: 'info',
				icon: proctorIconFactory('status.waiting', 18),
				text: format.text('serverSettingsWaitingBanner')
			});
			const cancel = this.bannerStore.add(
				new ButtonControl(this.banner.actions, {
					variant: 'secondary',
					size: 'small',
					label: format.text('serverSettingsCancelWaiting'),
					icon: proctorIconFactory('action.close', 14)
				})
			);
			this.bannerStore.add(cancel.onDidRequest(() => void this.cancelWaiting(waiting.id)));
			this.bannerStore.add({ dispose: () => cancel.element.remove() });
		} else {
			this.banner.hide();
		}
	}

	/** Builds a section per group, a table per list of objects, once for each category opened. */
	private buildBlocks(category: SettingsCategorySchema): void {
		this.blockStore.clear();
		this.built = category.category;
		const blocks: Block[] = [];
		const section = (title: string, description?: string) =>
			this.blockStore.add(
				this.instantiationService.createInstance(PageSection, this.main, {
					title,
					...(description === undefined ? {} : { description }),
					plain: true
				})
			);

		for (const group of settingGroups(category)) {
			let title = this.groupTitle(category.category, group.key);
			let run: SettingField[] = [];

			const flush = () => {
				if (run.length === 0) { return; }
				const rowsSection = section(title);
				blocks.push({
					kind: 'rows',
					group: group.key,
					section: rowsSection,
					rows: this.blockStore.add(
						new PageSettings(rowsSection.content, this.format.text('settingsChanged'))
					),
					fields: run
				});
				title = '';
				run = [];
			};

			for (const field of group.fields) {
				if (field.type !== 'object_list') {
					run.push(field);
					continue;
				}

				flush();
				const listSection = section(field.label, field.help);
				blocks.push({
					kind: 'list',
					group: group.key,
					section: listSection,
					table: this.listTable(listSection, category, field),
					field
				});
				title = '';
			}

			flush();
		}

		this.blocks = blocks;
	}

	private renderBlocks(category: SettingsCategorySchema, saved: Saved): void {
		const document = this.document(saved);
		const savedDocument = readSettingsDocument(saved.value);

		for (const block of this.blocks) {
			block.section.setState({ kind: 'ready' }, false);

			if (block.kind === 'rows') {
				const shown = block.fields.filter((field) => isShown(field, document));
				block.section.element.hidden = shown.length === 0;
				block.rows.render(
					shown.map((field) => this.settingRow(category, field, savedDocument, document))
				);
				continue;
			}

			const shown = isShown(block.field, document);
			block.section.element.hidden = !shown;
			const value = settingValue(document, block.field.path);
			const items = Array.isArray(value) ? (value as ListItem[]) : [];
			const editable = this.editable(category);
			const field = block.field;
			block.table.setItems(items);
			// An empty list draws no header: what is missing, and the way to add it.
			block.table.element.hidden = items.length === 0;
			block.section.setState(
				{ kind: 'ready' },
				items.length === 0
					? this.emptyList(field, editable, () => this.editItem(category, field, undefined))
					: false
			);
			block.section.setActions(
				editable && items.length > 0
					? [
						{
							label: this.format.text('serverSettingsAddItem'),
							icon: 'action.add',
							run: () => this.editItem(category, block.field, undefined)
						}
					]
					: []
			);
		}
	}

	// #endregion

	// #region Rows

	private settingRow(
		category: SettingsCategorySchema,
		field: SettingField,
		saved: SettingsDocument,
		document: SettingsDocument
	): PageSettingRow {
		const format = this.format;
		const draft = this.draft();
		const value = settingValue(document, field.path);
		const changed = JSON.stringify(settingValue(saved, field.path)) !== JSON.stringify(value);
		const error = this.local.get(field.path) ?? draft?.errors.get(field.path);
		const shared = commonEffects(category);
		const tags = effectsOf(field)
			.filter((effect) => !shared.includes(effect))
			.map((effect) => format.text(effectText[effect]))
			.join(' · ');
		const base = {
			id: field.path,
			title: field.label,
			description: field.help,
			changed: changed || error !== undefined,
			...(error === undefined ? {} : { error }),
			...(tags === '' ? {} : { tags }),
			...(changed && field.secret ? { mark: format.text('serverSettingsReplaced') } : {})
		};
		const disabled = !this.editable(category);
		const set = (next: unknown) => this.edit(field.path, next);

		if (field.type === 'boolean') {
			return {
				...base,
				control: (host, store) => {
					const toggle = store.add(
						new SwitchControl(host, { label: field.label, on: value === true, disabled })
					);
					store.add(toggle.onDidChange((on) => set(on)));
				}
			};
		}

		if (field.type === 'enum') {
			const choices = (field.allowedValues ?? []).map((choice) => ({ value: choice, label: choice }));
			const current = String(value ?? '');

			if (choices.length <= 3) {
				return {
					...base,
					mono: true,
					control: (host, store) => {
						const segmented = store.add(
							new SegmentedControl<string>(host, {
								label: field.label,
								options: choices,
								value: current,
								disabled
							})
						);
						store.add(segmented.onDidChange(set));
					}
				};
			}

			return {
				...base,
				mono: true,
				width: 180,
				control: (host, store) => {
					const select = store.add(
						new SelectControl<string>(host, {
							label: field.label,
							value: current,
							caret: proctorIconFactory('action.expand', 14),
							disabled,
							choices: choices.some((choice) => choice.value === current)
								? choices
								: [{ value: current, label: current || '—' }, ...choices]
						})
					);
					store.add(select.onDidChange(set));
				}
			};
		}

		if (field.secret) { return this.secretRow(base, field, value, changed, disabled); }

		if (field.type === 'string_list') {
			return {
				...base,
				mono: true,
				width: 380,
				control: (host, store) =>
					this.listControl(host, store, field, Array.isArray(value) ? value.map(String) : [], disabled)
			};
		}

		if (field.type === 'map') {
			const keys = value !== null && typeof value === 'object' ? Object.keys(value) : [];

			return {
				...base,
				control: (host, store) =>
					this.valueControl(
						host,
						store,
						keys.length === 0 ? format.text('serverSettingsNone') : keys.join(' · '),
						keys.length > 0,
						disabled ? undefined : format.text('serverSettingsEdit'),
						() => this.editMap(field, value)
					)
			};
		}

		const measure = settingMeasure(field);
		if (measure !== undefined) { return this.measureRow(base, field, measure, value, disabled); }

		const list = settingServerList(field);
		if (list !== undefined) { return this.listRow(base, field, list, value, disabled); }

		const numeric = field.type === 'integer' || field.type === 'number';
		const text = value === undefined || value === null ? '' : String(value);

		if (isPem(field)) {
			return {
				...base,
				stacked: true,
				control: (host, store) => {
					const area = store.add(
						new TextAreaControl(host, {
							label: field.label,
							value: text,
							rows: 8,
							mono: true,
							disabled
						})
					);
					store.add(area.onDidChange((typed) => this.editText(field, typed)));
				}
			};
		}

		return {
			...base,
			// An address or a name a person reads keeps the interface face; a code is mono.
			mono:
				numeric ||
				field.type === 'duration' ||
				(text !== '' && field.format !== 'email' && !/[\s@]/u.test(text)),
			width: numeric || field.type === 'duration' ? 140 : textWidth(field.format),
			control: (host, store) => {
				const input = store.add(
					new TextFieldControl(host, {
						label: field.label,
						value: text,
						disabled,
						placeholder: format.text('serverSettingsNotSet'),
						...(numeric ? { inputMode: 'decimal' as const } : {})
					})
				);
				store.add(input.onDidChange((typed) => this.editText(field, typed)));
			}
		};
	}

	/** A language or a time zone, chosen from the server's list. */
	private listRow(
		base: Omit<PageSettingRow, 'control'>,
		field: SettingField,
		list: 'locale' | 'timezone',
		value: unknown,
		disabled: boolean
	): PageSettingRow {
		const read = this.serverList(list);
		const items = (): readonly string[] => read.data?.items ?? [];
		const spec = {
			value: typeof value === 'string' ? value : '',
			emptyText: this.format.text('serverSettingsNotSet')
		};
		const options =
			list === 'locale'
				? languagePicker(this.format, spec, items)
				: timezonePicker(this.format, spec, items);

		return {
			...base,
			// The server's help says to type a tag; here it is chosen by name.
			...(list === 'locale' ? { description: this.format.text('languageDefaultHelp') } : {}),
			width: 320,
			control: (host, store) => {
				const picker = store.add(
					this.instantiationService.createInstance(PageListPicker, host, {
						...options,
						label: field.label,
						width: 'fill',
						popoverWidth: 320
					})
				);
				const state = read.state;

				if (disabled) { picker.setUnavailable(picker.value === '' ? spec.emptyText : options.textFor(spec.value)); }
				else if (state.kind === 'loading') {
					picker.setUnavailable(this.format.text(list === 'locale' ? 'languageLoading' : 'timezoneLoading'), true);
				} else if (state.kind === 'failed') {
					picker.setUnavailable(this.format.text(list === 'locale' ? 'languageFailed' : 'timezoneFailed'));
				}

				store.add(picker.onDidChange((chosen) => this.edit(field.path, chosen)));
			}
		};
	}

	/** One of the server's lists, read once while the page shows a setting that takes it. */
	private serverList(list: 'locale' | 'timezone'): ServerRead<'administration', { readonly items: readonly string[] }> {
		let read = this.lists.get(list);

		if (read === undefined) {
			read = this._register(
				administrationRead(this.instantiationService, { kind: list === 'locale' ? 'systemLocales' : 'systemTimezones' })
			);
			this._register(read.onDidChange(() => this.render()));
			this.lists.set(list, read);
			// Read once the row asks for it, after this render.
			const created = read;
			queueMicrotask(() => {
				if (!this._store.isDisposed) { created.setActive(this.visible); }
			});
		}

		return read;
	}

	/**
	 * An amount, chosen from suggested values or typed with its unit, with the range the server
	 * takes said after the help.
	 */
	private measureRow(
		base: Omit<PageSettingRow, 'control'>,
		field: SettingField,
		measure: SettingMeasure,
		value: unknown,
		disabled: boolean
	): PageSettingRow {
		const range = valueRangeWords(this.pageFormat, measure.scale, measure.range, this.countWords(field));
		const help = helpWithoutUnit(field.help);
		const description = [help, range].filter((part) => part !== undefined && part !== '').join(' ');
		const typing = this.typing.get(field.path);

		return {
			...base,
			...(description === '' ? { description: undefined } : { description }),
			short: 'choice',
			control: (host, store) => {
				const picker = store.add(
					this.instantiationService.createInstance(PageValuePicker, host, {
						label: field.label,
						...this.pickerOptions(field, measure, value),
						...(typing === undefined ? {} : { typing }),
						invalid: base.error !== undefined,
						disabled,
						width: 200
					})
				);
				store.add(
					picker.onDidChoose((chosen) => {
						this.typing.delete(field.path);
						this.edit(field.path, chosen === NOT_SET ? null : measure.write(chosen));
					})
				);
				store.add(picker.onDidType((next) => this.typeMeasure(field, measure, next)));
				store.add(
					picker.onDidCancelTyping(() => {
						this.typing.delete(field.path);
						this.local.delete(field.path);
						this.renderKeepingFocus();
					})
				);
			}
		};
	}

	/** The picker's value, suggestions and named values for a setting. */
	private pickerOptions(
		field: SettingField,
		measure: SettingMeasure,
		stored: unknown
	): Pick<PageValuePickerOptions, 'scale' | 'range' | 'value' | 'named' | 'count'> {
		const value = measure.read(stored);
		const named: PageValueNamed[] = [];
		if (value === undefined) { named.push({ value: NOT_SET, label: this.format.text('serverSettingsNotSet') }); }

		// Log files kept for 0 days are never deleted; the menu names that rather than offering 0.
		if (/MaxAgeDays$/u.test(field.path) && measure.range.minimum === 0) {
			named.push({
				value: 0,
				label: this.format.text('serverSettingsForever'),
				hint: this.format.text('serverSettingsNeverDeleted'),
				last: true
			});
		}

		return {
			scale: measure.scale,
			range: measure.range,
			value: value ?? NOT_SET,
			...(named.length === 0 ? {} : { named }),
			...this.countWords(field)
		};
	}

	/** How a count reads, for the counts whose thing the Desktop can name. */
	private countWords(field: SettingField): Pick<PageValuePickerOptions, 'count'> {
		return /MaxBackups$/u.test(field.path)
			? { count: (_amount: string, value: number) => this.format.counted('serverSettingsFiles', value) }
			: {};
	}

	/** A typed amount: kept once the setting can hold it, otherwise the row says why. */
	private typeMeasure(field: SettingField, measure: SettingMeasure, typing: PageValueTyping): void {
		this.typing.set(field.path, typing);
		const before = this.local.get(field.path);
		const value = parseValue(measure.scale, typing.text, typing.unit);
		const stored = value === undefined ? undefined : measure.write(value);
		const words = (amount: number): string =>
			valueWords(this.pageFormat, measure.scale, amount, this.countWords(field));
		const problem =
			value === undefined || stored === undefined
				? this.pageFormat.text('valueNotNumber', { name: field.label, example: '10' })
				: valueProblem(value, measure.range) === 'tooLarge'
					? this.pageFormat.text('valueTooLarge', { name: field.label, maximum: words(measure.range.maximum) })
					: valueProblem(value, measure.range) === 'tooSmall'
						? this.pageFormat.text('valueTooSmall', { name: field.label, minimum: words(measure.range.minimum) })
						: undefined;

		if (problem === undefined) {
			this.edit(field.path, stored);

			return;
		}

		this.local.set(field.path, problem);

		if (before !== problem) { this.renderKeepingFocus(); }
		else { this.updateButtonsNow(); }
	}

	/** A secret is never shown: it reads Set or Not set, and a dialog takes a new value. */
	private secretRow(
		base: Omit<PageSettingRow, 'control'>,
		field: SettingField,
		value: unknown,
		changed: boolean,
		disabled: boolean
	): PageSettingRow {
		const format = this.format;

		if (field.type === 'string_list') {
			const count = Array.isArray(value) ? value.length : 0;

			return {
				...base,
				control: (host, store) =>
					this.valueControl(
						host,
						store,
						count === 0 ? format.text('serverSettingsNone') : format.counted('serverSettingsValues', count),
						false,
						undefined,
						() => undefined
					)
			};
		}

		const set = typeof value === 'string' && value !== '';

		return {
			...base,
			control: (host, store) =>
				this.valueControl(
					host,
					store,
					changed ? '••••••••••••••' : format.text(set ? 'serverSettingsSet' : 'serverSettingsNotSet'),
					false,
					disabled || changed ? undefined : format.text(set ? 'serverSettingsReplace' : 'serverSettingsSet'),
					() => this.replaceSecret(field, set),
					!changed,
					true
				)
		};
	}

	/** A value that is shown rather than typed, with the button that changes it. */
	private valueControl(
		host: HTMLElement,
		store: DisposableStore,
		text: string,
		mono: boolean,
		action: string | undefined,
		run: () => void,
		quiet = false,
		field = false
	): void {
		const $ = createElementFactory(host.ownerDocument);
		// A secret sits in a field's box it can't be typed in; the button beside it changes it.
		const box = $('span.prctr-admin-settings__value', {
			textContent: text,
			data: { mono: String(mono), quiet: String(quiet), field: String(field) }
		});
		const element = $('div.prctr-admin-settings__value-line', {}, box);
		host.append(element);

		if (action !== undefined) {
			const button = store.add(
				new ButtonControl(element, { variant: 'secondary', size: 'small', label: action })
			);
			store.add(button.onDidRequest(run));
		}
	}

	/** A list of short values: each a chip that can be removed, and a field that adds one. */
	private listControl(
		host: HTMLElement,
		store: DisposableStore,
		field: SettingField,
		items: readonly string[],
		disabled: boolean
	): void {
		const format = this.format;
		const $ = createElementFactory(host.ownerDocument);
		const list = $('div.prctr-admin-settings__chips');
		host.append(list);

		for (const [index, item] of items.entries()) {
			const remove = $('button.prctr-admin-settings__chip-remove', {
				type: 'button',
				disabled,
				attrs: { 'aria-label': format.text('serverSettingsRemoveValue', { value: item }) },
				textContent: '×'
			});
			store.add(
				addDisposableListener(remove, 'click', () =>
					this.edit(field.path, items.filter((_, at) => at !== index))
				)
			);
			list.append($('span.prctr-admin-settings__chip', {}, $('span', { textContent: item }), remove));
		}

		if (disabled) { return; }
		const add = $('input.prctr-admin-settings__chip-input', {
			type: 'text',
			placeholder: format.text(items.length === 0 ? 'serverSettingsNoneAdd' : 'serverSettingsAdd'),
			attrs: { 'aria-label': format.text('serverSettingsNewValue', { name: field.label }) }
		});
		store.add(
			addDisposableListener(add, 'keydown', (event: KeyboardEvent) => {
				const text = add.value.trim();
				if (event.key !== 'Enter' || text === '') { return; }
				event.preventDefault();
				this.edit(field.path, [...items, text]);
			})
		);
		list.append(add);
	}

	/** What an empty list means, and the way to add the first item when this person may. */
	private emptyList(field: SettingField, editable: boolean, add: () => void): PageEmpty {
		const words = EMPTY_LISTS[field.path] ?? EMPTY_LIST;

		return {
			title: this.format.text(words.title),
			text: this.format.text(editable ? words.add : words.readOnly),
			...(editable
				? { action: { label: this.format.text(words.action), icon: 'action.add' as const, run: add } }
				: {})
		};
	}

	/** A list of objects as a table: a row per item, opened by its menu to edit or remove it. */
	private listTable(
		section: PageSection,
		category: SettingsCategorySchema,
		list: SettingField
	): PageTable<ListItem> {
		const format = this.format;
		const fields = itemFields(category.fields, list).filter((field) => field.type !== 'object_list');
		const [first, second, ...rest] = fields;
		// Certificates don't fit a cell; the dialog shows them.
		const shown = rest.filter((field) => !isPem(field)).slice(0, 2);
		const cellText = (field: SettingField, item: ListItem) =>
			this.valueText(field, item[itemKey(field)]);
		// A row the draft adds or changes is marked until it is saved; an item is known by its name.
		const saved = this.saved();
		const savedList = saved === undefined ? [] : settingValue(readSettingsDocument(saved.value), list.path);
		const savedItems = Array.isArray(savedList) ? (savedList as ListItem[]) : [];
		const nameOf = (item: ListItem) => (first === undefined ? undefined : JSON.stringify(item[itemKey(first)]));
		const change = (item: ListItem): 'serverSettingsItemAdded' | 'serverSettingsItemChanged' | undefined =>
			savedItems.some((candidate) => sameItem(candidate, item))
				? undefined
				: savedItems.some((candidate) => nameOf(candidate) === nameOf(item))
					? 'serverSettingsItemChanged'
					: 'serverSettingsItemAdded';

		return this.blockStore.add(
			new PageTable<ListItem>(section.content, {
				label: list.label,
				rowId: (item) => JSON.stringify(item),
				marked: (item) => change(item) !== undefined,
				pageSize: 50,
				labels: {
					previous: format.text('pagerPrevious'),
					next: format.text('pagerNext'),
					showing: (first, last, total) =>
						format.text('listShowing', {
							range: format.pagerLabels('').range(first, last, total, false)
						})
				},
				columns: [
					{
						label: first?.label ?? list.label,
						cell: (item) => ({
							kind: 'text',
							primary: first === undefined ? '' : cellText(first, item),
							strong: true,
							code: true,
							...(change(item) === undefined ? {} : { tag: format.text(change(item)!) }),
							...(second === undefined ? {} : { secondary: cellText(second, item), secondaryMono: true })
						})
					},
					...shown.map((field) => ({
						label: field.label,
						width: field.secret ? '88px' : '260px',
						cell: (item: ListItem) => ({
							kind: 'text' as const,
							primary: cellText(field, item),
							code: field.type !== 'boolean' && !field.secret,
							quiet: field.secret === true
						})
					}))
				],
				actions: {
					menu: this.pane.menu,
					label: (item) =>
						format.text('serverSettingsItemActions', {
							name: first === undefined ? list.label : cellText(first, item)
						}),
					actions: (item) =>
						this.editable(category)
							? [
								{
									label: format.text('serverSettingsItemEdit'),
									icon: 'action.edit',
									run: () => this.editItem(category, list, item)
								},
								{
									label: format.text('serverSettingsItemRemove'),
									icon: 'action.delete',
									run: () => this.removeItem(list, item)
								}
							]
							: []
				}
			})
		);
	}

	/** A value as a sentence names it: a secret is never shown. */
	private valueText(field: SettingField, value: unknown): string {
		const format = this.format;

		if (field.secret) {
			return format.text(
				typeof value === 'string' && value !== '' ? 'serverSettingsSet' : 'serverSettingsNotSet'
			);
		}

		if (field.type === 'boolean') { return format.text(value === true ? 'serverSettingsOn' : 'serverSettingsOff'); }

		if (Array.isArray(value)) {
			return field.type === 'object_list'
				? format.counted('serverSettingsItems', value.length)
				: value.length === 0
					? format.text('serverSettingsNone')
					: value.map(String).join(', ');
		}

		if (value !== null && typeof value === 'object') {
			const keys = Object.keys(value);

			return keys.length === 0 ? format.text('serverSettingsNone') : keys.join(' · ');
		}

		return value === undefined || value === null || value === ''
			? format.text('serverSettingsNotSet')
			: String(value);
	}

	// #endregion

	// #region Editing

	private edit(path: string, value: unknown): void {
		const saved = this.saved();
		if (saved === undefined) { return; }
		let draft = this.draft();

		if (draft === undefined) {
			draft = { overrides: new Map(), replaced: new Set(), errors: new Map(), revision: saved.revision };
			this.drafts.set(this.category, draft);
		}

		draft.overrides.set(path, value);
		const errors = new Map(draft.errors);
		errors.delete(path);
		draft.errors = errors;
		this.local.delete(path);
		this.renderKeepingFocus();
	}

	/** A typed value: a number is checked here, and sent once it reads as one. */
	private editText(field: SettingField, typed: string): void {
		const text = typed.trim();

		if (field.type === 'integer' || field.type === 'number') {
			const number = Number(text);
			const valid =
				text !== '' && Number.isFinite(number) && (field.type === 'number' || Number.isSafeInteger(number));
			this.edit(field.path, valid ? number : typed);
			if (!valid) { this.local.set(field.path, this.format.text('serverSettingsNumberInvalid')); }
			this.updateButtonsNow();

			return;
		}

		this.edit(field.path, typed);
	}

	/** Redraws after an edit and puts focus back on the setting the person was using. */
	private renderKeepingFocus(): void {
		const document = this.main.ownerDocument;
		const active = document.activeElement;
		const setting = isHTMLElement(active)
			? active.closest<HTMLElement>('[data-setting]')?.dataset.setting
			: undefined;
		const typing = isHTMLElement(active) && active.matches('input[type="text"], input:not([type]), textarea');
		const caret = typing ? (active as HTMLInputElement | HTMLTextAreaElement).selectionStart : null;
		this.render();
		if (setting === undefined) { return; }
		const row = this.main.querySelector<HTMLElement>(`[data-setting="${CSS.escape(setting)}"]`);
		const target = row?.querySelector<HTMLElement>(
			typing ? 'input, textarea' : 'input, select, [role="switch"], [role="radio"], button'
		);
		target?.focus();

		if (typing && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) && caret !== null) {
			target.setSelectionRange(caret, caret);
		}
	}

	private replaceSecret(field: SettingField, set: boolean): void {
		const format = this.format;
		const pem = field.path.endsWith('PEM');
		this.localDialog(
			format.text(set ? 'serverSettingsSecretTitle' : 'serverSettingsSecretSetTitle', { name: field.label }),
			field.help,
			[
				{
					kind: 'secret',
					id: 'secret',
					label: field.label,
					required: true,
					pem,
					...(pem ? { hint: format.text('serverSettingsSecretPemHint') } : {})
				},
				{ kind: 'note', id: 'note', text: format.text('serverSettingsSecretNote'), icon: 'status.locked' }
			],
			format.text(set ? 'serverSettingsReplace' : 'serverSettingsSet'),
			(values) => {
				const secret = values.secret;
				if (typeof secret !== 'string' || secret === '') { return; }
				this.draft()?.replaced.add(field.path);
				this.edit(field.path, secret);
			}
		);
	}

	private editMap(field: SettingField, value: unknown): void {
		const format = this.format;
		const entries =
			value !== null && typeof value === 'object' ? Object.entries(value as Record<string, unknown>) : [];
		this.localDialog(
			format.text('serverSettingsItemTitle', { name: field.label }),
			field.help,
			[
				{
					kind: 'longText',
					id: 'entries',
					label: field.label,
					value: entries.map(([key, item]) => `${key} = ${String(item)}`).join('\n'),
					hint: format.text('serverSettingsMapHint'),
					rows: 6
				}
			],
			format.text('serverSettingsApply'),
			(values) => {
				const text = typeof values.entries === 'string' ? values.entries : '';
				const map: Record<string, string> = {};

				for (const line of text.split('\n').map((candidate) => candidate.trim()).filter(Boolean)) {
					const at = line.indexOf('=');
					if (at <= 0) { return { field: 'entries', error: format.text('serverSettingsMapInvalid') }; }
					map[line.slice(0, at).trim()] = line.slice(at + 1).trim();
				}

				this.edit(field.path, map);

				return undefined;
			}
		);
	}

	private editItem(category: SettingsCategorySchema, list: SettingField, item: ListItem | undefined): void {
		const saved = this.saved();
		if (saved === undefined) { return; }
		const format = this.format;
		const fields = itemFields(category.fields, list).filter((field) => field.type !== 'object_list');
		const current = settingValue(this.document(saved), list.path);
		const items = Array.isArray(current) ? (current as ListItem[]) : [];
		const name = item === undefined || fields[0] === undefined ? undefined : this.valueText(fields[0], item[itemKey(fields[0])]);
		const formFields: PageFormField[] = fields.map((field) => {
			const key = itemKey(field);
			const value = item?.[key];

			if (field.type === 'boolean') {
				return { kind: 'check', id: key, label: field.label, value: value === true, hint: field.help };
			}

			if (field.type === 'enum') {
				const choices = (field.allowedValues ?? []).map((choice) => ({ value: choice, label: choice }));

				return {
					kind: 'select',
					id: key,
					label: field.label,
					choices,
					value: String(value ?? choices[0]?.value ?? ''),
					hint: field.help
				};
			}

			const measure = settingMeasure(field);

			if (measure !== undefined) {
				const range = valueRangeWords(this.pageFormat, measure.scale, measure.range, this.countWords(field));
				const hint = [helpWithoutUnit(field.help), range].filter((part) => part !== undefined && part !== '').join(' ');

				return {
					kind: 'value',
					id: key,
					label: field.label,
					...this.pickerOptions(field, measure, value),
					...(hint === '' ? {} : { hint }),
					half: true
				};
			}

			if (field.secret) {
				const stored = typeof value === 'string' && value !== '';

				return {
					kind: 'secret',
					id: key,
					label: field.label,
					...(field.help === undefined ? {} : { hint: field.help }),
					required: !stored,
					pem: field.path.endsWith('PEM'),
					...(stored ? { placeholder: format.text('serverSettingsItemKeep') } : {})
				};
			}

			if (isPem(field)) {
				return {
					kind: 'longText',
					id: key,
					label: field.label,
					...(field.help === undefined ? {} : { hint: field.help }),
					mono: true,
					rows: 4,
					value: typeof value === 'string' ? value : ''
				};
			}

			return {
				kind: 'text',
				id: key,
				label: field.label,
				hint: field.help,
				mono: true,
				value: value === undefined || value === null ? '' : Array.isArray(value) ? value.join(', ') : String(value)
			};
		});
		// The name and the address beside it, as the list shows them.
		const [nameField, addressField] = formFields;
		const placed =
			nameField?.kind === 'text' && addressField?.kind === 'text'
				? [{ ...nameField, half: true }, { ...addressField, half: true }, ...formFields.slice(2)]
				: formFields;
		this.localDialog(
			name === undefined
				? format.text('serverSettingsItemNew', { name: list.label })
				: format.text('serverSettingsItemTitle', { name }),
			list.help,
			placed,
			format.text('serverSettingsApply'),
			(values) => {
				const next: Record<string, unknown> = { ...(item ?? {}) };

				for (const field of fields) {
					const key = itemKey(field);
					const value = values[key];

					const measure = settingMeasure(field);

					if (field.type === 'boolean') {
						next[key] = value === true;
					} else if (measure !== undefined) {
						if (typeof value !== 'number' || value === NOT_SET) {
							// A duration left unset takes the server's default; a count needs a value.
							if (field.type === 'duration') { next[key] = ''; continue; }

							return { field: key, error: format.text('serverSettingsChooseValue') };
						}

						const stored = measure.write(value);
						if (stored === undefined) { return { field: key, error: format.text('serverSettingsNumberInvalid') }; }
						next[key] = stored;
					} else if (field.secret) {
						if (typeof value === 'string') {
							next[key] = value;
							continue;
						}

						// Left empty, the stored secret stays; checked below against what it is bound to.
						next[key] = item?.[key] ?? '';
					} else if (field.type === 'integer' || field.type === 'number') {
						const number = Number(value);

						if (value === undefined || !Number.isFinite(number)) {
							return { field: key, error: format.text('serverSettingsNumberInvalid') };
						}

						next[key] = number;
					} else if (field.type === 'string_list') {
						next[key] = typeof value === 'string' ? value.split(',').map((part) => part.trim()).filter(Boolean) : [];
					} else {
						next[key] = value ?? '';
					}
				}

				// A kept secret is bound to some of its item's fields: changing one needs it again.
				for (const field of fields) {
					const key = itemKey(field);
					if (!field.secret || item === undefined || typeof values[key] === 'string') { continue; }
					if (typeof item[key] !== 'string' || item[key] === '') { continue; }
					const moved = fields.find(
						(peer) =>
							field.destinationFields?.includes(peer.path) === true &&
							JSON.stringify(next[itemKey(peer)] ?? '') !== JSON.stringify(item[itemKey(peer)] ?? '')
					);

					if (moved !== undefined) {
						return {
							field: key,
							error: format.text('serverSettingsSecretAgain', {
								field: inSentence(moved.label),
								secret: inSentence(field.label)
							})
						};
					}
				}

				this.edit(
					list.path,
					item === undefined ? [...items, next] : items.map((candidate) => (sameItem(candidate, item) ? next : candidate))
				);

				return undefined;
			},
			'medium'
		);
	}

	private removeItem(list: SettingField, item: ListItem): void {
		const saved = this.saved();
		if (saved === undefined) { return; }
		const current = settingValue(this.document(saved), list.path);
		const items = Array.isArray(current) ? (current as ListItem[]) : [];
		this.edit(list.path, items.filter((candidate) => !sameItem(candidate, item)));
	}

	/**
	 * A dialog that changes only the draft: Apply closes it with the edit made, and nothing is
	 * sent until Review.
	 */
	private localDialog(
		title: string,
		description: string | undefined,
		fields: readonly PageFormField[],
		confirmLabel: string,
		apply: (
			values: Readonly<Record<string, string | number | boolean | readonly string[] | undefined>>
		) => { readonly field: string; readonly error: string } | undefined | void,
		size: 'small' | 'medium' = 'small'
	): void {
		let failure: { readonly field: string; readonly error: string } | undefined;
		this.instantiationService.createInstance(
			PageFormDialog<{ readonly kind: 'draft' }, AdministrationResponse>,
			{
				title,
				...(description === undefined ? {} : { description }),
				fields,
				confirmLabel,
				confirmIcon: 'action.confirm',
				size,
				submit: (values) => {
					failure = apply(values) ?? undefined;

					return failure ?? { kind: 'draft' };
				},
				summary: () => [],
				onDidComplete: () => undefined,
				preview: () => undefined
			},
			this.changes as never
		);
	}

	// #endregion

	// #region Review, test, history

	private updateButtons(category: SettingsCategorySchema | undefined, saved: Saved | undefined): void {
		const format = this.format;
		const count = category === undefined || saved === undefined ? 0 : this.changedPaths(category, saved).length;
		const editable = category?.editable === true;
		this.discard.element.hidden = count === 0;
		this.history.element.hidden = count > 0 || category === undefined;
		this.test.element.hidden = !editable || category?.testable !== true;
		this.review.element.hidden = !editable;
		this.discard.setState({ label: format.text('settingsDiscard'), disabled: this.working });
		this.test.setState({
			label: format.text('serverSettingsTest'),
			icon: proctorIconFactory('action.test'),
			disabled: this.working
		});
		this.review.setState({
			label: count === 0 ? format.text('serverSettingsReview') : format.counted('serverSettingsReviewCount', count),
			icon: proctorIconFactory('action.confirm'),
			disabled: count === 0 || this.local.size > 0,
			busy: this.working
		});
	}

	private updateButtonsNow(): void {
		this.updateButtons(this.categorySchema(), this.saved());
		const category = this.categorySchema();
		const saved = this.saved();
		if (category !== undefined && saved !== undefined) { this.renderBanner(category, saved); }
	}

	private draftIntent(category: SettingsCategorySchema, saved: Saved) {
		return {
			category: category.category,
			value: JSON.stringify(this.document(saved)),
			expectedRevisions: (this.values.data?.categories ?? []).map((entry) => ({
				category: entry.category,
				revision: entry.revision
			}))
		};
	}

	private setWorking(working: boolean): void {
		this.working = working;
		this.render();
	}

	/** Asks the server what the draft would do; a refused setting shows in place, in its words. */
	private async startReview(): Promise<void> {
		const category = this.categorySchema();
		const saved = this.saved();
		const draft = this.draft();
		if (category === undefined || saved === undefined || draft === undefined || this.working) { return; }
		this.setWorking(true);
		const result = await this.changes.send({ kind: 'previewSettings', ...this.draftIntent(category, saved) }, []);
		if (this._store.isDisposed) { return; }
		this.setWorking(false);

		if (result === 'busy' || result.kind !== 'data' || result.data.resource !== 'settingsPreview') {
			const text = this.changes.describe(result);
			if (text !== '') { this.pane.toast(text, { retry: () => void this.startReview() }); }

			return;
		}

		const preview = result.data.value;

		if (preview.errors.length > 0) {
			draft.errors = new Map(preview.errors.map((error) => [error.path, error.message]));
			this.render();

			return;
		}

		this.openReview(category, saved, preview);
	}

	private openReview(
		category: SettingsCategorySchema,
		saved: Saved,
		preview: AdministrationValue<'settingsPreview'>
	): void {
		const format = this.format;
		const savedDocument = readSettingsDocument(saved.value);
		const document = this.document(saved);
		const paths = this.changedPaths(category, saved);
		const fields = new Map(category.fields.map((field) => [field.path, field]));
		const restart = preview.changes.some((change) => change.apply === 'restart');
		// One change says "It", several "They".
		const one = paths.length === 1;
		const notes = [
			restart
				? format.text(one ? 'serverSettingsReviewRestart' : 'serverSettingsReviewRestartMany', {
					revision: format.count(saved.revision)
				})
				: format.text(one ? 'serverSettingsReviewLiveOne' : 'serverSettingsReviewLive'),
			preview.affectsExams
				? format.text(one ? 'serverSettingsReviewExams' : 'serverSettingsReviewExamsMany')
				: format.text('serverSettingsReviewQuiet')
		];
		const pairs = paths.map((path) => {
			const field = fields.get(path)!;
			const before = this.valueText(field, settingValue(savedDocument, path));
			const after = this.valueText(field, settingValue(document, path));

			return field.secret
				? { label: field.label, value: format.text('serverSettingsReplaced') }
				: { label: field.label, before, value: after, mono: field.type !== 'boolean' && field.format !== 'email' };
		});
		const activity = preview.activity;
		const formFields: PageFormField[] = [
			{
				kind: 'details',
				id: 'changes',
				rows: [
					...pairs,
					...(preview.affectsExams && activity !== undefined
						? [
							{
								label: format.text('serverSettingsReviewNow'),
								value: format.text('serverSettingsReviewActivity', {
									sittings: format.count(activity.openSittings),
									attempts: format.count(activity.activeAttempts),
									environments: format.count(activity.liveEnvironments)
								})
							}
						]
						: [])
				]
			},
			...(preview.affectsExams
				? [
					{
						kind: 'segmented' as const,
						id: 'apply',
						label: format.text('serverSettingsApplyWhen'),
						value: 'idle',
						choices: [
							{ value: 'idle', label: format.text('serverSettingsApplyIdle') },
							{ value: 'now', label: format.text('serverSettingsApplyNow') }
						],
						hints: { idle: format.text('serverSettingsApplyIdleHint') }
					}
				]
				: []),
			...(preview.lockoutRisk
				? [
					{
						kind: 'note' as const,
						id: 'lockout',
						text: format.text('serverSettingsReviewLockout'),
						icon: 'status.attention' as const,
						plain: true,
						tone: 'attention' as const
					}
				]
				: preview.reauthenticate
					? [{ kind: 'note' as const, id: 'confirm', text: format.text('serverSettingsReviewConfirm'), icon: 'status.info' as const, plain: true }]
					: [])
		];
		const intent = this.draftIntent(category, saved);
		this.instantiationService.createInstance(AdminFormDialog, {
			title:
				paths.length === 1
					? format.text('serverSettingsReviewTitleOne', { category: category.label })
					: format.text('serverSettingsReviewTitle', {
						count: format.count(paths.length),
						category: category.label
					}),
			description: notes.join(' '),
			fields: formFields,
			size: 'medium',
			confirmLabel: preview.lockoutRisk
				? format.text('serverSettingsSaveConfirm')
				: format.text(paths.length === 1 ? 'serverSettingsSaveOne' : 'serverSettingsSave'),
			confirmIcon: preview.lockoutRisk ? 'status.verified' : 'action.confirm',
			destructive: preview.lockoutRisk,
			footnote: () =>
				format.text('serverSettingsFootnote', {
					next: format.count(saved.revision + 1),
					current: format.count(saved.revision)
				}),
			submit: (values): AdministrationChangeIntent => ({
				kind: 'saveSettings',
				...intent,
				...(preview.affectsExams ? { applyWhenIdle: values.apply !== 'now' } : {})
			}),
			summary: () => pairs.map((pair) => pair.label),
			onDidComplete: (response) => this.didSave(category, response)
		});
	}

	private didSave(category: SettingsCategorySchema, response: AdministrationResponse): void {
		const format = this.format;
		void this.values.refresh();
		void this.pending.refresh();
		this.latest.delete(category.category);
		if (response.kind !== 'data' || response.data.resource !== 'settingsSaved') { return; }
		const saved = response.data.value;
		this.drafts.delete(category.category);
		this.local.clear();
		this.typing.clear();
		const revision = format.count(saved.revision);
		this.pane.toast(
			saved.pendingId !== undefined
				? format.text('serverSettingsSavedWaiting', { category: category.label })
				: saved.warnings.length > 0
					? format.text('serverSettingsSavedWarning', { category: category.label, revision })
					: format.text('serverSettingsSaved', { category: category.label, revision }),
			saved.warnings.length > 0 ? { body: saved.warnings.join(' ') } : undefined
		);
	}

	private async cancelWaiting(id: string): Promise<void> {
		const result = await this.changes.send({ kind: 'cancelPendingSettings', id }, []);
		if (this._store.isDisposed) { return; }
		const text = this.changes.describe(result);
		this.pane.toast(text === '' ? this.format.text('serverSettingsWaitingCanceled') : text);
		void this.pending.refresh();
	}

	/** Tries the draft from the server that answers; nothing is saved. */
	private async runTest(): Promise<void> {
		const category = this.categorySchema();
		const saved = this.saved();
		if (category === undefined || saved === undefined || this.working) { return; }
		const format = this.format;
		this.setWorking(true);
		const result = await this.changes.send({ kind: 'testSettings', ...this.draftIntent(category, saved) }, []);
		if (this._store.isDisposed) { return; }
		this.setWorking(false);

		if (result === 'busy' || result.kind !== 'data' || result.data.resource !== 'settingsTest') {
			const text = this.changes.describe(result);
			if (text !== '') { this.pane.toast(text, { retry: () => void this.runTest() }); }

			return;
		}

		const test = result.data.value;
		const failed = test.checks.filter((check) => !check.passed).length;
		const fields = new Map(category.fields.map((field) => [field.path, field]));
		this.pane.showSide({
			label: format.text('serverSettingsTestTitle', { category: category.label }),
			render: (host, store) =>
				renderSideRecord(host, store, {
					glyph: { icon: 'action.test' },
					title: format.text('serverSettingsTestTitle', { category: category.label }),
					subtitle: format.text('serverSettingsTestOn', { server: test.testedOn }),
					note: {
						text:
							failed === 0
								? format.counted('serverSettingsTestPassed', test.checks.length)
								: format.text('serverSettingsTestFailed', {
									passed: format.count(test.checks.length - failed),
									count: format.count(test.checks.length)
								}),
						tone: failed === 0 ? 'neutral' : 'failure'
					},
					sections: [
						{
							title: format.text('serverSettingsTestChecks'),
							rows: test.checks.map((check) => ({
								label:
									check.field === undefined
										? format.text('serverSettingsCheckSettings')
										: (fields.get(check.field.replace(/\[[0-9]+\]/gu, '[]'))?.label ?? check.field),
								value: check.message,
								note: {
									text: format.text(check.passed ? 'serverSettingsCheckPassed' : 'serverSettingsCheckFailed'),
									tone: check.passed ? 'neutral' : 'failure'
								}
							}))
						}
					],
					actions: [
						{ label: format.text('serverSettingsTestAgain'), icon: 'action.retry', run: () => void this.runTest() }
					]
				})
		});
	}

	/** Reads who saved the category last, for the record line. */
	private async readLatest(category: SettingsCategory): Promise<void> {
		if (this.latest.has(category)) { return; }
		this.latest.set(category, null);
		const result = await readOnce(this.serverData, { kind: 'settingsHistory', category, limit: 10 });
		if (this._store.isDisposed || result.kind !== 'data') { return; }
		const first = result.value.items[0];
		this.latest.set(category, first ?? null);
		await this.readNames(result.value.items);
		if (!this._store.isDisposed && category === this.category) { this.render(); }
	}

	private async readNames(items: readonly HistoryItem[]): Promise<void> {
		const ids = [...new Set(items.flatMap((item) => (item.authorId === undefined ? [] : [item.authorId])))];

		await Promise.all(
			ids
				.filter((id) => !this.names.has(id))
				.map(async (id) => {
					const user = await readOnce(this.serverData, { kind: 'user', id });
					if (user.kind === 'data') { this.names.set(id, user.value.displayName); }
				})
		);
	}

	private async showHistory(): Promise<void> {
		const category = this.categorySchema();
		const saved = this.saved();
		if (category === undefined || saved === undefined) { return; }
		const format = this.format;
		const result = await readOnce(this.serverData, {
			kind: 'settingsHistory',
			category: category.category,
			limit: 10
		});
		if (this._store.isDisposed) { return; }

		if (result.kind !== 'data') {
			this.pane.toast(format.failure(result.reason), { retry: () => void this.showHistory() });

			return;
		}

		const items = result.value.items;
		await this.readNames(items);
		if (this._store.isDisposed) { return; }
		const labels = new Map(category.fields.map((field) => [field.path, field.label]));
		const previous = items.find((item) => item.revision < saved.revision);
		this.pane.showSide({
			label: format.text('serverSettingsHistoryTitle', { category: category.label }),
			render: (host, store) =>
				renderSideRecord(host, store, {
					glyph: { icon: 'action.history' },
					title: format.text('serverSettingsHistoryTitle', { category: category.label }),
					subtitle: format.counted('serverSettingsHistoryCount', saved.revision),
					note: { text: format.text('serverSettingsHistoryNote') },
					sections: items.map((item) => ({
						title:
							item.revision === saved.revision
								? format.text('serverSettingsHistoryCurrent', { revision: format.count(item.revision) })
								: format.text('serverSettingsHistoryRevision', { revision: format.count(item.revision) }),
						rows: [
							{
								label: format.text('serverSettingsHistoryBy'),
								value: `${this.authorName(item)} · ${format.shortDate(item.createdAt)}`
							},
							{
								label: format.text('serverSettingsHistoryChanged'),
								value:
									item.changedPaths.length === 0
										? format.text('serverSettingsHistoryNothing')
										: item.changedPaths.map((path) => labels.get(path) ?? path).join(', ')
							}
						]
					})),
					actions:
						previous === undefined || !category.editable
							? []
							: [
								{
									label: format.text('serverSettingsRestore', { revision: format.count(previous.revision) }),
									icon: 'action.reset',
									run: () => this.restore(category, saved, previous.revision)
								}
							]
				})
		});
	}

	private authorName(item: HistoryItem): string {
		if (item.authorKind === 'operator') { return this.format.text('serverSettingsHistoryOperator'); }

		return (item.authorId === undefined ? undefined : this.names.get(item.authorId)) ??
			this.format.text('serverSettingsHistoryPerson');
	}

	private restore(category: SettingsCategorySchema, saved: Saved, revision: number): void {
		const format = this.format;
		const store = new DisposableStore();
		store.add(
			this.instantiationService.createInstance(
				AdminConfirmation,
				{
					title: format.text('serverSettingsRestoreTitle', {
						category: category.label,
						revision: format.count(revision)
					}),
					destructive: false,
					message: format.text('serverSettingsRestoreBody', {
						next: format.count(saved.revision + 1),
						current: format.count(saved.revision)
					}),
					confirmLabel: format.text('serverSettingsRestore', { revision: format.count(revision) }),
					confirmIcon: 'action.reset',
					run: () =>
						this.changes.send(
							{
								kind: 'rollbackSettings',
								category: category.category,
								revision,
								expectedRevisions: this.draftIntent(category, saved).expectedRevisions
							},
							[category.label]
						),
					onDidComplete: (response) => {
						this.pane.closeSide();
						void this.values.refresh();
						this.latest.delete(category.category);

						if (response.kind === 'data' && response.data.resource === 'settingsSaved') {
							this.drafts.delete(category.category);
							this.pane.toast(
								format.text('serverSettingsRestored', {
									category: category.label,
									revision: format.count(response.data.value.revision)
								})
							);
						}
					}
				},
				() => store.dispose()
			)
		);
	}

	// #endregion
}
