/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { SelectChoice } from '../../../workbench/controls/selectControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import {
	affiliationKinds,
	type AdministrationFailure,
	type AdministrationResponse,
	type AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import type { PageRead } from '../../pages/pageRead.js';
import {
	PageSection,
	type PageEmpty,
	type PageRowAction,
	type PageRowModel
} from '../../pages/pageSection.js';
import { readSignIn } from '../../pages/serverRead.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { UserActions, type AdminUser } from '../users/userActions.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { renderDetails } from '../../pages/pageDetails.js';
import { AdminFormDialog, type AdminFormOptions } from '../widgets/adminFormDialog.js';
import { initialsOf } from '../widgets/adminList.js';
import { PageMenuButton } from '../../pages/rowMenuButton.js';
import { strongSignInStep } from '../../../../shared/identity/signInStanding.js';
import { adminRead, readPages, readUnitTree } from '../widgets/adminReads.js';

type Read<
	K extends 'user' | 'userPhoto' | 'affiliations' | 'userMemberships' | 'roleBindings' | 'userSessions'
> =
	PageRead<AdministrationValue<K>, AdministrationFailure, AdministrationResponse>;

const AFFILIATION_TEXT: Readonly<Record<(typeof affiliationKinds)[number], AdministrationText>> = {
	student: 'userAffiliationStudent',
	teacher: 'userAffiliationTeacher',
	staff: 'userAffiliationStaff',
	external: 'userAffiliationExternal'
};

const AFFILIATION_GLYPH = {
	student: 'object.student',
	teacher: 'object.staff',
	staff: 'object.staff',
	external: 'object.institution'
} as const;

const EMAIL = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]+$/u;

/**
 * One person: their profile, affiliations, roles and sessions, and what an administrator may
 * do about each. Every change is the server's to allow; a refusal reads as a calm state.
 */
export class UserPage extends Disposable implements PageView {
	private readonly user: Read<'user'>;
	private readonly photo: Read<'userPhoto'>;
	private readonly affiliations: Read<'affiliations'>;
	private readonly memberships: Read<'userMemberships'>;
	private readonly bindings: Read<'roleBindings'>;
	private readonly sessions: Read<'userSessions'>;
	private readonly profileSection: PageSection;
	private readonly affiliationSection: PageSection;
	private readonly roleSection: PageSection;
	private readonly sessionSection: PageSection;
	private readonly actions: UserActions;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly resetButton: ButtonControl;
	/** A disabled account's page leads with the way back. */
	private readonly enableButton: ButtonControl;
	private roleNames = new Map<string, string>();
	private roleChoices: readonly { readonly value: string; readonly label: string }[] = [];
	private unitNames = new Map<string, string>();
	private institutionId: string | undefined;
	/** This sign-in can't make a change that needs two-step verification without help first. */
	private twoStepLocked = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		private readonly userId: string,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.actions = this._register(
			instantiationService.createInstance(
				UserActions,
				() => void this.refreshAll(),
				() => this.pane.focusPage()
			)
		);
		this.enableButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('userEnable'),
				icon: proctorIconFactory('action.enable')
			})
		);
		this.enableButton.element.hidden = true;
		this._register(
			this.enableButton.onDidRequest(() => {
				const user = this.user.data;
				if (user !== undefined) { void this.actions.enable(user); }
			})
		);
		this.resetButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('userResetTwoStep'),
				icon: proctorIconFactory('account.security'),
				disabled: true
			})
		);
		this._register(this.resetButton.onDidRequest(() => this.resetTwoStep()));
		this._register(
			this.instantiationService.createInstance(
				PageMenuButton,
				headerActions,
				format.text('userMore'),
				() => this.menuActions()
			)
		);

		void this.readSignIn();
		this.user = this._register(adminRead(serverData, { kind: 'user', id: userId }));
		this.photo = this._register(adminRead(serverData, { kind: 'userPhoto', userId }));
		this.affiliations = this._register(
			adminRead(serverData, { kind: 'affiliations', userId, limit: 10 })
		);
		this.memberships = this._register(
			adminRead(serverData, { kind: 'userMemberships', userId, limit: 25 })
		);
		this.bindings = this._register(
			adminRead(serverData, { kind: 'roleBindings', userId, limit: 10 })
		);
		this.sessions = this._register(
			adminRead(serverData, { kind: 'userSessions', userId, limit: 10 })
		);

		this.profileSection = this.section(body, 'userProfile', {
			label: format.text('userEdit'),
			icon: 'action.edit'
		});
		this.affiliationSection = this.section(body, 'userAffiliations', {
			label: format.text('userAddAffiliation'),
			icon: 'action.add'
		});
		this.roleSection = this.section(body, 'userRoles', {
			label: format.text('userGrantRole'),
			icon: 'action.add'
		});
		this.sessionSection = this.section(body, 'userSessions', {
			label: format.text('userSignOutEverywhere'),
			icon: 'action.signOut'
		});
		this._register(this.profileSection.onDidRequestAction(() => this.edit()));
		this._register(this.affiliationSection.onDidRequestAction(() => this.addAffiliation()));
		this._register(this.roleSection.onDidRequestAction(() => this.grantRole()));
		this._register(
			this.sessionSection.onDidRequestAction(() => {
				const user = this.user.data;
				if (user !== undefined) { this.actions.signOutEverywhere(user); }
			})
		);

		this._register(
			this.user.onDidChange(() => {
				this.renderUser();
				// A disabled account is given nothing new, so the offers follow its state.
				this.renderAffiliations();
				this.renderRoles();
			})
		);
		this._register(this.photo.onDidChange(() => this.renderUser()));
		this._register(
			this.affiliations.onDidChange(() => {
				this.renderAffiliations();
				// The record line names what they are here.
				this.renderUser();
			})
		);
		this._register(
			this.memberships.onDidChange(() => {
				this.renderAffiliations();
				this.renderUser();
			})
		);
		this._register(this.bindings.onDidChange(() => this.renderRoles()));
		this._register(
			this.sessions.onDidChange(() => {
				this.renderSessions();
				// Last seen names the app of the latest session.
				this.renderUser();
			})
		);
		this.renderUser();
		void this.loadNames();
	}

	private section(
		body: HTMLElement,
		title: AdministrationText,
		action: {
			readonly label: string;
			readonly icon: 'action.edit' | 'action.add' | 'action.signOut';
			readonly destructive?: boolean;
		}
	): PageSection {
		const section = this._register(
			this.instantiationService.createInstance(PageSection, body, {
				title: this.format.text(title),
				action
			})
		);
		section.setAction(false);

		return section;
	}

	setVisible(visible: boolean): void {
		for (const read of [this.user, this.affiliations, this.memberships, this.bindings, this.sessions]) { read.setActive(visible); }

		this.photo.setActive(visible);
	}

	private async refreshAll(): Promise<void> {
		await Promise.all([
			this.user.refresh(),
			this.photo.refresh(),
			this.affiliations.refresh(),
			this.bindings.refresh(),
			this.sessions.refresh()
		]);
	}

	/** Role and unit names for the Roles section and the Grant role dialog. */
	private async loadNames(): Promise<void> {
		const [roles, units, institution] = await Promise.all([
			readPages(this.serverData, 'roles', {}),
			readUnitTree(this.serverData),
			this.serverData.read('administration', { kind: 'institution' })
		]);
		if (this._store.isDisposed) { return; }

		if (roles.kind === 'data') {
			this.roleNames = new Map(roles.value.items.map((role) => [role.id, role.displayName]));
			this.roleChoices = roles.value.items
				.filter((role) => role.archivedAt === undefined)
				.map((role) => ({ value: role.id, label: role.displayName }));
		}

		if (units.kind === 'data') { this.unitNames = new Map(units.value.map((unit) => [unit.id, unit.name])); }

		if (institution.kind === 'data' && institution.data.resource === 'institution') { this.institutionId = institution.data.value.id; }

		this.renderRoles();
	}

	// #region Rendering

	/** Locks mark the changes that need two-step verification this sign-in can't reach. */
	private async readSignIn(): Promise<void> {
		const standing = await readSignIn(this.serverData);
		if (this._store.isDisposed || standing === undefined) { return; }
		const step = strongSignInStep(standing);
		this.twoStepLocked = step === 'turnOn' || step === 'unavailable';
		this.renderResetButton(this.user.data !== undefined);
	}

	private renderResetButton(ready: boolean): void {
		const label = this.format.text('userResetTwoStep');
		this.resetButton.setState({
			label,
			icon: proctorIconFactory('account.security'),
			disabled: !ready,
			...(this.twoStepLocked
				? {
					trailingIcon: proctorIconFactory('status.locked', 14),
					accessibleLabel: this.lockedLabel(label)
				}
				: {})
		});
	}

	private lockedLabel(label: string): string | undefined {
		return this.twoStepLocked ? this.format.text('twoStepLockLabel', { label }) : undefined;
	}

	/** Affiliations and roles are offered only to an account that can sign in. */
	private get canGiveAccess(): boolean {
		const user = this.user.data;

		return user !== undefined && user.disabledAt === undefined;
	}

	private renderUser(): void {
		const user = this.user.data;
		const state = this.user.state;
		this.profileSection.setState(state, false, () => void this.user.refresh());
		const ready = user !== undefined;
		this.renderResetButton(ready);
		this.profileSection.setAction(ready);
		this.affiliationSection.setAction(this.canGiveAccess);
		this.roleSection.setAction(this.canGiveAccess);
		this.sessionSection.setAction(ready && user.disabledAt === undefined);
		this.enableButton.element.hidden = user?.disabledAt === undefined;

		if (user === undefined) {
			this.pane.setHeading({
				title: this.format.text('userTitle'),
				description: '',
				trail: [this.usersStep()]
			});

			return;
		}

		const current = this.affiliations.data?.items.find(
			(affiliation) =>
				affiliation.endAt === undefined || affiliation.endAt > this.format.now()
		);
		this.pane.setHeading({
			title: user.displayName,
			description: '',
			// The record line: username, what they are here and where, and since when.
			record: [
				{ text: user.username, mono: true },
				...(current === undefined
					? []
					: [
						this.format.text(AFFILIATION_TEXT[current.kind]),
						...this.placesOf(current.kind, ' · ').slice(0, 1)
					]),
				this.format.text('userSince', {
					date: new Intl.DateTimeFormat(undefined, {
						month: 'long',
						year: 'numeric'
					}).format(current?.startAt ?? user.createdAt)
				})
			],
			trail: [this.usersStep()],
			initials: initialsOf(user.displayName),
			...(this.photo.data === undefined ? {} : { photo: this.photo.data.dataUrl }),
			// Only a disabled account says so; an active one is the ordinary case.
			...(user.disabledAt === undefined
				? {}
				: { status: { text: this.format.text('userDisabled'), tone: 'neutral' as const } })
		});
		const none = this.format.text('userNone');
		const value = (text: string | undefined) =>
			text === undefined || text === '' ? { value: none, empty: true } : { value: text };
		renderDetails(this.profileSection.content, [
			{ label: this.format.text('userFirstName'), ...value(user.firstName) },
			{ label: this.format.text('userLastName'), ...value(user.lastName) },
			{ label: this.format.text('userUsername'), value: user.username, mono: true },
			{
				label: this.format.text('userEmail'),
				...value(user.email),
				...(user.email === undefined
					? {}
					: {
						note:
							user.emailVerified === true
								? {
									text: this.format.text('userEmailVerified'),
									tone: 'neutral' as const
								}
								: {
									text: this.format.text('userEmailUnverified'),
									tone: 'attention' as const
								}
					})
			},
			{
				label: this.format.text('userLanguage'),
				...value(
					user.locale === undefined ? undefined : this.format.languageName(user.locale)
				)
			},
			{
				label: this.format.text('userTimezone'),
				...value(user.timezone?.replaceAll('_', ' '))
			},
			...(user.mfa === undefined
				? []
				: [
					user.mfa.enabled
						? {
							label: this.format.text('userTwoStep'),
							value: this.format.text('userTwoStepAuthenticator'),
							note: { text: this.format.text('userTwoStepOn'), tone: 'neutral' as const }
						}
						: {
							label: this.format.text('userTwoStep'),
							value: this.format.text('userTwoStepOff')
						}
				]),
			{
				label: this.format.text('userLastSignIn'),
				...value(this.lastSeen(user))
			}
		]);
	}

	/** "Today, 09:12 · Proctor Desktop": when they were last active, in the app of their latest session. */
	private lastSeen(user: AdminUser): string | undefined {
		const last = user.lastActivityAt ?? user.lastLoginAt;
		if (last === undefined) { return undefined; }
		const when = this.format.relativeStandalone(last);
		// The session active nearest that moment is the one they were seen in.
		const latest = [...(this.sessions.data?.items ?? [])].sort(
			(a, b) => Math.abs(a.lastActivityAt - last) - Math.abs(b.lastActivityAt - last)
		)[0];

		return latest === undefined
			? when
			: this.format.text('userLastSeenIn', { when, client: this.clientName(latest.client) });
	}

	private clientName(client: string): string {
		return this.format.text(
			client === 'desktop'
				? 'userSessionDesktop'
				: client === 'web'
					? 'userSessionWeb'
					: client === 'cli'
						? 'userSessionCli'
						: 'userSessionOther'
		);
	}

	/**
	 * Where an affiliation of this kind belongs now: a student's classes, as "BSc Computing ·
	 * Year 2" on the record line or the class's own name in a row, and staff's units.
	 */
	private placesOf(kind: (typeof affiliationKinds)[number], levelJoin?: string): string[] {
		const items = this.memberships.data?.items ?? [];

		return kind === 'student'
			? items
				.filter((membership) => membership.kind === 'class')
				.map((membership) =>
					levelJoin !== undefined && membership.programmeName !== undefined && membership.levelName !== undefined
						? `${membership.programmeName}${levelJoin}${membership.levelName}`
						: membership.className ?? ''
				)
				.filter((name) => name !== '')
			: items
				.filter((membership) => membership.kind === 'academic_unit')
				.map((membership) => membership.unitName ?? '')
				.filter((name) => name !== '');
	}

	private usersStep(): { readonly label: string; open(): void } {
		return {
			label: this.format.text('userTrailUsers'),
			open: () => this.navigation.selectAdministrationPage('users')
		};
	}

	private renderAffiliations(): void {
		const data = this.affiliations.data;
		this.affiliationSection.setState(
			this.affiliations.state,
			data !== undefined && data.items.length > 0
				? false
				: {
					title: this.format.text('userAffiliationsEmptyTitle'),
					text: this.format.text(
						this.user.data?.disabledAt === undefined
							? 'userAffiliationsEmpty'
							: 'userAffiliationsEmptyDisabled'
					),
					...(!this.canGiveAccess
						? {}
						: {
							secondary: {
								label: this.format.text('userAddAffiliation'),
								icon: 'action.add' as const,
								run: () => this.addAffiliation()
							}
						})
				},
			() => void this.affiliations.refresh()
		);
		if (data === undefined) { return; }
		const now = this.format.now();
		this.affiliationSection.setRows(
			data.items.map((affiliation): PageRowModel => {
				const ended = affiliation.endAt !== undefined && affiliation.endAt <= now;
				const kind = this.format.text(AFFILIATION_TEXT[affiliation.kind]);
				// Memberships are current only, so an ended affiliation is named by its kind alone.
				const places = ended ? [] : this.placesOf(affiliation.kind);

				return {
					id: affiliation.id,
					glyph: AFFILIATION_GLYPH[affiliation.kind],
					title:
						places.length === 0
							? kind
							: this.format.text('userAffiliationAt', { kind, where: places.join(', ') }),
					detail: this.period(affiliation.startAt, affiliation.endAt),
					status: this.periodStatus(affiliation.startAt, affiliation.endAt),
					actions: ended
						? []
						: [
							{
								label: this.format.text('userEndAffiliation'),
								icon: 'action.end',
								destructive: true,
								run: () =>
									this.confirmEnd(
										this.affiliationSection,
										affiliation.id,
										{
											title: this.format.text('userEndAffiliationTitle'),
											message: this.format.text('userEndAffiliationBody'),
											confirmLabel: this.format.text(
												'userEndAffiliationConfirm'
											),
											toast: this.format.text('userAffiliationEnded')
										},
										() =>
											this.changes.send(
												{ kind: 'endAffiliation', id: affiliation.id },
												[
													this.format.text(
														AFFILIATION_TEXT[affiliation.kind]
													)
												]
											),
										() => void this.affiliations.refresh()
									)
							}
						]
				};
			})
		);
	}

	private renderRoles(): void {
		const data = this.bindings.data;
		this.roleSection.setState(
			this.bindings.state,
			data !== undefined && data.items.length > 0
				? false
				: {
					title: this.format.text('userRolesEmptyTitle'),
					text: this.format.text(
						this.user.data?.disabledAt === undefined
							? 'userRolesEmpty'
							: 'userRolesEmptyDisabled'
					),
					...(!this.canGiveAccess
						? {}
						: {
							secondary: {
								label: this.format.text('userGrantRole'),
								icon: 'admin.roles' as const,
								run: () => this.grantRole()
							}
						})
				},
			() => void this.bindings.refresh()
		);
		if (data === undefined) { return; }
		const now = this.format.now();
		this.roleSection.setRows(
			data.items.map((binding): PageRowModel => {
				const role =
					this.roleNames.get(binding.roleId) ?? this.format.text('userUnknownRole');
				const ended = binding.endAt !== undefined && binding.endAt <= now;
				const actions: PageRowAction[] = ended
					? []
					: [
						{
							label: this.format.text('userEndRole'),
							icon: 'action.end',
							destructive: true,
							run: () =>
								this.confirmEnd(
									this.roleSection,
									binding.id,
									{
										title: this.format.text('userEndRoleTitle', { role }),
										message: this.format.text('userEndRoleBody'),
										confirmLabel: this.format.text('userEndRoleConfirm'),
										toast: this.format.text('userRoleEnded')
									},
									() =>
										this.changes.send(
											{ kind: 'endRoleBinding', id: binding.id },
											[role]
										),
									() => void this.bindings.refresh()
								)
						}
					];

				return {
					id: binding.id,
					glyph: 'object.role',
					title: role,
					detail: this.format.join(
						this.scopeName(binding.scopeType, binding.scopeId),
						this.period(binding.startAt, binding.endAt)
					),
					status: this.periodStatus(binding.startAt, binding.endAt),
					actions
				};
			})
		);
	}

	private renderSessions(): void {
		const data = this.sessions.data;
		this.sessionSection.setState(
			this.sessions.state,
			data !== undefined && data.items.some((session) => session.revokedAt === undefined)
				? false
				: this.sessionsEmpty(),
			() => void this.sessions.refresh()
		);
		if (data === undefined) { return; }
		const open = data.items.filter((session) => session.revokedAt === undefined);
		this.sessionSection.setRows(
			open.map((session): PageRowModel => {
				const desktop = session.client === 'desktop';
				const title =
					session.deviceName ??
					this.format.text(
						desktop
							? 'userSessionDesktop'
							: session.client === 'web'
								? 'userSessionWeb'
								: session.client === 'cli'
									? 'userSessionCli'
									: 'userSessionOther'
					);

				return {
					id: session.id,
					glyph: desktop
						? 'device.desktop'
						: session.client === 'cli'
							? 'device.cli'
							: 'device.browser',
					title,
					detail: this.format.text('userSessionDetail', {
						signedIn: this.format.relative(session.createdAt),
						active: this.format.relative(session.lastActivityAt)
					}),
					button: {
						label: this.format.text('userEndSession'),
						icon: 'action.signOut',
						run: () => void this.endSession(session.id, title)
					}
				};
			})
		);

		if (open.length === 0 && this.sessions.state.kind === 'ready') { this.sessionSection.setState(this.sessions.state, this.sessionsEmpty()); }
	}

	private sessionsEmpty(): PageEmpty {
		return {
			title: this.format.text('userSessionsEmptyTitle'),
			text: this.format.text('userSessionsEmpty')
		};
	}

	private period(start: number, end: number | undefined): string {
		const from = this.format.date(start);

		if (end === undefined) { return this.format.text('userPeriodOpen', { start: from }); }

		return this.format.text(end <= this.format.now() ? 'userPeriodEnded' : 'userPeriod', {
			start: from,
			end: this.format.date(end)
		});
	}

	private periodStatus(start: number, end: number | undefined): PageRowModel['status'] {
		const now = this.format.now();

		if (end !== undefined && end <= now) { return { text: this.format.text('userEnded'), tone: 'neutral' }; }

		if (start > now) { return { text: this.format.text('userUpcoming'), tone: 'neutral' }; }

		return { text: this.format.text('userCurrent'), tone: 'neutral' };
	}

	private scopeName(type: string, id: string): string {
		if (type === 'institution') { return this.format.text('userScopeInstitution'); }

		if (type === 'academic_unit') { return this.unitNames.get(id) ?? this.format.text('userScopeUnit'); }

		return this.format.text('userScopeClass');
	}

	// #endregion

	// #region Changes

	private menuActions(): readonly PageRowAction[] {
		const user = this.user.data;
		if (user === undefined) { return []; }
		const actions: PageRowAction[] = [
			{
				label: this.format.text('userChangeEmail'),
				icon: 'action.sendEmail',
				locked: this.lockedLabel(this.format.text('userChangeEmail')),
				run: () => this.changeEmail(user)
			}
		];

		if (user.email !== undefined && user.emailVerified !== true) {
			actions.push({
				label: this.format.text('userMarkVerified'),
				icon: 'status.verified',
				locked: this.lockedLabel(this.format.text('userMarkVerified')),
				run: () => void this.markVerified(user)
			});
		}

		actions.push({
			label: this.format.text('userReplacePhoto'),
			icon: 'object.image',
			run: () => this.actions.replacePhoto(user)
		});

		if (user.photoKind === 'custom') {
			actions.push({
				label: this.format.text('userRemovePhoto'),
				icon: 'action.delete',
				run: () => this.actions.removePhoto(user)
			});
		}

		actions.push(...this.actions.for(user, false));

		return actions;
	}

	private async openForm(
		options: Omit<AdminFormOptions, 'onDidComplete'> & {
			readonly toast: string;
			readonly after: () => void;
			/** The change needs a two-step sign-in: explain first when this one can't reach it. */
			readonly twoStep?: boolean;
		}
	): Promise<void> {
		if (options.twoStep === true && !(await this.changes.beforeTwoStep())) { return; }
		if (this._store.isDisposed) { return; }
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			...options,
			onDidComplete: (result) => {
				if (result.kind === 'error') { this.pane.toast(this.format.failure(result.reason)); }
				else { this.pane.toast(options.toast); }

				options.after();
			}
		});
	}

	private edit(): void {
		const user = this.user.data;
		if (user === undefined) { return; }
		const name = user.displayName;
		const first = user.firstName ?? name;
		void this.openForm({
			title: this.format.text('userEditTitle', { name }),
			description: this.format.text('userEditDescription', { name: first }),
			confirmLabel: this.format.text('userEditSave'),
			confirmIcon: 'action.confirm',
			// As the board draws it: the names side by side, the username, then where and when.
			fields: [
				{
					kind: 'text',
					id: 'firstName',
					label: this.format.text('userFirstName'),
					value: user.firstName,
					half: true
				},
				{
					kind: 'text',
					id: 'lastName',
					label: this.format.text('userLastName'),
					value: user.lastName,
					half: true
				},
				{
					kind: 'text',
					id: 'username',
					label: this.format.text('userUsername'),
					value: user.username,
					required: true,
					mono: true,
					hint: this.format.text('userUsernameHint')
				},
				{
					kind: 'select',
					id: 'locale',
					label: this.format.text('userLanguage'),
					value: user.locale ?? '',
					choices: this.languageChoices(user.locale),
					icon: 'object.language',
					half: true
				},
				{
					kind: 'select',
					id: 'timezone',
					label: this.format.text('userTimezone'),
					value: user.timezone ?? '',
					choices: this.timezoneChoices(user.timezone),
					icon: 'object.timezone',
					half: true
				}
			],
			submit: (values) => {
				const text = (key: string) => values[key] as string | undefined;
				// A display name that was just the two names follows them when they change.
				const joined = (a?: string, b?: string) => [a, b].filter(Boolean).join(' ');
				const followsNames = user.displayName === joined(user.firstName, user.lastName);
				const nextName = joined(text('firstName'), text('lastName'));

				return {
					kind: 'updateUser',
					id: user.id,
					...changed('firstName', text('firstName'), user.firstName),
					...changed('lastName', text('lastName'), user.lastName),
					...(followsNames && nextName !== ''
						? changed('displayName', nextName, user.displayName)
						: {}),
					...changed('username', text('username'), user.username),
					...changed('locale', text('locale'), user.locale),
					...changed('timezone', text('timezone'), user.timezone)
				};
			},
			summary: () => [name],
			toast: this.format.text('userSaved', { name }),
			after: () => void this.user.refresh()
		});
	}

	/** The languages offered: the institution's, the common ones and the person's own. */
	private languageChoices(current: string | undefined): readonly SelectChoice<string>[] {
		const tags = [...new Set([...COMMON_LANGUAGES, ...(current ? [current] : [])])];
		const names = new Intl.DisplayNames(undefined, { type: 'language' });
		const named = tags
			.map((tag) => ({ value: tag, label: safeName(names, tag) }))
			.sort((a, b) => a.label.localeCompare(b.label));

		return [{ value: '', label: this.format.text('userLanguageDefault') }, ...named];
	}

	/** Every time zone the system knows, after the institution's. */
	private timezoneChoices(current: string | undefined): readonly SelectChoice<string>[] {
		const zones = Intl.supportedValuesOf('timeZone');
		const all = current && !zones.includes(current) ? [current, ...zones] : zones;

		return [
			{ value: '', label: this.format.text('userTimezoneDefault') },
			...all.map((zone) => ({ value: zone, label: zone }))
		];
	}

	/** Today, at local midnight, as a date menu offers it. */
	private today(): number {
		const now = new Date(this.format.now());

		return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
	}

	private addAffiliation(): void {
		const user = this.user.data;
		if (user === undefined) { return; }
		const first = user.firstName ?? user.displayName;
		void this.openForm({
			title: this.format.text('userAddAffiliationTitle'),
			description: this.format.text('userAffiliationDescription', {
				name: user.displayName,
				institution: this.format.institution ?? ''
			}),
			confirmLabel: this.format.text('userAddAffiliationSave'),
			confirmIcon: 'action.add',
			fields: [
				{
					kind: 'segmented',
					id: 'affiliation',
					label: this.format.text('userAffiliationIs', { name: first }),
					value: 'student',
					choices: affiliationKinds.map((kind) => ({
						value: kind,
						label: this.format.text(AFFILIATION_TEXT[kind])
					}))
				},
				{
					kind: 'date',
					id: 'startAt',
					label: this.format.text('userStarts'),
					value: this.today(),
					required: true,
					half: true
				},
				{
					kind: 'date',
					id: 'endAt',
					label: this.format.text('userEnds'),
					half: true
				}
			],
			footnote: (values) =>
				values.affiliation === 'staff'
					? this.format.text('userAffiliationStaffNote')
					: undefined,
			submit: (values) => {
				const period = this.periodOf(values);
				if ('field' in period) { return period; }

				return {
					kind: 'createAffiliation',
					userId: user.id,
					affiliation: values.affiliation as (typeof affiliationKinds)[number],
					...period
				};
			},
			summary: () => [user.displayName],
			toast: this.format.text('userAffiliationAdded'),
			after: () => void this.affiliations.refresh()
		});
	}

	private grantRole(): void {
		const user = this.user.data;
		if (user === undefined) { return; }
		const institution = this.institutionId;
		const places = [
			...(institution === undefined
				? []
				: [
					{
						value: `institution:${institution}`,
						label: this.format.text('userWhereInstitution')
					}
				]),
			...[...this.unitNames].map(([id, name]) => ({
				value: `academic_unit:${id}`,
				label: name
			}))
		];
		void this.openForm({
			title: this.format.text('userGrantRoleTitle'),
			description: this.format.text('userGrantRoleDescription', { name: user.displayName }),
			confirmLabel: this.format.text('userGrantRoleSave'),
			confirmIcon: 'admin.roles',
			fields: [
				{
					kind: 'select',
					id: 'roleId',
					label: this.format.text('userRole'),
					value: this.roleChoices[0]?.value ?? '',
					choices: this.roleChoices,
					icon: 'admin.roles'
				},
				{
					kind: 'select',
					id: 'where',
					label: this.format.text('userWhere'),
					value: places[0]?.value ?? '',
					choices: places,
					icon: 'admin.structure'
				},
				{
					kind: 'date',
					id: 'startAt',
					label: this.format.text('userStarts'),
					value: this.today(),
					required: true,
					half: true
				},
				{
					kind: 'date',
					id: 'endAt',
					label: this.format.text('userEnds'),
					half: true
				}
			],
			submit: (values) => {
				const period = this.periodOf(values);
				if ('field' in period) { return period; }
				const [scopeType, scopeId] = String(values.where ?? '').split(':');

				if (values.roleId === undefined) { return { field: 'roleId', error: this.format.text('fieldRequired') }; }

				if (scopeType === undefined || scopeId === undefined || scopeId === '') { return { field: 'where', error: this.format.text('fieldRequired') }; }

				return {
					kind: 'createRoleBinding',
					userId: user.id,
					roleId: values.roleId as string,
					scopeType,
					scopeId,
					...period
				};
			},
			summary: (values) => [
				user.displayName,
				this.roleNames.get(String(values.roleId)) ?? ''
			],
			twoStep: true,
			toast: this.format.text('userRoleGranted'),
			after: () => void this.bindings.refresh()
		});
	}

	private resetTwoStep(): void {
		const user = this.user.data;
		if (user === undefined) { return; }
		const name = user.displayName;
		const first = user.firstName ?? name;
		void this.openForm({
			title: this.format.text('userResetTwoStepTitle', { name }),
			description: this.format.text('userResetTwoStepBody', { name: first }),
			confirmLabel: this.format.text('userResetTwoStepConfirm'),
			confirmIcon: 'account.security',
			fields: [
				{
					kind: 'longText',
					id: 'reason',
					label: this.format.text('userResetReason'),
					required: true,
					rows: 2,
					hint: this.format.text('userResetReasonHint')
				},
				{
					kind: 'check',
					id: 'identityVerified',
					label: this.format.text('userIdentityVerified', { name: first }),
					hint: this.format.text('userIdentityVerifiedHint')
				},
				{
					kind: 'text',
					id: 'verificationReference',
					label: this.format.text('userResetReference'),
					required: true,
					hint: this.format.text('userResetReferenceHint')
				}
			],
			submit: (values) =>
				values.identityVerified !== true
					? { field: 'identityVerified', error: this.format.text('userIdentityRequired') }
					: {
						kind: 'resetUserMfa',
						userId: user.id,
						identityVerified: true,
						reason: values.reason as string,
						verificationReference: values.verificationReference as string
					},
			summary: () => [name, this.format.text('userResetConfirm')],
			twoStep: true,
			toast: this.format.text('userTwoStepReset', { name }),
			after: () => void this.user.refresh()
		});
	}

	private changeEmail(user: AdminUser): void {
		const name = user.displayName;
		void this.openForm({
			title: this.format.text('userChangeEmailTitle', { name }),
			description: this.format.text('userChangeEmailBody'),
			size: 'compact',
			confirmLabel: this.format.text('userChangeEmailConfirm'),
			confirmIcon: 'action.sendEmail',
			fields: [
				...(user.email === undefined
					? []
					: [
						{
							kind: 'text' as const,
							id: 'current',
							label: this.format.text('userCurrentEmail'),
							value: user.email,
							readOnly: true
						}
					]),
				{
					kind: 'text',
					id: 'email',
					label: this.format.text('userNewEmail'),
					required: true,
					inputMode: 'email'
				}
			],
			submit: (values) =>
				EMAIL.test(String(values.email))
					? { kind: 'changeUserEmail', userId: user.id, email: values.email as string }
					: { field: 'email', error: this.format.text('userEmailInvalid') },
			summary: (values) => [name, String(values.email ?? '')],
			twoStep: true,
			toast: this.format.text('userEmailChanged'),
			after: () => void this.user.refresh()
		});
	}

	private async markVerified(user: AdminUser): Promise<void> {
		if (!(await this.changes.beforeTwoStep())) { return; }
		if (this._store.isDisposed) { return; }
		const result = await this.changes.send({ kind: 'verifyUserEmail', userId: user.id }, [
			user.displayName
		]);
		if (this._store.isDisposed) { return; }

		if (result !== 'busy' && result.kind !== 'error') { this.pane.toast(this.format.text('userEmailMarked', { name: user.displayName })); }
		else if (result === 'busy' || result.reason !== 'cancelled') {
			this.pane.toast(this.changes.describe(result), {
				retry: () => void this.markVerified(user)
			});
		}

		void this.user.refresh();
	}

	private async endSession(sessionId: string, title: string): Promise<void> {
		const result = await this.changes.send(
			{ kind: 'revokeUserSession', userId: this.userId, sessionId },
			[title]
		);
		if (this._store.isDisposed) { return; }

		if (result !== 'busy' && result.kind !== 'error') { this.pane.toast(this.format.text('userSessionEnded')); }
		else if (result === 'busy' || result.reason !== 'cancelled') { this.pane.toast(this.changes.describe(result)); }

		void this.sessions.refresh();
	}

	private confirmEnd(
		section: PageSection,
		rowId: string,
		text: {
			readonly title: string;
			readonly message: string;
			readonly confirmLabel: string;
			readonly toast: string;
		},
		run: () => ReturnType<AdminChanges['send']>,
		after: () => void
	): void {
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: text.title,
				message: text.message,
				confirmLabel: text.confirmLabel,
				confirmIcon: 'action.end',
				destructive: true,
				run,
				onDidComplete: (result) => {
					if (result.kind === 'error') { this.pane.toast(this.format.failure(result.reason)); }
					else { this.pane.toast(text.toast); }

					after();
				}
			},
			() => {
				if (!section.focusRow(rowId)) { section.focusHeading(); }
			}
		);
	}

	private periodOf(
		values: Readonly<Record<string, unknown>>
	):
		| { readonly startAt?: number; readonly endAt?: number }
		| { readonly field: string; readonly error: string } {
		// From today means from now; the server keeps that to the moment it is sent.
		const chosen = values.startAt as number | undefined;
		const startAt = chosen === this.today() ? undefined : chosen;
		const endAt = values.endAt as number | undefined;

		if (endAt !== undefined && endAt <= (chosen ?? this.today())) { return { field: 'endAt', error: this.format.text('userEndsBeforeStart') }; }

		return {
			...(startAt === undefined ? {} : { startAt }),
			...(endAt === undefined ? {} : { endAt })
		};
	}

	// #endregion
}

/** Only fields the person changed are sent. */
function changed<K extends string>(
	key: K,
	next: string | undefined,
	current: string | undefined
): Partial<Record<K, string>> {
	if (next === undefined || next === (current ?? '')) { return {}; }

	return { [key]: next } as Partial<Record<K, string>>;
}

/** The languages offered besides a person's own: common ones Proctor is used in. */
const COMMON_LANGUAGES = [
	'ar',
	'de',
	'en',
	'en-GB',
	'en-US',
	'es',
	'fr',
	'ha',
	'ig',
	'it',
	'ja',
	'nl',
	'pt',
	'sw',
	'yo',
	'zh'
] as const;

/** A language's name in the window's language, or its tag when it has none. */
function safeName(names: Intl.DisplayNames, tag: string): string {
	try {
		return names.of(tag) ?? tag;
	} catch {
		return tag;
	}
}
