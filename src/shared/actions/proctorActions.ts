/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Microsoft Corporation. All rights reserved.
 *  Modifications Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the MIT License. See ThirdPartyNotices.txt for license information.
 *  SPDX-License-Identifier: MIT
 *--------------------------------------------------------------------------------------------*/
// Adapted from microsoft/vscode src/vs/platform/actions/common/actions.ts at c89cda63.

import { DisposableStore, type IDisposable } from '../../vs/base/common/lifecycle.js';
import { CommandsRegistry, type ICommandHandler } from '../../vs/platform/commands/common/commands.js';
import {
	MenuRegistry,
	MenuId,
	type MenuCommand,
	type MenuItem,
	type ProctorMenuId
} from '../../vs/platform/actions/common/menu.js';
import type { IKeybindingRule } from '../../vs/platform/keybinding/common/keybindingsRegistry.js';
import { ContextKeyExpr } from '../../vs/platform/contextkey/common/contextkey.js';
import { ProctorCommands, type ProctorCommandId } from '../commands/proctorCommands.js';
import { ProctorKeybindings } from '../keybinding/proctorKeybindings.js';

export interface ProctorActionMenuPlacement extends Omit<MenuItem, 'command'> {
	readonly id: ProctorMenuId;
	readonly precondition?: null;
}

export interface ProctorActionContribution<Args extends unknown[] = unknown[]> {
	readonly command: MenuCommand & { readonly id: ProctorCommandId };
	readonly handler: ICommandHandler<Args>;
	readonly menus?: readonly ProctorActionMenuPlacement[];
	readonly keybindings?: readonly Omit<IKeybindingRule, 'id'>[];
	readonly commandPalette?: boolean;
}

export function registerProctorAction<Args extends unknown[]>(
	contribution: ProctorActionContribution<Args>
): IDisposable {
	if (CommandsRegistry.getCommand(contribution.command.id)) {
		throw new Error(`Cannot register two actions with the same command id: ${contribution.command.id}`);
	}
	const result = new DisposableStore();
	try {
		result.add(ProctorCommands.registerCommand({
			id: contribution.command.id,
			handler: contribution.handler,
			metadata: contribution.command.metadata ?? { description: contribution.command.title.defaultMessage }
		}));
		for (const placement of contribution.menus ?? []) {
			const { id, precondition, ...item } = placement;
			const command = precondition === null ? { ...contribution.command, precondition: undefined } : contribution.command;
			result.add(MenuRegistry.appendMenuItem(id, { ...item, command }));
		}
		if (contribution.commandPalette === true) {
			result.add(MenuRegistry.addCommand(contribution.command));
			result.add(
				MenuRegistry.appendMenuItem(MenuId.CommandPalette, {
					command: contribution.command,
					when: contribution.command.precondition
				})
			);
		}
		for (const keybinding of contribution.keybindings ?? []) {
			result.add(
				ProctorKeybindings.registerRule({
					...keybinding,
					id: contribution.command.id,
					when: contribution.command.precondition
						? ContextKeyExpr.and(contribution.command.precondition, keybinding.when)
						: keybinding.when
				})
			);
		}
		return result;
	} catch (error) {
		result.dispose();
		throw error;
	}
}
