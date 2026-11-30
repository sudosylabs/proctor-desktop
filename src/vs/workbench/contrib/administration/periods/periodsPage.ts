/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { PageFilters } from '../../../browser/authenticated/pages/pageFilters.js';
import { AdminFormDialog, type AdminFormValues } from '../widgets/adminFormDialog.js';
import { AdminList, type AdminListItem, type AdminTone } from '../widgets/adminList.js';
import { readOnce, readUnitTree, unitLabel } from '../widgets/adminReads.js';
import { academicYear, yearRange } from '../common/academicYear.js';

type Period = AdminListItem<'academicPeriods'>;

/** The terms and years classes belong to: found by name, created, edited and archived. */
export class PeriodsPage extends Disposable implements PageView {
	private readonly list: AdminList<'academicPeriods'>;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly unitNames = new Map<string, string>();
	private nextId: string | undefined;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const create = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('periodsNew'),
				icon: proctorIconFactory('action.add')
			})
		);
		this._register(create.onDidRequest(() => void this.edit(undefined)));
		const filters = this._register(new PageFilters(body));
		let owner: 'any' | 'institution' | 'academic_unit' = 'any';
		let year = String(academicYear(new Date()));
		const query = () => ({
			...(owner === 'any' ? {} : { ownerType: owner }),
			...(year === 'any' ? {} : yearRange(Number(year)))
		});
		filters.addSelect<'any' | 'institution' | 'academic_unit'>(
			format.text('periodsOwner'),
			'object.institution',
			[
				{ value: 'any', label: format.text('periodsOwnerAny') },
				{
					value: 'institution',
					label: format.institution ?? format.text('periodsInstitution')
				},
				{ value: 'academic_unit', label: format.text('periodsOwnerUnits') }
			],
			'any',
			(next) => {
				owner = next;
				this.list.setQuery(query());
			}
		);
		const current = academicYear(new Date());
		filters.addSelect<string>(
			format.text('periodsYear'),
			'object.calendar',
			[
				{ value: 'any', label: format.text('periodsYearAny') },
				...[1, 0, -1, -2, -3, -4].map((offset) => ({
					value: String(current + offset),
					label: format.text('periodsYearName', {
						start: String(current + offset),
						end: String((current + offset + 1) % 100).padStart(2, '0')
					})
				}))
			],
			'any',
			(next) => {
				year = next;
				this.list.setQuery(query());
			},
			{ initial: year }
		);
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'academicPeriods'>,
				body,
				'academicPeriods',
				query(),
				{
					label: format.text('periodsTable'),
					description: format.text('periodsOwnedNote'),
					filters,
					sorting: {
						initial: { key: 'start', dir: 'asc' },
						params: (sort) => ({ sort: 'start', dir: sort.dir })
					},
					fixedPageSize: true,
					columns: [
						{
							label: format.text('periodsName'),
							min: 220,
							cell: (period) => ({
								kind: 'text',
								primary: period.displayName,
								secondary:
									period.ownerType === 'institution'
										? (format.institution ?? format.text('periodsInstitution'))
										: (this.unitNames.get(period.ownerId) ??
											format.text('userScopeUnit')),
								strong: true
							})
						},
						{
							label: format.text('periodsDates'),
							width: '220px',
							priority: 2,
							sort: { key: 'start', first: 'asc' },
							cell: (period) => ({
								kind: 'text',
								mono: true,
								quiet: true,
								primary: format.dateRange(period.startAt, period.endAt)
							})
						},
						{
							label: format.text('periodsClasses'),
							width: '72px',
							align: 'end',
							priority: 3,
							cell: (period) => ({
								kind: 'text',
								primary:
									period.classCount === undefined
										? '—'
										: format.count(period.classCount) +
											(period.classCountAtLeast === true ? '+' : '')
							})
						},
						{
							label: format.text('periodsStatus'),
							width: '90px',
							cell: (period) => this.status(period)
						}
					],
					rowId: (period) => period.id,
					rowName: (period) => period.displayName,
					actions: (period) =>
						period.archivedAt !== undefined
							? []
							: [
									{
										label: this.format.text('structureEdit'),
										icon: 'action.edit',
										run: () => void this.edit(period)
									},
									{
										label: this.format.text('structureArchive'),
										icon: 'action.delete',
										destructive: true,
										run: () => this.archive(period)
									}
								],
					icon: 'admin.periods',
					empty: {
						title: format.text('periodsEmpty'),
						text: format.text('periodsEmptyText'),
						action: {
							label: format.text('periodsNew'),
							icon: 'action.add',
							run: () => void this.edit(undefined)
						}
					},
					filteredEmpty: format.text('periodsNoMatch')
				}
			)
		);
		// The soonest period still to start reads "Next"; later ones read "Planned".
		this._register(
			this.list.onDidLoad((periods) => {
				const now = format.now();
				const upcoming = periods
					.filter((period) => period.archivedAt === undefined && period.startAt > now)
					.sort((a, b) => a.startAt - b.startAt);
				const next = upcoming[0]?.id;
				if (next === this.nextId) return;
				this.nextId = next;
				this.list.redraw();
			})
		);
		void this.loadUnits();
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private async loadUnits(): Promise<void> {
		const units = await readUnitTree(this.serverData);
		if (this._store.isDisposed || units.kind === 'failure') return;
		for (const unit of units.value) this.unitNames.set(unit.id, unit.name);
		this.list.redraw();
	}

	private status(period: Period): { kind: 'status'; text: string; tone: AdminTone } {
		const now = this.format.now();
		if (period.archivedAt !== undefined)
			return {
				kind: 'status',
				text: this.format.text('periodsArchivedState'),
				tone: 'neutral'
			};
		if (period.startAt > now)
			return {
				kind: 'status',
				text: this.format.text(
					period.id === this.nextId ? 'periodsNext' : 'periodsUpcoming'
				),
				tone: 'neutral'
			};
		if (period.endAt < now)
			return { kind: 'status', text: this.format.text('periodsPast'), tone: 'neutral' };
		return { kind: 'status', text: this.format.text('periodsCurrent'), tone: 'neutral' };
	}

	private async edit(period: Period | undefined): Promise<void> {
		const [units, institution] = await Promise.all([
			readUnitTree(this.serverData),
			readOnce(this.serverData, { kind: 'institution' })
		]);
		if (this._store.isDisposed) return;
		const owners = [
			...(institution.kind === 'data'
				? [
						{
							value: `institution:${institution.value.id}`,
							label: this.format.text('periodsAllOf', {
								institution: institution.value.displayName
							})
						}
					]
				: []),
			...(units.kind === 'data'
				? units.value.map((unit) => ({
						value: `academic_unit:${unit.id}`,
						label: unitLabel(unit)
					}))
				: [])
		];
		const dates = (values: AdminFormValues) => {
			const startAt = values.startAt as number | undefined;
			const endAt = values.endAt as number | undefined;
			return startAt !== undefined && endAt !== undefined && endAt <= startAt
				? undefined
				: { startAt, endAt };
		};
		const name = period?.displayName ?? '';
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title:
				period === undefined
					? this.format.text('periodsNewTitle')
					: this.format.text('periodsEditTitle', { name }),
			...(period === undefined
				? { description: this.format.text('periodsNewDescription') }
				: {}),
			confirmLabel: this.format.text(
				period === undefined ? 'periodsCreate' : 'structureSave'
			),
			confirmIcon: period === undefined ? 'action.add' : 'action.confirm',
			// As the board draws it: the name, the two dates side by side, then who it is for.
			fields: [
				{
					kind: 'text',
					id: 'displayName',
					label: this.format.text('structureDisplayName'),
					value: period?.displayName ?? '',
					required: true
				},
				{
					kind: 'date',
					id: 'startAt',
					label: this.format.text('periodsStart'),
					required: true,
					half: true,
					...(period === undefined ? {} : { value: period.startAt })
				},
				{
					kind: 'date',
					id: 'endAt',
					label: this.format.text('periodsEnd'),
					required: true,
					half: true,
					...(period === undefined ? {} : { value: period.endAt })
				},
				...(period === undefined
					? [
							{
								kind: 'select' as const,
								id: 'owner',
								label: this.format.text('periodsOwnerField'),
								choices: owners,
								value: owners[0]?.value ?? '',
								icon: 'object.institution' as const,
								hint: this.format.text('periodsForHint')
							}
						]
					: [])
			],
			submit: (values) => {
				const range = dates(values);
				if (range === undefined)
					return { field: 'endAt', error: this.format.text('userEndsBeforeStart') };
				// The period's short name is its name; an edit keeps the one it has.
				const naming = {
					name: period?.name ?? (values.displayName as string),
					displayName: values.displayName as string,
					...(period?.description === undefined
						? {}
						: { description: period.description })
				};
				if (period !== undefined)
					return {
						kind: 'updateAcademicPeriod',
						id: period.id,
						expectedRevision: period.revision,
						...naming,
						...(range.startAt === undefined ? {} : { startAt: range.startAt }),
						...(range.endAt === undefined ? {} : { endAt: range.endAt })
					};
				const [ownerType, ownerId] = String(values.owner ?? '').split(':');
				if (
					(ownerType !== 'institution' && ownerType !== 'academic_unit') ||
					ownerId === undefined
				)
					return { field: 'owner', error: this.format.text('fieldRequired') };
				return {
					kind: 'createAcademicPeriod',
					ownerType,
					ownerId,
					startAt: range.startAt!,
					endAt: range.endAt!,
					...naming
				};
			},
			summary: (values) => [String(values.displayName ?? '')],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('structureSaved', {
								name: name || this.format.text('periodsTable')
							})
				);
				void this.list.refresh();
			}
		});
	}

	private archive(period: Period): void {
		const name = period.displayName;
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('structureArchiveTitle', { name }),
				message: this.format.text('structureArchiveBody'),
				confirmLabel: this.format.text('structureArchiveConfirm'),
				confirmIcon: 'action.delete',
				destructive: true,
				run: () =>
					this.changes.send(
						{
							kind: 'archiveAcademicPeriod',
							id: period.id,
							expectedRevision: period.revision
						},
						[name]
					),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('structureArchived', { name })
					);
					void this.list.refresh();
				}
			},
			() => this.list.focusRow(period.id)
		);
	}
}
