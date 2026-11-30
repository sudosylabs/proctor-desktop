/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { DisposableStore } from '../../../../base/common/lifecycle.js';
import { validateExamActivityResponse } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamActivityClient,
	ExamActivityResponse
} from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type { TimelineEntry } from '../../../../platform/examActivity/common/examRecordsProtocol.js';
import type { PageDetail } from '../../../browser/authenticated/pages/pageDetails.js';
import type { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { renderSideRecord } from '../../../browser/authenticated/pages/pageSideRecord.js';
import type { ActivityFormat } from '../activityFormat.js';

/** "processes" or "blocked_app" as "Processes" or "Blocked app". */
function readable(code: string): string {
	const words = code.replace(/[_.-]+/gu, ' ').trim();
	return words.charAt(0).toUpperCase() + words.slice(1);
}

/** One timeline entry as its panel line: when, then what happened. */
function line(format: ActivityFormat, entry: TimelineEntry): PageDetail {
	const f = format;
	const label = new Date(Date.parse(entry.at)).toLocaleTimeString(undefined, {
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit'
	});
	switch (entry.kind) {
		case 'flag':
			return {
				label,
				value: f.m('timelineFlag', { summary: entry.summary }),
				tone: 'attention' as const
			};
		case 'evidence':
			return {
				label,
				value:
					entry.policy === 'focus_loss'
						? f.m('timelineFocus', {
								duration: f.m('seconds', {
									count: f.page.count(
										Math.max(1, Math.round(entry.durationMs / 1000))
									)
								})
							})
						: entry.policy === 'connection_loss'
							? f.m('timelineConnection')
							: entry.policy === 'browser_navigation'
								? f.m('timelineBrowser')
								: f.m('timelineEvidence')
			};
		case 'condition': {
			const check = readable(entry.reason || entry.capability);
			return {
				label,
				value: f.m(
					entry.status === 'met'
						? 'timelineMet'
						: entry.status === 'not_met'
							? 'timelineNotMet'
							: 'timelineUnknown',
					{ check }
				)
			};
		}
	}
}

/**
 * Opens one candidate's timeline beside the monitor: their flags, the evidence kept and the
 * computer checks' changes, newest first. Reading it is recorded, as any evidence read is.
 */
export function showCandidateTimeline(
	pane: IPagePaneContext,
	client: ExamActivityClient,
	format: ActivityFormat,
	candidate: { readonly name: string; readonly username: string | null; readonly status: string },
	attempt: { readonly examId: string; readonly sittingId: string; readonly attemptId: string },
	onDidClose: () => void
): void {
	const f = format;
	const draw = (
		host: HTMLElement,
		store: DisposableStore,
		rows: readonly PageDetail[] | undefined
	) =>
		renderSideRecord(host, store, {
			photo: {
				initials: candidate.name
					.split(/\s+/u)
					.map((word) => word.charAt(0))
					.join('')
					.slice(0, 2)
					.toUpperCase()
			},
			title: candidate.name,
			subtitle: [candidate.username, candidate.status].filter(Boolean).join(' · '),
			note: { text: f.m('timelineNote') },
			sections: [
				{
					title: f.m('timelineTitle'),
					rows: rows ?? [{ label: '', value: f.m('timelineFailed'), empty: true }]
				}
			]
		});
	pane.showSide({
		label: candidate.name,
		onDidClose,
		render: (host, store) => {
			let disposed = false;
			store.add({ dispose: () => (disposed = true) });
			draw(host, store, [{ label: '', value: '…', empty: true }]);
			void (async () => {
				let response: ExamActivityResponse;
				try {
					response = validateExamActivityResponse(
						await client.request({ kind: 'timeline', ...attempt })
					);
				} catch {
					response = { kind: 'error', reason: 'unavailable' };
				}
				if (disposed) return;
				host.replaceChildren();
				if (response.kind !== 'timeline') {
					draw(host, store, undefined);
					return;
				}
				const rows = [...response.items].reverse().map((entry) => line(f, entry));
				draw(
					host,
					store,
					rows.length === 0
						? [{ label: '', value: f.m('timelineEmpty'), empty: true }]
						: rows
				);
			})();
		}
	});
}
