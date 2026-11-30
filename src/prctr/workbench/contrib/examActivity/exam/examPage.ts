/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { BannerControl } from '../../../../base/browser/ui/banner/bannerControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable
} from '../../../../base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivity,
	type ExamActivityResponse
} from '../../../../platform/examActivity/common/examActivityProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import {
	renderDetails,
	type PageDetail
} from '../../../browser/authenticated/pages/pageDetails.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { PageSection } from '../../../browser/authenticated/pages/pageSection.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityExams } from '../activityExams.js';
import type { ActivityFormat } from '../activityFormat.js';
import type { ActivityMessage } from '../activityMessages.js';
import { nextExam } from '../common/activityModel.js';
import { NextExamBlock } from '../home/nextExam.js';
import { renderRemarks } from '../remarks.js';
import './media/exam.css';

const reasonText: Readonly<
	Record<NonNullable<NonNullable<ExamActivity['attempt']>['suspensionReason']>, ActivityMessage>
> = Object.freeze({
	secure_connectivity_lost: 'reasonConnection',
	focus_policy_review_required: 'reasonFocus',
	native_policy_review_required: 'reasonComputer',
	manager_suspended: 'reasonManager'
});

const handedInText: Readonly<Record<NonNullable<ExamActivity['handedIn']>, ActivityMessage>> =
	Object.freeze({
		candidate_submitted: 'howYou',
		manager_ended_attempt: 'howInvigilator',
		sitting_closed: 'howClosed'
	});

/**
 * One exam, opened from a list: headed by the exam with its status word and record line, then
 * what is true of it now. A live exam shows its clock; a stopped one says why and what happens
 * next; a handed-in one its receipt and, once released, the teacher's remarks.
 */
export class ExamPage extends Disposable implements PageView {
	private readonly content = this._register(new DisposableStore());
	private readonly reading = this._register(new MutableDisposable());
	private readonly host: HTMLElement;
	private shown: string | undefined;
	private visible = false;
	private next: NextExamBlock | undefined;
	private resultEpoch = 0;

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly exams: ActivityExams,
		private readonly format: ActivityFormat,
		private readonly sittingId: string | undefined,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.host = body;
		this._register(exams.onDidChange(() => this.render()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.reading.value = visible ? this.exams.use() : undefined;
		this.next?.setVisible(visible);
	}

	private render(): void {
		const state = this.exams.state;
		const exam =
			state.kind === 'ready'
				? state.items.find((item) => item.sittingId === this.sittingId)
				: undefined;
		// Rebuild only when what the page shows changed.
		const key =
			state.kind === 'ready'
				? exam === undefined
					? 'missing'
					: JSON.stringify(exam)
				: state.kind === 'failed'
					? `failed:${state.reason}`
					: 'loading';
		if (key === this.shown) return;
		this.shown = key;
		this.content.clear();
		this.next = undefined;
		this.resultEpoch++;
		this.host.replaceChildren();
		const f = this.format;
		const trail = [
			{ label: f.text('examsTitle'), open: () => this.navigation.selectActivityView('exams') }
		];
		if (state.kind !== 'ready' || exam === undefined) {
			this.pane.setHeading({
				title: state.kind === 'ready' ? f.text('examNotFound') : f.text('examsTitle'),
				description: '',
				trail
			});
			const section = this.section('');
			if (state.kind === 'loading') section.setState({ kind: 'loading' }, false);
			else
				section.setState(
					{ kind: 'failed', reason: state.kind === 'failed' ? state.reason : 'notFound' },
					false,
					state.kind === 'failed' &&
						state.reason !== 'restricted' &&
						state.reason !== 'sessionEnded'
						? () => this.exams.retry()
						: undefined
				);
			return;
		}
		const word = f.word(exam);
		this.pane.setHeading({
			title: exam.title,
			description: '',
			trail,
			status: word,
			record: [exam.className, f.when(exam)]
		});
		const skew = state.skew;
		const live = nextExam([exam], f.now() + skew);
		if (exam.sitting === 'canceled')
			this.empty('activity.exam', 'canceledTitle', f.text('canceledDetail'));
		else if (exam.access === 'not_eligible')
			this.empty('activity.exam', 'notEligibleTitle', f.text('notEligibleDetail'));
		else if (live !== undefined && live.state === 'stopped')
			this.renderStopped(exam, live, skew);
		else if (live !== undefined) {
			this.next = this.content.add(new NextExamBlock(this.host, f));
			this.content.add(
				this.next.onDidRequest(() => this.pane.toast(f.text('takingUnavailable')))
			);
			this.next.show(live, skew);
			this.next.setVisible(this.visible);
		} else if (exam.submittedAt === null)
			this.empty(
				'activity.exam',
				'missedTitle',
				f.text('missedDetail', { when: f.when(exam) })
			);
		else this.renderHandedIn(exam);
	}

	private section(title: string, description?: string): PageSection {
		return this.content.add(
			this.instantiationService.createInstance(PageSection, this.host, {
				title,
				plain: true,
				...(description === undefined ? {} : { description })
			})
		);
	}

	private empty(
		icon: 'activity.exam' | 'activity.results',
		title: ActivityMessage,
		text: string
	): void {
		this.section('').setState(
			{ kind: 'ready' },
			{ icon, title: this.format.text(title), text }
		);
	}

	private details(section: PageSection, details: readonly PageDetail[]): void {
		const host = createElementFactory(this.pane.document)('div.prctr-activity-exam__details');
		section.content.append(host);
		renderDetails(host, details);
		section.setState({ kind: 'ready' }, false);
	}

	private renderStopped(
		exam: ExamActivity,
		live: NonNullable<ReturnType<typeof nextExam>>,
		skew: number
	): void {
		const f = this.format;
		const attempt = exam.attempt;
		const at = (value: string | null | undefined): string | undefined =>
			value === null || value === undefined ? undefined : f.time(Date.parse(value));
		const banner = this.content.add(new BannerControl(this.host));
		banner.show({
			tone: 'warning',
			icon: proctorIconFactory('action.disable', 16),
			text: f.text('stoppedBanner', { time: at(attempt?.suspendedAt) ?? '—' })
		});
		this.next = this.content.add(new NextExamBlock(this.host, f));
		this.next.show(live, skew);
		this.next.setVisible(this.visible);
		const saved = at(attempt?.savedAt);
		const reason = attempt?.suspensionReason;
		this.details(this.section(f.text('whatHappened')), [
			{
				label: f.text('whyStopped'),
				value: f.text(
					reason === null || reason === undefined ? 'reasonUnknown' : reasonText[reason]
				)
			},
			{
				label: f.text('yourWork'),
				value:
					saved === undefined
						? f.text('workSavedUnknown')
						: f.text('workSaved', { time: saved })
			},
			{ label: f.text('whatNext'), value: f.text('whatNextDetail') }
		]);
	}

	private renderHandedIn(exam: ExamActivity): void {
		const f = this.format;
		const submitted = Date.parse(exam.submittedAt!);
		if (exam.handedIn === 'manager_ended_attempt') {
			const banner = this.content.add(new BannerControl(this.host));
			banner.show({
				tone: 'neutral',
				icon: proctorIconFactory('status.info', 16),
				text: f.text('endedBanner', { time: f.time(submitted) })
			});
		}
		const released = exam.actions.includes('view_result') && exam.attemptId !== null;
		if (released) this.renderResult(exam);
		this.details(this.section(f.text('yourWork'), f.text('yourWorkDescription')), [
			{ label: f.text('handedIn'), value: f.moment(submitted) },
			...(exam.handedIn === null
				? []
				: [{ label: f.text('how'), value: f.text(handedInText[exam.handedIn]) }]),
			...(exam.receiptCode === null
				? []
				: [{ label: f.text('receipt'), value: exam.receiptCode, mono: true }])
		]);
		if (!released)
			this.empty('activity.results', 'resultPending', f.text('resultPendingDetail'));
	}

	/** The teacher's remarks, read when the page opens. */
	private renderResult(exam: ExamActivity): void {
		const f = this.format;
		const section = this.section(
			f.text('fromTeacher'),
			exam.resultReleasedAt === null
				? undefined
				: f.text('fromTeacherDescription', {
						when: f.moment(Date.parse(exam.resultReleasedAt))
					})
		);
		section.setState({ kind: 'loading' }, false);
		const epoch = this.resultEpoch;
		const attemptId = exam.attemptId!;
		const read = async (): Promise<ExamActivityResponse> => {
			try {
				return validateExamActivityResponse(
					await this.exams.client.request({ kind: 'result', attemptId })
				);
			} catch {
				return { kind: 'error', reason: 'unavailable' };
			}
		};
		void read().then((result) => {
			if (epoch !== this.resultEpoch || this._store.isDisposed) return;
			if (result.kind !== 'result' || result.attemptId !== attemptId) {
				section.setState(
					{
						kind: 'failed',
						reason: result.kind === 'error' ? result.reason : 'unavailable'
					},
					false,
					() => this.renderAgain()
				);
				return;
			}
			const prose = createElementFactory(this.pane.document)(
				'div.prctr-activity-exam__remarks'
			);
			if (!result.remarks.trim()) prose.textContent = f.text('noRemarks');
			else prose.append(this.content.add(renderRemarks(result.remarks)).element);
			section.content.append(prose);
			section.setState({ kind: 'ready' }, false);
		});
	}

	private renderAgain(): void {
		this.shown = undefined;
		this.render();
	}
}
