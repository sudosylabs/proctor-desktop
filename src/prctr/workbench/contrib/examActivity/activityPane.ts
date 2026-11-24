/*---------------------------------------------------------------------------------------------
 *  Copyright (c) Proctor contributors. All rights reserved.
 *--------------------------------------------------------------------------------------------*/

import type { CancellationToken } from '../../../base/common/cancellation.js';
import { Disposable, DisposableStore, type IDisposable } from '../../../base/common/lifecycle.js';
import { IInstantiationService } from '../../../platform/instantiation/common/instantiation.js';
import type { PageView } from '../../browser/authenticated/pages/pagePane.js';
import { PagePane } from '../../browser/authenticated/pages/pagePane.js';
import { PageSection } from '../../browser/authenticated/pages/pageSection.js';
import type { WorkbenchPane } from '../../browser/workbenchPane.js';
import type { ResolvedWorkbenchItem } from '../../common/workbenchItem.js';
import {
	IAuthenticatedNavigationService,
	type ActivityView
} from '../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import { ILocalizationService } from '../../services/localization/common/localization.js';
import { ActivityExams } from './activityExams.js';
import { ActivityFormat } from './activityFormat.js';
import type { ActivityMessage } from './activityMessages.js';
import type { ProductAccess } from './common/productAccess.js';
import { examActivityMessages as m } from './examActivityMessages.js';
import { ExamPage } from './exam/examPage.js';
import { ExamsPage } from './exams/examsPage.js';
import { HomePage } from './home/homePage.js';
import { ResultsPage } from './results/resultsPage.js';

const failures = [
	'unavailable',
	'restricted',
	'sessionEnded',
	'notFound',
	'invalidCursor'
] as const;

interface ActivityPageDescriptor {
	readonly title: ActivityMessage;
	readonly description: ActivityMessage;
	readonly width: 'record' | 'wide';
	readonly create: new (
		body: HTMLElement,
		headerActions: HTMLElement,
		exams: ActivityExams,
		format: ActivityFormat,
		subject: string | undefined,
		...services: never[]
	) => PageView;
}

/** Activity's pages, by sidebar view. Each reads the student's exams through one reader. */
const activityPages: Readonly<Record<ActivityView, ActivityPageDescriptor>> = Object.freeze({
	home: { title: 'homeTitle', description: 'homeDescription', width: 'wide', create: HomePage },
	exams: {
		title: 'examsTitle',
		description: 'examsDescription',
		width: 'wide',
		create: ExamsPage
	},
	results: {
		title: 'resultsTitle',
		description: 'resultsDescription',
		width: 'wide',
		create: ResultsPage
	},
	// The exam's own page names itself once the exam is read.
	exam: {
		title: 'examsTitle',
		description: 'examsDescription',
		width: 'record',
		create: ExamPage
	}
});

/**
 * The pane of the Activity and Exams areas. Activity shows the student's pages from the
 * sidebar's view; Exams shows the management area's placeholder until it is built.
 */
export class ActivityPane extends Disposable implements WorkbenchPane {
	private readonly pane: PagePane;
	private readonly format: ActivityFormat;
	private readonly exams: ActivityExams;
	private readonly listeners = this._register(new DisposableStore());
	private destination: 'activity' | 'management' | undefined;

	constructor(
		document: Document,
		private readonly access: ProductAccess,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILocalizationService private readonly localization: ILocalizationService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.format = instantiationService.createInstance(ActivityFormat);
		this.exams = this._register(new ActivityExams(access.client, () => this.format.now()));
		this.pane = this._register(
			instantiationService.createInstance(PagePane, document, {
				className: 'prctr-activity',
				describeFailure: (reason) =>
					localization.format(
						m[
							(failures as readonly string[]).includes(reason)
								? (reason as (typeof failures)[number])
								: 'unavailable'
						]
					)
			})
		);
		this._register(
			navigation.onDidChangeActivityView(() => {
				if (this.destination === 'activity') this.show();
			})
		);
	}

	get element(): HTMLElement {
		return this.pane.element;
	}

	setItem(model: ResolvedWorkbenchItem, token: CancellationToken): void {
		this.pane.clear();
		if (token.isCancellationRequested) return;
		const destination = model.item.logicalIdentity;
		if (destination !== 'activity' && destination !== 'management')
			throw new Error('Unknown product page');
		this.destination = destination;
		this.show();
	}

	private show(): void {
		this.listeners.clear();
		if (this.destination === 'management') {
			this.showManagement();
			return;
		}
		const view = this.navigation.activityView;
		const subject = this.navigation.activitySubject;
		const descriptor = activityPages[view];
		const exams = this.exams;
		const format = this.format;
		this.pane.show({
			id: view === 'exam' ? 'activity-exam' : `activity-${view}`,
			title: format.text(descriptor.title),
			description: format.text(descriptor.description),
			width: descriptor.width,
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(
					descriptor.create as new (
						body: HTMLElement,
						headerActions: HTMLElement,
						exams: ActivityExams,
						format: ActivityFormat,
						subject: string | undefined
					) => PageView,
					body,
					headerActions,
					exams,
					format,
					subject
				)
		});
	}

	/** Exam management: what the person may manage, until its pages are built. */
	private showManagement(): void {
		const text = (key: keyof typeof m): string => this.localization.format(m[key]);
		const access = this.access;
		this.pane.show({
			id: 'management',
			title: text('management'),
			description: text('future'),
			width: 'record',
			create: (instantiationService, body): PageView => {
				const store = new DisposableStore();
				const scopes = store.add(
					instantiationService.createInstance(PageSection, body, {
						title: text('scopes')
					})
				);
				const render = (): void => {
					const state = access.state;
					if (state?.kind !== 'context') {
						scopes.setState({ kind: 'loading' }, false);
						return;
					}
					scopes.setState(
						{ kind: 'ready' },
						state.context.scopes.length === 0 ? text('noAccess') : false
					);
					scopes.setRows([
						...state.context.scopes.map((scope, index) => ({
							id: `scope-${index}`,
							title: scope.name
						})),
						...(state.context.moreScopes
							? [{ id: 'more', title: text('moreScopes') }]
							: [])
					]);
				};
				store.add(access.onDidChange(render));
				render();
				return {
					setVisible: () => undefined,
					dispose: () => store.dispose()
				} satisfies PageView & IDisposable;
			}
		});
	}

	clear(): void {
		this.listeners.clear();
		this.destination = undefined;
		this.pane.clear();
	}

	setVisible(visible: boolean): void {
		this.pane.setVisible(visible);
	}

	layout(): void {
		this.pane.layout();
	}

	focus(): void {
		this.pane.focus();
	}

	getViewState(): undefined {
		return undefined;
	}
}
