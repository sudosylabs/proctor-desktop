/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, Event as ServiceEvent } from '../../src/vs/base/common/event.ts';
import { DisposableStore } from '../../src/vs/base/common/lifecycle.ts';
import { KeyCode, KeyMod } from '../../src/vs/base/common/keyCodes.ts';
import { isMacintosh } from '../../src/vs/base/common/platform.ts';
import type {
	ICommandEvent,
	ICommandService
} from '../../src/vs/platform/commands/common/commands.ts';
import { ContextKeyService } from '../../src/vs/platform/contextkey/browser/contextKeyService.ts';
import {
	KeybindingWeight,
	KeybindingsRegistry
} from '../../src/vs/platform/keybinding/common/keybindingsRegistry.ts';
import { BrowserKeybindingService } from '../../src/vs/workbench/services/keybinding/browser/browserKeybindingService.ts';

export async function runBrowserKeybindingServiceTests(document: Document): Promise<void> {
	verifySchemaContributionOwnership(document);
	const disposables = new DisposableStore();
	const willExecute = disposables.add(new Emitter<ICommandEvent>());
	const didExecute = disposables.add(new Emitter<ICommandEvent>());
	const contextKeys = disposables.add(new ContextKeyService());
	let service: BrowserKeybindingService;
	let executions = 0;
	let currentHold: Promise<void> | undefined;
	const executionCount = (): number => executions;
	const commands: ICommandService = {
		_serviceBrand: undefined,
		onWillExecuteCommand: willExecute.event,
		onDidExecuteCommand: didExecute.event,
		executeCommand: async (commandId) => {
			executions++;
			currentHold = service.enableKeybindingHoldMode(commandId);
		}
	};
	service = disposables.add(
		new BrowserKeybindingService(document, contextKeys, commands, {
			status: () => ({ close() { } }),
			warn: (error) => {
				throw error;
			}
		})
	);

	if (service.enableKeybindingHoldMode('prctr.test.hold') !== undefined) { throw new Error('Keybinding hold mode started outside matching command dispatch'); }

	disposables.add(
		KeybindingsRegistry.registerKeybindingRule({
			id: 'prctr.test.hold',
			weight: KeybindingWeight.WorkbenchContrib,
			primary: KeyMod.CtrlCmd | KeyCode.KeyH
		})
	);

	const keyEvent = (type: 'keydown' | 'keyup'): KeyboardEvent => {
		const event = new KeyboardEvent(type, {
			key: 'h',
			code: 'KeyH',
			ctrlKey: !isMacintosh,
			metaKey: isMacintosh,
			bubbles: true,
			cancelable: true
		});
		Object.defineProperty(event, 'keyCode', { configurable: true, value: 72 });

		return event;
	};

	document.body.dispatchEvent(keyEvent('keydown'));
	const keyupHold = currentHold;

	if (executionCount() !== 1 || keyupHold === undefined) { throw new Error('Matching keybinding command did not enter hold mode'); }

	document.body.dispatchEvent(keyEvent('keydown'));
	if (executionCount() !== 1) { throw new Error('Hold mode dispatched a repeated keydown'); }
	document.body.dispatchEvent(keyEvent('keyup'));
	await keyupHold;
	document.body.dispatchEvent(keyEvent('keydown'));
	const blurHold = currentHold;

	if (executionCount() !== 2 || blurHold === undefined) { throw new Error('Keyup did not release hold mode'); }

	document.defaultView?.dispatchEvent(new Event('blur'));
	await blurHold;
	document.body.dispatchEvent(keyEvent('keydown'));
	const disposalHold = currentHold;

	if (executionCount() !== 3 || disposalHold === undefined) { throw new Error('Focus loss did not release hold mode'); }

	disposables.dispose();
	await disposalHold;
}

function verifySchemaContributionOwnership(document: Document): void {
	const disposables = new DisposableStore();
	const changes = new Emitter<void>();

	try {
		const context = disposables.add(new ContextKeyService());
		const commands: ICommandService = {
			_serviceBrand: undefined,
			onWillExecuteCommand: ServiceEvent.None,
			onDidExecuteCommand: ServiceEvent.None,
			executeCommand: async () => undefined
		};
		const service = disposables.add(
			new BrowserKeybindingService(document, context, commands, {
				status: () => ({ close() { } }),
				warn: (error) => {
					throw error;
				}
			})
		);
		const contribution = { onDidChange: changes.event, getSchemaAdditions: () => [] };
		const removed = disposables.add(service.registerSchemaContribution(contribution));
		if (!changes.hasListeners()) { throw new Error('Schema contribution did not subscribe'); }
		removed.dispose();

		if (changes.hasListeners()) { throw new Error('Removing a schema contribution leaked its listener'); }

		const first = disposables.add(service.registerSchemaContribution(contribution));
		const second = disposables.add(service.registerSchemaContribution(contribution));
		let updates = 0;
		disposables.add(service.onDidUpdateKeybindings(() => updates++));
		first.dispose();
		changes.fire();

		if (updates !== 1) {
			throw new Error(
				'Schema contribution registrations did not retain independent ownership'
			);
		}

		service.dispose();

		if (changes.hasListeners()) { throw new Error('Keybinding service disposal leaked schema contribution listeners'); }

		second.dispose();
		changes.fire();

		if (updates !== 1) { throw new Error('Disposed schema contribution still reached the keybinding service'); }
	} finally {
		disposables.dispose();
		changes.dispose();
	}
}
