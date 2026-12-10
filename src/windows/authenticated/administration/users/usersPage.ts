/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Disposable, MutableDisposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import {
	ADMINISTRATION_PAGE_SIZE,
	affiliationKinds,
	type AdministrationIntentOf
} from '../../../../shared/administration/administrationProtocol.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../../../shared/theme/proctorIcons.js';
import type { PageView } from '../../pages/pagePane.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import type { PageDetail } from '../../pages/pageDetails.js';
import { InviteDialog } from '../invitations/inviteDialog.js';
import { PageFilters } from '../../pages/pageFilters.js';
import type { PageFilterPill } from '../../pages/pageFilterPill.js';
import {
	AdminList,
	type AdminCell,
	type AdminListItem,
	type AdminListQuery
} from '../widgets/adminList.js';
import { readOnce, readPages, readUnitTree } from '../widgets/adminReads.js';
import { BulkUserChanges } from './bulkUserChanges.js';
import { PageMenuButton } from '../../pages/rowMenuButton.js';
import { UserActions, type AdminUser } from './userActions.js';
import { renderSideRecord } from '../../pages/pageSideRecord.js';
import { initialsOf } from '../widgets/adminList.js';
import { SaveViewDialog } from './saveViewDialog.js';
import { PageTabs } from '../../pages/pageTabs.js';
import { createElementFactory } from '../../../workbench/documentElements.js';
import {
	MAX_SAVED_USER_VIEWS,
	type SavedUserFilter
} from '../../../../shared/settings/administrationLists.js';
import { IAdministrationListsService } from '../../../../shared/administration/administrationLists.js';
import { AdminPhotos } from '../widgets/adminPhotos.js';
import './media/usersPage.css';

type Status = 'active' | 'disabled' | 'any';
type LastActive = 'any' | 'never' | 'recent' | 'idle';
const DAY = 86_400_000;
type AffiliationKind = (typeof affiliationKinds)[number];

const ANY = 'any';
const EVERYONE = 'everyone';
/** How many saved views show as tabs; the rest are under "N more". */
const VIEW_TABS = 4;
/** Below this width the selection bar keeps only its count, one menu and Clear selection. */
const COMPACT_BAR = 560;
export const AFFILIATION_TEXT: Readonly<Record<AffiliationKind, AdministrationText>> = {
	student: 'affiliationStudent',
	teacher: 'affiliationTeacher',
	staff: 'affiliationStaff',
	external: 'affiliationExternal'
};

/** The Users subject a role's page opens with: its role, as "role:⟨id⟩". */
export const ROLE_SUBJECT = 'role:';

/** Everyone with an account, found by name, email or username, ten at a time. */
export class UsersPage extends Disposable implements PageView {
	private readonly list: AdminList<'users'>;
	private readonly filters: PageFilters;
	private readonly unit: PageFilterPill<string>;
	private readonly status: PageFilterPill<Status>;
	private readonly role: PageFilterPill<string>;
	/** The role a role's page opened this list for, until the role choices load. */
	private openedRole: string | undefined;
	private institutionWide: boolean | undefined;
	private checkedLegacyReach = false;
	private readonly search: HTMLInputElement;
	private readonly affiliation: PageFilterPill<AffiliationKind | typeof ANY>;
	private readonly lastActive: PageFilterPill<LastActive>;
	/** Everyone the filters match is chosen, not only the page shown. */
	private everyoneChosen = false;
	private readonly viewsHost: HTMLElement;
	private readonly tabsHolder: HTMLElement;
	private readonly viewTools: HTMLElement;
	private readonly saveView: ButtonControl;
	/** Where Save as view would be once the most views are kept. */
	private readonly viewsFull: HTMLElement;
	/** The views past the tabs, as a menu. */
	private readonly moreViews: ButtonControl;
	/** Reset and Save changes beside the tabs, while a view's filters differ from what it keeps. */
	private readonly viewChanges: HTMLElement;
	private readonly viewTabs = this._register(new MutableDisposable<PageTabs<string>>());
	private readonly viewDialog = this._register(new MutableDisposable<SaveViewDialog>());
	/** The tab shown: Everyone, or a saved view by its place. */
	private currentView = EVERYONE;
	/** Each saved view's count, by its name, read once it is shown. */
	private readonly viewCounts = new Map<string, string>();
	private readonly bulk: BulkUserChanges;
	private enableButton: ButtonControl | undefined;
	private disableButton: ButtonControl | undefined;
	private readonly invite = this._register(new MutableDisposable<InviteDialog>());
	private query: AdminListQuery<'users'> = { includeDisabled: true };
	/** Custom pictures for people shown recently. */
	private readonly photos: AdminPhotos;
	private userActions!: UserActions;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAdministrationListsService private readonly lists: IAdministrationListsService
	) {
		super();
		const importButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('usersImport'),
				icon: proctorIconFactory('action.upload')
			})
		);
		this._register(
			importButton.onDidRequest(() => navigation.selectAdministrationPage('imports'))
		);
		const inviteButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('usersInvite'),
				icon: proctorIconFactory('action.invite')
			})
		);
		this._register(inviteButton.onDidRequest(() => this.openInvite()));

		// Saved views are tabs above the filters, each a set of filters with its own count.
		const $ = createElementFactory(body.ownerDocument);
		this.tabsHolder = $('div.prctr-admin-users-views__tabs');
		this.viewTools = $('div.prctr-admin-users-views', { data: { part: 'tools' } });
		this.viewsHost = $('div.prctr-admin-users-views', {}, this.tabsHolder);
		body.append(this.viewsHost);
		this.saveView = this._register(
			new ButtonControl(this.viewTools, {
				variant: 'ghost',
				size: 'small',
				label: format.text('viewsSaveAs'),
				icon: proctorIconFactory('action.saveView', 14)
			})
		);
		this.viewsFull = $('span.prctr-admin-users-views__full', { hidden: true });
		this.viewTools.append(this.viewsFull);
		const moreHost = $('div.prctr-admin-users-views__more');
		this.moreViews = this._register(
			new ButtonControl(moreHost, {
				variant: 'ghost',
				size: 'small',
				label: '',
				trailingIcon: proctorIconFactory('action.expand', 12)
			})
		);
		this.moreViews.element.setAttribute('aria-haspopup', 'menu');
		this.viewChanges = $('div.prctr-admin-users-views__changes', { hidden: true });
		const reset = this._register(
			new ButtonControl(this.viewChanges, {
				variant: 'ghost',
				size: 'small',
				label: format.text('viewsReset')
			})
		);
		const saveChanges = this._register(
			new ButtonControl(this.viewChanges, {
				variant: 'secondary',
				size: 'small',
				label: format.text('viewsSaveChanges')
			})
		);
		this.viewsHost.append(moreHost, this.viewChanges);
		this._register(this.saveView.onDidRequest(() => this.openSaveView()));
		this._register(this.moreViews.onDidRequest(() => this.openMoreViews()));
		this._register(reset.onDidRequest(() => this.applyView(this.currentView)));
		this._register(saveChanges.onDidRequest(() => void this.saveViewChanges()));
		this._register(this.lists.onDidChange(() => this.renderViews()));
		this.filters = this._register(instantiationService.createInstance(PageFilters, body));
		const filters = this.filters;
		// Save as view ends the filter row.
		filters.element.append(this.viewTools);
		this.search = filters.addSearch(format.text('usersFind'), (q) => this.setQuery({ q }), { clearImmediately: true });
		this.status = filters.addSelect<Status>(
			format.text('usersStatus'),
			'status.success',
			this.statusChoices(false),
			'any',
			(status) =>
				// Only an Institution-wide viewer may ask for disabled accounts alone.
				this.setQuery(
					status === 'disabled'
						? { state: 'disabled', includeDisabled: undefined }
						: { state: undefined, includeDisabled: status === 'any' ? true : undefined }
				)
		);
		this.affiliation = filters.addSelect<AffiliationKind | typeof ANY>(
			format.text('usersAffiliation'),
			'admin.roles',
			[
				{ value: ANY, label: format.text('usersAffiliationAny') },
				...affiliationKinds.map((kind) => ({
					value: kind,
					label: format.text(AFFILIATION_TEXT[kind])
				}))
			],
			ANY,
			(kind) => this.setQuery({ affiliation: kind === ANY ? undefined : [kind] })
		);
		this.unit = filters.addSelect<string>(
			format.text('usersUnit'),
			'area.administration',
			[{ value: ANY, label: format.text('usersUnitAny') }],
			ANY,
			(unit) => this.setQuery({ academicUnitId: unit === ANY ? undefined : unit }),
			{ find: format.text('usersUnitFind') }
		);
		this.role = filters.addSelect<string>(
			format.text('usersRole'),
			'admin.roles',
			[{ value: ANY, label: format.text('usersRoleAny') }],
			ANY,
			(role) => this.setQuery({ roleIds: role === ANY ? undefined : [role] }),
			{ more: true }
		);
		this.lastActive = filters.addSelect<LastActive>(
			format.text('usersColumnLastActive'),
			'status.time',
			[
				{ value: 'any', label: format.text('usersLastActiveAny') },
				{ value: 'never', label: format.text('usersLastActiveNever') },
				{ value: 'recent', label: format.text('usersLastActiveRecent') },
				{ value: 'idle', label: format.text('usersLastActiveIdle') }
			],
			'any',
			(choice) => this.setLastActive(choice),
			{ more: true }
		);
		filters.addMoreFilters(format.text('usersMoreFilters'));
		filters.setMoreFiltersAvailable(false);
		const actions = (this.userActions = this._register(
			instantiationService.createInstance(
				UserActions,
				() => void this.list.refresh(),
				(id) => this.list.focusRow(id)
			)
		));
		this.bulk = this._register(
			instantiationService.createInstance(BulkUserChanges, () => {
				this.list.clearSelection();
				void this.list.refresh();
			})
		);
		this.createSelectionBar(format);
		this.photos = this._register(instantiationService.createInstance(AdminPhotos));
		this.list = this._register(
			instantiationService.createInstance(AdminList<'users'>, body, 'users', this.query, {
				label: format.text('usersTable'),
				filters: this.filters,
				selectable: true,
				loadOnShow: true,
				columns: [
					{
						label: format.text('usersColumnPerson'),
						sort: { key: 'name', first: 'asc' },
						cell: (user) => {
							const photo = this.userPhoto(user);

							return {
								kind: 'person',
								name: user.displayName,
								quiet: user.disabledAt !== undefined,
								detail: user.email ?? user.username,
								...(photo === undefined ? {} : { photo })
							};
						}
					},
					{
						label: format.text('usersAffiliation'),
						width: '220px',
						cell: (user) => this.affiliationCell(user)
					},
					{
						label: format.text('usersColumnRoles'),
						width: '190px',
						priority: 4,
						cell: (user) => ({ kind: 'text', primary: this.roles(user) })
					},
					{
						label: format.text('usersColumnLastActive'),
						width: '120px',
						align: 'end',
						priority: 2,
						sort: {
							key: 'last_active',
							first: 'desc',
							available: () => this.list?.pageData?.institutionWide ?? this.institutionWide ?? false
						},
						foldLabel: true,
						cell: (user) => ({
							kind: 'text',
							quiet: true,
							primary:
								user.lastActivityAt === undefined
									? format.text('usersNeverActive')
									: format.relativeStandalone(user.lastActivityAt)
						})
					},
					{
						label: format.text('usersColumnStatus'),
						width: '76px',
						cell: (user) =>
							user.disabledAt === undefined
								? {
									kind: 'status',
									text: format.text('userActive'),
									tone: 'neutral'
								}
								: {
									kind: 'status',
									text: format.text('userDisabled'),
									tone: 'ink'
								}
					}
				],
				rowId: (user) => user.id,
				rowName: (user) => user.displayName,
				sorting: {
					initial: { key: 'name', dir: 'asc' },
					params: (sort) => ({
						sort: sort.key as 'name' | 'last_active',
						dir: sort.dir
					})
				},
				// A row opens the person beside the list; Open full page goes to their page.
				open: (user) => this.showUser(user),
				actions: (user) => actions.for(user, true),
				icon: 'admin.users',
				empty: {
					title: format.text('usersEmpty'),
					text: format.text('usersEmptyText'),
					action: {
						label: format.text('usersInvite'),
						icon: 'action.invite',
						run: () => this.openInvite()
					}
				},
				filteredEmpty: format.text('usersNoMatch')
			})
		);
		this._register(this.list.onDidChangeSelection((users) => this.showSelection(users)));
		this._register(this.list.onDidLoad((users) => {
			// The server already identifies the default SVG. This table displays initials for it.
			for (const user of users) {
				if (user.photoKind === 'default') { this.photos.forget(user.id); }
			}

			this.photos.load(users.filter((user) => user.photoKind !== 'default').map((user) => user.id));
		}));
		this._register(this.photos.onDidChange((id) => {
			const user = this.list.rows.find((row) => row.id === id);
			if (user !== undefined) { this.list.setRowPhoto(id, user.displayName, this.userPhoto(user)); }
		}));
		void this.loadUnits();
		this._register(this.list.onDidLoad(() => {
			void this.loadReach(this.list.pageData?.institutionWide);
			this.updateViewTools();
		}));
		void this.lists.ready.then(() => this.renderViews());
		// Opened from a role's "See who has it": the list starts narrowed to that role.
		const subject = navigation.administration.subject;

		if (navigation.administration.page === 'users' && subject?.startsWith(ROLE_SUBJECT)) {
			this.openedRole = subject.slice(ROLE_SUBJECT.length);
			this.setQuery({ roleIds: [this.openedRole] });
		}
	}

	// #region Saved views

	private renderViews(): void {
		if (this._store.isDisposed) { return; }
		const views = this.lists.userViews;

		if (this.currentView !== EVERYONE && Number(this.currentView) >= views.length) { this.currentView = EVERYONE; }

		const shown = this.shownViews();
		const tabs = new PageTabs<string>(
			this.tabsHolder,
			this.format.text('viewsLabel'),
			[
				{ id: EVERYONE, label: this.format.text('viewsEveryone') },
				...shown.map((index) => ({ id: String(index), label: views[index]!.name }))
			],
			this.currentView
		);
		this.tabsHolder.replaceChildren(tabs.element);
		tabs.onDidChange((id) => this.applyView(id));
		tabs.onDidRequestMenu(({ id, anchor }) => this.openViewMenu(id, anchor));

		for (const index of shown) { tabs.setHasMenu(String(index), this.format.text('viewsMenu')); }

		this.viewTabs.value = tabs;
		const total = this.list.totalCount;

		if (total !== undefined) { tabs.setCount(EVERYONE, this.format.count(total.count) + (total.atLeast ? '+' : '')); }

		views.forEach((view, index) => {
			const known = this.viewCounts.get(view.name);

			if (known !== undefined) { tabs.setCount(String(index), known); }
			else { void this.countView(view.filter, view.name, String(index)); }
		});
		const hidden = views.length - shown.length;
		this.moreViews.element.hidden = hidden === 0;
		this.moreViews.setState({
			label: this.format.text('viewsMore', { count: hidden }),
			trailingIcon: proctorIconFactory('action.expand', 12)
		});
		this.updateViewTools();
	}

	/**
	 * The saved views shown as tabs, by place: the first few, with the chosen one in the last
	 * place when it is further on. The rest are under "N more".
	 */
	private shownViews(): number[] {
		const views = this.lists.userViews;
		const shown = views.slice(0, VIEW_TABS).map((_, index) => index);
		const current = this.currentView === EVERYONE ? -1 : Number(this.currentView);

		if (current >= VIEW_TABS) { shown[VIEW_TABS - 1] = current; }

		return shown;
	}

	private async countView(filter: SavedUserFilter, name: string, id: string): Promise<void> {
		const read = await readOnce(this.serverData, {
			...this.queryFor(filter),
			kind: 'users',
			limit: ADMINISTRATION_PAGE_SIZE
		} as Parameters<typeof readOnce<'users'>>[1]);

		if (this._store.isDisposed || read.kind !== 'data' || read.value.total === undefined) { return; }

		const text =
			this.format.count(read.value.total) + (read.value.totalAtLeast === true ? '+' : '');
		this.viewCounts.set(name, text);
		this.viewTabs.value?.setCount(id, text);
	}

	/**
	 * Save as view while filters are set on Everyone, or the limit where it would be. On a view,
	 * a dot and Reset / Save changes while its filters differ from what it keeps.
	 */
	private updateViewTools(): void {
		const views = this.lists.userViews;
		const filtered = Object.keys(this.savedFilter()).length > 0;
		const onView = this.currentView !== EVERYONE;
		const full = views.length >= MAX_SAVED_USER_VIEWS;
		// Save as view stays on Everyone, as the boards draw it; saving needs a filter set.
		this.saveView.element.hidden = onView || full;
		this.saveView.setState({
			label: this.format.text('viewsSaveAs'),
			icon: proctorIconFactory('action.saveView', 14),
			disabled: !filtered
		});
		this.viewsFull.hidden = onView || !full;
		this.viewsFull.textContent = this.format.text('viewsFull', { count: MAX_SAVED_USER_VIEWS });
		const changed = onView && this.viewChanged();
		this.viewChanges.hidden = !changed;

		for (const index of views.keys()) {
			const id = String(index);
			this.viewTabs.value?.setMark(
				id,
				id === this.currentView && changed ? this.format.text('viewsChanged') : undefined
			);
		}

		if (this.currentView === EVERYONE) {
			const total = this.list.totalCount;

			if (total !== undefined) {
				this.viewTabs.value?.setCount(
					EVERYONE,
					this.format.count(total.count) + (total.atLeast ? '+' : '')
				);
			}
		}
	}

	/** Whether the filters now set differ from what the view shown keeps. */
	private viewChanged(): boolean {
		const view = this.lists.userViews[Number(this.currentView)];
		if (view === undefined) { return false; }
		const kept = view.filter;
		const now = this.savedFilter();

		return (
			(kept.q ?? '') !== (now.q ?? '') ||
			(kept.affiliation?.[0] ?? ANY) !== (now.affiliation?.[0] ?? ANY) ||
			(kept.academicUnitId ?? ANY) !== (now.academicUnitId ?? ANY) ||
			(kept.roleIds?.[0] ?? ANY) !== (now.roleIds?.[0] ?? ANY) ||
			(kept.status ?? 'any') !== (now.status ?? 'any') ||
			(kept.lastActive ?? 'any') !== (now.lastActive ?? 'any')
		);
	}

	/** The Users filters now set, as a saved view keeps them. */
	private savedFilter(): SavedUserFilter {
		const q = this.search.value.trim();
		const status = this.status.value;

		return {
			...(q === '' ? {} : { q }),
			...(this.affiliation.value === ANY ? {} : { affiliation: [this.affiliation.value] }),
			...(this.unit.value === ANY ? {} : { academicUnitId: this.unit.value }),
			...(this.role.value === ANY ? {} : { roleIds: [this.role.value] }),
			...(status === 'any' ? {} : { status }),
			...(this.lastActive.value === 'any' ? {} : { lastActive: this.lastActive.value })
		};
	}

	private queryFor(filter: SavedUserFilter): AdminListQuery<'users'> {
		const now = this.format.now();

		return {
			...(filter.q === undefined ? {} : { q: filter.q }),
			...(filter.affiliation === undefined ? {} : { affiliation: filter.affiliation }),
			...(filter.academicUnitId === undefined
				? {}
				: { academicUnitId: filter.academicUnitId }),
			...(filter.roleIds === undefined ? {} : { roleIds: filter.roleIds }),
			// Everyone, whatever their status, unless the view narrows it.
			...(filter.status === 'disabled'
				? { state: 'disabled' as const }
				: filter.status === 'active'
					? {}
					: { includeDisabled: true }),
			...(filter.lastActive === 'never' ? { neverSignedIn: true } : {}),
			...(filter.lastActive === 'recent' ? { lastActiveAfter: now - 30 * DAY } : {}),
			...(filter.lastActive === 'idle' ? { lastActiveBefore: now - 90 * DAY } : {})
		};
	}

	/** Shows a tab: its filters fill the bar and the list reads from its first page. */
	private applyView(id: string): void {
		this.currentView = id;
		const filter = id === EVERYONE ? {} : (this.lists.userViews[Number(id)]?.filter ?? {});
		this.search.value = filter.q ?? '';
		this.status.setValue(filter.status ?? 'any');
		this.affiliation.setValue(filter.affiliation?.[0] ?? ANY);
		this.unit.setValue(filter.academicUnitId ?? ANY);
		this.role.setValue(filter.roleIds?.[0] ?? ANY);
		this.lastActive.setValue(filter.lastActive ?? 'any');
		this.query = this.queryFor(filter);
		this.list.setQuery(this.query);
		this.updateViewTools();
	}

	private openSaveView(): void {
		const filter = this.savedFilter();
		this.viewDialog.value = this.instantiationService.createInstance(
			SaveViewDialog,
			this.filterDetails(),
			async (name) => {
				const views = [...this.lists.userViews, { name, filter }];
				const saved = await this.lists.setUserViews(views);

				if (saved && !this._store.isDisposed) {
					this.currentView = String(views.length - 1);
					this.renderViews();
				}

				return saved;
			},
			undefined
		);
	}

	/** A view's menu, from its tab: Rename…, Save changes, Save as new view…, Remove view. */
	private openViewMenu(id: string, anchor: HTMLElement): void {
		const index = Number(id);
		const view = this.lists.userViews[index];
		if (view === undefined) { return; }
		const changed = this.viewChanged();
		const full = this.lists.userViews.length >= MAX_SAVED_USER_VIEWS;
		this.pane.menu.show(
			anchor,
			[
				{
					label: this.format.text('viewsRename'),
					icon: proctorIconFactory('action.edit', 16),
					run: () => this.openRenameView(index)
				},
				{
					label: this.format.text('viewsSaveChanges'),
					icon: proctorIconFactory('action.confirm', 16),
					enabled: changed,
					run: () => void this.saveViewChanges()
				},
				{
					label: this.format.text('viewsSaveAsNew'),
					icon: proctorIconFactory('action.add', 16),
					enabled: changed && !full,
					run: () => this.openSaveView()
				},
				{
					label: this.format.text('viewsRemove'),
					icon: proctorIconFactory('action.delete', 16),
					separatorBefore: true,
					destructive: true,
					run: () => void this.removeView(index)
				}
			],
			view.name
		);
	}

	/** The saved views past the tabs, each with its count. */
	private openMoreViews(): void {
		const views = this.lists.userViews;
		const shown = new Set(this.shownViews());
		this.pane.menu.show(
			this.moreViews.element,
			views.flatMap((view, index) =>
				shown.has(index)
					? []
					: [
						{
							label: view.name,
							...(this.viewCounts.has(view.name) ? { hint: this.viewCounts.get(view.name)! } : {}),
							run: () => {
								this.applyView(String(index));
								this.renderViews();
							}
						}
					]
			),
			this.format.text('viewsMoreLabel')
		);
	}

	private openRenameView(index: number): void {
		const view = this.lists.userViews[index];
		if (view === undefined) { return; }
		this.viewDialog.value = this.instantiationService.createInstance(
			SaveViewDialog,
			[],
			async (name) => {
				const views = this.lists.userViews.map((candidate, place) =>
					place === index ? { ...candidate, name } : candidate
				);
				const saved = await this.lists.setUserViews(views);

				if (saved && !this._store.isDisposed) { this.renderViews(); }

				return saved;
			},
			view.name
		);
	}

	/** Keeps the filters now set in the view shown. */
	private async saveViewChanges(): Promise<void> {
		const index = Number(this.currentView);
		const view = this.lists.userViews[index];
		if (view === undefined) { return; }
		const filter = this.savedFilter();
		const views = this.lists.userViews.map((candidate, place) =>
			place === index ? { ...candidate, filter } : candidate
		);
		const saved = await this.lists.setUserViews(views);
		if (this._store.isDisposed) { return; }
		this.viewCounts.delete(view.name);

		if (!saved) {
			this.pane.toast(this.format.text('viewsNotSaved'));

			return;
		}

		this.renderViews();
	}

	/** Removes a view, with Undo in the toast that says so. */
	private async removeView(index: number): Promise<void> {
		const before = this.lists.userViews;
		const view = before[index];
		if (view === undefined) { return; }
		const removed = await this.lists.setUserViews(before.filter((_, place) => place !== index));
		if (this._store.isDisposed) { return; }

		if (!removed) {
			this.pane.toast(this.format.text('viewsNotSaved'));

			return;
		}

		this.applyView(EVERYONE);
		this.renderViews();
		this.pane.toastUndo(this.format.text('viewsRemoved', { name: view.name }), () => {
			const views = [...this.lists.userViews];
			views.splice(Math.min(index, views.length), 0, view);
			void this.lists.setUserViews(views.slice(0, MAX_SAVED_USER_VIEWS)).then((restored) => {
				if (this._store.isDisposed) { return; }

				if (!restored) {
					this.pane.toast(this.format.text('viewsNotSaved'));

					return;
				}

				this.applyView(String(Math.min(index, views.length - 1)));
				this.renderViews();
			});
		});
	}

	// #endregion

	private statusChoices(wide: boolean) {
		return [
			{ value: 'active' as const, label: this.format.text('usersStatusActive') },
			...(wide
				? [{ value: 'disabled' as const, label: this.format.text('usersStatusDisabled') }]
				: []),
			{ value: 'any' as const, label: this.format.text('usersStatusAny') }
		];
	}

	/** The directory reports the visibility it used to authorize the current page. */
	private async loadReach(wide: boolean | undefined): Promise<void> {
		const legacy = wide === undefined;

		if (wide === undefined) {
			// Older servers omit the visibility header. Probe them once, as before.
			if (this.checkedLegacyReach) { return; }
			this.checkedLegacyReach = true;
			const probe = await readOnce(this.serverData, { kind: 'users', limit: ADMINISTRATION_PAGE_SIZE, neverSignedIn: true });
			// A newer directory answer takes precedence over an outstanding probe.
			if (this._store.isDisposed || this.list.pageData?.institutionWide !== undefined) { return; }
			wide = probe.kind === 'data';
		}

		if (wide === this.institutionWide) { return; }
		const wasWide = this.institutionWide === true;
		this.institutionWide = wide;
		this.status.setChoices(this.statusChoices(wide), this.status.value);
		this.filters.setMoreFiltersAvailable(wide);
		// Current servers supply the sort permission before the table draws its header.
		if (legacy && wide !== wasWide) { this.list.redraw(); }
		if (!wide && this.openedRole === undefined) { return; }

		const roles = await readPages(this.serverData, 'roles', {});
		if (this._store.isDisposed || this.institutionWide !== wide || roles.kind !== 'data') { return; }
		// A scoped administrator has no More filters, but opened from a role still sees the
		// pill that narrows the list, offering only that role and the way back to everyone.
		const offered = roles.value.items.filter((role) => wide || role.id === this.openedRole);
		this.role.setChoices(
			[
				{ value: ANY, label: this.format.text('usersRoleAny') },
				...offered.map((role) => ({ value: role.id, label: role.displayName }))
			],
			this.openedRole ?? this.role.value
		);
		if (this.openedRole !== undefined) { this.filters.showFilter(this.role); }
		this.openedRole = undefined;
	}

	private setLastActive(choice: LastActive): void {
		const now = this.format.now();
		this.setQuery({
			neverSignedIn: choice === 'never' ? true : undefined,
			lastActiveAfter: choice === 'recent' ? now - 30 * DAY : undefined,
			lastActiveBefore: choice === 'idle' ? now - 90 * DAY : undefined
		});
	}

	private createSelectionBar(format: IAdministrationFormatService): void {
		const host = this.filters.selectionActions;

		const button = (
			label: string,
			icon: ProctorIconId,
			run: (users: readonly AdminUser[]) => void,
			variant: 'secondary' | 'dangerGhost' = 'secondary',
			everyone?: 'enrol' | 'grant' | 'signOut' | 'disable' | 'enable'
		): ButtonControl => {
			const control = this._register(
				new ButtonControl(host, {
					variant,
					size: 'small',
					label,
					icon: proctorIconFactory(icon, 14)
				})
			);
			this._register(
				control.onDidRequest(() =>
					this.everyoneChosen && everyone !== undefined
						? this.changeEveryone(everyone)
						: run(this.list.selection)
				)
			);

			return control;
		};

		button(
			format.text('usersBulkEnrol'),
			'object.student',
			(users) => this.bulk.enrol(users),
			'secondary',
			'enrol'
		);
		button(
			format.text('usersBulkGrant'),
			'admin.roles',
			(users) => this.bulk.grant(users),
			'secondary',
			'grant'
		);
		// The less used changes give way to ⋯ when the bar is narrow, so it never wraps.
		const signOut = (users: readonly AdminUser[]): void => this.bulk.signOut(users);
		const enable = (users: readonly AdminUser[]): void =>
			this.bulk.enable(users.filter((user) => user.disabledAt !== undefined));
		const disable = (users: readonly AdminUser[]): void =>
			this.bulk.disable(users.filter((user) => user.disabledAt === undefined));
		button(
			format.text('usersBulkSignOut'),
			'action.signOut',
			signOut,
			'secondary',
			'signOut'
		).element.dataset.secondary = 'true';
		this.enableButton = button(
			format.text('usersBulkEnable'),
			'action.enable',
			enable,
			'secondary',
			'enable'
		);
		this.enableButton.element.dataset.secondary = 'true';
		this.disableButton = button(
			format.text('usersBulkDisable'),
			'action.end',
			disable,
			'dangerGhost',
			'disable'
		);
		this.disableButton.element.dataset.secondary = 'true';
		const more = this._register(
			this.instantiationService.createInstance(
				PageMenuButton,
				host,
				format.text('usersBulkMore'),
				() => {
					const users = this.list.selection;
					// Very narrow, as at 200% zoom, every change is in this menu.
					const compact = this.filters.element.clientWidth < COMPACT_BAR;

					return [
						...(compact
							? [
								{
									label: format.text('usersBulkEnrol'),
									icon: 'object.student' as const,
									run: () => this.bulk.enrol(users)
								},
								{
									label: format.text('usersBulkGrant'),
									icon: 'admin.roles' as const,
									run: () => this.bulk.grant(users)
								}
							]
							: []),
						{
							label: format.text('usersBulkSignOut'),
							icon: 'action.signOut' as const,
							run: () => signOut(users)
						},
						...(users.some((user) => user.disabledAt !== undefined)
							? [
								{
									label: format.text('usersBulkEnable'),
									icon: 'action.enable' as const,
									run: () => enable(users)
								}
							]
							: []),
						...(users.some((user) => user.disabledAt === undefined)
							? [
								{
									label: format.text('usersBulkDisable'),
									icon: 'action.end' as const,
									destructive: true,
									run: () => disable(users)
								}
							]
							: [])
					];
				}
			)
		);
		more.element.dataset.overflow = 'true';
		const clear = this._register(
			new ButtonControl(host, {
				variant: 'ghost',
				size: 'small',
				label: format.text('usersBulkClear'),
				icon: proctorIconFactory('action.close', 14)
			})
		);
		// The bar leaves with the selection, so focus goes to the checkbox that chooses a page.
		clear.element.dataset.keep = 'true';
		this._register(
			clear.onDidRequest(() => {
				this.list.clearSelection();
				this.list.focusPageAll();
			})
		);
	}

	private showSelection(users: readonly AdminUser[]): void {
		if (users.length === 0) {
			this.everyoneChosen = false;
			this.filters.setSelection(undefined);
			this.filters.setSelectionLink(undefined);

			return;
		}

		const total = this.list.totalCount;

		if (this.everyoneChosen && total !== undefined) {
			// Every change applies to everyone matching; the server checks each person first.
			const all = this.format.count(total.count) + (total.atLeast ? '+' : '');
			this.filters.setSelection(
				this.format.text('usersAllMatching', { count: all }),
				this.format.text('usersAllMatching', { count: all })
			);
			this.filters.setSelectionLink(undefined);
			this.enableButton!.element.hidden = false;
			this.disableButton!.element.hidden = false;

			return;
		}

		// A whole page chosen from a longer list offers everyone the filters match.
		const wholePage = users.length === this.list.rows.length;
		this.filters.setSelectionLink(
			wholePage && total !== undefined && total.count > users.length
				? this.format.text('usersSelectAllMatching', {
					count: this.format.count(total.count) + (total.atLeast ? '+' : '')
				})
				: undefined,
			() => {
				this.everyoneChosen = true;
				this.showSelection(this.list.selection);
			}
		);
		this.filters.setSelection(
			this.format.counted('usersSelected', users.length),
			this.format.counted('usersSelectionLabel', users.length)
		);
		this.enableButton!.element.hidden = !users.some((user) => user.disabledAt !== undefined);
		this.disableButton!.element.hidden = !users.some((user) => user.disabledAt === undefined);
	}

	/** Everyone the filters match, as the server's directory filter. */
	private directoryFilter(): AdministrationIntentOf<'createAcademicPreview'>['filter'] {
		const query = this.query;

		return {
			...(query.q === undefined ? {} : { q: query.q }),
			...(query.affiliation === undefined ? {} : { affiliation: query.affiliation }),
			...(query.academicUnitId === undefined ? {} : { academicUnitId: query.academicUnitId }),
			...(query.roleIds === undefined ? {} : { roleIds: query.roleIds }),
			// The list shows active accounts unless it was asked for every status.
			...(query.state !== undefined
				? { state: query.state }
				: query.includeDisabled === true
					? {}
					: { state: 'active' as const }),
			...(query.neverSignedIn === undefined ? {} : { neverSignedIn: query.neverSignedIn }),
			...(query.lastActiveAfter === undefined
				? {}
				: { lastActiveAfter: query.lastActiveAfter }),
			...(query.lastActiveBefore === undefined
				? {}
				: { lastActiveBefore: query.lastActiveBefore })
		};
	}

	/** The filters in words, as the check of a change for everyone shows them. */
	/** The filters shown in words, as in "Active · Student · Physics", or Everyone. */
	private filterWords(): string {
		const search = this.format.text('viewsSearch');

		return this.filterDetails()
			.map((detail) => (detail.label === search ? `“${detail.value}”` : detail.value))
			.join(' · ');
	}

	/** The filters shown, each by its name and value, as a saved view lists them. */
	private filterDetails(): readonly PageDetail[] {
		const chosen = <T extends string>(
			label: AdministrationText,
			select: PageFilterPill<T>,
			none: T | ''
		): PageDetail[] =>
			select.value === none || select.element.closest('[hidden]') !== null
				? []
				: [
					{
						label: this.format.text(label),
						value: select.valueLabel
					}
				];
		const query = this.search.value.trim();
		const details = [
			...(query === '' ? [] : [{ label: this.format.text('viewsSearch'), value: query }]),
			...chosen('usersStatus', this.status, ''),
			...chosen('usersAffiliation', this.affiliation, ANY),
			...chosen('usersUnit', this.unit, ANY),
			...chosen('usersRole', this.role, ANY),
			...chosen('usersColumnLastActive', this.lastActive, 'any')
		].filter((detail) => detail.value !== '');

		return details.length === 0
			? [
				{
					label: this.format.text('viewsFilters'),
					value: this.format.text('usersEveryone')
				}
			]
			: details;
	}

	private changeEveryone(kind: 'enrol' | 'grant' | 'signOut' | 'disable' | 'enable'): void {
		const total = this.list.totalCount;
		if (total === undefined) { return; }
		this.bulk.everyone(kind, this.directoryFilter(), total.count, this.filterWords());
	}

	private userPhoto(user: AdminListItem<'users'>): string | undefined {
		return user.photoKind === 'default' ? undefined : this.photos.get(user.id);
	}

	private showUser(user: AdminListItem<'users'>): void {
		const format = this.format;
		const summary = user.summary;
		const kinds =
			summary === undefined || summary.affiliations.length === 0
				? undefined
				: summary.affiliations
					.map((affiliation) => format.text(AFFILIATION_TEXT[affiliation.kind]))
					.join(', ');
		const state = format.text(user.disabledAt === undefined ? 'userActive' : 'userDisabled');
		const photo = this.userPhoto(user);
		this.list.setCurrent(user.id);
		this.pane.showSide({
			label: user.displayName,
			openFull: () => this.navigation.selectAdministrationPage('user', user.id),
			onDidClose: () => this.list.setCurrent(undefined),
			render: (host, store) =>
				renderSideRecord(host, store, {
					photo: {
						...(photo === undefined ? {} : { src: photo }),
						initials: initialsOf(user.displayName)
					},
					title: user.displayName,
					subtitle: [user.username, kinds, state].filter(Boolean).join(' · '),
					sections: [
						{
							title: format.text('usersPanelAccount'),
							rows: [
								{
									label: format.text('userEmail'),
									value: user.email ?? '—',
									...(user.email === undefined ? { empty: true } : {}),
									...(user.emailVerified === true
										? {
											note: {
												text: format.text('emailVerifiedWord'),
												tone: 'neutral' as const
											}
										}
										: {})
								},
								{
									label: format.text('userLastSignIn'),
									value:
										user.lastActivityAt === undefined
											? format.text('usersNeverActive')
											: format.relativeStandalone(user.lastActivityAt)
								}
							]
						},
						...(summary === undefined || summary.affiliations.length === 0
							? []
							: [
								{
									title: format.text('usersPanelBelongs'),
									rows: summary.affiliations.map((affiliation) => ({
										label: format.text(AFFILIATION_TEXT[affiliation.kind]),
										value:
											affiliation.units
												.map((unit) => unit.name)
												.join(', ') || '—',
										...(affiliation.units.length === 0
											? { empty: true }
											: {})
									}))
								}
							]),
						...(summary?.roles === undefined || summary.roles.length === 0
							? []
							: [
								{
									title: format.text('userRoles'),
									rows: summary.roles.map((role) => ({
										label: role.displayName,
										value: role.scopeName
									}))
								}
							])
					],
					actions:
						user.disabledAt === undefined
							? [
								{
									label: format.text('usersBulkGrant'),
									icon: 'admin.roles',
									run: () => this.bulk.grant([user])
								},
								{
									label: format.text('usersBulkEnrol'),
									icon: 'object.student',
									run: () => this.bulk.enrol([user])
								},
								{
									label: format.text('userSignOutEverywhere'),
									icon: 'action.signOut',
									run: () => this.userActions.signOutEverywhere(user)
								}
							]
							: []
				})
		});
	}

	private affiliationCell(user: AdminListItem<'users'>): AdminCell {
		const summary = user.summary;

		if (summary === undefined || summary.affiliations.length === 0) { return { kind: 'text', primary: this.format.text('usersNoAffiliation'), quiet: true }; }

		const kinds = this.more(
			summary.affiliations.map((affiliation) =>
				this.format.text(AFFILIATION_TEXT[affiliation.kind])
			),
			summary.affiliationsMore
		);
		const units = summary.affiliations.flatMap((affiliation) =>
			affiliation.units.map((unit) => unit.name)
		);
		const unitsMore = summary.affiliations.reduce(
			(sum, affiliation) => sum + affiliation.unitsMore,
			0
		);
		const unique = [...new Set(units)];

		return {
			kind: 'text',
			primary: kinds,
			secondary: unique.length === 0 ? '' : this.more(unique, unitsMore)
		};
	}

	private roles(user: AdminListItem<'users'>): string {
		const roles = user.summary?.roles;
		if (roles === undefined || roles.length === 0) { return this.format.text('usersNoRole'); }

		return this.more(
			[...new Set(roles.map((role) => role.displayName))],
			user.summary?.rolesMore ?? 0
		);
	}

	private more(items: readonly string[], more: number): string {
		const list = items.join(', ');

		return more > 0 ? this.format.text('usersMore', { list, count: more }) : list;
	}

	private async loadUnits(): Promise<void> {
		const units = await readUnitTree(this.serverData);
		if (this._store.isDisposed || units.kind === 'failure') { return; }
		// Each unit with the units it sits in beneath it, nearest first: "Faculty of Science".
		const within: string[] = [];
		this.unit.setChoices(
			[
				{ value: ANY, label: this.format.text('usersUnitAny') },
				...units.value.map((unit) => {
					within.length = unit.depth;
					const detail = [...within].reverse().join(' · ');
					within.push(unit.name);

					return { value: unit.id, label: unit.name, ...(detail === '' ? {} : { detail }) };
				})
			],
			this.query.academicUnitId ?? ANY
		);
	}

	private setQuery(change: Partial<AdminListQuery<'users'>>): void {
		const next: Record<string, unknown> = { ...this.query, ...change };
		for (const key of Object.keys(next)) { if (next[key] === undefined) { delete next[key]; } }
		this.query = next as AdminListQuery<'users'>;
		this.list.setQuery(this.query);
	}

	private openInvite(): void {
		this.invite.value = this.instantiationService.createInstance(InviteDialog, 'students');
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}
}
