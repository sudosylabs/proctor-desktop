/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { AdministrationValue, SettingsCategory } from './administrationProtocol.js';

export type SettingsStatus = AdministrationValue<'settingsStatus'>;
export type SettingsNode = SettingsStatus['nodes'][number];
export type SettingsNodeFailure = SettingsNode['failures'][number];
export type ExecutionHost = AdministrationValue<'executionHosts'>['items'][number];

/** What a server's settings need, the most serious first. */
export type NodeSettings =
	| { readonly kind: 'differentKey' }
	| { readonly kind: 'failed'; readonly failure: SettingsNodeFailure }
	| { readonly kind: 'restart'; readonly categories: readonly SettingsCategory[] }
	| { readonly kind: 'upToDate' };

/**
 * The online servers whose settings key isn't the one most online servers share. When no key is
 * shared by more servers than any other, every online server is named, since none can be trusted.
 */
export function serversWithDifferentKey(nodes: readonly SettingsNode[]): ReadonlySet<string> {
	const online = nodes.filter((node) => node.state === 'online');
	const counts = new Map<string, number>();

	for (const node of online) {
		counts.set(node.settingsKeyId, (counts.get(node.settingsKeyId) ?? 0) + 1);
	}

	if (counts.size < 2) { return new Set(); }

	const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
	const shared = ranked[0]![1] > ranked[1]![1] ? ranked[0]![0] : undefined;

	return new Set(
		online.filter((node) => node.settingsKeyId !== shared).map((node) => node.hostname)
	);
}

/** What one server's settings need: a key that differs, a change it couldn't apply, a restart. */
export function nodeSettings(node: SettingsNode, differentKey: ReadonlySet<string>): NodeSettings {
	if (differentKey.has(node.hostname)) { return { kind: 'differentKey' }; }

	const failure = node.failures[0];
	if (failure !== undefined) { return { kind: 'failed', failure }; }

	if (node.pendingRestarts.length > 0) { return { kind: 'restart', categories: node.pendingRestarts }; }

	return { kind: 'upToDate' };
}

/** Whether a host takes new code environments, doesn't, or didn't answer its last check. */
export function hostState(host: ExecutionHost): 'ready' | 'notAccepting' | 'unreachable' {
	if (!host.reachable) { return 'unreachable'; }

	return host.usable ? 'ready' : 'notAccepting';
}

/** Setup is finished once every check the server lists is done. */
export function setupFinished(status: SettingsStatus): boolean {
	return status.checklist.every((check) => check.done);
}
