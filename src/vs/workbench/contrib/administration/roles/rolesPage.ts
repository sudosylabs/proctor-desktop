/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { addDisposableListener } from '../../../../base/browser/dom.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import type { AdministrationValue } from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import {
	createProctorIcon,
	proctorIconFactory
} from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import {
	PageSection,
	type PageRowAction
} from '../../../browser/authenticated/pages/pageSection.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { ROLE_SUBJECT } from '../users/usersPage.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import {
	codeName,
	permissionGroups,
	readableCode,
	type PermissionGroup
} from '../common/administrationPresentation.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';
import { PageMenuButton } from '../../../browser/authenticated/pages/rowMenuButton.js';
import { readOnce, readPages } from '../widgets/adminReads.js';
import './media/rolesPage.css';

type Role = AdministrationValue<'roles'>['items'][number];
type Catalogue = AdministrationValue<'permissions'>;

/** The places a role can be granted, in the server's order. */
const GRANT_SCOPES: readonly { readonly type: string; readonly label: AdministrationText }[] = [
	{ type: 'institution', label: 'rolesScopeInstitution' },
	{ type: 'academic_unit', label: 'rolesScopeUnit' },
	{ type: 'class', label: 'rolesScopeClass' }
];

/**
 * What each role allows: the roles listed beside the chosen one's details and a grid of its
 * permissions by area. Built-in roles are read-only; custom roles are created from the
 * permissions existing roles hold, edited and deleted.
 */
export class RolesPage extends Disposable implements PageView {
	private readonly list: HTMLElement;
	private readonly listNote: HTMLElement;
	private readonly listStore = this._register(new DisposableStore());
	private readonly details: PageSection;
	private readonly permissions: PageSection;
	private readonly menu: PageMenuButton;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly gridStore = this._register(new DisposableStore());
	private roles: readonly Role[] = [];
	/** The server's permissions and their areas; until it arrives, codes read as words. */
	private catalogue: Catalogue | undefined;
	private chosen: string | undefined;
	private loaded = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const create = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('rolesNew'),
				icon: proctorIconFactory('action.add')
			})
		);
		this._register(create.onDidRequest(() => this.edit(undefined)));
		this.menu = this._register(
			new PageMenuButton(
				headerActions,
				format.text('classMore'),
				() => this.menuActions(),
				pane
			)
		);
		this.menu.element.hidden = true;

		const $ = createElementFactory(body.ownerDocument);
		this.list = $('div.prctr-admin-roles__list', {
			attrs: { role: 'listbox', 'aria-label': format.text('rolesList') }
		});
		this.listNote = $('p.prctr-admin-roles__note', { hidden: true });
		const aside = $(
			'aside.prctr-admin-roles__aside',
			{ attrs: { 'aria-label': format.text('rolesList') } },
			$('span.prctr-admin-roles__aside-title', { textContent: format.text('rolesList') }),
			this.list,
			this.listNote
		);
		const main = $('div.prctr-admin-roles__main');
		body.append($('div.prctr-admin-roles', {}, aside, main));
		this.details = this._register(
			instantiationService.createInstance(PageSection, main, {
				title: format.text('rolesChoose')
			})
		);
		this.details.setState({ kind: 'ready' }, false);
		this.permissions = this._register(
			instantiationService.createInstance(PageSection, main, {
				title: format.text('rolesPermissions'),
				description: format.text('rolesPermissionsDescription')
			})
		);
		this.permissions.hidden = true;
		this._register(
			addDisposableListener(this.list, 'keydown', (event) => this.onKeyDown(event))
		);
	}

	setVisible(visible: boolean): void {
		if (visible && !this.loaded) {
			this.loaded = true;
			void this.load();
		}
	}

	private async load(): Promise<void> {
		this.listNote.hidden = true;
		const [roles, catalogue] = await Promise.all([
			readPages(this.serverData, 'roles', {}, 200),
			readOnce(this.serverData, { kind: 'permissions' })
		]);
		if (this._store.isDisposed) return;
		if (catalogue.kind === 'data') this.catalogue = catalogue.value;
		if (roles.kind === 'failure') {
			this.note(this.format.failure(roles.reason));
			return;
		}
		this.roles = roles.value.items.filter((role) => role.archivedAt === undefined);
		if (this.roles.length === 0) this.note(this.format.text('rolesNone'));
		if (this.chosen === undefined || !this.roles.some((role) => role.id === this.chosen))
			this.chosen = this.roles[0]?.id;
		this.renderList();
		this.renderRole();
	}

	private note(text: string): void {
		this.listNote.textContent = text;
		this.listNote.hidden = false;
	}

	/**
	 * `held` grouped as the server's catalogue groups permissions. Without the catalogue, every
	 * permission an existing role holds is offered, each read from its code.
	 */
	private groups(held: readonly string[]): readonly PermissionGroup[] {
		const other = this.format.text('rolesOther');
		if (this.catalogue !== undefined)
			return permissionGroups(this.catalogue.areas, this.catalogue.permissions, held, other);
		const known = [...new Set(this.roles.flatMap((role) => role.permissions))].sort();
		return permissionGroups(
			[{ area: '', title: other }],
			known.map((name) => ({ name, title: readableCode(name), area: '' })),
			held,
			other
		);
	}

	private renderList(): void {
		this.listStore.clear();
		const $ = createElementFactory(this.list.ownerDocument);
		this.list.replaceChildren(
			...this.roles.map((role) => {
				const holders = role.holders;
				const label = [
					role.displayName,
					...(holders === undefined
						? []
						: [this.people(holders.users, holders.usersIsLowerBound)]),
					...(role.builtIn ? [this.format.text('rolesBuiltIn')] : [])
				].join(', ');
				const item = $(
					'div.prctr-admin-roles__item',
					{
						tabIndex: role.id === this.chosen ? 0 : -1,
						data: { roleId: role.id },
						attrs: {
							role: 'option',
							'aria-selected': String(role.id === this.chosen),
							'aria-label': label
						}
					},
					// A built-in role can't be changed; its lock leads the name, as the boards draw
					// it. A custom role keeps the slot empty so every name lines up. The option's
					// name and the Type row say "Built-in role" in words.
					$(
						'span.prctr-admin-roles__item-meta',
						role.builtIn ? { title: this.format.text('rolesBuiltIn') } : {},
						...(role.builtIn
							? [
									this.listStore.add(
										createProctorIcon(this.list.ownerDocument, {
											id: 'status.locked',
											size: 14
										})
									).element
								]
							: [])
					),
					$('span.prctr-admin-roles__item-name', { textContent: role.displayName }),
					// How many people hold it, when the viewer may see who does.
					...(holders === undefined
						? []
						: [
								$('span.prctr-admin-roles__item-count', {
									textContent: this.amount(
										holders.users,
										holders.usersIsLowerBound
									),
									attrs: { 'aria-hidden': 'true' }
								})
							])
				);
				this.listStore.add(
					addDisposableListener(item, 'click', () => this.choose(role.id))
				);
				return item;
			})
		);
	}

	private choose(id: string): void {
		this.chosen = id;
		this.renderList();
		this.renderRole();
		this.list.querySelector<HTMLElement>(`[data-role-id="${CSS.escape(id)}"]`)?.focus();
	}

	private onKeyDown(event: KeyboardEvent): void {
		const index = this.roles.findIndex((role) => role.id === this.chosen);
		const next =
			event.key === 'ArrowDown'
				? index + 1
				: event.key === 'ArrowUp'
					? index - 1
					: event.key === 'Home'
						? 0
						: event.key === 'End'
							? this.roles.length - 1
							: undefined;
		if (next === undefined) return;
		event.preventDefault();
		const role = this.roles[Math.max(0, Math.min(this.roles.length - 1, next))];
		if (role !== undefined) this.choose(role.id);
	}

	private renderRole(): void {
		const role = this.roles.find((candidate) => candidate.id === this.chosen);
		this.menu.element.hidden = role === undefined || role.builtIn;
		this.permissions.hidden = role === undefined;
		if (role === undefined) {
			this.details.setActions([]);
			this.details.setHeading(this.format.text('rolesChoose'));
			this.details.content.replaceChildren();
			return;
		}
		this.details.setHeading(
			role.displayName,
			role.description || (role.builtIn ? this.format.text('rolesBuiltInNote') : undefined)
		);
		this.details.setActions([
			...(role.builtIn
				? []
				: [
						{
							label: this.format.text('rolesEdit'),
							icon: 'action.edit' as const,
							run: () => this.edit(role)
						}
					]),
			{
				label: this.format.text('rolesDuplicate'),
				icon: 'action.copy',
				run: () => this.edit(undefined, role)
			},
			...(role.holders === undefined
				? []
				: [
						{
							label: this.format.text('rolesSeeWho'),
							icon: 'admin.users' as const,
							run: () =>
								this.navigation.selectAdministrationPage(
									'users',
									`${ROLE_SUBJECT}${role.id}`
								)
						}
					])
		]);
		renderDetails(this.details.content, [
			{
				label: this.format.text('rolesKind'),
				value: this.format.text(role.builtIn ? 'rolesKindBuiltIn' : 'rolesKindCustom')
			},
			{
				label: this.format.text('rolesGrantedIn'),
				value: this.grantedIn(role.grantableScopeTypes)
			},
			...(role.holders === undefined
				? []
				: [
						{
							label: this.format.text('rolesGivenTo'),
							value:
								role.holders.users === 0
									? this.format.text('rolesGivenToNobody')
									: this.format.text('rolesGivenToPeople', {
											people: this.people(
												role.holders.users,
												role.holders.usersIsLowerBound
											),
											places: this.places(
												role.holders.scopes,
												role.holders.scopesIsLowerBound
											)
										})
						}
					]),
			role.builtIn
				? {
						label: this.format.text('rolesChanges'),
						value: this.format.text('rolesChangesBuiltIn')
					}
				: {
						label: this.format.text('rolesLastChanged'),
						value: this.format.text('rolesLastChangedBy', {
							when: this.format.date(role.updatedAt),
							name: role.updatedBy?.displayName ?? this.format.text('rolesFormerUser')
						})
					}
		]);
		this.renderGrid(role);
	}

	/** Where the role may be granted, as the board says it. */
	private grantedIn(scopes: readonly string[]): string {
		if (scopes.length === 1 && scopes[0] === 'institution')
			return this.format.text('rolesGrantedInstitution');
		if (scopes.length === GRANT_SCOPES.length) return this.format.text('rolesGrantedAnywhere');
		// Any other set the server may add later, as a plain list of choices.
		return this.format.listOr(
			GRANT_SCOPES.filter((scope) => scopes.includes(scope.type)).map((scope) =>
				this.format.text(scope.label)
			)
		);
	}

	/** "3 permissions · Can be granted in a unit or a class", from the server's catalogue. */
	private permissionNote(chosen: readonly string[]): string {
		const count = this.format.counted('rolesPermissionCount', chosen.length);
		const catalogue = this.catalogue;
		if (catalogue === undefined || chosen.length === 0) return count;
		const scopes = GRANT_SCOPES.map((scope) => scope.type).filter((type) =>
			chosen.every(
				(name) =>
					catalogue.permissions
						.find((permission) => permission.name === name)
						?.scopeTypes.includes(type as never) ?? true
			)
		);
		if (scopes.length === 0) return count;
		const where = this.grantedIn(scopes);
		return this.format.text('rolesFootnote', {
			count,
			where: where.toLocaleLowerCase()
		});
	}

	/** A count as shown, "10,000+" when the server stopped counting. */
	private amount(count: number, atLeast: boolean): string {
		return atLeast
			? this.format.text('rolesAtLeast', { count: this.format.count(count) })
			: this.format.count(count);
	}

	/** "23 people", "1 person", "10,000+ people". */
	private people(count: number, atLeast: boolean): string {
		return atLeast
			? this.format.text('rolesPeople', { count: this.amount(count, true) })
			: this.format.counted('rolesPeople', count);
	}

	/** "6 places", "1 place": the institution, units and classes it is given in. */
	private places(count: number, atLeast: boolean): string {
		return atLeast
			? this.format.text('rolesPlaces', { count: this.amount(count, true) })
			: this.format.counted('rolesPlaces', count);
	}

	/**
	 * What the role allows, grouped by the server's areas: each permission by its own title, a
	 * tick where the role holds it and a dash where it doesn't.
	 */
	private renderGrid(role: Role): void {
		this.gridStore.clear();
		this.permissions.setState({ kind: 'ready' }, false);
		const $ = createElementFactory(this.permissions.content.ownerDocument);
		const allowed = this.format.text('rolesAllowed');
		const notAllowed = this.format.text('rolesNotAllowed');
		const areas = this.groups(role.permissions).map((group) =>
			$(
				'section.prctr-admin-roles__area',
				{},
				$('h3.prctr-admin-roles__area-title', { textContent: group.title }),
				$(
					'ul.prctr-admin-roles__perms',
					{ attrs: { 'aria-label': group.title } },
					...group.items.map((item) => {
						const mark = item.held
							? this.gridStore.add(
									createProctorIcon(this.permissions.content.ownerDocument, {
										id: 'action.confirm',
										size: 14
									})
								).element
							: $('span', { textContent: '—' });
						mark.classList.add('prctr-admin-roles__perm-mark');
						mark.setAttribute('role', 'img');
						mark.setAttribute('aria-label', item.held ? allowed : notAllowed);
						return $(
							'li.prctr-admin-roles__perm',
							{
								data: { held: String(item.held) },
								...(item.description === undefined || item.description === ''
									? {}
									: { title: item.description })
							},
							mark,
							$('span.prctr-admin-roles__perm-title', { textContent: item.title })
						);
					})
				)
			)
		);
		this.permissions.content.replaceChildren($('div.prctr-admin-roles__grid', {}, ...areas));
	}

	private menuActions(): readonly PageRowAction[] {
		const role = this.roles.find((candidate) => candidate.id === this.chosen);
		if (role === undefined || role.builtIn) return [];
		return [
			{
				label: this.format.text('rolesDelete'),
				icon: 'action.delete',
				destructive: true,
				run: () => this.remove(role)
			}
		];
	}

	/** Edits `role`, or starts a new one, empty or from the permissions of `from`. */
	private edit(role: Role | undefined, from?: Role): void {
		const start = role ?? from;
		const groups = this.groups(start?.permissions ?? []).map((group) => ({
			label: group.title,
			choices: group.items.map((item) => ({ value: item.name, label: item.title }))
		}));
		const name = role?.displayName ?? '';
		const startName =
			from === undefined
				? name
				: this.format.text('rolesDuplicateName', { name: from.displayName });
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title:
				role === undefined
					? this.format.text('rolesNewTitle')
					: this.format.text('rolesEditTitle', { name }),
			description: this.format.text('rolesNewBody'),
			size: 'wide',
			confirmLabel: this.format.text(role === undefined ? 'rolesCreate' : 'structureSave'),
			confirmIcon: role === undefined ? 'action.add' : 'action.confirm',
			fields: [
				{
					kind: 'text',
					id: 'displayName',
					label: this.format.text('structureDisplayName'),
					value: startName,
					required: true
				},
				{
					kind: 'text',
					id: 'description',
					label: this.format.text('structureDescriptionField'),
					value: start?.description ?? ''
				},
				{
					kind: 'checklist',
					id: 'permissions',
					label: this.format.text('rolesPermissionsField'),
					groups,
					value: start?.permissions ?? []
				}
			],
			footnote: (values) =>
				this.permissionNote((values.permissions as readonly string[] | undefined) ?? []),
			submit: (values) => {
				const permissions = (values.permissions as readonly string[] | undefined) ?? [];
				const description = values.description as string | undefined;
				return role === undefined
					? {
							kind: 'createRole',
							// The identifier follows the name; it can't change later.
							name: codeName(
								values.displayName as string,
								`role-${Date.now().toString(36)}`
							),
							displayName: values.displayName as string,
							permissions,
							...(description === undefined ? {} : { description })
						}
					: {
							kind: 'updateRole',
							id: role.id,
							displayName: values.displayName as string,
							permissions,
							...(description === undefined ? {} : { description })
						};
			},
			summary: (values) => [String(values.displayName ?? '')],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('rolesSaved', {
								name: name || this.format.text('rolesNewTitle')
							})
				);
				if (result.kind === 'created') this.chosen = result.id;
				void this.load();
			}
		});
	}

	private remove(role: Role): void {
		const name = role.displayName;
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('rolesDeleteTitle', { name }),
				message: this.format.text('rolesDeleteBody'),
				confirmLabel: this.format.text('rolesDeleteConfirm'),
				confirmIcon: 'action.delete',
				destructive: true,
				run: () => this.changes.send({ kind: 'deleteRole', id: role.id }, [name]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('rolesDeleted', { name })
					);
					this.chosen = undefined;
					void this.load();
				}
			},
			() => this.pane.focusPage()
		);
	}
}
