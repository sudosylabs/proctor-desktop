/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { renderSideRecord } from '../../pages/pageSideRecord.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { Disposable } from '../../../../vs/base/common/lifecycle.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import type { PageView } from '../../pages/pagePane.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { readableCode } from '../../../../shared/administration/administrationPresentation.js';
import { PageFilters } from '../../pages/pageFilters.js';
import { rangeBounds } from '../../pages/pageFilters.js';
import { AdminList, type AdminListItem, type AdminListQuery } from '../widgets/adminList.js';
import { AdminPersonFilter, type AdminPerson } from '../widgets/adminPersonFilter.js';
import { readOnce } from '../widgets/adminReads.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import {
	auditEventActions,
	auditEventKinds,
	type AuditEventKind
} from '../../../../shared/administration/auditEvents.js';
import type { AdministrationText } from '../administrationFormat.js';
import { AuditExport } from './auditExport.js';

const EVENT_TEXT: Readonly<Record<AuditEventKind, AdministrationText>> = {
	signIn: 'auditsEventSignIn',
	people: 'auditsEventPeople',
	access: 'auditsEventAccess',
	structure: 'auditsEventStructure',
	exams: 'auditsEventExams',
	records: 'auditsEventRecords'
};

type Period = 'day' | 'week' | 'month' | 'any';
const DAY = 24 * 60 * 60 * 1000;

/** The audit query for events in the chosen period up to now. */
function since(period: Period, now: number): AdminListQuery<'audits'> {
	if (period === 'any') { return {}; }
	const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;

	return { createdAfter: now - days * DAY };
}

/**
 * Everything that happened at the institution, newest first: who did what to which record and
 * whether the server allowed it. Reads are recorded too; the page starts with changes only.
 */
export class AuditsPage extends Disposable implements PageView {
	private readonly list: AdminList<'audits'>;
	private readonly filters: PageFilters;
	private readonly aboutFilter: AdminPersonFilter;
	private readonly byFilter: AdminPersonFilter;
	private query: AdminListQuery<'audits'>;
	/** The filters in words, as the export dialog repeats them. */
	private readonly words = {
		period: '',
		show: '',
		event: undefined as string | undefined,
		by: undefined as string | undefined,
		about: undefined as string | undefined
	};

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
		this.query = { ...since('week', format.now()), auditKind: 'change' };
		this.words.period = format.text('auditsPeriodWeek');
		this.words.show = format.text('auditsChanges');
		const exporter = this._register(instantiationService.createInstance(AuditExport));
		const exportButton = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('auditsExport'),
				icon: proctorIconFactory('action.download')
			})
		);
		this._register(
			exportButton.onDidRequest(() => {
				// The file keeps the list's filters; its order is the server's, newest first.
				const { order: _order, ...filters } = this.query;
				exporter.open(filters, {
					period: this.words.period,
					show: this.words.show,
					others: [this.words.event, this.words.by, this.words.about].filter(
						(word): word is string => word !== undefined
					),
					total: this.list.totalCount
				});
			})
		);
		this.filters = this._register(instantiationService.createInstance(PageFilters, body));
		this.filters.addPeriod<Period>(
			format.text('auditsPeriod'),
			'object.calendar',
			[
				{ value: 'day', label: format.text('auditsPeriodDay') },
				{ value: 'week', label: format.text('auditsPeriodWeek') },
				{ value: 'month', label: format.text('auditsPeriodMonth') },
				{ value: 'any', label: format.text('auditsPeriodAny') }
			],
			'any',
			(period) => {
				// Only the period changes; the other filters stay.
				const { createdAfter: _after, createdBefore: _before, ...rest } = this.query;

				if (typeof period !== 'string') {
					const bounds = rangeBounds(period);
					this.words.period = format.shortDateRange(period.start, period.end);
					this.query = { ...rest, createdAfter: bounds.after, createdBefore: bounds.before };
					this.list.setQuery(this.query);

					return;
				}

				this.words.period = format.text(
					period === 'week'
						? 'auditsPeriodWeek'
						: period === 'day'
							? 'auditsPeriodDay'
							: period === 'month'
								? 'auditsPeriodMonth'
								: 'auditsPeriodAny'
				);
				this.query = { ...rest, ...since(period, format.now()) };
				this.list.setQuery(this.query);
			},
			// The list opens on the last week of changes, shown as filters that are set.
			{ initial: 'week' }
		);
		this.filters.addSelect<'changes' | 'everything'>(
			format.text('auditsShow'),
			'filter.show',
			[
				{ value: 'changes', label: format.text('auditsChanges') },
				{ value: 'everything', label: format.text('auditsEverything') }
			],
			'everything',
			(choice) => {
				this.words.show = format.text(
					choice === 'everything' ? 'auditsEverything' : 'auditsChanges'
				);
				const { auditKind: _kind, ...rest } = this.query;
				this.query = choice === 'everything' ? rest : { ...rest, auditKind: 'change' };
				this.list.setQuery(this.query);
			},
			{ initial: 'changes' }
		);
		// Event narrows to one kind of change, By to who did it, About to whom it happened.
		this.filters.addSelect<AuditEventKind | 'any'>(
			format.text('auditsEventFilter'),
			'action.filter',
			[
				{ value: 'any', label: format.text('auditsEventAny') },
				...auditEventKinds.map((kind) => ({
					value: kind,
					label: format.text(EVENT_TEXT[kind])
				}))
			],
			'any',
			(kind) => {
				this.words.event =
					kind === 'any'
						? undefined
						: `${format.text('auditsEventFilter')}: ${format.text(EVENT_TEXT[kind])}`;
				const { actions: _actions, ...rest } = this.query;
				this.query =
					kind === 'any' ? rest : { ...rest, actions: [...auditEventActions[kind]] };
				this.list.setQuery(this.query);
			}
		);
		this.byFilter = this._register(
			instantiationService.createInstance(AdminPersonFilter, this.filters, {
				label: format.text('auditsBy'),
				anyone: format.text('auditsAnyone'),
				icon: 'admin.users',
				onChange: (person) => this.setBy(person)
			})
		);
		this.aboutFilter = this._register(
			instantiationService.createInstance(AdminPersonFilter, this.filters, {
				label: format.text('auditsAbout'),
				anyone: format.text('auditsAnyone'),
				icon: 'object.person',
				onChange: (person) => this.setAbout(person)
			})
		);
		this.list = this._register(
			instantiationService.createInstance(AdminList<'audits'>, body, 'audits', this.query, {
				label: format.text('auditsTable'),
				filters: this.filters,
				columns: [
					{
						label: format.text('auditsEvent'),
						min: 240,
						wrap: true,
						// The server writes each event as a sentence naming who did what; the line
						// under it is the reason they gave, red when the attempt failed.
						cell: (audit) => {
							const failed =
								audit.status !== 'success' && audit.status !== 'succeeded';

							return {
								kind: 'text',
								primary: audit.summary,
								secondary: audit.reason ?? '',
								strong: true,
								...(failed ? { secondaryTone: 'fail' as const } : {})
							};
						}
					},
					{
						label: format.text('auditsWhere'),
						width: '160px',
						priority: 3,
						cell: (audit) => ({
							kind: 'text',
							primary: this.client(audit.client),
							secondary: audit.ipAddress ?? '',
							secondaryMono: true
						})
					},
					{
						label: format.text('auditsWhen'),
						width: '120px',
						align: 'end',
						sort: { key: 'when', first: 'desc' },
						cell: (audit) => ({
							kind: 'text',
							primary: this.when(audit.createdAt),
							mono: true
						})
					}
				],
				description: format.text('auditsNote'),
				rowId: (audit) => audit.id,
				rowName: (audit) => audit.summary,
				// A row opens the event beside the list, as the board draws it.
				open: (audit) => this.showAudit(audit),
				sorting: {
					initial: { key: 'when', dir: 'desc' },
					params: (sort) => ({ order: sort.dir })
				},
				dateJump: (endOfDay) => ({ createdBefore: endOfDay }),
				icon: 'admin.audits',
				empty: {
					title: format.text('auditsEmpty'),
					text: format.text('auditsEmptyText')
				},
				filteredEmpty: {
					title: format.text('auditsNoMatch'),
					text: format.text('auditsNoMatchText')
				}
			})
		);
	}

	/** "Today, 08:40", "Yesterday, 17:02", or "5 Nov, 10:05" further back. */
	private when(time: number): string {
		const standalone = this.format.relativeStandalone(time);

		return standalone === this.format.shortDate(time) || standalone === this.format.date(time)
			? this.format.text('overviewDayTime', {
				date: this.format.shortDate(time),
				time: this.format.time(time)
			})
			: standalone;
	}

	/** Narrows the list to what one person did, or to anyone. */
	private setBy(person: AdminPerson | undefined): void {
		this.words.by =
			person === undefined ? undefined : `${this.format.text('auditsBy')}: ${person.name}`;
		const { actorId: _actorId, ...rest } = this.query;
		this.query = person === undefined ? rest : { ...rest, actorId: person.id };
		this.list.setQuery(this.query);
	}

	/**
	 * What an event's panel offers, as the board draws it: the person who did it, opened or
	 * as a filter of everything else they did; for an event that names nobody but is about a
	 * person, that person instead.
	 */
	private auditActions(audit: AdminListItem<'audits'>): readonly {
		readonly label: string;
		readonly icon: 'action.forward' | 'action.filterMore';
		run(): void;
	}[] {
		const format = this.format;
		const open = (id: string, label: string) => ({
			label,
			icon: 'action.forward' as const,
			run: () => this.navigation.selectAdministrationPage('user', id)
		});

		if (audit.actorId !== undefined && audit.actorName !== undefined) {
			const person = { id: audit.actorId, name: audit.actorName };

			return [
				open(person.id, format.text('auditsPanelOpenNamed', { name: person.name })),
				{
					label: format.text('auditsPanelOtherEventsBy', { name: person.name }),
					icon: 'action.filterMore',
					run: () => {
						this.byFilter.setValue(person);
						this.pane.closeSide();
						this.setBy(person);
					}
				}
			];
		}

		if (audit.resourceType !== 'user') { return []; }

		return [
			open(audit.resourceId, format.text('auditsPanelOpenPerson')),
			{
				label: format.text('auditsPanelOtherEvents'),
				icon: 'action.filterMore',
				run: () => void this.showEventsAbout(audit.resourceId)
			}
		];
	}

	/** Narrows the list to what happened to one person, or to anyone. */
	private setAbout(person: AdminPerson | undefined): void {
		this.words.about =
			person === undefined ? undefined : `${this.format.text('auditsAbout')}: ${person.name}`;
		const { subjectUserId: _subject, ...rest } = this.query;
		this.query = person === undefined ? rest : { ...rest, subjectUserId: person.id };
		this.list.setQuery(this.query);
	}

	/** From an event's panel: the list narrowed to everything else about the same person. */
	private async showEventsAbout(userId: string): Promise<void> {
		const user = await readOnce(this.serverData, { kind: 'user', id: userId });
		if (this._store.isDisposed) { return; }
		const person = {
			id: userId,
			name:
				user.kind === 'data'
					? user.value.displayName
					: this.format.text('auditsPanelThisPerson')
		};
		this.aboutFilter.setValue(person);
		this.pane.closeSide();
		this.setAbout(person);
	}

	private showAudit(audit: AdminListItem<'audits'>): void {
		const format = this.format;
		const failed = audit.status !== 'success' && audit.status !== 'succeeded';
		this.list.setCurrent(audit.id);
		this.pane.showSide({
			label: audit.summary,
			onDidClose: () => this.list.setCurrent(undefined),
			render: (host, store) =>
				renderSideRecord(host, store, {
					glyph: failed
						? { icon: 'status.attention', tone: 'failure' }
						: { icon: 'admin.audits' },
					title: audit.summary,
					subtitle: format.dateTime(audit.createdAt),
					...(audit.reason === undefined
						? {}
						: { note: { text: audit.reason, tone: failed ? 'failure' : 'neutral' } }),
					sections: [
						{
							title: format.text('auditsPanelEvent'),
							rows: [
								...(audit.method === undefined
									? []
									: [
										{
											label: format.text('auditsPanelMethod'),
											value: audit.method
										}
									]),
								{
									label: format.text('auditsPanelOutcome'),
									// A permission check is allowed or refused; a change is done or refused.
									value: format.text(
										failed
											? 'auditsPanelRefused'
											: audit.check
												? 'auditsPanelAllowed'
												: 'auditsPanelDone'
									),
									...(failed ? { tone: 'failure' as const } : {})
								},
								...(audit.errorCode === undefined
									? []
									: [
										{
											label: format.text('auditsPanelError'),
											value: audit.errorCode,
											mono: true
										}
									])
							]
						},
						{
							title: format.text('auditsWhere'),
							rows: [
								{
									label: format.text('auditsPanelApp'),
									value: this.client(audit.client)
								},
								...(audit.ipAddress === undefined
									? []
									: [
										{
											label: format.text('auditsPanelAddress'),
											value: audit.ipAddress,
											mono: true
										}
									]),
								{ label: format.text('auditsPanelId'), value: audit.id, mono: true }
							]
						}
					],
					actions: this.auditActions(audit)
				})
		});
	}

	private client(client: string | undefined): string {
		switch (client) {
			case 'desktop':
				return this.format.text('clientDesktop');
			case 'web':
				return this.format.text('clientBrowser');
			case 'cli':
				return this.format.text('clientCommandLine');
			default:
				return client === undefined ? '' : readableCode(client);
		}
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}
}
