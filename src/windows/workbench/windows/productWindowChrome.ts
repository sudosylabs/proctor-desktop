/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode src/vs/sessions/electron-browser/parts/titlebarPart.ts at c89cda63.

import { Disposable } from '../../../vs/base/common/lifecycle.js';
import { getTheme } from '../../../shared/theme/themes.js';
import type { BrowserThemeService } from '../theme/themeService.js';
import {
	MACOS_TRAFFIC_LIGHT_INSET,
	PRODUCT_WINDOW_TITLE,
	type ProductWindowChromeClient,
	type ProductWindowChromeConfiguration,
	type ProductWindowChromeMode,
	type ProductWindowChromeTheme,
	type ProductWindowChromeUpdate,
	validateProductWindowChromeConfiguration,
	validateProductWindowChromeZoomFactor
} from '../../../shared/windows/windowChrome.js';
import type { WindowBackgroundMaterial } from '../../../shared/windows/windowMaterial.js';
import './productWindowChrome.css';

export type ProductWindowChromeThemeService = Pick<
	BrowserThemeService,
	| 'theme'
	| 'followsSystemColorScheme'
	| 'forcedColorsActive'
	| 'onDidChangeTheme'
	| 'onDidChangePresentation'
>;

export class ProductWindowChrome extends Disposable {
	readonly element: HTMLElement;
	readonly actions: HTMLElement;
	readonly configuration: ProductWindowChromeConfiguration;
	readonly #client: ProductWindowChromeClient;
	readonly #themeService: ProductWindowChromeThemeService;
	readonly #ownedElements: HTMLElement[] = [];
	#dimmed = false;
	#lastRequested: string | undefined;
	#tail: Promise<void> = Promise.resolve();

	static async create(
		host: HTMLElement,
		client: ProductWindowChromeClient,
		themeService: ProductWindowChromeThemeService
	): Promise<ProductWindowChrome> {
		let chrome: ProductWindowChrome | undefined;
		let pendingFullscreen: boolean | undefined;
		let pendingMaterial: WindowBackgroundMaterial | undefined;
		const materialSubscription = client.onDidChangeMaterial((material) => {
			if (chrome === undefined) pendingMaterial = material;
			else chrome.#setMaterial(material);
		});
		const fullscreenSubscription = client.onDidChangeFullscreen((fullscreen) => {
			if (chrome === undefined) pendingFullscreen = fullscreen;
			else chrome.#setFullscreen(fullscreen);
		});
		try {
			const configuration = validateProductWindowChromeConfiguration(
				await client.configuration()
			);
			synchronizeProductWindowTitle(host.ownerDocument, configuration.mode);
			chrome = new ProductWindowChrome(
				host,
				client,
				themeService,
				pendingFullscreen === undefined
					? configuration
					: Object.freeze({ ...configuration, fullscreen: pendingFullscreen })
			);
			chrome._register(fullscreenSubscription);
			chrome._register(materialSubscription);
			chrome.#initialize();
			chrome.#setMaterial(pendingMaterial ?? configuration.material);
			await chrome.synchronize();
			return chrome;
		} catch (error) {
			if (chrome === undefined) {
				fullscreenSubscription.dispose();
				materialSubscription.dispose();
			} else chrome.dispose();
			throw error;
		}
	}

	private constructor(
		host: HTMLElement,
		client: ProductWindowChromeClient,
		themeService: ProductWindowChromeThemeService,
		configuration: ProductWindowChromeConfiguration
	) {
		super();
		this.element = host;
		this.actions = host.ownerDocument.createElement('div');
		this.actions.className = 'prctr-product-window-chrome__actions';
		this.#ownedElements.push(this.actions);
		this.#client = client;
		this.#themeService = themeService;
		this.configuration = configuration;
	}

	#initialize(): void {
		const host = this.element;
		const configuration = this.configuration;
		host.classList.add('prctr-product-window-chrome');
		host.dataset.chromeMode = configuration.mode;
		host.dataset.chromePlatform = configuration.platform;
		host.dataset.controlsLocation = configuration.controlsLocation;
		const contentDirection =
			host.closest<HTMLElement>('[dir]')?.dir ?? host.ownerDocument.documentElement.dir;
		host.dataset.contentDirection = contentDirection === 'rtl' ? 'rtl' : 'ltr';
		host.dataset.fullscreen = String(configuration.fullscreen);
		host.style.setProperty(
			'--prctr-product-titlebar-height',
			`${configuration.titlebarHeight}px`
		);

		const document = host.ownerDocument;
		const dragRegion = document.createElement('div');
		dragRegion.className = 'prctr-product-window-chrome__drag-region';
		dragRegion.setAttribute('aria-hidden', 'true');
		const controlsInset = document.createElement('div');
		controlsInset.className = 'prctr-product-window-chrome__controls-inset';
		controlsInset.setAttribute('aria-hidden', 'true');
		controlsInset.dataset.location = configuration.controlsLocation;
		if (configuration.mode === 'nativeTrafficLights') {
			controlsInset.style.setProperty(
				'--prctr-product-window-controls-inset',
				`${MACOS_TRAFFIC_LIGHT_INSET}px`
			);
		}
		this.#ownedElements.push(dragRegion, controlsInset);
		host.prepend(dragRegion);
		host.append(this.actions);
		if (configuration.controlsLocation === 'left') host.prepend(controlsInset);
		else host.append(controlsInset);
		this._register(
			this.#themeService.onDidChangeTheme(() => {
				void this.synchronize().catch(() => undefined);
			})
		);
		this._register(
			this.#themeService.onDidChangePresentation(() => {
				void this.synchronize().catch(() => undefined);
			})
		);
		const ResizeObserverConstructor = host.ownerDocument.defaultView?.ResizeObserver;
		if (ResizeObserverConstructor !== undefined) {
			const observer = new ResizeObserverConstructor(() => {
				void this.synchronize().catch(() => undefined);
			});
			this._register({ dispose: () => observer.disconnect() });
			observer.observe(host);
		}
		const targetWindow = host.ownerDocument.defaultView;
		if (targetWindow !== null) {
			const synchronizeZoom = (): void => {
				void this.synchronize().catch(() => undefined);
			};
			this._register({
				dispose: () => targetWindow.removeEventListener('resize', synchronizeZoom)
			});
			targetWindow.addEventListener('resize', synchronizeZoom);
		}
	}

	#setFullscreen(fullscreen: boolean): void {
		if (this._store.isDisposed) return;
		this.element.dataset.fullscreen = String(fullscreen);
	}

	setDimmed(dimmed: boolean): Promise<void> {
		if (this._store.isDisposed) return Promise.resolve();
		if (this.#dimmed !== dimmed) this.#dimmed = dimmed;
		return this.synchronize();
	}

	synchronize(): Promise<void> {
		if (this._store.isDisposed) return Promise.resolve();
		const browserZoomFactor = validateProductWindowChromeZoomFactor(
			this.#client.zoomFactor()
		);
		const documentZoom = Number.parseFloat(
			this.element.ownerDocument.defaultView?.getComputedStyle(
				this.element.ownerDocument.documentElement
			).zoom ?? ''
		);
		const zoomFactor =
			browserZoomFactor *
			(Number.isFinite(documentZoom) && documentZoom > 0 ? documentZoom : 1);
		this.element.style.setProperty('--prctr-product-window-zoom-factor', String(zoomFactor));
		const measuredHeight = Math.round(this.element.getBoundingClientRect().height);
		const chromeTheme = resolveProductWindowChromeTheme(this.#themeService);
		const palette = chromeTheme === this.#themeService.theme.id ? this.#themeService.theme : getTheme(chromeTheme);
		const update: ProductWindowChromeUpdate = Object.freeze({
			theme: chromeTheme,
			colors: {
				background: palette.colors['titleBar.activeBackground'] ?? palette.values['color.background.canvas'],
				foreground: palette.colors['titleBar.activeForeground'] ?? palette.values['color.text.primary']
			},
			titlebarHeight:
				measuredHeight >= 24 && measuredHeight <= 256
					? measuredHeight
					: this.configuration.titlebarHeight,
			dimmed: this.#dimmed,
			followsSystemScheme: this.#themeService.followsSystemColorScheme
		});
		const key = `${update.theme}:${update.titlebarHeight}:${update.dimmed}:${update.followsSystemScheme}:${zoomFactor}:${JSON.stringify(update.colors)}`;
		if (key === this.#lastRequested) return this.#tail;
		this.#lastRequested = key;
		const task = this.#tail.then(() => {
			if (this._store.isDisposed) return;
			return this.#client.update(update);
		});
		this.#tail = task.catch(() => {
			if (this.#lastRequested === key) this.#lastRequested = undefined;
		});
		return task;
	}

	/** The page shows the backdrop through itself only while one is active. */
	#setMaterial(material: WindowBackgroundMaterial): void {
		this.element.ownerDocument.documentElement.dataset.windowMaterial = material;
	}

	override dispose(): void {
		if (this._store.isDisposed) return;
		for (const element of this.#ownedElements) element.remove();
		this.element.classList.remove('prctr-product-window-chrome');
		delete this.element.dataset.chromeMode;
		delete this.element.dataset.chromePlatform;
		delete this.element.ownerDocument.documentElement.dataset.windowMaterial;
		delete this.element.dataset.controlsLocation;
		delete this.element.dataset.contentDirection;
		delete this.element.dataset.fullscreen;
		this.element.style.removeProperty('--prctr-product-titlebar-height');
		this.element.style.removeProperty('--prctr-product-window-zoom-factor');
		super.dispose();
	}
}

export function resolveProductWindowChromeTheme(
	themeService: Pick<ProductWindowChromeThemeService, 'theme' | 'forcedColorsActive'>
): ProductWindowChromeTheme {
	if (!themeService.forcedColorsActive || themeService.theme.isHighContrast)
		return themeService.theme.id;
	return themeService.theme.isDark ? 'highContrastDark' : 'highContrastLight';
}

export function synchronizeProductWindowTitle(
	document: Pick<Document, 'title'>,
	mode: ProductWindowChromeMode
): void {
	if (
		mode === 'nativeTrafficLights' &&
		(document.title.length === 0 || document.title === PRODUCT_WINDOW_TITLE)
	)
		document.title = `${PRODUCT_WINDOW_TITLE} \u200b`;
	document.title = PRODUCT_WINDOW_TITLE;
}
