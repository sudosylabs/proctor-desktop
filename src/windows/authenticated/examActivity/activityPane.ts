/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { CancellationToken } from '../../../vs/base/common/cancellation.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../vs/platform/instantiation/common/instantiation.js';
import type { PageView } from '../pages/pagePane.js';
import { PagePane } from '../pages/pagePane.js';
import type { WorkbenchPane } from '../../../vs/workbench/browser/workbenchPane.js';
import type { ResolvedWorkbenchItem } from '../../../vs/workbench/common/workbenchItem.js';
import {
	IAuthenticatedNavigationService,
	type ActivityView,
	type ManagementView
} from '../../../vs/workbench/services/authenticatedNavigation/common/authenticatedNavigation.js';
import { ILocalizationService } from '../../../vs/workbench/services/localization/common/localization.js';
import { createActivityExams, type ActivityExams } from './activityExams.js';
import { ActivityFormat } from './activityFormat.js';
import type { ActivityMessage } from './activityMessages.js';
import type { ProductAccess } from '../../../shared/examActivity/productAccess.js';
import { examActivityMessages as m } from './examActivityMessages.js';
import { ExamPage } from './exam/examPage.js';
import { ExamsPage } from './exams/examsPage.js';
import { HomePage } from './home/homePage.js';
import { ManagementLists } from './managementLists.js';
import type { ManagementMessage } from './managementMessages.js';
import { ExamsListPage } from './management/examsListPage.js';
import { LivePage } from './management/livePage.js';
import { ManagedExamPage } from './management/examPage.js';
import { SittingPage } from './management/sittingPage.js';
import { ReviewDetailPage } from './management/reviewDetailPage.js';
import { TranscriptPage } from './management/transcriptPage.js';
import { ReviewPage } from './management/reviewPage.js';
import { SchedulePage } from './management/schedulePage.js';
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

interface ManagementPageDescriptor {
	readonly title: ManagementMessage;
	readonly description: ManagementMessage;
	readonly width?: 'record';
	readonly create: new (
		body: HTMLElement,
		headerActions: HTMLElement,
		lists: ManagementLists,
		format: ActivityFormat,
		subject: string | undefined,
		...services: never[]
	) => PageView;
}

/** The Exams area's pages, by sidebar view. */
const managementPages: Readonly<Record<ManagementView, ManagementPageDescriptor>> = Object.freeze({
	exams: { title: 'examsTitle', description: 'examsDescription', create: ExamsListPage },
	live: { title: 'liveTitle', description: 'liveDescription', create: LivePage },
	review: { title: 'reviewTitle', description: 'reviewDescription', create: ReviewPage },
	schedule: { title: 'scheduleTitle', description: 'scheduleDescription', create: SchedulePage },
	// Record pages name themselves once their record is read.
	exam: {
		title: 'examsTitle',
		description: 'examsDescription',
		width: 'record',
		create: ManagedExamPage
	},
	sitting: { title: 'liveTitle', description: 'liveDescription', create: SittingPage },
	submission: {
		title: 'reviewTitle',
		description: 'reviewDescription',
		width: 'record',
		create: ReviewDetailPage
	},
	transcript: {
		title: 'transcriptTitle',
		description: 'transcriptDescription',
		width: 'record',
		create: TranscriptPage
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
	private readonly lists: ManagementLists;
	private readonly counting = this._register(new MutableDisposable<DisposableStore>());
	private destination: 'activity' | 'management' | undefined;
	private visible = false;

	constructor(
		document: Document,
		access: ProductAccess,
		@IInstantiationService instantiationService: IInstantiationService,
		@ILocalizationService localization: ILocalizationService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.format = instantiationService.createInstance(ActivityFormat);
		this.exams = this._register(createActivityExams(access.client, () => this.format.now()));
		this.lists = new ManagementLists(access.client, () => this.format.now());
		this._register({ dispose: () => this.lists.dispose() });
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
		this._register(
			navigation.onDidChangeManagementView(() => {
				if (this.destination === 'management') this.show();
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
		this.updateCounts();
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

	/** One page of the Exams area, from the sidebar's view. */
	private showManagement(): void {
		const view = this.navigation.managementView;
		const subject = this.navigation.managementSubject;
		const descriptor = managementPages[view];
		const lists = this.lists;
		const format = this.format;
		this.pane.show({
			id: `management-${view}`,
			title: format.m(descriptor.title),
			description: format.m(descriptor.description),
			width: descriptor.width ?? 'wide',
			create: (instantiationService, body, headerActions) =>
				instantiationService.createInstance(
					descriptor.create as new (
						body: HTMLElement,
						headerActions: HTMLElement,
						lists: ManagementLists,
						format: ActivityFormat,
						subject: string | undefined
					) => PageView,
					body,
					headerActions,
					lists,
					format,
					subject
				)
		});
	}

	/**
	 * While the Exams area is shown, its sidebar counts what runs now and what waits for review.
	 */
	private updateCounts(): void {
		const reading = this.visible && this.destination === 'management';
		if (!reading) {
			this.counting.clear();
			return;
		}
		if (this.counting.value !== undefined) return;
		const store = new DisposableStore();
		const f = this.format;
		const update = (): void => {
			const live = this.lists.live.state;
			const review = this.lists.review.state;
			const liveCount = live.kind === 'ready' ? live.items.length : 0;
			const reviewCount = review.kind === 'ready' ? (review.total ?? review.items.length) : 0;
			this.navigation.setManagementCount(
				'live',
				liveCount === 0
					? undefined
					: {
							count: liveCount,
							atLeast: live.kind === 'ready' && live.partial,
							label: f.m('liveCountLabel', { count: f.page.count(liveCount) })
						}
			);
			this.navigation.setManagementCount(
				'review',
				reviewCount === 0
					? undefined
					: {
							count: reviewCount,
							atLeast: false,
							label: f.m('reviewCountLabel', { count: f.page.count(reviewCount) })
						}
			);
		};
		store.add(this.lists.live.use());
		store.add(this.lists.review.use());
		store.add(this.lists.live.onDidChange(update));
		store.add(this.lists.review.onDidChange(update));
		update();
		this.counting.value = store;
	}

	clear(): void {
		this.listeners.clear();
		this.destination = undefined;
		this.updateCounts();
		this.pane.clear();
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.updateCounts();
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
