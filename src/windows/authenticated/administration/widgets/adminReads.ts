/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	ADMINISTRATION_MAX_PAGE_SIZE,
	type AdministrationFailure,
	type AdministrationIntentOf,
	type AdministrationReadKind,
	type AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import type { AdministrationResponse } from '../../../../shared/administration/administrationProtocol.js';
import { PageRead } from '../../pages/pageRead.js';
import { ServerRead, serverDataSource } from '../../pages/serverRead.js';
import type { IServerDataService } from '../../../../shared/serverData/serverData.js';
import type { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { administrationFailureWithdraws } from '../../../../shared/administration/administrationPresentation.js';
import type { AdminListItem, AdminListKind, AdminListQuery } from './adminList.js';

export type AdminReadResult<T> =
	| { readonly kind: 'data'; readonly value: T }
	| { readonly kind: 'failure'; readonly reason: AdministrationFailure };

/** Reads one resource once. */
export async function readOnce<K extends AdministrationReadKind>(
	serverData: IServerDataService,
	intent: AdministrationIntentOf<K>
): Promise<AdminReadResult<AdministrationValue<K>>> {
	const kind: string = (intent as { readonly kind: string }).kind;
	const response = await serverData.read('administration', intent);

	if (response.kind === 'data' && response.data.resource === kind) { return { kind: 'data', value: response.data.value as AdministrationValue<K> }; }

	return { kind: 'failure', reason: response.kind === 'error' ? response.reason : 'invalid' };
}

/**
 * Reads a list's pages for a picker, up to `maximum` rows. `more` says the list goes on, so the
 * picker can ask the person to narrow it down.
 */
export async function readPages<K extends AdminListKind>(
	serverData: IServerDataService,
	kind: K,
	query: AdminListQuery<K>,
	maximum = 50
): Promise<
	AdminReadResult<{ readonly items: readonly AdminListItem<K>[]; readonly more: boolean }>
> {
	const items: AdminListItem<K>[] = [];
	let cursor: string | undefined;

	do {
		const intent = {
			...query,
			kind,
			// A picker reads the largest pages, so a long list takes few requests.
			limit: ADMINISTRATION_MAX_PAGE_SIZE,
			...(cursor === undefined ? {} : { cursor })
		} as unknown as AdministrationIntentOf<K>;
		const result = await readOnce(serverData, intent);
		if (result.kind === 'failure') { return result; }
		const page = result.value as unknown as {
			readonly items: readonly AdminListItem<K>[];
			readonly cursor?: string;
		};
		items.push(...page.items);
		cursor = page.cursor;
	} while (cursor !== undefined && items.length < maximum);

	return { kind: 'data', value: { items, more: cursor !== undefined } };
}

/** A page's live read of one resource, with the page's loading, slow, failed and stale states. */
export function adminRead<K extends AdministrationReadKind>(
	serverData: IServerDataService,
	intent: AdministrationIntentOf<K>
): PageRead<AdministrationValue<K>, AdministrationFailure, AdministrationResponse> {
	const kind: string = (intent as { readonly kind: string }).kind;

	return new PageRead({
		source: serverDataSource(serverData, 'administration', intent),
		interpret: (response) =>
			response.kind === 'data' && response.data.resource === kind
				? { kind: 'data', data: response.data.value as AdministrationValue<K> }
				: {
					kind: 'failure',
					reason: response.kind === 'error' ? response.reason : 'invalid'
				},
		withdraws: administrationFailureWithdraws,
		timeout: 'unavailable'
	});
}

/** One academic unit in a picker, with how deep it sits under the root units. */
export interface AdminUnitChoice {
	readonly id: string;
	readonly name: string;
	readonly depth: number;
}

/**
 * Every academic unit the person can see, root units first and each unit's children after it,
 * up to `maximum`. The server lists roots on their own, so the tree is read one level at a time.
 */
export async function readUnitTree(
	serverData: IServerDataService,
	maximum = 100
): Promise<AdminReadResult<readonly AdminUnitChoice[]>> {
	const roots = await readPages(serverData, 'academicUnits', {}, maximum);
	if (roots.kind === 'failure') { return roots; }
	const result: AdminUnitChoice[] = [];

	const visit = async (
		units: readonly {
			readonly id: string;
			readonly displayName: string;
			readonly archivedAt?: number;
		}[],
		depth: number
	): Promise<void> => {
		for (const unit of units) {
			if (unit.archivedAt !== undefined || result.length >= maximum) { continue; }
			result.push({ id: unit.id, name: unit.displayName, depth });
			const children = await readPages(
				serverData,
				'unitChildren',
				{ unitId: unit.id },
				maximum
			);
			if (children.kind === 'data') { await visit(children.value.items, depth + 1); }
		}
	};

	await visit(roots.value.items, 0);

	return { kind: 'data', value: result };
}

/** A class a person may be invited or imported into, with its period's name when known. */
export interface AdminClassChoice {
	readonly id: string;
	readonly name: string;
	/** The unit the class is listed under. */
	readonly unit: string;
	readonly unitId: string;
	readonly periodId: string;
	readonly period: string | undefined;
	/** When the class's period starts, when known. */
	readonly periodStart: number | undefined;
	/** Its current students, for a viewer who may see them. */
	readonly students: number | undefined;
}

/**
 * Every current class in the units the person can see, by name, for one picker: the server
 * lists classes per unit, so each unit in the tree is read. A class shown in two units once.
 */
export async function readClassChoices(
	serverData: IServerDataService,
	maximum = 200
): Promise<AdminReadResult<readonly AdminClassChoice[]>> {
	const [units, periods] = await Promise.all([
		readUnitTree(serverData),
		readPages(serverData, 'academicPeriods', {}, maximum)
	]);
	if (units.kind === 'failure') { return units; }
	const periodById = new Map(
		periods.kind === 'data' ? periods.value.items.map((p) => [p.id, p]) : []
	);
	const lists = await Promise.all(
		units.value.map((unit) =>
			readPages(serverData, 'unitClasses', { unitId: unit.id }, maximum)
		)
	);
	const failed = lists.find((list) => list.kind === 'failure');

	if (
		failed !== undefined &&
		failed.kind === 'failure' &&
		lists.every((l) => l.kind === 'failure')
	) { return failed; }

	const choices = new Map<string, AdminClassChoice>();

	for (const [index, list] of lists.entries()) {
		if (list.kind !== 'data') { continue; }
		const { name: unit, id: unitId } = units.value[index]!;

		for (const klass of list.value.items) {
			if (klass.archivedAt !== undefined || choices.has(klass.id)) { continue; }
			const period = periodById.get(klass.academicPeriodId);
			choices.set(klass.id, {
				id: klass.id,
				name: klass.displayName,
				unit,
				unitId,
				periodId: klass.academicPeriodId,
				period: period?.displayName,
				periodStart: period?.startAt,
				students: klass.studentCount
			});
			if (choices.size >= maximum) { break; }
		}
	}

	return {
		kind: 'data',
		value: [...choices.values()].sort((a, b) => a.name.localeCompare(b.name))
	};
}

/** A unit's picker label, indented by its depth with figure spaces so the tree reads in a list. */
export function unitLabel(unit: AdminUnitChoice): string {
	return `${'  '.repeat(unit.depth)}${unit.name}`;
}

/**
 * A page's read of one Administration resource through the one data path, `IServerDataService`;
 * the value is the resource the read asked for.
 */
export function administrationRead<K extends AdministrationReadKind>(
	instantiationService: IInstantiationService,
	intent: AdministrationIntentOf<K>
): ServerRead<'administration', AdministrationValue<K>> {
	const kind: string = (intent as { readonly kind: string }).kind;

	return instantiationService.createInstance(
		ServerRead<'administration', AdministrationValue<K>>,
		'administration',
		intent,
		(answer) =>
			answer.kind === 'data' && answer.data.resource === kind
				? (answer.data.value as AdministrationValue<K>)
				: undefined
	);
}
