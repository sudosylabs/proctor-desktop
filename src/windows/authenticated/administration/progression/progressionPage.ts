/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Disposable, MutableDisposable } from '../../../../vs/base/common/lifecycle.js';
import type { importStates } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminList, type AdminListItem, type AdminTone } from '../widgets/adminList.js';
import { NewProgressionDialog } from './newProgressionDialog.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { readPages } from '../widgets/adminReads.js';

type Progression = AdminListItem<'studentProgressions'>;
type State = (typeof importStates)[number];

const PROGRESSION_STATE: Readonly<
	Record<
		State,
		{
			readonly text: AdministrationText;
			readonly tone: Exclude<AdminTone, 'ink'>;
		}
	>
> = {
	uploading: { text: 'stateChecking', tone: 'progress' },
	parsing: { text: 'stateChecking', tone: 'progress' },
	preview_ready: { text: 'stateReady', tone: 'attention' },
	executing: { text: 'stateMoving', tone: 'progress' },
	completed: { text: 'stateMoved', tone: 'neutral' },
	completed_with_errors: { text: 'stateMoved', tone: 'neutral' },
	canceled: { text: 'stateCancelled', tone: 'neutral' },
	failed: { text: 'stateFailed', tone: 'failure' }
};

/** Where a progression stands, as one word in its tone; a finished one says how many didn't move. */
export function progressionStatus(
	format: IAdministrationFormatService,
	progression: {
		readonly state: State;
		readonly invalidRows: number;
		readonly failedRows: number;
	}
): { readonly text: string; readonly tone: Exclude<AdminTone, 'ink'> } {
	const missed = progression.invalidRows + progression.failedRows;

	if (progression.state === 'completed' || progression.state === 'completed_with_errors') {
		return missed === 0
			? { text: format.text('stateMoved'), tone: 'neutral' }
			: {
				text: format.text('stateMovedMissed', { count: format.count(missed) }),
				tone: 'attention'
			};
	}

	const state = PROGRESSION_STATE[progression.state];

	return { text: format.text(state.text), tone: state.tone };
}

/** "Programming 1 → Programming 2", from the names the server gives. */
export function progressionName(
	format: IAdministrationFormatService,
	progression: {
		readonly sourceClassName?: string;
		readonly destinationClassName?: string;
	}
): string {
	const unknown = format.text('progressionUnknownClass');

	return format.text('progressionPair', {
		source: progression.sourceClassName ?? unknown,
		destination: progression.destinationClassName ?? unknown
	});
}

/** Every progression: the classes it moves students between, when, and where it stands. */
export class ProgressionPage extends Disposable implements PageView {
	private readonly list: AdminList<'studentProgressions'>;
	private readonly dialog = this._register(new MutableDisposable<NewProgressionDialog>());
	/** Each period's name, read once, for the line under each move. */
	private periodNames: ReadonlyMap<string, string> | undefined;
	private periodsRead = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService format: IAdministrationFormatService,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
		const start = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('progressionNew'),
				icon: proctorIconFactory('action.add')
			})
		);
		this._register(start.onDidRequest(() => this.openNew()));
		const review = (progression: Progression): void =>
			navigation.selectAdministrationPage('progressionReview', progression.id);
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'studentProgressions'>,
				body,
				'studentProgressions',
				{},
				{
					label: format.text('progressionTable'),
					fixedPageSize: true,
					columns: [
						{
							label: format.text('progressionMove'),
							min: 260,
							cell: (progression) => ({
								kind: 'text',
								primary: progressionName(format, progression),
								secondary: this.periods(format, progression),
								strong: true
							})
						},
						{
							label: format.text('progressionMovesOn'),
							width: '110px',
							align: 'end',
							priority: 2,
							cell: (progression) => ({
								kind: 'text',
								primary:
									progression.effectiveAt === undefined
										? ''
										: format.date(progression.effectiveAt),
								mono: true
							})
						},
						{
							label: format.text('progressionStudents'),
							width: '80px',
							align: 'end',
							priority: 3,
							// One that failed before its file was read has no students to count.
							cell: (progression) =>
								progression.state === 'failed' && progression.totalRows === 0
									? { kind: 'text', primary: '—', mono: true, quiet: true }
									: {
										kind: 'text',
										primary: format.count(progression.totalRows),
										mono: true
									}
						},
						{
							label: format.text('progressionStatus'),
							width: '130px',
							cell: (progression) => ({
								kind: 'status',
								...progressionStatus(format, progression)
							})
						},
						{
							label: '',
							width: '96px',
							align: 'end',
							cell: (progression) =>
								progression.state === 'preview_ready'
									? {
										kind: 'button',
										label: format.text('progressionReview'),
										icon: 'action.continue',
										run: () => review(progression)
									}
									: { kind: 'empty' }
						}
					],
					rowId: (progression) => progression.id,
					rowName: (progression) => progressionName(format, progression),
					open: review,
					icon: 'admin.progression',
					empty: {
						title: format.text('progressionEmpty'),
						text: format.text('progressionEmptyText'),
						action: {
							label: format.text('progressionNew'),
							icon: 'action.add',
							run: () => this.openNew()
						}
					}
				}
			)
		);
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
		if (visible && !this.periodsRead) { void this.readPeriods(); }
	}

	/** "Autumn 2026 → Spring 2027": the periods a move goes between, or when it was checked. */
	private periods(format: IAdministrationFormatService, progression: Progression): string {
		const source =
			progression.sourcePeriodId === undefined
				? undefined
				: this.periodNames?.get(progression.sourcePeriodId);
		const destination =
			progression.destinationPeriodId === undefined
				? undefined
				: this.periodNames?.get(progression.destinationPeriodId);

		return source === undefined || destination === undefined
			? format.text('progressionChecked', { when: format.relative(progression.createdAt) })
			: format.text('progressionPeriods', { source, destination });
	}

	private async readPeriods(): Promise<void> {
		this.periodsRead = true;
		const periods = await readPages(this.serverData, 'academicPeriods', {}, 100);
		if (this._store.isDisposed || periods.kind !== 'data') { return; }
		this.periodNames = new Map(
			periods.value.items.map((period) => [period.id, period.displayName])
		);
		this.list.redraw();
	}

	private openNew(): void {
		this.dialog.value = this.instantiationService.createInstance(NewProgressionDialog);
	}
}
