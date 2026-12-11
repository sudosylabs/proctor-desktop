/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { onUnexpectedError } from '../../../../vs/base/common/errors.js';
import { createElementFactory } from '../../../workbench/documentElements.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import {
	ADMINISTRATION_PAGE_SIZE,
	type AdministrationChangeIntent,
	type AdministrationValue,
	type AdministrationIntentOf,
	descriptionMaxLength
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { PageTable } from '../../pages/pageTable.js';
import { PageSection, type PageRowAction, type PageRowModel } from '../../pages/pageSection.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { renderDetails } from '../../pages/pageDetails.js';
import {
	AdminFormDialog,
	type AdminFormField,
	type AdminFormValues
} from '../widgets/adminFormDialog.js';
import { AdminList, type AdminListItem } from '../widgets/adminList.js';
import { PageTabs } from '../../pages/pageTabs.js';
import { PageMenuButton } from '../../pages/rowMenuButton.js';
import { readOnce, readPages } from '../widgets/adminReads.js';
import { UnitTree, type AdminUnit } from './unitTree.js';
import './media/structurePage.css';

/** How each kind of unit is named. */
const KIND_TEXT: Readonly<Record<AdminUnit['kind'], AdministrationText>> = {
	faculty: 'structureKindFaculty',
	school: 'structureKindSchool',
	department: 'structureKindDepartment',
	office: 'structureKindOffice',
	other: 'structureKindOther'
};

type Programme = AdministrationValue<'unitProgrammes'>['items'][number];
type Level = AdministrationValue<'programmeLevels'>['items'][number];

/** A short name is an identifier-like label; the server checks it, this only trims it. */
function naming(values: AdminFormValues): {
	readonly name: string;
	readonly displayName: string;
	readonly description?: string;
} {
	const description = values.description as string | undefined;

	return {
		name: values.name as string,
		displayName: values.displayName as string,
		...(description === undefined ? {} : { description })
	};
}

/**
 * How the institution is organised: academic units as a tree, and for the chosen unit its
 * details, programmes with their levels, and its classes. Creating, renaming and archiving each
 * is one change the server may refuse; archiving refuses while something remains inside.
 */
export class StructurePage extends Disposable implements PageView {
	private readonly tree: UnitTree;
	private readonly treeNote: HTMLElement;
	private readonly details: PageSection;
	private readonly programmes: PageSection;
	private readonly programmeTable: PageTable<Programme>;
	private readonly levels: PageSection;
	private readonly classes = this._register(new MutableDisposable<AdminList<'unitClasses'>>());
	private readonly members = this._register(new MutableDisposable<AdminList<'unitMembers'>>());
	private readonly membersHost: HTMLElement;
	private readonly memberAction = this._register(new MutableDisposable());
	private readonly views: PageTabs<'contents' | 'members'>;
	private readonly classesHost: HTMLElement;
	private readonly classAction = this._register(new MutableDisposable());
	private readonly menu: PageMenuButton;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private unit: AdminUnit | undefined;
	private programmeList: readonly Programme[] = [];
	private programme: Programme | undefined;
	private levelsByProgramme = new Map<string, readonly Level[]>();
	private periodNames = new Map<string, string>();
	private periods: Promise<void> | undefined;
	/** The institution's period running today, whose classes a unit lists; none between periods. */
	private currentPeriod: { readonly id: string; readonly name: string } | undefined;
	private periodChoices: readonly { readonly value: string; readonly label: string }[] = [];
	private visible = false;
	private sequence = 0;
	private memberName = '';

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const periods = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('structurePeriods'),
				icon: proctorIconFactory('admin.periods')
			})
		);
		this._register(periods.onDidRequest(() => navigation.selectAdministrationPage('periods')));
		this.menu = this._register(
			this.instantiationService.createInstance(
				PageMenuButton,
				headerActions,
				format.text('classMore'),
				() => this.unitActions()
			)
		);
		this.menu.element.hidden = true;

		const $ = createElementFactory(body.ownerDocument);
		const aside = $('aside.prctr-admin-structure__aside', {
			attrs: { 'aria-label': format.text('structureUnits') }
		});
		const asideHeader = $(
			'div.prctr-admin-structure__aside-header',
			{},
			$('span.prctr-admin-structure__aside-title', {
				textContent: format.text('structureUnits')
			})
		);
		aside.append(asideHeader);
		const newUnit = this._register(
			new ButtonControl(asideHeader, {
				variant: 'ghost',
				size: 'small',
				label: '',
				accessibleLabel: format.text('structureNewUnit'),
				icon: proctorIconFactory('action.add', 16)
			})
		);
		this._register(newUnit.onDidRequest(() => this.createUnit(undefined)));
		this.tree = this._register(
			this.instantiationService.createInstance(
				UnitTree, aside, format.text('structureUnits'), (unit) =>
				unit.people === undefined
					? undefined
					: format.count(unit.people.members) + (unit.people.membersAtLeast ? '+' : '')
			)
		);
		this.treeNote = $('p.prctr-admin-structure__aside-note', { hidden: true });
		aside.append(this.treeNote);
		const main = $('div.prctr-admin-structure__main');
		body.append($('div.prctr-admin-structure', {}, aside, main));

		this.details = this._register(
			instantiationService.createInstance(PageSection, main, {
				title: format.text('structureChooseUnit')
			})
		);
		this.details.setState({ kind: 'ready' }, false);
		this.programmes = this._register(
			instantiationService.createInstance(PageSection, main, {
				title: format.text('structureProgrammes'),
				action: { label: format.text('structureNewProgramme'), icon: 'action.add' },
				plain: true
			})
		);
		this.programmeTable = this._register(
			new PageTable<Programme>(this.programmes.content, {
				label: format.text('structureProgrammes'),
				rowId: (programme) => programme.id,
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
						label: format.text('structureProgrammeColumn'),
						cell: (programme) => ({
							kind: 'text',
							primary: programme.displayName,
							secondary: programme.description,
							strong: true
						})
					},
					{
						label: format.text('structureYearsColumn'),
						width: '64px',
						align: 'end',
						cell: (programme) => ({
							kind: 'text',
							primary: this.counted(
								programme.levelCount ??
								this.levelsByProgramme.get(programme.id)?.length ??
								0,
								programme.levelCountAtLeast
							),
							mono: true
						})
					},
					{
						label: format.text('structureClassCountColumn'),
						width: '72px',
						align: 'end',
						cell: (programme) =>
							programme.classCount === undefined
								? { kind: 'text', primary: '—', quiet: true }
								: {
									kind: 'text',
									primary: this.counted(programme.classCount, programme.classCountAtLeast),
									mono: true
								}
					},
					{
						label: format.text('structureStudentsColumn'),
						width: '80px',
						align: 'end',
						// Shown only to a viewer who can see the classes' members.
						cell: (programme) =>
							programme.studentCount === undefined
								? { kind: 'text', primary: '—', quiet: true }
								: {
									kind: 'text',
									primary: this.counted(
										programme.studentCount,
										programme.studentCountAtLeast
									),
									mono: true
								}
					}
				],
				actions: {
					menu: pane.menu,
					label: (programme) =>
						format.text('structureProgrammeActions', { name: programme.displayName }),
					actions: (programme) => this.programmeActions(programme)
				}
			})
		);
		this.views = this._register(
			new PageTabs(
				main,
				format.text('structureViews'),
				[
					{ id: 'contents', label: format.text('structureTabContents') },
					{ id: 'members', label: format.text('structureTabMembers') }
				],
				'contents'
			)
		);
		this._register(this.views.onDidChange(() => this.showView()));
		main.append(this.programmes.element);
		this._register(this.programmes.onDidRequestAction(() => this.createProgramme()));
		this.levels = this._register(
			instantiationService.createInstance(PageSection, main, {
				title: '',
				action: { label: format.text('structureNewLevel'), icon: 'action.add' }
			})
		);
		this._register(this.levels.onDidRequestAction(() => this.createLevel()));
		this.classesHost = $('div');
		this.membersHost = $('div');
		main.append(this.classesHost, this.membersHost);
		this.views.setPanel('contents', this.classesHost);
		this.views.setPanel('members', this.membersHost);
		this._register(this.tree.onDidSelect((unit) => void this.showUnit(unit)));
		void this.showUnit(undefined);
	}

	setVisible(visible: boolean): void {
		const first = visible && !this.visible;
		this.visible = visible;
		this.classes.value?.setActive(visible && this.views.value === 'contents');
		this.members.value?.setActive(visible && this.views.value === 'members');
		if (first) { void this.loadTree(); }
	}

	private async loadTree(): Promise<void> {
		this.treeNote.hidden = true;
		this.periods ??= this.loadPeriods().catch(onUnexpectedError).finally(() => { this.periods = undefined; });
		const result = await this.tree.load();
		if (this._store.isDisposed) { return; }

		if (result === 'empty') { this.note(this.format.text('structureNoUnits')); }
		else if (result !== 'ready') { this.note(this.format.failure(result.failure)); }
		else if (this.unit === undefined) {
			const first = this.tree.element.querySelector<HTMLElement>('[role="treeitem"]');
			if (first?.dataset.unitId !== undefined) { this.tree.select(first.dataset.unitId); }
		}
	}

	private async loadPeriods(): Promise<void> {
		const periods = await readPages(this.serverData, 'academicPeriods', {}, 100);
		if (this._store.isDisposed) { return; }

		if (periods.kind === 'data') {
			const live = periods.value.items.filter((period) => period.archivedAt === undefined);
			this.periodNames = new Map(
				periods.value.items.map((period) => [period.id, period.displayName])
			);
			const now = this.format.now();
			const running = live
				.filter((period) => period.startAt <= now && now < period.endAt)
				.sort(
					(first, second) =>
						Number(second.ownerType === 'institution') -
						Number(first.ownerType === 'institution')
				)[0];
			this.currentPeriod =
				running === undefined ? undefined : { id: running.id, name: running.displayName };
			this.periodChoices = live.map((period) => ({
				value: period.id,
				label: period.displayName
			}));
		}
	}

	private note(text: string): void {
		this.treeNote.textContent = text;
		this.treeNote.hidden = false;
	}

	// #region The chosen unit

	/** Each tab counts what it holds, from the first page's totals. */
	private async loadCounts(unit: AdminUnit, serial: number): Promise<void> {
		const total = async (
			intent:
				| AdministrationIntentOf<'unitMembers'>
				| AdministrationIntentOf<'unitClasses'>
				| AdministrationIntentOf<'unitProgrammes'>
		) => {
			const result = await readOnce(this.serverData, intent);
			if (result.kind !== 'data') { return undefined; }
			const page = result.value as {
				readonly total?: number;
				readonly totalAtLeast?: boolean;
			};

			return page.total === undefined
				? undefined
				: { count: page.total, atLeast: page.totalAtLeast === true };
		};

		const limit = ADMINISTRATION_PAGE_SIZE;
		const [members, classes, programmes] = await Promise.all([
			total({ kind: 'unitMembers', unitId: unit.id, limit }),
			total({
				kind: 'unitClasses',
				unitId: unit.id,
				limit,
				...(this.currentPeriod === undefined ? {} : { academicPeriodId: this.currentPeriod.id })
			}),
			total({ kind: 'unitProgrammes', unitId: unit.id, limit })
		]);
		if (this._store.isDisposed || serial !== this.sequence) { return; }
		const text = (count: { count: number; atLeast: boolean } | undefined) =>
			count === undefined
				? undefined
				: this.format.count(count.count) + (count.atLeast ? '+' : '');
		this.views.setCount('members', text(members));

		if (classes !== undefined && programmes !== undefined) { this.renderUnitDetails(unit, { classes, programmes }); }

		this.views.setCount(
			'contents',
			classes === undefined || programmes === undefined
				? undefined
				: text({
					count: classes.count + programmes.count,
					atLeast: classes.atLeast || programmes.atLeast
				})
		);
	}

	private async showUnit(unit: AdminUnit | undefined): Promise<void> {
		const serial = ++this.sequence;
		this.unit = unit;
		this.programme = undefined;
		const chosen = unit !== undefined;
		this.views.element.hidden = !chosen;
		this.levels.hidden = true;
		this.menu.element.hidden = !chosen;

		if (unit === undefined) {
			this.details.setActions([]);
			this.details.setHeading(this.format.text('structureChooseUnit'));
			this.details.content.replaceChildren();
			this.classes.clear();
			this.members.clear();
			this.programmes.hidden = true;
			this.classesHost.hidden = true;
			this.membersHost.hidden = true;

			return;
		}

		this.views.setCount('contents', undefined);
		this.views.setCount('members', undefined);
		this.showMembers(unit);
		this.details.setHeading(unit.displayName, unit.description || undefined);
		this.details.setActions([
			{
				label: this.format.text('structureEdit'),
				icon: 'action.edit',
				run: () => this.editUnit(unit)
			},
			{
				label: this.format.text('structureAddSubUnit'),
				icon: 'action.add',
				run: () => this.createUnit(unit)
			}
		]);
		this.renderUnitDetails(unit, undefined);
		this.classAction.clear();
		this.classes.clear();
		this.showView();
		// Read alongside the period wait; a selection that is replaced meanwhile still settles it.
		const programmes = this.loadProgrammes(serial).catch(onUnexpectedError);

		// Only the class scope and its counts need the current period.
		await this.periods;
		if (this._store.isDisposed || serial !== this.sequence) { return; }
		void this.loadCounts(unit, serial);
		const period = this.currentPeriod;
		this.classes.value = this.instantiationService.createInstance(
			AdminList<'unitClasses'>,
			this.classesHost,
			'unitClasses',
			{
				unitId: unit.id,
				...(period === undefined ? {} : { academicPeriodId: period.id })
			},
			{
				title:
					period === undefined
						? this.format.text('structureClasses')
						: this.format.text('structureClassesIn', { period: period.name }),
				fixedPageSize: true,
				label: this.format.text('structureClasses'),
				action: { label: this.format.text('structureNewClass'), icon: 'action.add' },
				columns: [
					{
						label: this.format.text('structureClassColumn'),
						width: '36%',
						sort: { key: 'name', first: 'asc' },
						cell: (klass) => ({
							kind: 'text',
							primary: klass.displayName,
							strong: true
						})
					},
					{
						label: this.format.text('structureLevelColumn'),
						width: '220px',
						cell: (klass) => ({ kind: 'text', primary: this.levelName(klass.levelId) })
					},
					// Between periods the list holds every period's classes, so it names each one's.
					...(period === undefined
						? [
							{
								label: this.format.text('structurePeriodColumn'),
								cell: (klass: AdministrationValue<'class'>) => ({
									kind: 'text' as const,
									primary: this.periodNames.get(klass.academicPeriodId) ?? ''
								})
							}
						]
						: []),
					{
						label: this.format.text('structureStudentsColumn'),
						width: '104px',
						align: 'end',
						priority: 2,
						foldLabel: true,
						// Shown only to a viewer who can see the class's members.
						cell: (klass) =>
							klass.studentCount === undefined
								? { kind: 'empty' }
								: {
									kind: 'text',
									primary:
										this.format.count(klass.studentCount) +
										(klass.studentCountAtLeast === true ? '+' : ''),
									mono: true,
									quiet: true
								}
					}
				],
				rowId: (klass) => klass.id,
				rowName: (klass) => klass.displayName,
				sorting: {
					initial: { key: 'name', dir: 'asc' },
					params: (sort) => ({ dir: sort.dir })
				},
				open: (klass) => this.navigation.selectAdministrationPage('class', klass.id),
				actions: (klass) => [
					{
						label: this.format.text('userOpen'),
						icon: 'action.openExternal',
						run: () => this.navigation.selectAdministrationPage('class', klass.id)
					},
					{
						label: this.format.text('structureArchive'),
						icon: 'action.delete',
						destructive: true,
						run: () =>
							this.archive(
								klass.displayName,
								{
									kind: 'archiveClass',
									id: klass.id,
									expectedRevision: klass.revision
								},
								() => void this.classes.value?.refresh()
							)
					}
				],
				empty: {
					title: this.format.text('structureClassesEmptyTitle', {
						unit: unit.displayName
					}),
					secondary: {
						label: this.format.text('structureNewClass'),
						icon: 'action.add',
						run: () => this.createClass()
					}
				}
			}
		);
		this.classAction.value = this.classes.value.onDidRequestAction(() => this.createClass());
		this.showView();
		await programmes;
	}

	/** Shows the chosen tab's view of the unit. */
	private showView(): void {
		const members = this.views.value === 'members';
		const chosen = this.unit !== undefined;
		this.programmes.hidden = !chosen || members;
		this.levels.hidden = !chosen || members || this.programme === undefined;
		this.classesHost.hidden = !chosen || members;
		this.membersHost.hidden = !chosen || !members;
		this.classes.value?.setActive(this.visible && !members);
		this.members.value?.setActive(this.visible && members);
	}

	private showMembers(unit: AdminUnit): void {
		this.members.value = this.instantiationService.createInstance(
			AdminList<'unitMembers'>,
			this.membersHost,
			'unitMembers',
			{ unitId: unit.id },
			{
				title: this.format.text('unitMembers'),
				description: this.format.text('unitMembersDescription'),
				label: this.format.text('unitMembers'),
				action: { label: this.format.text('unitAddMember'), icon: 'action.invite' },
				columns: [
					{
						label: this.format.text('unitMemberColumn'),
						min: 240,
						sort: { key: 'name', first: 'asc' },
						cell: (member) => {
							const contact = member.user.email ?? member.user.username;
							const disabled =
								member.disabledAt === undefined
									? undefined
									: this.format.text('userDisabled');

							return {
								kind: 'person',
								name: this.unitMemberName(member),
								detail:
									contact === undefined
										? disabled
										: disabled === undefined
											? contact
											: this.format.text('unitMemberDetailDisabled', {
												contact,
												disabled
											})
							};
						}
					},
					{
						label: this.format.text('unitRolesHere'),
						width: '200px',
						priority: 3,
						cell: (member) => ({
							kind: 'text',
							primary:
								member.rolesHere === undefined
									? this.format.text('usersNoRole')
									: member.rolesHere.length === 0
										? this.format.text('unitNoRoleHere')
										: member.rolesHere
											.map((role) => role.displayName)
											.join(', ') +
										((member.rolesHereMore ?? 0) > 0
											? ` +${this.format.count(member.rolesHereMore!)}`
											: ''),
							quiet: true
						})
					},
					{
						label: this.format.text('unitSince'),
						width: '110px',
						align: 'end',
						priority: 2,
						sort: { key: 'since', first: 'asc' },
						cell: (member) => ({
							kind: 'text',
							primary: this.format.date(member.startAt),
							mono: true,
							quiet: true
						})
					}
				],
				rowId: (member) => member.id,
				rowName: (member) => this.unitMemberName(member),
				sorting: {
					initial: { key: 'since', dir: 'asc' },
					params: (sort) => ({ sort: sort.key as 'since' | 'name', dir: sort.dir })
				},
				open: (member) => this.navigation.selectAdministrationPage('user', member.userId),
				actions: (member) => [
					{
						label: this.format.text('userOpen'),
						icon: 'action.openExternal',
						run: () => this.navigation.selectAdministrationPage('user', member.userId)
					},
					{
						label: this.format.text('unitEndMember'),
						icon: 'action.end',
						destructive: true,
						run: () => this.endMember(member)
					}
				],
				empty: {
					title: this.format.text('unitMembersEmptyTitle'),
					text: this.format.text('unitMembersEmpty'),
					secondary: {
						label: this.format.text('unitAddMember'),
						icon: 'action.invite',
						run: () => this.addMember(unit)
					}
				}
			}
		);
		this.memberAction.value = this.members.value.onDidRequestAction(() => this.addMember(unit));
	}

	private addMember(unit: AdminUnit): void {
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('unitAddMemberTitle', { unit: unit.displayName }),
			description: this.format.text('unitAddMemberBody'),
			size: 'small',
			fields: [
				{
					kind: 'text',
					id: 'person',
					label: this.format.text('unitAddMemberField'),
					required: true
				}
			],
			confirmLabel: this.format.text('unitAddMember'),
			confirmIcon: 'action.invite',
			submit: async (values) => {
				const wanted = String(values.person).trim();
				const found = await readOnce(this.serverData, {
					kind: 'users',
					q: wanted.slice(0, 100),
					limit: 10
				});
				const user =
					found.kind === 'data'
						? found.value.items.find(
							(candidate) =>
								candidate.username.toLowerCase() === wanted.toLowerCase() ||
								candidate.email?.toLowerCase() === wanted.toLowerCase()
						)
						: undefined;

				if (user === undefined) { return { field: 'person', error: this.format.text('unitAddMemberNotFound') }; }

				this.memberName = user.displayName;

				return { kind: 'addUnitMember', unitId: unit.id, userId: user.id };
			},
			summary: () => [this.format.text('unitAddMember'), unit.displayName],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('unitMemberAdded', { name: this.memberName })
				);
				void this.members.value?.refresh();
			}
		});
	}

	/** A removed account keeps its row but has no name. */
	private unitMemberName(member: AdminListItem<'unitMembers'>): string {
		return member.user.displayName ?? this.format.text('unitMemberFormer');
	}

	private endMember(member: AdminListItem<'unitMembers'>): void {
		const name = this.unitMemberName(member);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('unitEndMemberTitle', { name }),
				message: this.format.text('unitEndMemberBody'),
				confirmLabel: this.format.text('unitEndMemberConfirm'),
				confirmIcon: 'action.end',
				destructive: true,
				run: () =>
					this.changes.send({ kind: 'endUnitMember', id: member.id }, [
						this.format.text('unitEndMemberConfirm'),
						name
					]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('unitMemberEnded', { name })
					);
					void this.members.value?.refresh();
				}
			},
			() => this.members.value?.focusRow(member.id)
		);
	}

	/**
	 * The unit's facts as the board lists them: its type, where it sits, who belongs, what it
	 * holds once counted, and who administers it. A fact the viewer may not see is left out.
	 */
	private renderUnitDetails(
		unit: AdminUnit,
		owns:
			| {
				readonly classes: { readonly count: number; readonly atLeast: boolean };
				readonly programmes: { readonly count: number; readonly atLeast: boolean };
			}
			| undefined
	): void {
		const counted = (
			key: AdministrationText,
			value: { readonly count: number; readonly atLeast: boolean }
		) =>
			value.atLeast
				? this.format.text(key, { count: `${this.format.count(value.count)}+` })
				: this.format.counted(key, value.count);
		const people = unit.people;
		const administrators = unit.administrators;
		const names = administrators?.first.map(
			(person) => person.displayName ?? this.format.text('unitMemberFormer')
		);
		renderDetails(this.details.content, [
			{
				label: this.format.text('structureKind'),
				value: this.format.text(KIND_TEXT[unit.kind])
			},
			{ label: this.format.text('structureMachineName'), value: unit.name, mono: true },
			{
				label: this.format.text('structurePartOf'),
				value:
					unit.parentId === undefined
						? this.format.text('structureTopLevel')
						: (this.tree.unit(unit.parentId)?.displayName ??
							this.format.text('userScopeUnit'))
			},
			...(people === undefined
				? []
				: [
					{
						label: this.format.text('structurePeople'),
						value:
							people.members === 0
								? this.format.text('structurePeopleNone')
								: this.format.text('structurePeopleValue', {
									count:
										this.format.count(people.members) +
										(people.membersAtLeast ? '+' : ''),
									// Each group that has anyone, as people say it; some are in several.
									groups: this.format.listPlain(
										(
											[
												[
													'structureStudents',
													people.students,
													people.studentsAtLeast
												],
												[
													'structureTeachers',
													people.teachers,
													people.teachersAtLeast
												],
												[
													'structureStaffCount',
													people.staff,
													people.staffAtLeast
												]
											] as const
										)
											.filter(([, count]) => count > 0)
											.map(([key, count, atLeast]) =>
												counted(key, { count, atLeast })
											)
									)
								})
					}
				]),
			...(owns === undefined
				? []
				: [
					{
						label: this.format.text('structureOwns'),
						value:
							owns.programmes.count === 0 && owns.classes.count === 0
								? this.format.text('structureOwnsNone')
								: this.format.text(
									this.currentPeriod === undefined
										? 'structureOwnsValue'
										: 'structureOwnsValueIn',
									{
										programmes: counted(
											'structureProgrammeCount',
											owns.programmes
										),
										classes: counted('structureClassCount', owns.classes),
										period: this.currentPeriod?.name ?? ''
									}
								)
					}
				]),
			...(administrators === undefined || names === undefined
				? []
				: [
					{
						label: this.format.text('structureAdministrators'),
						value:
							names.length === 0
								? this.format.text('structureAdministratorsNone')
								: administrators.more > 0
									? this.format.text('structureAdministratorsMore', {
										names: this.format.listPlain(names),
										count: this.format.count(administrators.more)
									})
									: this.format.listPlain(names)
					}
				])
		]);
	}

	/** The chosen unit's less common actions, in the page header's menu. */
	private unitActions(): readonly PageRowAction[] {
		const unit = this.unit;
		if (unit === undefined) { return []; }

		return [
			{
				label: this.format.text('structureArchiveUnit'),
				icon: 'action.delete',
				destructive: true,
				run: () =>
					this.archive(
						unit.displayName,
						{ kind: 'archiveUnit', id: unit.id, expectedRevision: unit.revision },
						() => {
							void this.tree.reloadChildren(unit.parentId);
							void this.showUnit(undefined);
						}
					)
			}
		];
	}

	private async loadProgrammes(serial = this.sequence): Promise<void> {
		const unit = this.unit;
		if (unit === undefined) { return; }
		this.programmes.setState({ kind: 'loading' }, false);
		const programmes = await readPages(
			this.serverData,
			'unitProgrammes',
			{ unitId: unit.id },
			100
		);
		if (this._store.isDisposed || serial !== this.sequence) { return; }

		if (programmes.kind === 'failure') {
			this.programmes.setState(
				{ kind: 'failed', reason: programmes.reason },
				false,
				() => void this.loadProgrammes()
			);

			return;
		}

		this.programmeList = programmes.value.items.filter(
			(programme) => programme.archivedAt === undefined
		);
		const levels = await Promise.all(
			this.programmeList.map((programme) =>
				readPages(this.serverData, 'programmeLevels', { programmeId: programme.id }, 100)
			)
		);
		if (this._store.isDisposed || serial !== this.sequence) { return; }
		this.levelsByProgramme = new Map(
			this.programmeList.map((programme, index) => {
				const result = levels[index]!;

				return [
					programme.id,
					result.kind === 'data'
						? result.value.items.filter((level) => level.archivedAt === undefined)
						: []
				];
			})
		);
		this.renderProgrammes();
		// Class rows name their level, which is known only now.
		this.classes.value?.redraw();
	}

	private renderProgrammes(): void {
		this.programmes.setState(
			{ kind: 'ready' },
			this.programmeList.length === 0
				? {
					title: this.format.text('structureProgrammesEmptyTitle', {
						unit: this.unit?.displayName ?? ''
					}),
					secondary: {
						label: this.format.text('structureNewProgramme'),
						icon: 'action.add',
						run: () => this.createProgramme()
					}
				}
				: false
		);
		this.programmeTable.setItems(this.programmeList);
		this.programmeTable.element.hidden = this.programmeList.length === 0;
		// An empty list offers New programme itself, so the heading does only beside programmes.
		this.programmes.setAction(this.programmeList.length > 0);

		if (this.programme !== undefined) { this.showLevels(this.programmeList.find((p) => p.id === this.programme!.id)); }
	}

	private programmeActions(programme: Programme): PageRowAction[] {
		return [
			{
				label: this.format.text('structureLevels'),
				icon: 'action.forward',
				run: () => this.showLevels(programme)
			},
			{
				label: this.format.text('structureRename'),
				icon: 'action.edit',
				run: () => this.rename(programme, 'updateProgramme')
			},
			{
				label: this.format.text('structureArchive'),
				icon: 'action.delete',
				destructive: true,
				run: () =>
					this.archive(
						programme.displayName,
						{
							kind: 'archiveProgramme',
							id: programme.id,
							expectedRevision: programme.revision
						},
						() => void this.loadProgrammes()
					)
			}
		];
	}

	private showLevels(programme: Programme | undefined): void {
		this.programme = programme;
		this.levels.hidden = programme === undefined;
		if (programme === undefined) { return; }
		const levels = this.levelsByProgramme.get(programme.id) ?? [];
		this.levels.setHeading(
			this.format.text('structureLevelsTitle', { programme: programme.displayName })
		);
		this.levels.setAction(true);
		this.levels.setState(
			{ kind: 'ready' },
			levels.length === 0
				? {
					title: this.format.text('structureLevelsEmptyTitle'),
					secondary: {
						label: this.format.text('structureNewLevel'),
						icon: 'action.add',
						run: () => this.createLevel()
					}
				}
				: false
		);
		this.levels.setRows(
			levels.map((level): PageRowModel => ({
				id: level.id,
				glyph: 'admin.structure',
				title: level.displayName,
				detail: level.description || level.displayName,
				actions: [
					{
						label: this.format.text('structureRename'),
						icon: 'action.edit',
						run: () => this.rename(level, 'updateLevel')
					},
					{
						label: this.format.text('structureArchive'),
						icon: 'action.delete',
						destructive: true,
						run: () =>
							this.archive(
								level.displayName,
								{
									kind: 'archiveLevel',
									id: level.id,
									expectedRevision: level.revision
								},
								() => void this.loadProgrammes()
							)
					}
				]
			}))
		);
		this.levels.focusHeading();
	}

	/** A count the server stopped at its bound reads with a plus: "10,000+". */
	private counted(count: number, atLeast: boolean | undefined): string {
		return this.format.count(count) + (atLeast === true ? '+' : '');
	}

	private levelName(levelId: string): string {
		for (const [programmeId, levels] of this.levelsByProgramme) {
			const level = levels.find((candidate) => candidate.id === levelId);

			if (level !== undefined) {
				const programme = this.programmeList.find(
					(candidate) => candidate.id === programmeId
				);

				return programme === undefined
					? level.displayName
					: this.format.join(programme.displayName, level.displayName);
			}
		}

		return '';
	}

	// #endregion

	// #region Changes

	private namingFields(current?: {
		readonly name: string;
		readonly displayName: string;
		readonly description: string;
	}): AdminFormField[] {
		return [
			{
				kind: 'text',
				id: 'displayName',
				label: this.format.text('structureDisplayName'),
				value: current?.displayName ?? '',
				required: true
			},
			{
				kind: 'text',
				id: 'name',
				label: this.format.text('structureName'),
				value: current?.name ?? '',
				required: true,
				hint: this.format.text('structureNameHint')
			},
			{
				kind: 'longText',
				id: 'description',
				label: this.format.text('structureDescriptionField'),
				value: current?.description ?? '',
				rows: 2,
				maximum: descriptionMaxLength,
				hint: this.format.text('structureOptional')
			}
		];
	}

	private form(
		title: string,
		confirm: 'structureCreate' | 'structureSave',
		fields: readonly AdminFormField[],
		submit: (values: AdminFormValues) => AdministrationChangeIntent,
		after: () => void,
		words: { readonly description?: string; readonly confirm?: string } = {}
	): void {
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title,
			...(words.description === undefined ? {} : { description: words.description }),
			fields,
			confirmLabel: words.confirm ?? this.format.text(confirm),
			confirmIcon: confirm === 'structureCreate' ? 'action.add' : 'action.confirm',
			submit,
			summary: (values) => [String(values.displayName ?? title)],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('structureSaved', { name: title })
				);
				after();
			}
		});
	}

	private createUnit(parent: AdminUnit | undefined): void {
		this.form(
			parent === undefined
				? this.format.text('structureNewUnitTitle')
				: this.format.text('structureSubUnitTitle', { name: parent.displayName }),
			'structureCreate',
			this.namingFields(),
			(values) =>
				parent === undefined
					? { kind: 'createRootUnit', ...naming(values) }
					: { kind: 'createChildUnit', parentId: parent.id, ...naming(values) },
			() => void this.tree.reloadChildren(parent?.id),
			{
				description: this.format.text('structureNewUnitDescription'),
				confirm: this.format.text('structureCreateUnit')
			}
		);
	}

	private editUnit(unit: AdminUnit): void {
		this.form(
			this.format.text('structureEditUnitTitle', { name: unit.displayName }),
			'structureSave',
			this.namingFields(unit),
			(values) => ({
				kind: 'updateUnit',
				id: unit.id,
				expectedRevision: unit.revision,
				...naming(values)
			}),
			() => void this.tree.reloadChildren(unit.parentId).then(() => this.tree.select(unit.id))
		);
	}

	private createProgramme(): void {
		const unit = this.unit;
		if (unit === undefined) { return; }
		this.form(
			this.format.text('structureNewProgrammeTitle', { name: unit.displayName }),
			'structureCreate',
			this.namingFields(),
			(values) => ({ kind: 'createProgramme', unitId: unit.id, ...naming(values) }),
			() => void this.loadProgrammes()
		);
	}

	private createLevel(): void {
		const programme = this.programme;
		if (programme === undefined) { return; }
		this.form(
			this.format.text('structureNewLevelTitle', { name: programme.displayName }),
			'structureCreate',
			this.namingFields(),
			(values) => ({ kind: 'createLevel', programmeId: programme.id, ...naming(values) }),
			() => void this.loadProgrammes()
		);
	}

	private rename(record: Programme | Level, kind: 'updateProgramme' | 'updateLevel'): void {
		this.form(
			this.format.text('structureRenameTitle', { name: record.displayName }),
			'structureSave',
			this.namingFields(record),
			(values) => ({
				kind,
				id: record.id,
				expectedRevision: record.revision,
				...naming(values)
			}),
			() => void this.loadProgrammes()
		);
	}

	private createClass(): void {
		const unit = this.unit;
		if (unit === undefined) { return; }
		const levels = this.programmeList.flatMap((programme) =>
			(this.levelsByProgramme.get(programme.id) ?? []).map((level) => ({
				value: level.id,
				label: this.format.join(programme.displayName, level.displayName)
			}))
		);

		if (levels.length === 0 || this.periodChoices.length === 0) {
			this.pane.toast(this.format.text('structureNeedsLevel'));

			return;
		}

		this.form(
			this.format.text('structureNewClassTitle', { name: unit.displayName }),
			'structureCreate',
			[
				...this.namingFields(),
				{
					kind: 'select',
					id: 'levelId',
					label: this.format.text('structureLevel'),
					choices: levels,
					value: levels[0]!.value
				},
				{
					kind: 'select',
					id: 'academicPeriodId',
					label: this.format.text('structurePeriod'),
					choices: this.periodChoices,
					value: this.periodChoices[0]!.value
				}
			],
			(values) => ({
				kind: 'createClass',
				levelId: values.levelId as string,
				academicPeriodId: values.academicPeriodId as string,
				...naming(values)
			}),
			() => void this.classes.value?.refresh()
		);
	}

	private archive(name: string, intent: AdministrationChangeIntent, after: () => void): void {
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('structureArchiveTitle', { name }),
				message: this.format.text('structureArchiveBody'),
				confirmLabel: this.format.text('structureArchiveConfirm'),
				confirmIcon: 'action.delete',
				destructive: true,
				run: () => this.changes.send(intent, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('structureArchived', { name })
					);
					after();
				}
			},
			() => this.pane.focusPage()
		);
	}

	// #endregion
}
