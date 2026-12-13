/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { alert } from '../../vs/base/browser/ui/aria/aria.js';
import { Emitter, Event } from '../../vs/base/common/event.js';
import { KeyCode, KeyMod } from '../../vs/base/common/keyCodes.js';
import { Disposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { LocalizationValue } from '../../shared/localization.js';
import { isMacintosh } from '../../vs/base/common/platform.js';
import { KeybindingWeight } from '../../vs/platform/keybinding/common/keybindingsRegistry.js';
import {
	IProductWindowChromeService,
	IWorkbenchPaneHostService,
	IWorkbenchShellService,
	IWorkbenchWindowService
} from '../workbench/workbenchServices.js';
import { WorkbenchModalContext } from '../../shared/workbench/contextKeys.js';
import { IServerDataService } from '../../shared/serverData/serverData.js';
import { autorun } from '../../vs/base/common/observable.js';
import { registerProctorAction } from '../../shared/actions/proctorActions.js';
import { IAuthenticatedHostService } from '../../shared/authenticatedHost/authenticatedHost.js';
import { ILocalizationService } from '../../shared/localization/localization.js';
import type {
	AdministrationCount,
	AdministrationLocation,
	ProductStatus
} from '../../shared/authenticatedNavigation/authenticatedNavigation.js';
import {
	activityParents,
	activitySidebarViews,
	activityViews,
	administrationPages,
	administrationParents,
	AuthenticatedNavigationModel,
	managementViews,
	type ManagementView,
	type AccountPage,
	type ActivitySidebarView,
	type ActivityView,
	type AdministrationPage,
	type AuthenticatedDestination,
	type AuthenticatedLocation,
	type AuthenticatedLocationChange
} from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import { proctorIconFactory } from '../workbench/theme/proctorIcon.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import { IInstantiationService } from '../../vs/platform/instantiation/common/instantiation.js';
import type { NotificationTarget } from '../../shared/notificationCenter/notificationCenter.js';
import { INotificationInboxService } from './notificationInbox.js';
import { IRunningChangesService } from './administration/runningChanges.js';
import { AreaRail } from './areaRail.js';
import { NotificationPanel } from './notificationPanel.js';
import { AreaSidebar, type SidebarArea, type SidebarSelection } from './areaSidebar.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { IStorageService } from '../../vs/platform/storage/common/storage.js';
import { AuthenticatedLayoutState } from './authenticatedLayoutState.js';
import { IAuthenticatedHoverService } from './authenticatedHover.js';
import type { IAuthenticatedNavigationService } from '../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { ContentTopBar, type TopBarAction } from './contentTopBar.js';
import { SidebarSash } from './sidebarSash.js';
import { UnavailablePage } from './unavailablePage.js';
import { WindowTitle } from './windowTitle.js';
import { onUnexpectedError } from '../../vs/base/common/errors.js';
import './media/authenticatedWindow.css';

/** Below this window width the sidebar stops docking and opens over the content instead. */
const DOCKED_SIDEBAR_MIN_WINDOW_WIDTH = 1000;
/** How long sign-out waits to learn whether a change is running before it asks anyway. */
const SIGN_OUT_CHECK_MS = 1_500;

const activityIcons: Readonly<Record<ActivitySidebarView, ProctorIconId>> = Object.freeze({
	home: 'area.overview',
	exams: 'activity.exams',
	results: 'activity.results'
});
const activityLabels: Readonly<Record<ActivitySidebarView, AuthenticatedMessage>> = Object.freeze({
	home: 'activityHome',
	exams: 'activityExams',
	results: 'activityResults'
});

const sidebarAreas: readonly SidebarArea[] = Object.freeze([
	{
		destination: 'activity',
		title: 'activityTitle',
		entries: activitySidebarViews.map((view) => ({
			id: view,
			label: activityLabels[view],
			icon: activityIcons[view]
		}))
	},
	{
		destination: 'management',
		title: 'managementTitle',
		entries: [
			{ id: 'exams', label: 'managementExams', icon: 'area.exams' },
			{ id: 'live', label: 'managementLive', icon: 'exams.live' },
			{ id: 'review', label: 'managementReview', icon: 'exams.review' },
			{ id: 'schedule', label: 'managementSchedule', icon: 'area.activity' }
		]
	},
	{
		destination: 'administration',
		title: 'administrationTitle',
		entries: [
			{ id: 'overview', label: 'overview', icon: 'area.overview' },
			{ id: 'users', label: 'adminUsers', icon: 'admin.users', group: 'adminGroupPeople' },
			{ id: 'invitations', label: 'adminInvitations', icon: 'admin.invitations' },
			{ id: 'imports', label: 'adminImports', icon: 'admin.imports' },
			{
				id: 'institution',
				label: 'adminInstitution',
				icon: 'object.institution',
				group: 'adminGroupOrganisation'
			},
			{ id: 'structure', label: 'adminStructure', icon: 'admin.structure' },
			{ id: 'periods', label: 'adminPeriods', icon: 'admin.periods' },
			{ id: 'progression', label: 'adminProgression', icon: 'admin.progression' },
			{ id: 'roles', label: 'adminRoles', icon: 'admin.roles', group: 'adminGroupAccess' },
			{ id: 'policy', label: 'adminPolicy', icon: 'admin.policy' },
			{ id: 'desktop', label: 'adminDesktop', icon: 'device.desktop' },
			{
				id: 'assistants',
				label: 'adminAssistant',
				icon: 'admin.assistant',
				group: 'adminGroupExams'
			},
			{ id: 'environments', label: 'adminEnvironments', icon: 'admin.environments' },
			{
				id: 'audits',
				label: 'adminAudits',
				icon: 'admin.audits',
				group: 'adminGroupRecords'
			},
			{ id: 'retention', label: 'adminRetention', icon: 'admin.retention' },
			{ id: 'jobs', label: 'adminJobs', icon: 'admin.jobs', group: 'adminGroupOperations' },
			{ id: 'mail', label: 'adminMail', icon: 'admin.mail' },
			{ id: 'keys', label: 'adminKeys', icon: 'object.key' },
			{
				id: 'serverStatus',
				label: 'adminServerStatus',
				icon: 'admin.status',
				group: 'adminGroupServer'
			},
			{ id: 'serverSettings', label: 'adminServerSettings', icon: 'admin.settings' },
			{ id: 'integrations', label: 'adminIntegrations', icon: 'admin.integrations' }
		]
	},
	{
		destination: 'account',
		title: 'accountTitle',
		entries: [
			{ id: 'profile', label: 'profile', icon: 'account.profile' },
			{ id: 'security', label: 'security', icon: 'account.security' },
			{ id: 'sessions', label: 'sessions', icon: 'account.sessions' },
			{ id: 'tokens', label: 'tokens', icon: 'account.tokens' },
			{ id: 'history', label: 'history', icon: 'account.history' },
			{ id: 'settings', label: 'settings', icon: 'account.settings' }
		]
	}
] satisfies SidebarArea[]);

const destinationTitles: Readonly<Record<AuthenticatedDestination, AuthenticatedMessage>> =
	Object.freeze({
		activity: 'activityTitle',
		management: 'managementTitle',
		administration: 'administrationTitle',
		account: 'accountTitle'
	});

/**
 * AuthenticatedWindow's frame: the area rail, the contextual sidebar and the
 * content top bar, and the navigation and sidebar state they present. Product
 * contributions fill the content area for their own destinations.
 */
export class AuthenticatedFrame extends Disposable implements IAuthenticatedNavigationService {
	declare readonly _serviceBrand: undefined;

	private readonly destinationEmitter = this._register(new Emitter<AuthenticatedDestination>());
	readonly onDidChange: Event<AuthenticatedDestination> = this.destinationEmitter.event;
	private readonly managementViewEmitter = this._register(new Emitter<ManagementView>());
	readonly onDidChangeManagementView: Event<ManagementView> = this.managementViewEmitter.event;
	private readonly activityViewEmitter = this._register(new Emitter<ActivityView>());
	readonly onDidChangeActivityView: Event<ActivityView> = this.activityViewEmitter.event;
	private readonly accountPageEmitter = this._register(new Emitter<AccountPage>());
	readonly onDidChangeAccountPage: Event<AccountPage> = this.accountPageEmitter.event;
	private readonly administrationEmitter = this._register(new Emitter<AdministrationLocation>());
	readonly onDidChangeAdministration: Event<AdministrationLocation> =
		this.administrationEmitter.event;

	private readonly sidebarVisibilityEmitter = this._register(new Emitter<boolean>());
	readonly onDidChangeSidebarVisibility: Event<boolean> = this.sidebarVisibilityEmitter.event;

	private readonly productPages: boolean;
	private readonly model: AuthenticatedNavigationModel;
	private readonly preferences: AuthenticatedLayoutState;
	private readonly rail: AreaRail;
	private readonly notifications: NotificationPanel;
	private readonly sidebar: AreaSidebar;
	private readonly sash: SidebarSash;
	private readonly topBar: ContentTopBar;
	private readonly unavailable: UnavailablePage;

	private sidebarPreferred: boolean;
	private sidebarWidth: number;
	private compact = false;
	private overlayOpen = false;
	private shownSidebar: boolean | undefined;
	private signingOut = false;
	private checkingSignOut = false;

	constructor(
		@IWorkbenchShellService private readonly shell: IWorkbenchShellService,
		@IWorkbenchPaneHostService private readonly paneHost: IWorkbenchPaneHostService,
		@IProductWindowChromeService chrome: IProductWindowChromeService,
		@IWorkbenchWindowService window: IWorkbenchWindowService,
		@ILocalizationService private readonly localization: ILocalizationService,
		@IAuthenticatedHostService private readonly host: IAuthenticatedHostService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAuthenticatedHoverService hoverService: IAuthenticatedHoverService,
		@INotificationInboxService private readonly inbox: INotificationInboxService,
		@IRunningChangesService private readonly runningChanges: IRunningChangesService,
		@IStorageService storage: IStorageService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		const binding = window.binding;

		if (binding.kind !== 'authenticated') {
			throw new Error('The authenticated frame requires an authenticated window binding');
		}

		this.productPages = host.hasProductPages;
		const hover = (target: HTMLElement, label: string, command?: string): IDisposable =>
			hoverService.setupHover(target, label, command);
		const document = this.shell.element.ownerDocument;
		this.preferences = new AuthenticatedLayoutState(storage);
		this.sidebarPreferred = this.preferences.sidebarVisible;
		this.sidebarWidth = this.preferences.sidebarWidth;
		this.model = this._register(
			new AuthenticatedNavigationModel(
				binding.identity?.availableProductAreas ?? [],
				binding.initialDestination
			)
		);
		const sidebarPart = this.shell.part('sidebar');
		const accountName = binding.identity?.displayName ?? this.text('account');
		this.rail = this._register(
			new AreaRail(this.shell.part('navigation'), this.localization, accountName, hover)
		);
		this.shell.part('navigation').setAttribute('aria-label', this.text('areas'));
		this.notifications = this._register(
			instantiationService.createInstance(
				NotificationPanel,
				this.shell.part('navigation'),
				this.rail.bell,
				(target: NotificationTarget) => this.openNotification(target),
				(open: boolean) => this.rail.setNotificationsOpen(open),
				() => this.selectAccountPage('settings')
			)
		);
		this.rail.setUnreadNotifications(this.inbox.unreadCount);
		this.sidebar = this._register(
			new AreaSidebar(sidebarPart, this.localization, sidebarAreas, hover)
		);
		this.sash = this._register(new SidebarSash(sidebarPart, this.text('resizeSidebar')));
		const content = this.shell.part('content');
		this.topBar = this._register(
			new ContentTopBar(
				content,
				this.localization,
				sidebarPart.id,
				isMacintosh
					? { label: '⌘K', keys: 'Meta+K' }
					: { label: 'Ctrl K', keys: 'Control+K' },
				hover
			)
		);
		this.unavailable = this._register(new UnavailablePage(content, this.text('waiting')));

		if (chrome.configuration.mode === 'nativeOverlay') {
			this._register(
				new WindowTitle(chrome.element, chrome.actions, this.text('productName'))
			);
		}

		this.registerActions();
		this.registerListeners(document);
		this.observeWidth();
		this.render();
		this.layoutSidebar();
		this.followPhoto();
	}

	private text(
		key: AuthenticatedMessage,
		values?: Readonly<Record<string, LocalizationValue>>
	): string {
		return this.localization.format(m[key], values);
	}

	// #region AuthenticatedNavigationService

	get current(): AuthenticatedDestination {
		return this.model.location.destination;
	}

	get activityView(): ActivityView {
		return this.model.location.activityView;
	}

	get activitySubject(): string | undefined {
		return this.model.location.activitySubject;
	}

	get managementView(): ManagementView {
		return this.model.location.managementView;
	}

	get managementSubject(): string | undefined {
		return this.model.location.managementSubject;
	}

	get accountPage(): AccountPage {
		return this.model.location.accountPage;
	}

	get administration(): AdministrationLocation {
		const { administrationPage: page, administrationSubject: subject } = this.model.location;

		return { page, subject };
	}

	select(destination: string): void {
		if (destination === 'settings') {
			this.selectAccountPage('settings');

			return;
		}

		this.model.navigate({ destination: destination as AuthenticatedDestination });
	}

	selectActivityView(view: ActivityView, subject?: string): void {
		if (!activityViews.includes(view) || !this.model.isAvailable('activity')) { return; }
		this.model.navigate({
			destination: 'activity',
			activityView: view,
			activitySubject: subject
		});
	}

	selectManagementView(view: ManagementView, subject?: string): void {
		if (!managementViews.includes(view) || !this.model.isAvailable('management')) { return; }
		this.model.navigate({
			destination: 'management',
			managementView: view,
			managementSubject: subject
		});
	}

	selectAccountPage(page: AccountPage): void {
		this.model.navigate({ destination: 'account', accountPage: page });
	}

	selectAdministrationPage(page: AdministrationPage, subject?: string): void {
		if (!administrationPages.includes(page) || !this.model.isAvailable('administration')) { return; }

		this.model.navigate({
			destination: 'administration',
			administrationPage: page,
			administrationSubject: subject
		});
	}

	private openNotification(target: NotificationTarget): void {
		switch (target.area) {
			case 'activity':
				return this.selectActivityView(target.view, target.subject);
			case 'management':
				return this.selectManagementView(target.view, target.subject);
			case 'account':
				return this.selectAccountPage(target.page);
			case 'administration':
				return this.selectAdministrationPage(target.page, target.subject);
		}
	}

	setProductAreas(areas: readonly string[]): void {
		this.model.setAreas(areas);
	}

	setProductStatus(status: ProductStatus | undefined): void {
		const retry = status?.retry;
		this.rail.setNotice(
			status === undefined
				? undefined
				: {
					tone: status.tone,
					title: status.title,
					...(status.detail === undefined ? {} : { detail: status.detail }),
					...(retry === undefined
						? {}
						: { retry: { label: this.text('retry'), run: retry } })
				}
		);
	}

	setAccountCount(page: AccountPage, count: number | undefined): void {
		const text =
			count === undefined || count <= 0
				? undefined
				: new Intl.NumberFormat(
					this.localization.locale === 'pseudo' ? 'en' : this.localization.locale
				).format(count);
		this.sidebar.setBadge('account', page, text);
	}

	setManagementCount(view: ManagementView, count: AdministrationCount | undefined): void {
		this.setCount('management', view, count);
	}

	setAdministrationCount(page: AdministrationPage, count: AdministrationCount | undefined): void {
		this.setCount('administration', page, count);
	}

	private setCount(
		destination: 'management' | 'administration',
		entry: string,
		count: AdministrationCount | undefined
	): void {
		const text =
			count === undefined || count.count <= 0
				? undefined
				: new Intl.NumberFormat(
					this.localization.locale === 'pseudo' ? 'en' : this.localization.locale
				).format(count.count) + (count.atLeast ? '+' : '');
		this.sidebar.setBadge(destination, entry, text, count?.attention === true, count?.label);
	}

	// #endregion

	// #region Sidebar visibility

	get sidebarVisible(): boolean {
		return this.presentation() !== 'hidden';
	}

	setSidebarVisible(visible: boolean): void {
		if (this.compact) { this.overlayOpen = visible; }
		else {
			this.sidebarPreferred = visible;
			this.preferences.sidebarVisible = visible;
		}

		this.layoutSidebar();
	}

	// #endregion

	private registerActions(): void {
		const modalBlocked = WorkbenchModalContext.toNegated();
		this._register(
			registerProctorAction({
				command: {
					id: 'prctr.authenticated.toggleSidebar',
					title: m.toggleSidebar,
					precondition: modalBlocked
				},
				handler: () => this.toggleSidebar(),
				keybindings: [
					{
						primary: KeyMod.CtrlCmd | KeyCode.KeyB,
						weight: KeybindingWeight.WorkbenchContrib
					}
				],
				commandPalette: true
			})
		);
		this._register(
			registerProctorAction({
				command: {
					id: 'prctr.authenticated.navigateBack',
					title: m.navigateBack,
					precondition: modalBlocked
				},
				handler: () => this.model.back(),
				keybindings: [
					{
						primary: KeyMod.Alt | KeyCode.LeftArrow,
						mac: { primary: KeyMod.CtrlCmd | KeyCode.BracketLeft },
						weight: KeybindingWeight.WorkbenchContrib
					}
				],
				commandPalette: true
			})
		);
		this._register(
			registerProctorAction({
				command: {
					id: 'prctr.authenticated.navigateForward',
					title: m.navigateForward,
					precondition: modalBlocked
				},
				handler: () => this.model.forward(),
				keybindings: [
					{
						primary: KeyMod.Alt | KeyCode.RightArrow,
						mac: { primary: KeyMod.CtrlCmd | KeyCode.BracketRight },
						weight: KeybindingWeight.WorkbenchContrib
					}
				],
				commandPalette: true
			})
		);
		this._register(
			registerProctorAction({
				command: {
					id: 'prctr.authenticated.focusSearch',
					title: m.focusSearch,
					precondition: modalBlocked
				},
				handler: () => this.topBar.focusSearch(),
				commandPalette: true
			})
		);
	}

	private registerListeners(document: Document): void {
		// How the person is moving: a container focused from code after a click draws no ring,
		// while the keyboard always shows where focus is.
		const body = document.body;
		body.classList.add('prctr-authenticated-window');
		body.dataset.input = 'pointer';
		this._register({
			dispose: () => {
				body.classList.remove('prctr-authenticated-window');
				delete body.dataset.input;
			}
		});
		this._register(
			addDisposableListener(
				document,
				'pointerdown',
				() => (body.dataset.input = 'pointer'),
				true
			)
		);
		this._register(
			addDisposableListener(
				document,
				'keydown',
				() => (body.dataset.input = 'keyboard'),
				true
			)
		);
		this._register(this.model.onDidChange((change) => this.onLocationChange(change)));
		this._register(this.model.onDidChangeHistory(() => this.renderTopBar()));
		this._register(this.model.onDidChangeAreas(() => this.render()));
		this._register(this.rail.onDidSelect((destination) => this.select(destination)));
		this._register(this.rail.onDidPressBell(() => this.notifications.toggle()));
		this._register(
			this.inbox.onDidChange(() =>
				this.rail.setUnreadNotifications(this.inbox.unreadCount)
			)
		);
		this._register(this.sidebar.onDidSelect((selection) => this.onSidebarSelect(selection)));
		this._register(this.sidebar.onDidRequestHide(() => this.hideSidebar()));
		this._register(this.sidebar.onDidRequestSignOut(() => this.signOut()));
		this._register(this.topBar.onDidRequest((action) => this.onTopBarAction(action)));
		this._register(
			this.sash.onDidResize((width) => {
				this.sidebarWidth = width;
				this.layoutSidebar();
			})
		);
		this._register(
			this.sash.onDidEnd((width) => {
				this.sidebarWidth = width;
				this.preferences.sidebarWidth = width;
				this.layoutSidebar();
			})
		);
		const window = document.defaultView;

		if (window !== null) {
			this._register(
				// Window capture runs before the keybinding service, so the shortcut never starts a chord.
				addDisposableListener(
					window,
					'keydown',
					(event) => this.onWindowKeyDown(event),
					true
				)
			);
		}

		this._register(
			addDisposableListener(this.shell.part('sidebar'), 'keydown', (event) => {
				if (event.key !== 'Escape' || !this.overlayOpen) { return; }
				event.preventDefault();
				this.hideSidebar();
			})
		);
		this._register(
			addDisposableListener(
				document,
				'pointerdown',
				(event) => this.dismissOverlayFrom(event.target),
				true
			)
		);
		this._register(
			addDisposableListener(document, 'focusin', (event) =>
				this.dismissOverlayFrom(event.target)
			)
		);
	}

	private observeWidth(): void {
		const element = this.shell.element;

		const update = (): void => {
			const width = element.clientWidth;
			const compact = width > 0 && width < DOCKED_SIDEBAR_MIN_WINDOW_WIDTH;
			if (compact === this.compact) { return; }
			this.compact = compact;
			this.overlayOpen = false;
			this.layoutSidebar();
		};

		const observer = new ResizeObserver(update);
		observer.observe(element);
		this._register({ dispose: () => observer.disconnect() });
		update();
	}

	private onLocationChange({ previous, current }: AuthenticatedLocationChange): void {
		this.render();

		if (previous.destination !== current.destination) { this.destinationEmitter.fire(current.destination); }
		else if (
			current.destination === 'activity' &&
			(previous.activityView !== current.activityView ||
				previous.activitySubject !== current.activitySubject)
		) { this.activityViewEmitter.fire(current.activityView); }
		else if (current.destination === 'account' && previous.accountPage !== current.accountPage) { this.accountPageEmitter.fire(current.accountPage); }
		else if (
			current.destination === 'management' &&
			(previous.managementView !== current.managementView ||
				previous.managementSubject !== current.managementSubject)
		) { this.managementViewEmitter.fire(current.managementView); }
		else if (current.destination === 'administration') { this.administrationEmitter.fire(this.administration); }
	}

	private onSidebarSelect({ destination, entry }: SidebarSelection): void {
		if (destination === 'activity') { this.selectActivityView(entry as ActivityView); }
		else if (destination === 'account') { this.selectAccountPage(entry as AccountPage); }
		else if (destination === 'management') { this.selectManagementView(entry as ManagementView); }
		else if (destination === 'administration') { this.selectAdministrationPage(entry as AdministrationPage); }
		else { this.select(destination); }

		if (this.overlayOpen) {
			this.overlayOpen = false;
			this.layoutSidebar();
			this.shell.focusVisiblePart(['content']);
		}
	}

	private onTopBarAction(action: TopBarAction): void {
		if (action === 'back') { this.model.back(); }
		else if (action === 'forward') { this.model.forward(); }
		else { this.showSidebar(); }
	}

	private onWindowKeyDown(event: KeyboardEvent): void {
		if (event.code !== 'KeyK' || event.altKey || event.shiftKey) { return; }
		const primary = isMacintosh
			? event.metaKey && !event.ctrlKey
			: event.ctrlKey && !event.metaKey;
		if (!primary || this.shell.overlayHost.visible) { return; }
		event.preventDefault();
		event.stopPropagation();
		this.topBar.focusSearch();
	}

	/** The overlaid sidebar closes when the person works anywhere else. */
	private dismissOverlayFrom(target: EventTarget | null): void {
		if (!this.overlayOpen || !(target instanceof Node)) { return; }

		if (this.shell.part('sidebar').contains(target) || this.topBar.isShowSidebar(target)) { return; }

		this.overlayOpen = false;
		this.layoutSidebar();
	}

	private toggleSidebar(): void {
		if (this.shell.overlayHost.visible) { return; }

		if (this.sidebarVisible) { this.hideSidebar(); }
		else { this.showSidebar(); }
	}

	private showSidebar(): void {
		this.setSidebarVisible(true);
		alert(this.text('sidebarShown'));
		this.sidebar.focus();
	}

	private hideSidebar(): void {
		const sidebarPart = this.shell.part('sidebar');
		const hadFocus = sidebarPart.contains(sidebarPart.ownerDocument.activeElement);
		this.setSidebarVisible(false);
		alert(this.text('sidebarHidden'));
		if (hadFocus && !this.topBar.focusShowSidebar()) { this.shell.focusVisiblePart(['content']); }
	}

	/**
	 * Asks first; signing out ends this computer's session and returns to LaunchWindow. Signing
	 * out also stops a change for many people the person started, so the question names it.
	 */
	signOut(): void {
		this.confirmSignOut().catch((error: unknown) => {
			this.checkingSignOut = false;
			this.sidebar.setSignOutOpen(false);
			onUnexpectedError(error);
		});
	}

	private async confirmSignOut(): Promise<void> {
		if (this.signingOut || this.checkingSignOut || this.shell.overlayHost.visible) { return; }
		this.checkingSignOut = true;
		this.sidebar.setSignOutOpen(true);
		// The server is asked briefly; without an answer, the plain question is asked.
		await Promise.race([
			this.runningChanges.refresh(),
			new Promise<void>((resolve) => setTimeout(resolve, SIGN_OUT_CHECK_MS))
		]);
		this.checkingSignOut = false;
		if (this._store.isDisposed) { return; }

		if (this.shell.overlayHost.visible) {
			this.sidebar.setSignOutOpen(false);

			return;
		}

		const closed = Event.once(
			Event.filter(this.shell.overlayHost.onDidChangeVisibility, (visible) => !visible)
		)(() => this.sidebar.setSignOutOpen(false));
		this._register(closed);
		const running = this.runningChanges.running.get()[0];
		const words = running === undefined ? undefined : this.runningChanges.describe(running);
		const title = words?.signOutTitle ?? this.text('signOutConfirmTitle');
		this.shell.overlayHost.show({
			kind: 'dialog',
			title,
			message: words?.stopBody ?? this.text('signOutConfirmBody'),
			...(words === undefined
				? {}
				: { note: this.text('signOutRunningNote'), alert: true }),
			accessibleLabel: title,
			dismissOnEscape: true,
			close: {
				label: this.text('closeDialog'),
				icon: proctorIconFactory('action.close', 16)
			},
			actions: [
				{
					id: 'cancel',
					label: this.text(words === undefined ? 'cancel' : 'signOutRunningStay'),
					variant: 'secondary',
					onRequest: () => { }
				},
				{
					id: 'signOut',
					label: this.text('signOut'),
					variant: words === undefined ? 'primary' : 'danger',
					icon: proctorIconFactory('action.signOut'),
					onRequest: () => this.signOutNow()
				}
			]
		});
	}

	private signOutNow(): void {
		if (this.signingOut) { return; }
		this.signingOut = true;
		this.sidebar.setSigningOut(true);
		this.host.signOut().catch(() => {
			if (this._store.isDisposed) { return; }
			this.signingOut = false;
			this.sidebar.setSigningOut(false, this.text('signOutFailed'));
		});
	}

	/** The person's picture on the rail, kept current as it changes; initials until one arrives. */
	private followPhoto(): void {
		const photo = this._register(this.serverData.observe('account', { kind: 'readPhoto' }));
		this._register(
			autorun((reader) => {
				const answer = photo.data.read(reader);
				if (answer?.kind === 'photo') { this.rail.setPhoto(answer.dataUrl); }
			})
		);
	}

	private presentation(): 'docked' | 'overlay' | 'hidden' {
		if (this.compact) { return this.overlayOpen ? 'overlay' : 'hidden'; }

		return this.sidebarPreferred ? 'docked' : 'hidden';
	}

	private layoutSidebar(): void {
		if (this._store.isDisposed) { return; }
		const presentation = this.presentation();
		this.shell.setSidebarPresentation(presentation, this.sidebarWidth);
		this.sash.element.hidden = presentation !== 'docked';
		this.sash.setWidth(this.sidebarWidth);
		this.sidebar.setExpanded(presentation !== 'hidden');
		this.renderTopBar();
		const shown = presentation !== 'hidden';

		if (this.shownSidebar !== shown) {
			const initial = this.shownSidebar === undefined;
			this.shownSidebar = shown;
			if (!initial) { this.sidebarVisibilityEmitter.fire(shown); }
		}
	}

	private render(): void {
		const location = this.model.location;
		this.rail.render(this.model.destinations, location.destination);
		this.sidebar.render(location.destination, entryOf(location));
		this.shell.part('sidebar').dataset.destination = location.destination;
		this.renderTopBar();
		this.renderUnavailable(location.destination);
	}

	private renderTopBar(): void {
		this.topBar.render({
			sidebarShown: this.presentation() !== 'hidden',
			canGoBack: this.model.canGoBack,
			canGoForward: this.model.canGoForward
		});
	}

	/** Without product pages, product areas say so and the content area holds no other page. */
	private renderUnavailable(destination: AuthenticatedDestination): void {
		// Activity and Exams need the exam-activity capability; Account and Administration have their own.
		const unavailable =
			!this.productPages && destination !== 'account' && destination !== 'administration';
		this.unavailable.show(unavailable ? this.text(destinationTitles[destination]) : undefined);
		this.paneHost.element.hidden = unavailable;
		if (unavailable) { void this.paneHost.clear().catch(onUnexpectedError); }
	}
}

function entryOf(location: AuthenticatedLocation): string {
	if (location.destination === 'activity') { return activityParents[location.activityView] ?? location.activityView; }

	if (location.destination === 'account') { return location.accountPage; }
	if (location.destination === 'management') { return location.managementList; }

	if (location.destination === 'administration') { return administrationParents[location.administrationPage] ?? location.administrationPage; }

	return 'overview';
}

