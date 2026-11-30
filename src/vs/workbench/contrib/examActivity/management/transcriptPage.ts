/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { onUnexpectedError } from '../../../../base/common/errors.js';
import { Disposable } from '../../../../base/common/lifecycle.js';
import { validateExamActivityResponse } from '../../../../platform/examActivity/common/examActivityProtocol.js';
import type {
	ExamRecordsResponse,
	TranscriptEntry
} from '../../../../platform/examActivity/common/examRecordsProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import type { PageView } from '../../../browser/authenticated/pages/pagePane.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import {
	PageSection,
	type PageRowModel
} from '../../../browser/authenticated/pages/pageSection.js';
import { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import type { ManagementLists } from '../managementLists.js';
import type { ManagementMessage } from '../managementMessages.js';

type Transcript = Extract<ExamRecordsResponse, { kind: 'transcript' }>;
type Call = Extract<TranscriptEntry, { kind: 'call' }>;

const toolWords: Readonly<Record<Call['tool'], ManagementMessage>> = {
	run_command: 'toolRunCommand',
	start_session: 'toolStartSession',
	read_file: 'toolReadFile',
	list_files: 'toolListFiles',
	search: 'toolSearch',
	read_terminal: 'toolReadTerminal',
	send_input: 'toolSendInput',
	stop_session: 'toolStopSession',
	propose_edit: 'toolProposeEdit',
	apply_edit: 'toolApplyEdit',
	output_check: 'toolOutputCheck'
};

/** The tools whose line names what they acted on. */
const subjectTools: ReadonlySet<Call['tool']> = new Set([
	'run_command',
	'start_session',
	'read_file',
	'search',
	'propose_edit',
	'apply_edit'
]);

/**
 * The assistant transcript sealed with one submission, in the order it happened: what the
 * candidate asked, what the assistant replied and every tool it used, then the sealed record's
 * counts and digest. Read page by page, oldest first.
 */
export class TranscriptPage extends Disposable implements PageView {
	private readonly entries: PageSection;
	private readonly sealed: PageSection;
	private readonly more: ButtonControl;
	private items: TranscriptEntry[] = [];
	private first: Transcript | undefined;
	private cursor: string | undefined;
	private reading = false;
	private started = false;

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		private readonly lists: ManagementLists,
		private readonly format: ActivityFormat,
		private readonly submissionId: string | undefined,
		@IInstantiationService instantiationService: IInstantiationService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		const f = format;
		this.entries = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				description: f.m('transcriptDescription'),
				plain: true,
				skeleton: { kind: 'rows', count: 6 }
			})
		);
		this.more = this._register(
			new ButtonControl(this.entries.content, {
				variant: 'secondary',
				label: f.m('showMore')
			})
		);
		this.more.element.hidden = true;
		this._register(this.more.onDidRequest(() => this.read().catch(onUnexpectedError)));
		this.sealed = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: f.m('sealedSection'),
				plain: true
			})
		);
		this.sealed.element.hidden = true;
		this.heading();
	}

	setVisible(visible: boolean): void {
		if (!visible || this.started || this.submissionId === undefined) return;
		this.started = true;
		this.entries.setState({ kind: 'loading' }, false);
		this.read().catch(onUnexpectedError);
	}

	private candidateName(): string | undefined {
		const state = this.lists.review.state;
		return state.kind === 'ready'
			? state.items.find((item) => item.id === this.submissionId)?.candidate.name
			: undefined;
	}

	private heading(): void {
		const f = this.format;
		const name = this.candidateName();
		this.pane.setHeading({
			title: f.m('transcriptTitle'),
			description: '',
			trail: [
				{
					label: f.m('reviewTitle'),
					open: () => this.navigation.selectManagementView('review')
				},
				{
					label: name ?? f.m('reviewHeading'),
					open: () =>
						this.navigation.selectManagementView('submission', this.submissionId)
				}
			],
			...(this.first === undefined
				? {}
				: {
						record: [{ text: this.first.digest, mono: true }]
					})
		});
	}

	/** Reads the next page and appends it. */
	private async read(): Promise<void> {
		if (this.reading || this.submissionId === undefined) return;
		this.reading = true;
		this.more.setState({ label: this.format.m('showMore'), busy: true });
		let response;
		try {
			response = validateExamActivityResponse(
				await this.lists.review.client.request({
					kind: 'transcript',
					submissionId: this.submissionId,
					...(this.cursor === undefined ? {} : { cursor: this.cursor })
				})
			);
		} catch {
			response = { kind: 'error', reason: 'unavailable' } as const;
		}
		if (this._store.isDisposed) return;
		this.reading = false;
		this.more.setState({ label: this.format.m('showMore'), busy: false });
		if (response.kind !== 'transcript') {
			const reason = response.kind === 'error' ? response.reason : 'unavailable';
			if (this.items.length === 0)
				this.entries.setState({ kind: 'failed', reason }, false, () => void this.read());
			else this.pane.toast(this.pane.describeFailure(reason));
			return;
		}
		this.first ??= response;
		this.items.push(...response.items);
		this.cursor = response.nextCursor;
		this.render();
	}

	private render(): void {
		const f = this.format;
		this.heading();
		this.entries.setState(
			{ kind: 'ready' },
			this.items.length === 0
				? { title: f.m('transcriptEmpty'), text: f.m('assistantNotUsed') }
				: false
		);
		this.entries.setRows(this.items.map((entry) => this.row(entry)));
		// Show more stays after the rows it continues.
		this.entries.content.append(this.more.element);
		this.more.element.hidden = this.cursor === undefined;
		const first = this.first;
		if (first === undefined) return;
		this.sealed.element.hidden = false;
		this.sealed.setState({ kind: 'ready' }, false);
		const host = createElementFactory(this.sealed.content.ownerDocument)(
			'div.prctr-management-exam__details'
		);
		this.sealed.content.replaceChildren(host);
		renderDetails(host, [
			{ label: f.m('sealedRecords'), value: f.page.count(first.records), mono: true },
			{
				label: f.m('sealedGaps'),
				value: f.page.count(first.gaps),
				...(first.gaps > 0
					? {
							note: {
								text:
									first.gaps === 1
										? f.m('lateMissingOne')
										: f.m('lateMissing', { count: f.page.count(first.gaps) }),
								tone: 'attention' as const
							}
						}
					: {})
			},
			{ label: f.m('sealedDigest'), value: first.digest, mono: true }
		]);
	}

	private row(entry: TranscriptEntry): PageRowModel {
		const f = this.format;
		const time = f.page.time(Date.parse(entry.at));
		if (entry.kind === 'turn') {
			if (entry.gap && entry.text === '')
				return {
					id: String(entry.sequence),
					glyph: 'status.attention',
					glyphTone: 'attention',
					title: f.m('transcriptMissing'),
					detail: `${time} · ${f.m('transcriptMissingDetail')}`
				};
			return {
				id: String(entry.sequence),
				glyph: entry.role === 'candidate' ? 'object.conversation' : 'admin.assistant',
				title:
					entry.role === 'candidate'
						? f.m('transcriptCandidate', {
								name: this.candidateName() ?? f.m('transcriptYou'),
								text: entry.text
							})
						: f.m('transcriptAssistant', { text: entry.text }),
				detail: [
					time,
					...(entry.outputTokens === null
						? []
						: [f.m('transcriptTokens', { count: f.page.count(entry.outputTokens) })])
				].join(' · ')
			};
		}
		const approval =
			entry.approval === 'accept'
				? [f.m('callApproved')]
				: entry.approval === 'decline'
					? [f.m('callDeclined')]
					: entry.approval === 'auto'
						? [f.m('callAuto')]
						: [];
		const finished =
			entry.durationMs === null
				? []
				: [
						f.m('callFinished', {
							duration: f.m('seconds', {
								count: new Intl.NumberFormat(undefined, {
									maximumFractionDigits: 1
								}).format(entry.durationMs / 1000)
							})
						})
					];
		const exited =
			entry.exitCode !== null && entry.exitCode !== 0
				? [f.m('callExited', { code: String(entry.exitCode) })]
				: [];
		return {
			id: String(entry.sequence),
			glyph: entry.gap ? 'status.attention' : 'device.cli',
			...(entry.gap ? { glyphTone: 'attention' as const } : {}),
			title: subjectTools.has(entry.tool)
				? f.m(toolWords[entry.tool], { subject: entry.subject || f.m('toolSomething') })
				: f.m(toolWords[entry.tool]),
			detail: [
				time,
				...approval,
				...finished,
				...exited,
				...(entry.processTag === '' ? [] : [entry.processTag])
			].join(' · ')
		};
	}
}
