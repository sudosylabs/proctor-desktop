/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { ProductWindowChrome } from './windows/productWindowChrome.js';
import type { ProductWindowDescriptor } from '../../shared/windows/windowProtocol.js';
import type { WorkbenchComposition } from '../../shared/workbench/composition.js';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import type { Event } from '../../vs/base/common/event.js';
import type { WorkbenchItem } from '../../shared/workbench/workbenchItem.js';
import type { WorkbenchPart } from '../../shared/workbench/composition.js';
import type { ModalOverlayOptions } from './overlayHost.js';
import type { WorkbenchItemResolver } from './workbenchPane.js';

export const IWorkbenchWindowService =
	createDecorator<IWorkbenchWindowService>('workbenchWindowService');

/**
 * The window this workbench renders into: its document, its packaged composition and
 * the privileged binding established before the shell was shown.
 */
export interface IWorkbenchWindowService {
	readonly _serviceBrand: undefined;
	readonly document: Document;
	readonly composition: WorkbenchComposition;
	readonly binding: ProductWindowDescriptor;
}

export const IWorkbenchShellService =
	createDecorator<IWorkbenchShellService>('workbenchShellService');
/** The window's regions, overlay host and layout. */
export interface IWorkbenchShellService {
	readonly _serviceBrand: undefined;

	readonly element: HTMLDivElement;
	readonly overlayHost: IWorkbenchOverlayService;
	readonly composition: WorkbenchComposition;

	part(part: WorkbenchPart): HTMLElement;
	focusVisiblePart(preferred?: readonly WorkbenchPart[]): void;
	setPartVisible(part: 'banner' | 'panel' | 'sidebar', visible: boolean): void;
	setResetLayoutAction(action: () => void | Promise<void>, enabled: boolean): void;
	/**
	 * Place AuthenticatedWindow's contextual sidebar. Its frame owns the visibility,
	 * width and responsive state; the shell owns the geometry each presentation uses.
	 */
	setSidebarPresentation(presentation: 'docked' | 'overlay' | 'hidden', size: number): void;
	resetLayout(): void;
	layout(): void;
}

export const IWorkbenchOverlayService =
	createDecorator<IWorkbenchOverlayService>('workbenchOverlayService');
/** The window's dialogs, gates and blocking overlays, and whether one is shown. */
export interface IWorkbenchOverlayService {
	readonly _serviceBrand: undefined;

	readonly element: HTMLDivElement;
	readonly notificationLayer: HTMLDivElement;
	readonly onDidChangeVisibility: Event<boolean>;
	readonly visible: boolean;

	acquireExternalModal(): IDisposable;
	show(options: ModalOverlayOptions): IDisposable;
}

export const IWorkbenchPaneHostService = createDecorator<IWorkbenchPaneHostService>(
	'workbenchPaneHostService'
);
/** The content area's single pane host; a destination's contribution assigns it. */
export interface IWorkbenchPaneHostService {
	readonly _serviceBrand: undefined;

	readonly element: HTMLDivElement;

	assign(item: WorkbenchItem): Promise<boolean>;
	clear(): Promise<void>;
	layout(width: number, height: number): void;
	focus(): void;
	getViewState(): Readonly<Record<string, unknown>> | undefined;
}

export const IWorkbenchItemResolverService = createDecorator<IWorkbenchItemResolverService>(
	'workbenchItemResolverService'
);
/** Resolvers that turn a workbench item into its model and pane. */
export interface IWorkbenchItemResolverService {
	readonly _serviceBrand: undefined;

	register(resolver: WorkbenchItemResolver): IDisposable;
	get(typeId: string): WorkbenchItemResolver;
}

export const IProductWindowChromeService = createDecorator<IProductWindowChromeService>(
	'productWindowChromeService'
);
/** The native window chrome, in windows whose root provides a chrome client. */
export interface IProductWindowChromeService extends Pick<
	ProductWindowChrome,
	'element' | 'actions' | 'configuration'
> {
	readonly _serviceBrand: undefined;
}
