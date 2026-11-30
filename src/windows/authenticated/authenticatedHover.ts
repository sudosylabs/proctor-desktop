/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { HoverPosition } from '../../vs/base/browser/ui/hover/hoverWidget.js';
import type { IDisposable } from '../../vs/base/common/lifecycle.js';
import { IHoverService } from '../../vs/platform/hover/browser/hover.js';
import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import { IKeybindingService } from '../../vs/platform/keybinding/common/keybinding.js';

export const IAuthenticatedHoverService = createDecorator<IAuthenticatedHoverService>(
	'authenticatedHoverService'
);

/** AuthenticatedWindow's tooltip: shown on hover and keyboard focus, in the frame's own style. */
export interface IAuthenticatedHoverService {
	readonly _serviceBrand: undefined;
	/** Shows `label` under `target`, followed by the shortcut of `command` when it has one. */
	setupHover(target: HTMLElement, label: string, command?: string): IDisposable;
}

export class AuthenticatedHoverService implements IAuthenticatedHoverService {
	declare readonly _serviceBrand: undefined;

	constructor(
		@IHoverService private readonly hoverService: IHoverService,
		@IKeybindingService private readonly keybindingService: IKeybindingService
	) { }

	setupHover(target: HTMLElement, label: string, command?: string): IDisposable {
		return this.hoverService.setupDelayedHover(
			target,
			() => ({
				content: this.withShortcut(label, command),
				position: { hoverPosition: HoverPosition.BELOW }
			}),
			{ groupId: 'authenticated-frame' }
		);
	}

	private withShortcut(label: string, command: string | undefined): string {
		if (command === undefined) {
			return label;
		}

		const shortcut = this.keybindingService.lookupKeybinding(command)?.getLabel();

		return shortcut ? `${label} (${shortcut})` : label;
	}
}
