/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { SyncDescriptor } from '../../../vs/platform/instantiation/common/descriptors.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import type { CancellationToken } from '../../../vs/base/common/cancellation.js';
import { defineMessage, type MessageDescriptor } from '../../../shared/localization.js';
import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import type {
	IntegratedBrowserIntent,
	IntegratedBrowserProjection,
	IntegratedBrowserSurface
} from '../../../shared/integratedBrowser/browserProtocol.js';
import type { WorkbenchContributionRegistration } from '../../workbench/bootstrap.js';
import type { WorkbenchPane } from '../../workbench/workbenchPane.js';
import {
	IWorkbenchItemResolverService,
	IWorkbenchShellService
} from '../../workbench/workbenchServices.js';
import type {
	ResolvedWorkbenchItem,
	WorkbenchItem
} from '../../../shared/workbench/workbenchItem.js';
import { IIntegratedBrowserService } from '../../../shared/integratedBrowser/integratedBrowser.js';
import { ILocalizationService } from '../../../shared/localization/localization.js';
import { Sequencer } from '../../../vs/base/common/async.js';
import { onUnexpectedError } from '../../../vs/base/common/errors.js';
import './media/integratedBrowser.css';

interface ResolvedIntegratedBrowserItem extends ResolvedWorkbenchItem {
	readonly startRuleId: string;
}
const messages = Object.freeze({
	title: defineMessage({
		id: 'candidate.browser.title',
		defaultMessage: 'Browser',
		description: 'Title of the policy-controlled Candidate browser item.'
	}),
	location: defineMessage({
		id: 'candidate.browser.location',
		defaultMessage: 'Address',
		description: 'Accessible label for the Candidate browser address.'
	}),
	back: defineMessage({
		id: 'candidate.browser.back',
		defaultMessage: 'Back',
		description: 'Candidate browser back action.'
	}),
	forward: defineMessage({
		id: 'candidate.browser.forward',
		defaultMessage: 'Forward',
		description: 'Candidate browser forward action.'
	}),
	reload: defineMessage({
		id: 'candidate.browser.reload',
		defaultMessage: 'Reload',
		description: 'Candidate browser reload action.'
	}),
	close: defineMessage({
		id: 'candidate.browser.close',
		defaultMessage: 'Close browser',
		description: 'Candidate browser close action.'
	}),
	blocked: defineMessage({
		id: 'candidate.browser.blocked',
		defaultMessage: 'Browser access is currently restricted.',
		description: 'Candidate browser policy or security gate state.'
	}),
	opening: defineMessage({
		id: 'candidate.browser.opening',
		defaultMessage: 'Browser is opening.',
		description: 'Candidate browser opening state.'
	}),
	ready: defineMessage({
		id: 'candidate.browser.ready',
		defaultMessage: 'Browser is ready.',
		description: 'Candidate browser ready state.'
	}),
	closed: defineMessage({
		id: 'candidate.browser.closed',
		defaultMessage: 'Browser is closed.',
		description: 'Candidate browser closed state.'
	}),
	failed: defineMessage({
		id: 'candidate.browser.failed',
		defaultMessage: 'The browser action could not be completed.',
		description: 'Safe Candidate browser action failure.'
	})
});

/** Resolves policy-controlled browser items into the Candidate's browser pane. */
export class IntegratedBrowserContribution extends Disposable {
	constructor(
		@IWorkbenchItemResolverService registry: IWorkbenchItemResolverService,
		@IInstantiationService instantiationService: IInstantiationService
	) {
		super();
		this._register(
			registry.register({
				typeId: 'prctr.integratedBrowser',
				resolve: async (item: WorkbenchItem, token: CancellationToken) => {
					if (token.isCancellationRequested) { throw new Error('Integrated browser item resolution was cancelled'); }

					const startRuleId = (item as WorkbenchItem & { readonly startRuleId?: unknown })
						.startRuleId;

					if (
						typeof startRuleId !== 'string' ||
						!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/u.test(startRuleId)
					) {
						throw new TypeError(
							'Integrated browser item requires an exact packaged start rule'
						);
					}

					return Object.freeze({ item, startRuleId, dispose() { } });
				},
				createPane: (document: Document) =>
					instantiationService.createInstance(IntegratedBrowserPane, document)
			})
		);
	}
}

export const integratedBrowserContribution: WorkbenchContributionRegistration = Object.freeze({
	id: 'prctr.candidate.integratedBrowser' as const,
	phase: 'ready' as const,
	dependencies: Object.freeze(['prctr.workbench.desktop' as const]),
	messages: Object.freeze(Object.values(messages) as MessageDescriptor[]),
	descriptor: new SyncDescriptor(IntegratedBrowserContribution)
});

class IntegratedBrowserPane implements WorkbenchPane {
	readonly element: HTMLElement;
	private readonly client: IIntegratedBrowserService;
	private readonly localization: ILocalizationService;
	private readonly shell: IWorkbenchShellService;
	private readonly viewport: HTMLElement;
	private readonly status: HTMLElement;
	private readonly address: HTMLInputElement;
	private readonly back: HTMLButtonElement;
	private readonly forward: HTMLButtonElement;
	private readonly reload: HTMLButtonElement;
	private readonly close: HTMLButtonElement;
	private readonly disposeChange: () => void;
	private readonly listeners: { dispose(): void }[] = [];
	private projection: IntegratedBrowserProjection | undefined;
	private startRuleId: string | undefined;
	private openPromise: Promise<void> | undefined;
	private projectionEventEpoch = 0;
	private intentEpoch = 0;
	private focusEventEpoch = 0;
	private readonly surfaceSerial = new Sequencer();
	private visible = false;
	private surfaceFocused = false;
	private disposed = false;
	constructor(
		document: Document,
		@IIntegratedBrowserService client: IIntegratedBrowserService,
		@ILocalizationService localization: ILocalizationService,
		@IWorkbenchShellService shell: IWorkbenchShellService
	) {
		this.client = client;
		this.localization = localization;
		this.shell = shell;
		const root = document.createElement('section');
		root.className = 'prctr-integrated-browser';
		root.setAttribute('aria-label', localization.format(messages.title));
		const toolbar = document.createElement('form');
		toolbar.className = 'prctr-integrated-browser__toolbar';
		this.back = action(document, localization.format(messages.back));
		this.forward = action(document, localization.format(messages.forward));
		this.reload = action(document, localization.format(messages.reload));
		this.close = action(document, localization.format(messages.close));
		this.address = document.createElement('input');
		this.address.type = 'url';
		this.address.setAttribute('aria-label', localization.format(messages.location));
		this.viewport = document.createElement('div');
		this.viewport.className = 'prctr-integrated-browser__viewport';
		this.viewport.setAttribute('aria-hidden', 'true');
		this.status = document.createElement('p');
		this.status.className = 'prctr-integrated-browser__status';
		this.status.setAttribute('role', 'status');
		this.status.tabIndex = -1;
		toolbar.append(this.back, this.forward, this.reload, this.address, this.close);
		root.append(toolbar, this.viewport, this.status);
		this.element = root;
		this.disposeChange = client.onDidChange((value) => {
			this.projectionEventEpoch++;
			this.apply(value);
		});
		const focusSnapshotEpoch = this.focusEventEpoch;
		void client.surfaceFocus().then(
			(focused) => {
				if (focusSnapshotEpoch === this.focusEventEpoch) { this.acceptSurfaceFocus(focused); }
			},
			() => { }
		);
		this.listeners.push(
			{
				dispose: client.onDidChangeSurfaceFocus((focused) => {
					this.focusEventEpoch++;
					this.acceptSurfaceFocus(focused);
				})
			},
			shell.overlayHost.onDidChangeVisibility((overlayVisible) => {
				void this.syncSurface(false, !overlayVisible && this.surfaceFocused).catch(() =>
					this.reportSurfaceFailure()
				);
			}),
			addDisposableListener(root, 'focusin', () => {
				this.surfaceFocused = false;
			}),
			addDisposableListener(toolbar, 'submit', (event) => {
				event.preventDefault();
				void this.request({ kind: 'browser.navigate', url: this.address.value });
			}),
			addDisposableListener(this.back, 'click', () => {
				void this.request({ kind: 'browser.back' });
			}),
			addDisposableListener(this.forward, 'click', () => {
				void this.request({ kind: 'browser.forward' });
			}),
			addDisposableListener(this.reload, 'click', () => {
				void this.request({ kind: 'browser.reload' });
			}),
			addDisposableListener(this.close, 'click', () => {
				void this.request({ kind: 'browser.close' });
			})
		);
	}

	async setItem(model: ResolvedWorkbenchItem, token: CancellationToken): Promise<void> {
		const integratedModel = model as Partial<ResolvedIntegratedBrowserItem>;

		if (typeof integratedModel.startRuleId !== 'string') { throw new TypeError('Integrated browser pane requires a resolved browser item'); }

		this.startRuleId = integratedModel.startRuleId;
		const snapshotEpoch = this.projectionEventEpoch;
		let snapshot: IntegratedBrowserProjection | undefined;

		try {
			snapshot = await this.client.projection();
		} catch (error) {
			if (this.projection === undefined) { throw error; }
		}

		if (token.isCancellationRequested || this.disposed) { return; }

		if (snapshot !== undefined && snapshotEpoch === this.projectionEventEpoch) { this.apply(snapshot); }

		await this.ensureOpen(token);
	}

	async clear(): Promise<void> {
		this.startRuleId = undefined;
		this.visible = false;
		this.surfaceFocused = false;
		this.element.hidden = true;
		let surfaceError: unknown;
		let closeError: unknown;

		try {
			await this.syncSurface(true);
		} catch (error) {
			surfaceError = error;
		}

		if (this.projection?.canClose === true) {
			try {
				await this.client.intent({ kind: 'browser.close' });
			} catch (error) {
				closeError = error;
			}
		}

		if (surfaceError !== undefined && closeError !== undefined) {
			throw new AggregateError(
				[surfaceError, closeError],
				'Integrated browser surface hide and close failed'
			);
		}

		if (closeError !== undefined) { throw closeError; }
		if (surfaceError !== undefined) { throw surfaceError; }
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		if (!visible) { this.surfaceFocused = false; }
		this.element.hidden = !visible;
		void this.syncSurface().catch(() => this.reportSurfaceFailure());
	}

	layout(_width: number, _height: number): void {
		void this.syncSurface().catch(() => this.reportSurfaceFailure());
	}

	focus(): void {
		if (this.isSurfaceVisible()) {
			this.surfaceFocused = true;
			void this.syncSurface(false, true).catch(() => this.reportSurfaceFailure());
		} else {
			this.surfaceFocused = false;

			if (this.address.disabled) { this.status.focus(); }
			else { this.address.focus(); }
		}
	}

	getViewState(): Readonly<Record<string, unknown>> | undefined {
		return this.projection?.location === undefined
			? undefined
			: Object.freeze({ path: this.projection.location.path });
	}

	private async request(intent: IntegratedBrowserIntent): Promise<void> {
		const intentEpoch = ++this.intentEpoch;
		const projectionEpoch = this.projectionEventEpoch;

		try {
			await this.client.intent(intent);
		} catch {
			if (
				!this.disposed &&
				intentEpoch === this.intentEpoch &&
				projectionEpoch === this.projectionEventEpoch
			) { this.status.textContent = this.localization.format(messages.failed); }
		}
	}

	private apply(value: IntegratedBrowserProjection): void {
		if (this.disposed) { return; }
		this.projection = value;
		const blocked = value.state === 'blocked';
		if (value.state !== 'open' && value.state !== 'opening') { this.surfaceFocused = false; }
		const activeElement = this.element.ownerDocument.activeElement;
		this.back.disabled = !value.canGoBack;
		this.forward.disabled = !value.canGoForward;
		this.reload.disabled = !value.canReload;
		this.close.disabled = !value.canClose;

		if (value.location !== undefined) { this.address.value = `${value.location.scheme}://${value.location.host}${value.location.port === '' ? '' : `:${value.location.port}`}${value.location.path}`; }

		this.address.disabled = value.state !== 'open';
		const moveFocus =
			(activeElement === this.address && this.address.disabled) ||
			(activeElement === this.back && this.back.disabled) ||
			(activeElement === this.forward && this.forward.disabled) ||
			(activeElement === this.reload && this.reload.disabled) ||
			(activeElement === this.close && this.close.disabled);
		const status = blocked
			? messages.blocked
			: value.state === 'opening'
				? messages.opening
				: value.state === 'open'
					? messages.ready
					: messages.closed;
		this.status.textContent = this.localization.format(status);
		this.element.dataset.state = value.state;
		if (moveFocus) { this.status.focus(); }
		void this.syncSurface().catch(() => this.reportSurfaceFailure());
		void this.ensureOpen().catch(() => this.reportSurfaceFailure());
	}

	private ensureOpen(token?: CancellationToken): Promise<void> {
		if (
			this.disposed ||
			cancellationRequested(token) ||
			this.startRuleId === undefined ||
			this.projection?.canOpen !== true
		) { return Promise.resolve(); }

		if (this.openPromise !== undefined) { return this.openPromise; }
		const startRuleId = this.startRuleId;
		const operation = (async () => {
			await this.client.intent({ kind: 'browser.open', startRuleId });

			if (this.disposed || cancellationRequested(token) || this.startRuleId !== startRuleId) { return; }

			const snapshotEpoch = this.projectionEventEpoch;

			try {
				const opened = await this.client.projection();

				if (
					!this.disposed &&
					!cancellationRequested(token) &&
					this.startRuleId === startRuleId &&
					snapshotEpoch === this.projectionEventEpoch
				) { this.apply(opened); }
			} catch (error) {
				if (this.projection?.canOpen === true) { throw error; }
			}
		})();
		this.openPromise = operation;

		return operation.finally(() => {
			if (this.openPromise === operation) { this.openPromise = undefined; }
		});
	}

	private isSurfaceVisible(): boolean {
		return (
			this.visible &&
			!this.shell.overlayHost.visible &&
			(this.projection?.state === 'open' || this.projection?.state === 'opening')
		);
	}

	private acceptSurfaceFocus(focused: boolean): void {
		if (focused) { this.surfaceFocused = true; }
		else if (!this.shell.overlayHost.visible) { this.surfaceFocused = false; }
	}

	private syncSurface(forceHidden = false, focus = false): Promise<void> {
		if (this.disposed) { return Promise.resolve(); }
		const rect = this.viewport.getBoundingClientRect();
		const visible =
			!forceHidden && rect.width > 0 && rect.height > 0 && this.isSurfaceVisible();
		const surface: IntegratedBrowserSurface = Object.freeze({
			visible,
			focus: visible && focus,
			bounds: Object.freeze({
				x: Math.floor(rect.left),
				y: Math.floor(rect.top),
				width: Math.max(0, Math.ceil(rect.width)),
				height: Math.max(0, Math.ceil(rect.height))
			})
		});

		return this.surfaceSerial.queue(() => this.client.surface(surface));
	}

	private reportSurfaceFailure(): void {
		if (!this.disposed) { this.status.textContent = this.localization.format(messages.failed); }
	}

	dispose(): void {
		if (this.disposed) { return; }
		this.surfaceFocused = false;
		void this.syncSurface(true).catch(onUnexpectedError);
		this.disposed = true;
		this.disposeChange();
		for (const listener of this.listeners.splice(0).reverse()) { listener.dispose(); }
		this.element.remove();
	}
}

function action(document: Document, label: string): HTMLButtonElement {
	const button = document.createElement('button');
	button.type = 'button';
	button.textContent = label;

	return button;
}

function cancellationRequested(token: CancellationToken | undefined): boolean {
	return token?.isCancellationRequested === true;
}
