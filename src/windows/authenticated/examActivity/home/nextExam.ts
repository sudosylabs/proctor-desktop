/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../vs/base/browser/documentElements.js';
import { ButtonControl } from '../../../../vs/base/browser/ui/button/buttonControl.js';
import { Emitter, type Event } from '../../../../vs/base/common/event.js';
import { Disposable, DisposableStore } from '../../../../vs/base/common/lifecycle.js';
import type { ExamActivity } from '../../../../vs/platform/examActivity/common/examActivityProtocol.js';
import { proctorIconFactory } from '../../../../vs/platform/theme/browser/proctorIcon.js';
import type { ProctorIconId } from '../../../../vs/platform/theme/common/proctorIcons.js';
import type { ActivityFormat } from '../activityFormat.js';
import type { ActivityMessage } from '../activityMessages.js';
import {
	clockFigures,
	dayOf,
	type NextExam,
	type NextExamState
} from '../../../../shared/examActivity/activityModel.js';
import './media/home.css';

/** What the person asked of the next exam. */
export type NextExamIntent =
	| { readonly kind: 'take'; readonly exam: ExamActivity }
	| { readonly kind: 'open'; readonly exam: ExamActivity };

interface Presentation {
	readonly kicker: ActivityMessage;
	readonly word: { readonly text: string; readonly tone: 'neutral' | 'progress' | 'attention' };
	readonly state: ActivityMessage;
	readonly tone: 'neutral' | 'progress' | 'attention';
	readonly meta: string;
	readonly message: string;
	readonly action?: {
		readonly label: string;
		readonly icon: ProctorIconId;
		readonly secondary?: boolean;
		readonly intent: NextExamIntent;
	};
	/** The record line's length part, left out once the exam is under way. */
	readonly withLength: boolean;
}

/**
 * The block Home opens with: the exam that comes next or is under way, its record line, the
 * live clock, and what to do now. The clock counts each second while the page is visible.
 */
export class NextExamBlock extends Disposable {
	readonly element: HTMLElement;
	private readonly content = this._register(new DisposableStore());
	private readonly ticker = this._register(new DisposableStore());
	private readonly intentEmitter = this._register(new Emitter<NextExamIntent>());
	readonly onDidRequest: Event<NextExamIntent> = this.intentEmitter.event;
	private clock: HTMLElement | undefined;
	private clockLabel = '';
	private next: NextExam | undefined;
	private skew = 0;
	private visible = false;

	constructor(
		host: HTMLElement,
		private readonly format: ActivityFormat
	) {
		super();
		this.element = createElementFactory(host.ownerDocument)('section.prctr-next-exam');
		host.append(this.element);
		this.showLoading();
	}

	/** Grey bars in the block's shape, shown only after a second. */
	showLoading(): void {
		const $ = createElementFactory(this.element.ownerDocument);
		this.content.clear();
		this.next = undefined;
		this.clock = undefined;
		this.element.dataset.state = 'loading';
		this.element.setAttribute('aria-label', this.format.text('nextLoading'));
		this.element.setAttribute('aria-busy', 'true');
		this.element.replaceChildren(
			$(
				'div.prctr-next-exam__skeleton',
				{ attrs: { 'aria-hidden': 'true' } },
				$('span.prctr-next-exam__bar', { data: { bar: 'kicker' } }),
				$('span.prctr-next-exam__bar', { data: { bar: 'title' } }),
				$('span.prctr-next-exam__bar', { data: { bar: 'clock' } })
			)
		);
		this.updateTicker();
	}

	show(next: NextExam, skew: number): void {
		this.next = next;
		this.skew = skew;
		this.render();
		this.updateTicker();
	}

	setVisible(visible: boolean): void {
		this.visible = visible;
		this.updateTicker();
	}

	private now(): number {
		return this.format.now() + this.skew;
	}

	private render(): void {
		const next = this.next;
		if (next === undefined) return;
		const $ = createElementFactory(this.element.ownerDocument);
		this.content.clear();
		const exam = next.exam;
		const view = this.present(next);
		const kicker = this.format.text(view.kicker);
		this.element.dataset.state = next.state;
		this.element.removeAttribute('aria-busy');
		this.element.setAttribute(
			'aria-label',
			this.format.text('nextLabel', { kicker, title: exam.title })
		);
		const record = [exam.className, this.format.when(exam)];
		if (view.withLength) record.push(this.format.length(exam));
		this.clock = $('span.prctr-next-exam__time', { attrs: { role: 'timer' } });
		const stateText = this.format.text(view.state);
		const clockRow = $(
			'div.prctr-next-exam__clock',
			{},
			this.clock,
			$('span.prctr-next-exam__state', { textContent: stateText, data: { tone: view.tone } }),
			$('span.prctr-next-exam__meta', { textContent: view.meta })
		);
		const fill = $('span.prctr-next-exam__fill', { data: { tone: view.tone } });
		fill.style.inlineSize = `${next.progress}%`;
		const actions = $('div.prctr-next-exam__actions');
		this.element.replaceChildren(
			$('span.prctr-next-exam__kicker', { textContent: kicker }),
			$(
				'div.prctr-next-exam__title-row',
				{},
				$('h2.prctr-next-exam__title', { textContent: exam.title }),
				$('span.prctr-next-exam__word', {
					textContent: view.word.text,
					data: { tone: view.word.tone }
				})
			),
			$(
				'p.prctr-next-exam__record',
				{},
				...record.flatMap((part, index) => [
					...(index > 0
						? [
								$('span.prctr-next-exam__separator', {
									textContent: '·',
									attrs: { 'aria-hidden': 'true' }
								})
							]
						: []),
					$('span', { textContent: part })
				])
			),
			clockRow,
			$('span.prctr-next-exam__track', { attrs: { 'aria-hidden': 'true' } }, fill),
			$('p.prctr-next-exam__message', { textContent: view.message }),
			actions
		);
		this.clockLabel = stateText;
		const action = view.action;
		actions.hidden = action === undefined;
		if (action !== undefined) {
			const button = this.content.add(
				new ButtonControl(actions, {
					variant: action.secondary ? 'secondary' : 'primary',
					label: action.label,
					icon: proctorIconFactory(action.icon, 16)
				})
			);
			this.content.add(button.onDidRequest(() => this.intentEmitter.fire(action.intent)));
		}
		this.tick();
	}

	private present(next: NextExam): Presentation {
		const f = this.format;
		const exam = next.exam;
		const at = (value: string | null | undefined): string =>
			value === null || value === undefined ? '' : f.time(Date.parse(value));
		const take = { kind: 'take' as const, exam };
		switch (next.state) {
			case 'scheduled': {
				const opens = next.clockTarget;
				const today = dayOf(opens, this.now()) === 'today';
				const time = f.time(opens);
				return {
					kicker: 'kickerNext',
					word: { text: f.day(Date.parse(exam.startsAt)), tone: 'neutral' },
					state: exam.joinOpensAt === null ? 'untilStarts' : 'untilOpens',
					tone: 'neutral',
					meta: today
						? f.text('startFrom', { time })
						: f.text('startFromDay', { day: f.day(opens), time }),
					message: f.text(today ? 'messageCheckToday' : 'messageCheckLater', { time }),
					action: {
						label: f.text('checkComputer'),
						icon: 'activity.check',
						intent: take
					},
					withLength: true
				};
			}
			case 'waiting':
				return {
					kicker: 'kickerNow',
					word: f.word(exam),
					state: 'untilStarts',
					tone: 'neutral',
					meta: f.text('checkNow'),
					message: f.text('messageWaiting', { time: at(exam.startsAt) }),
					action: {
						label: f.text('checkComputer'),
						icon: 'activity.check',
						intent: take
					},
					withLength: true
				};
			case 'open':
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordOpen'), tone: 'progress' },
					state: 'left',
					tone: 'progress',
					meta:
						exam.joinClosesAt === null
							? ''
							: f.text('startUntil', { time: at(exam.joinClosesAt) }),
					message: f.text('messageOpen'),
					action: { label: f.text('start'), icon: 'action.continue', intent: take },
					withLength: true
				};
			case 'inProgress':
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordInProgress'), tone: 'progress' },
					state: 'left',
					tone: 'progress',
					meta:
						exam.attempt?.savedAt === null || exam.attempt === null
							? ''
							: f.text('savedAt', { time: at(exam.attempt.savedAt) }),
					message: f.text('messageInProgress'),
					action: { label: f.text('continue'), icon: 'action.continue', intent: take },
					withLength: false
				};
			case 'stopped':
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordStopped'), tone: 'attention' },
					state: 'leftRunning',
					tone: 'attention',
					meta:
						exam.attempt?.suspendedAt === null || exam.attempt === null
							? ''
							: f.text('stoppedAt', { time: at(exam.attempt.suspendedAt) }),
					message: f.text('messageStopped'),
					withLength: false
				};
			case 'reallowed':
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordReallowed'), tone: 'progress' },
					state: 'left',
					tone: 'progress',
					meta: f.text('reallowedAt', { time: at(exam.attempt?.reallowedAt) }),
					message: f.text('messageReallowed'),
					action: { label: f.text('goBackIn'), icon: 'action.continue', intent: take },
					withLength: false
				};
			case 'paused':
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordPaused'), tone: 'attention' },
					state: 'leftPaused',
					tone: 'attention',
					meta: f.text('pausedForEveryone'),
					message: f.text('messagePaused'),
					withLength: false
				};
			case 'blocked': {
				const other = next.blockedBy;
				return {
					kicker: 'kickerNow',
					word: { text: f.text('wordBlocked'), tone: 'attention' },
					state: 'left',
					tone: 'neutral',
					meta:
						exam.joinClosesAt === null
							? ''
							: f.text('startUntil', { time: at(exam.joinClosesAt) }),
					message:
						other === undefined
							? f.text('messageBlockedUnnamed')
							: f.text('messageBlocked', { title: other.title }),
					...(other === undefined
						? {}
						: {
								action: {
									label: f.text('openOther', { title: other.title }),
									icon: 'action.continue' as const,
									secondary: true,
									intent: { kind: 'open' as const, exam: other }
								}
							}),
					withLength: true
				};
			}
		}
	}

	/** Writes the clock's figures; a paused or stopped clock holds still between reads. */
	private tick(): void {
		const next = this.next;
		if (next === undefined || this.clock === undefined) return;
		const figures = clockFigures(next.clockTarget - this.now());
		const text =
			figures.kind === 'clock' ? figures.text : this.format.counted('days', figures.days);
		if (this.clock.textContent !== text) this.clock.textContent = text;
		this.clock.setAttribute(
			'aria-label',
			this.format.text('clockLabel', { time: text, state: this.clockLabel })
		);
	}

	private updateTicker(): void {
		this.ticker.clear();
		const window = this.element.ownerDocument.defaultView;
		const running: readonly NextExamState[] = [
			'scheduled',
			'waiting',
			'open',
			'inProgress',
			'reallowed',
			'blocked'
		];
		if (!this.visible || window === null || this.next === undefined) return;
		if (!running.includes(this.next.state)) return;
		const handle = window.setInterval(() => this.tick(), 1000);
		this.ticker.add({ dispose: () => window.clearInterval(handle) });
	}
}
