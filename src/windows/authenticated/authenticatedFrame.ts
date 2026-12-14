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
	activityViews,
	administrationPages,
	administrationParents,
	AuthenticatedNavigationModel,
	managementViews,
	type ManagementView,
	type AccountPage,
	type ActivityView,
	type AdministrationPage,
	type AuthenticatedDestination,
	type AuthenticatedLocation,
	type AuthenticatedLocationChange,
	type ProductDestination
} from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import { proctorIconFactory } from '../workbench/theme/proctorIcon.js';
import { IInstantiationService } from '../../vs/platform/instantiation/common/instantiation.js';
import type { NotificationTarget } from '../../shared/notificationCenter/notificationCenter.js';
import { INotificationInboxService } from './notificationInbox.js';
import { IRunningChangesService } from './administration/runningChanges.js';
import { NotificationPanel } from './notificationPanel.js';
import { MenuControl } from '../workbench/controls/menuControl.js';
import { AccountMenu } from './accountMenu.js';
import { CollapsedSidebar, type CollapsedSidebarAction } from './collapsedSidebar.js';
import { ExpandedSidebar, type ExpandedSidebarAction } from './expandedSidebar.js';
import { SidebarNotice } from './sidebarNotice.js';
import {
	sidebarSections,
	type SidebarCount,
	type SidebarSelection,
	type SidebarViewState
} from './sidebarSections.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { IStorageService } from '../../vs/platform/storage/common/storage.js';
import { AuthenticatedLayoutState } from './authenticatedLayoutState.js';
import { IAuthenticatedHoverService } from './authenticatedHover.js';
import type { IAuthenticatedNavigationService } from '../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { ContentTopBar, type TopBarAction } from './contentTopBar.js';
import { UnavailablePage } from './unavailablePage.js';
import { WindowTitle } from './windowTitle.js';
import { onUnexpectedError } from '../../vs/base/common/errors.js';
import './media/authenticatedWindow.css';

/** Below this window width the sidebar stays collapsed and expands over the content instead. */
const DOCKED_SIDEBAR_MIN_WINDOW_WIDTH = 1000;
/** How long sign-out waits to learn whether a change is running before it asks anyway. */
const SIGN_OUT_CHECK_MS = 1_500;
/** The expanded sidebar's fixed width. */
const SIDEBAR_WIDTH = 256;

const destinationTitles: Readonly<Record<AuthenticatedDestination, AuthenticatedMessage>> =
	Object.freeze({
		activity: 'activityTitle',
		management: 'managementTitle',
		administration: 'administrationTitle',
		account: 'accountTitle'
	});

/**
 * AuthenticatedWindow's frame: the sidebar, expanded or collapsed to icons, its account menu
 * and bell, and the content top bar, with the navigation state they present. Product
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

	private readonly productPages: boolean;
	private readonly model: AuthenticatedNavigationModel;
	private readonly preferences: AuthenticatedLayoutState;
	private readonly expanded: ExpandedSidebar;
	private readonly collapsed: CollapsedSidebar;
	private readonly notice: SidebarNotice;
	private readonly accountMenu: AccountMenu;
	private readonly notifications: NotificationPanel;
	private readonly topBar: ContentTopBar;
	private readonly unavailable: UnavailablePage;

	private expandedPreferred: boolean;
	private closedSections: Set<ProductDestination>;
	private compact = false;
	private overlayOpen = false;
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
		this.expandedPreferred = this.preferences.sidebarExpanded;
		this.closedSections = new Set(this.preferences.closedSections);
		this.model = this._register(
			new AuthenticatedNavigationModel(
				binding.identity?.availableProductAreas ?? [],
				binding.initialDestination
			)
		);
		const sidebarPart = this.shell.part('sidebar');
		const column = this.shell.part('navigation');
		const accountName = binding.identity?.displayName ?? this.text('account');
		// On macOS the traffic lights sit at the start of the expanded sidebar's top row.
		sidebarPart.dataset.trafficLights = String(chrome.configuration.mode === 'nativeTrafficLights');

		for (const part of [sidebarPart, column]) {
			part.removeAttribute('aria-labelledby');
			part.setAttribute('aria-label', this.text('sidebarLabel'));
		}

		const overlays = this.shell.overlayHost;
		const menu = this._register(
			new MenuControl(this.shell.element, {
				canInteract: () => !overlays.visible,
				onDidChangeInteraction: Event.map(overlays.onDidChangeVisibility, () => undefined),
				restoreFocus: () => this.shell.focusVisiblePart(['content']),
				onActionError: () => undefined
			})
		);
		this.notice = this._register(new SidebarNotice(this.shell.element, hover));
		this.expanded = this._register(
			new ExpandedSidebar(sidebarPart, this.localization, sidebarSections, accountName, this.notice, hover)
		);
		this.collapsed = this._register(
			new CollapsedSidebar(column, this.localization, sidebarSections, accountName, this.notice, menu, hover)
		);
		this.collapsed.expand.setAttribute('aria-controls', sidebarPart.id);
		this.accountMenu = this._register(
			instantiationService.createInstance(AccountMenu, document, this.localization, accountName, menu)
		);
		this.notifications = this._register(
			instantiationService.createInstance(
				NotificationPanel,
				this.shell.element,
				this.expanded.bell,
				(target: NotificationTarget) => this.openNotification(target),
				(open: boolean) => {
					this.expanded.setNotificationsOpen(open);
					this.collapsed.setNotificationsOpen(open);
				},
				() => this.selectAccountPage('settings')
			)
		);
		this.renderUnread();
		const content = this.shell.part('content');
		this.topBar = this._register(
			new ContentTopBar(
				content,
				this.localization,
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

	/** The bell says how many notifications are unread; a dot shows there are some. */
	private renderUnread(): void {
		const count = this.inbox.unreadCount;
		const label =
			count > 0
				? this.localization.format(m.notificationsUnreadLabel, { count })
				: this.text('notifications');
		this.expanded.setUnread(count, label);
		this.collapsed.setUnread(count, label);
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
		this.notice.set(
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
		this.accountMenu.setCount(page, text);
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
		const shown: SidebarCount | undefined =
			text === undefined
				? undefined
				: {
					text,
					attention: count?.attention === true,
					...(count?.label === undefined ? {} : { label: count.label })
				};
		this.expanded.setCount(destination, entry, shown);
		this.collapsed.setCount(destination, entry, shown);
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
		this._register(this.inbox.onDidChange(() => this.renderUnread()));
		this._register(this.expanded.onDidSelect((selection) => this.onSidebarSelect(selection)));
		this._register(this.collapsed.onDidSelect((selection) => this.onSidebarSelect(selection)));
		this._register(this.expanded.onDidToggleSection((destination) => this.toggleSection(destination)));
		this._register(this.expanded.onDidRequest((action) => this.onExpandedAction(action)));
		this._register(this.collapsed.onDidRequest((action) => this.onCollapsedAction(action)));
		this._register(
			this.accountMenu.onDidSelectPage((page) => {
				this.closeOverlay(false);
				this.selectAccountPage(page);
			})
		);
		this._register(this.accountMenu.onDidRequestSignOut(() => this.signOut()));
		this._register(
			this.accountMenu.onDidChangeVisibility((opener) => {
				this.expanded.setAccountMenuOpen(opener === this.expanded.account);
				this.collapsed.setAccountMenuOpen(opener === this.collapsed.account);
			})
		);
		this._register(this.topBar.onDidRequest((action) => this.onTopBarAction(action)));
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
				if (event.key !== 'Escape' || !this.overlayOpen || event.defaultPrevented) { return; }
				event.preventDefault();
				this.toggleSidebar();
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
		else if (destination === 'management') { this.selectManagementView(entry as ManagementView); }
		else { this.selectAdministrationPage(entry as AdministrationPage); }

		this.closeOverlay(true);
	}

	/** The sidebar expanded over a narrow window closes once the person picks a page. */
	private closeOverlay(focusContent: boolean): void {
		if (!this.overlayOpen) { return; }
		this.overlayOpen = false;
		this.layoutSidebar();
		if (focusContent) { this.shell.focusVisiblePart(['content']); }
	}

	private toggleSection(destination: ProductDestination): void {
		if (!this.closedSections.delete(destination)) { this.closedSections.add(destination); }
		this.preferences.closedSections = this.closedSections;
		this.render();
	}

	private onExpandedAction(action: ExpandedSidebarAction): void {
		switch (action) {
			case 'collapse':
				return this.toggleSidebar();
			case 'back':
				this.model.back();

				return;
			case 'forward':
				this.model.forward();

				return;
			case 'account':
				return this.accountMenu.toggle(this.expanded.account, undefined, this.shownAccountPage());
			case 'bell':
				return this.notifications.toggle(this.expanded.bell);
		}
	}

	private onCollapsedAction(action: CollapsedSidebarAction): void {
		switch (action) {
			case 'expand':
				return this.toggleSidebar();
			case 'account':
				return this.accountMenu.toggle(this.collapsed.account, this.collapsed.element, this.shownAccountPage());
			case 'bell':
				return this.notifications.toggle(this.collapsed.bell);
		}
	}

	private shownAccountPage(): AccountPage | undefined {
		const location = this.model.location;

		return location.destination === 'account' ? location.accountPage : undefined;
	}

	private onTopBarAction(action: TopBarAction): void {
		if (action === 'back') { this.model.back(); }
		else { this.model.forward(); }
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

	/**
	 * The sidebar expanded over a narrow window closes when the person works in the content or
	 * the icon column; its menus and panels, which sit over the window, keep it open.
	 */
	private dismissOverlayFrom(target: EventTarget | null): void {
		if (!this.overlayOpen || !(target instanceof Node)) { return; }

		// The dimmed window behind the sidebar is the shell's own backdrop.
		if (target === this.shell.element) {
			this.closeOverlay(false);

			return;
		}

		const column = this.shell.part('navigation');
		if (target === this.collapsed.expand || this.collapsed.expand.contains(target)) { return; }

		if (this.shell.part('content').contains(target) || column.contains(target)) { this.closeOverlay(false); }
	}

	/** Expands the sidebar or collapses it to icons; a narrow window expands it over the content. */
	private toggleSidebar(): void {
		if (this.shell.overlayHost.visible) { return; }
		const sidebarPart = this.shell.part('sidebar');
		const hadFocus = sidebarPart.contains(sidebarPart.ownerDocument.activeElement);
		const expand = this.presentation() === 'hidden';

		if (this.compact) { this.overlayOpen = expand; }
		else {
			this.expandedPreferred = expand;
			this.preferences.sidebarExpanded = expand;
		}

		this.layoutSidebar();
		alert(this.text(expand ? 'sidebarShown' : 'sidebarHidden'));

		if (expand) { this.expanded.focus(); }
		else if (hadFocus) { this.collapsed.expand.focus(); }
	}

	/**
	 * Asks first; signing out ends this computer's session and returns to LaunchWindow. Signing
	 * out also stops a change for many people the person started, so the question names it.
	 */
	signOut(): void {
		this.confirmSignOut().catch((error: unknown) => {
			this.checkingSignOut = false;
			onUnexpectedError(error);
		});
	}

	private async confirmSignOut(): Promise<void> {
		if (this.signingOut || this.checkingSignOut || this.shell.overlayHost.visible) { return; }
		this.checkingSignOut = true;
		// The server is asked briefly; without an answer, the plain question is asked.
		await Promise.race([
			this.runningChanges.refresh(),
			new Promise<void>((resolve) => setTimeout(resolve, SIGN_OUT_CHECK_MS))
		]);
		this.checkingSignOut = false;
		if (this._store.isDisposed) { return; }

		if (this.shell.overlayHost.visible) { return; }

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
		this.host.signOut().catch(() => {
			if (this._store.isDisposed) { return; }
			this.signingOut = false;
			this.showSignOutFailed();
		});
	}

	/** Signing out failed, so the person is still signed in; they can try again. */
	private showSignOutFailed(): void {
		if (this.shell.overlayHost.visible) { return; }
		const title = this.text('signOutFailedTitle');
		this.shell.overlayHost.show({
			kind: 'dialog',
			title,
			message: this.text('signOutFailed'),
			accessibleLabel: title,
			alert: true,
			dismissOnEscape: true,
			close: {
				label: this.text('closeDialog'),
				icon: proctorIconFactory('action.close', 16)
			},
			actions: [
				{ id: 'cancel', label: this.text('cancel'), variant: 'secondary', onRequest: () => { } },
				{
					id: 'retry',
					label: this.text('retry'),
					variant: 'primary',
					icon: proctorIconFactory('action.retry'),
					onRequest: () => this.signOutNow()
				}
			]
		});
	}

	/** The person's picture in the sidebar and menu, kept current; initials until one arrives. */
	private followPhoto(): void {
		const photo = this._register(this.serverData.observe('account', { kind: 'readPhoto' }));
		this._register(
			autorun((reader) => {
				const answer = photo.data.read(reader);
				if (answer?.kind !== 'photo') { return; }
				this.expanded.setPhoto(answer.dataUrl);
				this.collapsed.setPhoto(answer.dataUrl);
				this.accountMenu.setPhoto(answer.dataUrl);
			})
		);
	}

	/**
	 * Docked: the expanded sidebar alone. Hidden: the icon column alone. Overlay: a narrow window
	 * keeps the icon column and expands the sidebar over it and the content.
	 */
	private presentation(): 'docked' | 'overlay' | 'hidden' {
		if (this.compact) { return this.overlayOpen ? 'overlay' : 'hidden'; }

		return this.expandedPreferred ? 'docked' : 'hidden';
	}

	private layoutSidebar(): void {
		if (this._store.isDisposed) { return; }
		const presentation = this.presentation();
		this.shell.setSidebarPresentation(presentation, SIDEBAR_WIDTH);
		this.shell.part('navigation').hidden = presentation === 'docked';
		this.collapsed.expand.setAttribute('aria-expanded', String(presentation === 'overlay'));
		this.renderTopBar();
	}

	private render(): void {
		const location = this.model.location;
		const state: SidebarViewState = {
			destinations: this.model.destinations,
			current: { destination: location.destination, entry: entryOf(location) },
			closed: this.closedSections,
			onAccount: location.destination === 'account'
		};
		this.expanded.render(state);
		this.collapsed.render(state);
		this.renderTopBar();
		this.renderUnavailable(location.destination);
	}

	private renderTopBar(): void {
		const canGoBack = this.model.canGoBack;
		const canGoForward = this.model.canGoForward;
		this.expanded.setNavigation(canGoBack, canGoForward);
		this.topBar.render({
			navigationShown: this.presentation() !== 'docked',
			canGoBack,
			canGoForward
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

