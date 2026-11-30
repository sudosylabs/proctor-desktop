/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable, DisposableStore, toDisposable } from '../../../vs/base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivity,
	type ExamActivityClient,
	type ExamActivityIntent,
	type ExamActivityResponse
} from '../../../shared/examActivity/examActivityProtocol.js';
import type { ManagedSitting } from '../../../shared/examActivity/examManagementProtocol.js';
import { ILocalizationService } from '../../../shared/localization/localization.js';
import {
	INotificationCenterService,
	type NotificationPost
} from '../../../shared/notificationCenter/notificationCenter.js';
import { IPageFormatService } from '../pages/pageFormat.js';
import { examActivityMessages as m } from './examActivityMessages.js';

/** An exam this close to opening is news. */
export const OPENS_SOON_MS = 60 * 60_000;
/** A result released longer ago than this is not news any more. */
export const RESULT_NEWS_MS = 14 * 24 * 60 * 60_000;
/** Without a pushed cache, the reads are taken again this often. */
const POLL_MS = 60_000;

/**
 * What the exam reads say the person should hear about, posted to the notification center:
 * a result of theirs released, an exam of theirs about to open, and in a live sitting they
 * manage, candidates who need a look. The server keeps no notification feed, so these come from
 * the same reads the Activity and Exams pages show.
 */
export class ExamNews extends Disposable {
	private readonly reads = this._register(new DisposableStore());
	private readonly posted = new Map<'activity' | 'live', Set<string>>();
	private areas = '';

	constructor(
		private readonly client: ExamActivityClient,
		@INotificationCenterService private readonly center: INotificationCenterService,
		@IPageFormatService private readonly format: IPageFormatService,
		@ILocalizationService private readonly localization: ILocalizationService
	) {
		super();
	}

	/** Follows the reads of the areas the server's context offers, and no others. */
	setAreas(areas: readonly string[]): void {
		const key = [...areas].sort().join(',');
		if (key === this.areas) { return; }
		this.areas = key;
		this.reads.clear();
		for (const source of ['activity', 'live'] as const) { this.withdrawAll(source); }

		if (areas.includes('student_activity')) { this.follow({ kind: 'activity' }, (result) => this.acceptActivity(result)); }

		if (areas.includes('exam_management')) { this.follow({ kind: 'sittings', window: 'live' }, (result) => this.acceptLive(result)); }
	}

	private follow(
		intent: ExamActivityIntent,
		accept: (result: ExamActivityResponse) => void
	): void {
		const validated = (result: unknown): void => {
			let response: ExamActivityResponse;

			try {
				response = validateExamActivityResponse(result);
			} catch {
				return;
			}

			if (!this._store.isDisposed) { accept(response); }
		};

		if (this.client.observe) {
			this.reads.add(this.client.observe(intent, validated));

			return;
		}

		let stopped = false;

		const read = (): void => {
			void this.client.request(intent).then(
				(result) => !stopped && validated(result),
				() => undefined
			);
		};

		read();
		const timer = setInterval(read, POLL_MS);
		this.reads.add(
			toDisposable(() => {
				stopped = true;
				clearInterval(timer);
			})
		);
	}

	private acceptActivity(result: ExamActivityResponse): void {
		if (result.kind !== 'activity') { return; }
		const now = Date.parse(result.serverTime);
		const posts: NotificationPost[] = [];

		for (const item of result.items) {
			const released = this.resultNews(item, now);
			if (released) { posts.push(released); }
			const opening = this.openingNews(item, now);
			if (opening) { posts.push(opening); }
		}

		this.replace('activity', posts);
	}

	private resultNews(item: ExamActivity, now: number): NotificationPost | undefined {
		if (item.resultReleasedAt === null || item.attemptId === null) { return undefined; }
		const at = Date.parse(item.resultReleasedAt);
		if (!Number.isFinite(at) || now - at > RESULT_NEWS_MS) { return undefined; }

		return {
			id: `exam.result:${item.attemptId}`,
			icon: 'activity.results',
			title: this.localization.format(m.newsResult, { exam: item.title }),
			detail: this.format.join(item.academicUnit, item.className),
			at,
			target: { area: 'activity', view: 'results' }
		};
	}

	private openingNews(item: ExamActivity, now: number): NotificationPost | undefined {
		if (item.sitting !== 'scheduled' || item.activity !== 'upcoming') { return undefined; }
		const opens = Date.parse(item.joinOpensAt ?? item.startsAt);

		if (!Number.isFinite(opens) || opens <= now || opens - now > OPENS_SOON_MS) { return undefined; }

		return {
			id: `exam.opens:${item.sittingId}`,
			icon: 'status.time',
			title: this.localization.format(m.newsOpensAt, {
				exam: item.title,
				time: this.format.time(opens)
			}),
			detail: item.className,
			target: { area: 'activity', view: 'exam', subject: item.sittingId }
		};
	}

	private acceptLive(result: ExamActivityResponse): void {
		if (result.kind !== 'sittings') { return; }
		this.replace(
			'live',
			result.items
				.filter((sitting) => (sitting.needsAttention ?? 0) > 0)
				.map((sitting) => this.attentionNews(sitting))
		);
	}

	private attentionNews(sitting: ManagedSitting): NotificationPost {
		const count = sitting.needsAttention ?? 0;

		return {
			id: `exam.attention:${sitting.id}`,
			icon: 'admin.users',
			title: this.localization.format(
				this.format.plural(count) === 'one' ? m.newsAttentionOne : m.newsAttention,
				{ count: this.format.count(count) }
			),
			detail: this.format.join(sitting.examTitle, sitting.className),
			target: {
				area: 'management',
				view: 'sitting',
				subject: `${sitting.examId}/${sitting.id}`
			}
		};
	}

	/** Posts what a read reports now and withdraws what it reported before but no longer does. */
	private replace(source: 'activity' | 'live', posts: readonly NotificationPost[]): void {
		const previous = this.posted.get(source) ?? new Set<string>();
		const current = new Set(posts.map((post) => post.id));
		for (const id of previous) { if (!current.has(id)) { this.center.withdraw(id); } }
		for (const post of posts) { this.center.post(post); }
		this.posted.set(source, current);
	}

	private withdrawAll(source: 'activity' | 'live'): void {
		for (const id of this.posted.get(source) ?? []) { this.center.withdraw(id); }
		this.posted.delete(source);
	}

	override dispose(): void {
		for (const source of ['activity', 'live'] as const) { this.withdrawAll(source); }
		super.dispose();
	}
}
