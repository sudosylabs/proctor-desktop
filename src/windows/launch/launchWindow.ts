/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { addDisposableListener } from '../../vs/base/browser/dom.js';
import { setUnexpectedErrorHandler } from '../../vs/base/common/errors.js';
import { createElementFactory } from '../../vs/base/browser/documentElements.js';
import { DomScrollableElement } from '../../vs/base/browser/ui/scrollbar/scrollableElement.js';
import { createLocalization, type LocalizationContext } from '../../vs/base/common/localization.js';
import { Disposable, DisposableStore, toDisposable } from '../../vs/base/common/lifecycle.js';
import { ScrollbarVisibility } from '../../vs/base/common/scrollable.js';
import type {
	LaunchIdentityClient,
	LaunchState
} from '../../vs/platform/identity/common/launchIdentity.js';
import { IInstantiationService } from '../../vs/platform/instantiation/common/instantiation.js';
import { SyncDescriptor } from '../../vs/platform/instantiation/common/descriptors.js';
import { InstantiationService } from '../../vs/platform/instantiation/common/instantiationService.js';
import { ServiceCollection } from '../../vs/platform/instantiation/common/serviceCollection.js';
import {
	ForwardingLogService,
	type LogForwarder
} from '../../vs/platform/log/browser/forwardingLogService.js';
import { ILogService } from '../../vs/platform/log/common/log.js';
import {
	IProctorTelemetryService,
	LogOnlyTelemetryService
} from '../../vs/platform/telemetry/browser/proctorTelemetry.js';
import { BrowserThemeService } from '../../vs/platform/theme/browser/themeService.js';
import { PROCTOR_SCHEME_THEME_NAMES } from '../../vs/platform/theme/common/bundledThemes.js';
import { ProductWindowChrome } from '../../vs/platform/windows/browser/productWindowChrome.js';
import type { ProductWindowChromeClient } from '../../vs/platform/windows/common/windowChrome.js';
import type { LaunchWindowDescriptor } from '../../vs/platform/windows/common/windowProtocol.js';
import { allLaunchMessages, launchMessages } from './launchMessages.js';
import {
	formatLaunchText,
	presentLaunch,
	type LaunchActionKind,
	type LaunchViewModel
} from './launchPresentation.js';
import { prepareWorkbenchDocument } from '../../vs/workbench/browser/documentLayout.js';
import { LaunchActions } from './launchActions.js';
import { LaunchHeader } from './launchHeader.js';
import { ILaunchIdentityService, LaunchIdentityService } from './launchIdentityService.js';
import { LaunchMotion, MESSAGE_OFFSET, STEP_OFFSET } from './launchMotion.js';
import { LaunchNotice } from './launchNotice.js';
import { LaunchRecovery } from './launchRecovery.js';
import { LaunchStatus } from './launchStatus.js';
import { LaunchTelemetry } from './launchTelemetry.js';
import { ReadinessChecklist } from './readinessChecklist.js';
import { ServerField } from './serverField.js';
import { ServerSummary } from './serverSummary.js';
import './launchWindow.css';

export interface LaunchRendererClient {
	bootstrap(): Promise<LaunchWindowDescriptor>;
	readonly windowChrome: ProductWindowChromeClient;
	readonly identity: LaunchIdentityClient;
	/** Sends one log entry to main's log. */
	readonly log: LogForwarder;
	exit(): Promise<void>;
}

export interface LaunchWindowResult {
	readonly element: HTMLElement;
	readonly disposables: DisposableStore;
}

/**
 * The signed-out window: choose a server, see Proctor check it, and start browser
 * sign-in. Every visible state is derived from the identity projection through
 * `presentLaunch`; this class only owns the DOM, focus and announcements.
 */
export class LaunchWindow extends Disposable {
	readonly element: HTMLElement;
	/** Host for the product window chrome; the window controls draw over it. */
	readonly titlebar: HTMLElement;

	private readonly development: HTMLElement;
	private readonly announcer: HTMLElement;
	/** Everything below the header: the part that changes when the step does. */
	private readonly step: HTMLElement;
	private readonly motion: LaunchMotion;
	private readonly scrollable: DomScrollableElement;
	private readonly notice: LaunchNotice;
	private readonly field: ServerField;
	private readonly server: ServerSummary;
	private readonly checklist: ReadinessChecklist;
	private readonly status: LaunchStatus;
	private readonly actions: LaunchActions;
	private readonly telemetry: LaunchTelemetry;

	private model: LaunchViewModel | undefined;
	/** The projection revision last shown, so a repeated result is told from a re-render. */
	private revision: number | undefined;
	private state: LaunchState | undefined;
	private actionFailed = false;
	private lastAnnouncement = '';

	constructor(
		document: Document,
		private readonly localization: LocalizationContext,
		private readonly quit: () => void,
		@ILaunchIdentityService private readonly identity: ILaunchIdentityService,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILogService private readonly logService: ILogService
	) {
		super();
		const $ = createElementFactory(document);
		this.titlebar = $('header.prctr-launch-window__titlebar', {
			attrs: { 'aria-hidden': 'true' }
		});
		this.development = $('p.prctr-launch-window__development', {
			hidden: true,
			textContent: this.localization.format(launchMessages.development)
		});
		this.announcer = $('div.prctr-launch-window__announcer', {
			role: 'status',
			attrs: { 'aria-live': 'polite', 'aria-atomic': 'true' }
		});
		const content = $('main.prctr-launch-window__content', {
			attrs: { 'aria-labelledby': 'prctr-launch-title' }
		});
		const page = $('div.prctr-launch-window__page', {}, content);
		this.scrollable = this._register(
			new DomScrollableElement(page, {
				className: 'prctr-launch-window__scrollable',
				horizontal: ScrollbarVisibility.Hidden,
				vertical: ScrollbarVisibility.Auto,
				useShadows: false
			})
		);

		this._register(instantiationService.createInstance(LaunchHeader, content, localization));
		this.step = $('div.prctr-launch-window__step');
		content.append(this.step);
		this.motion = new LaunchMotion(content);
		this.notice = this._register(
			instantiationService.createInstance(LaunchNotice, this.step, localization)
		);
		this.field = this._register(
			instantiationService.createInstance(ServerField, this.step, localization, this.motion)
		);
		this.server = this._register(
			instantiationService.createInstance(ServerSummary, this.step, localization)
		);
		this.checklist = this._register(
			instantiationService.createInstance(
				ReadinessChecklist,
				this.step,
				localization,
				this.motion
			)
		);
		this.status = this._register(
			instantiationService.createInstance(LaunchStatus, this.step, localization)
		);

		this.element = $(
			'div.prctr-launch-window',
			{},
			this.titlebar,
			this.development,
			this.scrollable.getDomNode()
		);
		this.actions = this._register(
			instantiationService.createInstance(LaunchActions, this.element, localization)
		);
		this.element.append(this.announcer);
		this.telemetry = this._register(
			instantiationService.createInstance(LaunchTelemetry, () => performance.now())
		);

		this.registerListeners(page, content);
		this.render();
	}

	/** Puts focus where the candidate's next step is. */
	focusInitial(): void {
		if (this.model?.stage === 'input') {
			this.field.focus();
			return;
		}
		this.actions.focusFirstAvailable();
	}

	private registerListeners(page: HTMLElement, content: HTMLElement): void {
		this._register(
			this.identity.onDidChange(() => {
				this.actionFailed = false;
				this.render();
			})
		);
		this._register(
			this.identity.onDidChangeBusy(() => {
				this.render();
			})
		);
		this._register(
			this.identity.onDidFailAction(() => {
				this.logService.warn(`Launch action failed in state ${this.state ?? 'unknown'}`);
				this.actionFailed = true;
				this.render();
			})
		);
		this._register(
			this.field.onDidSubmit((address) => {
				this.telemetry.intent('continue');
				this.identity.selectServer(address);
			})
		);
		this._register(
			this.server.onDidRequestChange(() => {
				this.telemetry.intent('changeServer');
				this.identity.changeServer();
			})
		);
		this._register(
			this.status.onDidRequestReopen(() => {
				this.telemetry.intent('reopenBrowser');
				this.identity.reopenBrowser();
			})
		);
		this._register(
			this.actions.onDidRequest((kind) => {
				this.runAction(kind);
			})
		);

		// Zoom, wrapping and state changes all alter the scroll range.
		const view = page.ownerDocument.defaultView;
		if (view !== null) {
			const resizeObserver = new view.ResizeObserver(() => this.scrollable.scanDomNode());
			resizeObserver.observe(page);
			resizeObserver.observe(content);
			this._register(toDisposable(() => resizeObserver.disconnect()));
		}
		// Focus navigation can scroll the page without going through the scrollable element.
		this._register(
			addDisposableListener(page, 'scroll', () => {
				this.scrollable.scanDomNode();
			})
		);
		// Zoomed text between controls is reachable by keyboard, not only by Tab.
		this._register(
			addDisposableListener(page, 'keydown', (event: KeyboardEvent) => {
				this.scrollByKey(event, page);
			})
		);
	}

	private scrollByKey(event: KeyboardEvent, page: HTMLElement): void {
		if (
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey ||
			event.target === this.field.input
		) {
			return;
		}
		const scrollTop = scrollTopForKey(event.key, page);
		if (scrollTop === undefined) {
			return;
		}
		this.scrollable.setScrollPosition({ scrollTop });
		event.preventDefault();
	}

	private runAction(kind: LaunchActionKind): void {
		switch (kind) {
			case 'continue':
				this.field.submit();
				return;
			case 'signIn':
				this.telemetry.intent('signIn');
				this.identity.signIn();
				return;
			case 'retry':
				this.telemetry.intent('retry');
				this.identity.retry();
				return;
			case 'cancel':
				this.telemetry.intent('cancel');
				this.identity.cancel();
				return;
			case 'quit':
				this.telemetry.intent('quit');
				this.quit();
				return;
		}
	}

	/**
	 * Shows the identity projection at once: focus, announcements and actions never wait for
	 * motion. What arrives (a step, a message, a result) then fades into place, and the next
	 * change simply retargets it.
	 */
	private render(): void {
		const projection = this.identity.projection;
		if (projection === undefined) {
			return;
		}
		this.apply(projection.state, presentLaunch(projection), projection.revision);
	}

	private apply(state: LaunchState, model: LaunchViewModel, revision: number): void {
		const previous = this.model;
		const previousStatus = this.status.key;
		const noticeWasHidden = this.notice.element.hidden;
		const failureWasHidden = this.status.failure.hidden;
		// A new result that says the same thing again, such as the same wrong address submitted twice.
		const repeated = this.revision !== undefined && this.revision !== revision;
		this.model = model;
		this.revision = revision;
		if (this.state !== state) {
			this.logService.info(`Launch state ${state}`);
			this.state = state;
		}
		// The window opens without motion: the system shows it once its first frame is ready.
		const animate = previous !== undefined;
		const stageChanged = animate && previous.stage !== model.stage;

		this.element.dataset.state = state;
		// Corner radii follow the platform: macOS rounds more than Windows 11.
		this.element.dataset.platform = this.identity.projection?.build?.platform ?? 'macos';
		this.development.hidden = !model.development;
		this.notice.render(model.notice);
		this.field.render(
			model.stage === 'input',
			model.fieldInvalid,
			animate && !stageChanged,
			repeated
		);
		this.server.render(model.server);
		const arrived = this.checklist.render(
			model.checklistTitle,
			model.steps,
			animate && !stageChanged
		);
		this.status.render(model.status, this.actionFailed);
		this.actions.render(model.secondary, model.primary, this.identity.isBusy);

		if (stageChanged) {
			// Forward rises into place; going back drops into place.
			this.motion.enter(this.step, model.stage === 'input' ? -STEP_OFFSET : STEP_OFFSET);
		} else if (animate) {
			const status = this.status.key;
			if (status !== '' && status !== previousStatus) {
				this.motion.enter(
					this.status.element,
					MESSAGE_OFFSET,
					arrived * this.motion.staggerDelay
				);
			}
			if (noticeWasHidden && !this.notice.element.hidden) {
				this.motion.enter(this.notice.element, MESSAGE_OFFSET);
			}
			// A failed action inside a message that is already shown arrives on its own.
			if (failureWasHidden && !this.status.failure.hidden && status === previousStatus) {
				this.motion.enter(this.status.failure, MESSAGE_OFFSET);
			}
		}

		this.announce(model);
		this.restoreFocus(previous?.stage);
		this.scrollable.scanDomNode();
	}

	/** Announces the notice, field error or status once, and never repeats an unchanged message. */
	private announce(model: LaunchViewModel): void {
		const parts: string[] = [];
		if (model.notice !== undefined) {
			parts.push(this.localization.format(model.notice.text));
		}
		if (model.fieldInvalid) {
			parts.push(this.localization.format(launchMessages.invalidServer));
		}
		if (model.status !== undefined) {
			parts.push(formatLaunchText(this.localization, model.status.head));
			if (model.status.body !== undefined) {
				parts.push(formatLaunchText(this.localization, model.status.body));
			}
		}
		if (this.actionFailed) {
			parts.push(this.localization.format(launchMessages.actionFailed));
		}
		const announcement = parts.join(' ');
		if (announcement !== this.lastAnnouncement) {
			this.lastAnnouncement = announcement;
			this.announcer.textContent = announcement;
		}
	}

	/** Keeps focus on something that still exists and is usable after a state change. */
	private restoreFocus(previousStage: LaunchViewModel['stage'] | undefined): void {
		if (!this.element.isConnected || this.model === undefined) {
			return;
		}
		if (this.model.stage === 'input' && previousStage !== 'input') {
			this.field.focus();
			return;
		}
		const focused = this.element.ownerDocument.activeElement;
		const lost =
			focused === null ||
			focused === this.element.ownerDocument.body ||
			!isVisibleAndEnabled(focused);
		if (!lost) {
			return;
		}
		if (this.actions.focusFirstAvailable()) {
			return;
		}
		const change = this.server.changeButton;
		if (isVisibleAndEnabled(change)) {
			change.focus();
		}
	}

	override dispose(): void {
		super.dispose();
		this.element.remove();
	}
}

/** Arrow keys move by one row of text; page keys by one viewport. */
const ARROW_SCROLL_STEP = 40;

function scrollTopForKey(key: string, page: HTMLElement): number | undefined {
	switch (key) {
		case 'PageDown':
			return page.scrollTop + page.clientHeight;
		case 'PageUp':
			return page.scrollTop - page.clientHeight;
		case 'Home':
			return 0;
		case 'End':
			return page.scrollHeight;
		case 'ArrowDown':
			return page.scrollTop + ARROW_SCROLL_STEP;
		case 'ArrowUp':
			return page.scrollTop - ARROW_SCROLL_STEP;
		default:
			return undefined;
	}
}

function isVisibleAndEnabled(element: Element): boolean {
	if (element instanceof HTMLButtonElement && element.disabled) {
		return false;
	}
	return element.closest('[hidden]') === null && element.isConnected;
}

/** Composes the LaunchWindow for its renderer entry point, or shows a recovery surface. */
export async function bootstrapLaunchWindow(
	document: Document,
	client: LaunchRendererClient
): Promise<LaunchWindowResult> {
	const disposables = new DisposableStore();
	// The theme outlives a failed start, so the recovery surface is still themed.
	const presentation = new DisposableStore();
	const localization = createLocalization({
		requestedLocale: document.documentElement.lang || 'en',
		messages: allLaunchMessages,
		catalogs: []
	});
	let themeService: BrowserThemeService | undefined;
	const ensureTheme = (): BrowserThemeService => {
		themeService ??= presentation.add(
			new BrowserThemeService(
				document,
				'dark',
				{ density: 'default', motion: 'full', transparency: 'full' },
				{ followSystemColorScheme: true, systemThemes: PROCTOR_SCHEME_THEME_NAMES }
			)
		);
		return themeService;
	};
	try {
		prepareWorkbenchDocument(document);
		document.documentElement.lang = localization.locale;
		document.documentElement.dir = localization.direction;
		const theme = ensureTheme();
		const descriptor = await client.bootstrap();
		if (descriptor.kind !== 'launch') {
			throw new Error('Launch renderer received a non-launch descriptor');
		}

		const identity = disposables.add(new LaunchIdentityService(client.identity));
		const log = new ForwardingLogService(client.log, 'launch');
		// An error nobody caught reaches the log, by its name and message only.
		setUnexpectedErrorHandler((error) =>
			log.error(error instanceof Error ? error : 'Unexpected error')
		);
		const services = new ServiceCollection(
			[ILaunchIdentityService, identity],
			[ILogService, log],
			[IProctorTelemetryService, new SyncDescriptor(LogOnlyTelemetryService)]
		);
		const instantiationService = disposables.add(new InstantiationService(services, true));
		await identity.initialize();
		const launchWindow = disposables.add(
			instantiationService.createInstance(
				LaunchWindow,
				document,
				localization,
				() => void client.exit()
			)
		);
		disposables.add(
			await ProductWindowChrome.create(launchWindow.titlebar, client.windowChrome, theme)
		);

		disposables.add(presentation);
		document.body.replaceChildren(launchWindow.element);
		launchWindow.focusInitial();
		return Object.freeze({ element: launchWindow.element, disposables });
	} catch (error) {
		disposables.dispose();
		const theme = ensureTheme();
		const recovery = presentation.add(
			new LaunchRecovery(document, localization, () => void client.exit())
		);
		document.body.replaceChildren(recovery.element);
		// The window controls, if the chrome can still be reached; the recovery works without them.
		await ProductWindowChrome.create(recovery.titlebar, client.windowChrome, theme).then(
			(chrome) => presentation.add(chrome),
			() => undefined
		);
		recovery.focus();
		throw error;
	}
}
