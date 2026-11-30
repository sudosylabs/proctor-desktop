/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../../../../base/browser/documentElements.js';
import { ButtonControl } from '../../../../base/browser/ui/button/buttonControl.js';
import { SegmentedControl } from '../../../../base/browser/ui/segmented/segmentedControl.js';
import {
	Disposable,
	MutableDisposable,
	toDisposable,
	type IDisposable
} from '../../../../base/common/lifecycle.js';
import { isMacintosh } from '../../../../base/common/platform.js';
import {
	AUDIT_EXPORT_LIMIT,
	type AdministrationIntentOf,
	type AdministrationValue
} from '../../../../platform/administration/common/administrationProtocol.js';
import { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../../platform/theme/browser/proctorIcon.js';
import { renderDetails } from '../../../browser/authenticated/pages/pageDetails.js';
import { PageDialog } from '../../../browser/authenticated/pages/pageDialog.js';
import { PageFeedback } from '../../../browser/authenticated/pages/pageFeedback.js';
import { pageField } from '../../../browser/authenticated/pages/pageForm.js';
import { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import { IServerDataService } from '../../../services/serverData/common/serverData.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { administrationRead } from '../widgets/adminReads.js';
import type { Event } from '../../../../base/common/event.js';
import './media/auditExport.css';

type Format = AdministrationIntentOf<'createAuditExport'>['format'];
type Export = AdministrationValue<'auditExport'>;
/** The audit list's filters, as an export asks for them. */
export type AuditExportFilters = Omit<
	AdministrationIntentOf<'createAuditExport'>,
	'kind' | 'format'
>;

/** What the export dialog repeats from the list, in words. */
export interface AuditExportSummary {
	readonly period: string;
	readonly show: string;
	/** The other filters set, or nothing. */
	readonly others: readonly string[];
	/** How many events the list holds, when the server counted them. */
	readonly total: { readonly count: number; readonly atLeast: boolean } | undefined;
}

/** How often a queued export is read again. */
const FOLLOW_MS = 2000;
const DAY = 24 * 60 * 60 * 1000;

/**
 * Exports the audit list as a file. The dialog repeats the list's filters and asks for a
 * format; the server prepares the file in the background while a toast follows it, and once it
 * is ready the person saves it through the system's save dialog. Only the person who asked
 * can download it, until it expires.
 */
export class AuditExport extends Disposable {
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly following = this._register(new MutableDisposable<IDisposable>());
	private readonly changes: AdminChanges;
	private readonly retention;

	constructor(
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IInstantiationService private readonly instantiationService: IInstantiationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		// How long a file can be downloaded, for a viewer who may read the retention policy.
		this.retention = this._register(
			administrationRead(serverData, { kind: 'retentionPolicy' })
		);
	}

	/** Opens the dialog for the list as it is filtered now. */
	open(filters: AuditExportFilters, summary: AuditExportSummary): void {
		this.retention.setActive(true);
		this.dialog.value = this.instantiationService.createInstance(
			AuditExportDialog,
			summary,
			() => this.expiryText(),
			this.retention.onDidChange,
			(format) => this.start(filters, format, summary.total),
			() => {
				this.retention.setActive(false);
				this.pane.focusPage();
			}
		);
	}

	/** Asks for the file; true when the server took the request, so the dialog can close. */
	private async start(
		filters: AuditExportFilters,
		format: Format,
		total: AuditExportSummary['total']
	): Promise<'started' | 'tooMany' | string> {
		const result = await this.changes.send({ kind: 'createAuditExport', format, ...filters }, [
			this.format.text('auditsExportTitle')
		]);
		if (this._store.isDisposed) return 'cancelled';
		if (result === 'busy') return this.format.text('busy');
		if (result.kind === 'created') {
			this.follow(result.id, filters, format, total);
			return 'started';
		}
		if (result.kind !== 'error') return this.format.failure('unavailable');
		if (result.reason === 'tooMany') return 'tooMany';
		if (result.reason === 'cancelled') return 'cancelled';
		return this.format.failure(result.reason);
	}

	/** Follows one export until it is ready, failed or expired, with a toast for each. */
	private follow(
		id: string,
		filters: AuditExportFilters,
		format: Format,
		total: AuditExportSummary['total']
	): void {
		this.pane.notify({
			tone: 'progress',
			icon: 'status.busy',
			title: this.format.text('auditsExportPreparing'),
			body: this.format.text('auditsExportPreparingBody', {
				events:
					total === undefined || total.atLeast
						? this.format.text('auditsExportEvents')
						: this.format.counted('auditsExportEventCount', total.count),
				format: this.formatName(format)
			})
		});
		const read = administrationRead(this.serverData, { kind: 'auditExport', id });
		let timer: ReturnType<typeof setTimeout> | undefined;
		const settle = () => {
			const state = read.state;
			if (state.kind === 'failed') {
				this.following.clear();
				this.failed(filters, format, total);
				return;
			}
			const exported = read.data;
			if (exported === undefined) return;
			if (exported.state === 'queued') {
				clearTimeout(timer);
				timer = setTimeout(() => void read.refresh(), FOLLOW_MS);
				return;
			}
			this.following.clear();
			if (exported.state === 'ready') this.ready(exported);
			else if (exported.state === 'expired') this.expired(filters, format, total);
			else this.failed(filters, format, total);
		};
		const listener = read.onDidChange(settle);
		read.setActive(true);
		this.following.value = toDisposable(() => {
			clearTimeout(timer);
			listener.dispose();
			read.dispose();
		});
	}

	private ready(exported: Export): void {
		this.pane.notify({
			tone: 'accent',
			icon: 'action.download',
			title: this.format.text('auditsExportReady'),
			body: this.format.text('auditsExportReadyBody', {
				events: this.format.counted('auditsExportEventCount', exported.eventCount),
				format: this.formatName(exported.format),
				date: this.format.shortDate(exported.expiresAt)
			}),
			action: {
				label: this.format.text('auditsExportSave'),
				icon: 'action.download',
				run: () => void this.save(exported)
			}
		});
	}

	/** Saves a ready file where the person chooses; cancelling leaves it ready to save. */
	private async save(exported: Export): Promise<void> {
		const result = await this.changes.send(
			{ kind: 'saveAuditExport', id: exported.id, fileName: this.fileName() },
			[this.format.text('auditsExportSave')]
		);
		if (this._store.isDisposed) return;
		if (result !== 'busy' && result.kind === 'saved') {
			this.pane.notify({
				tone: 'success',
				icon: 'status.success',
				title: this.format.text('auditsExportSaved'),
				body: this.format.text('auditsExportSavedBody', {
					file: result.fileName,
					folder: result.folder
				}),
				action: {
					label: this.format.text(
						isMacintosh ? 'auditsExportShowFinder' : 'auditsExportShowFolder'
					),
					icon: 'action.reveal',
					run: () =>
						void this.serverData.change('administration', { kind: 'revealSavedFile' })
				}
			});
			return;
		}
		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') {
			this.ready(exported);
			return;
		}
		if (result !== 'busy' && result.kind === 'error' && result.reason === 'expired') {
			this.pane.notify(this.expiredToast());
			return;
		}
		this.pane.toast(this.format.text('auditsExportSave'), {
			body: this.changes.describe(result),
			retry: () => void this.save(exported)
		});
	}

	private failed(
		filters: AuditExportFilters,
		format: Format,
		total: AuditExportSummary['total']
	): void {
		this.pane.notify({
			tone: 'failure',
			icon: 'status.attention',
			title: this.format.text('auditsExportFailed'),
			body: this.format.text('auditsExportFailedBody'),
			action: {
				label: this.format.text('retry'),
				icon: 'action.retry',
				run: () => void this.retry(filters, format, total)
			}
		});
	}

	private expired(
		filters: AuditExportFilters,
		format: Format,
		total: AuditExportSummary['total']
	): void {
		this.pane.notify({
			...this.expiredToast(),
			action: {
				label: this.format.text('auditsExportAgain'),
				icon: 'action.download',
				run: () => void this.retry(filters, format, total)
			}
		});
	}

	private expiredToast() {
		return {
			tone: 'neutral',
			icon: 'status.waiting',
			title: this.format.text('auditsExportExpired'),
			body: this.format.text('auditsExportExpiredBody')
		} as const;
	}

	/** The same export again, without the dialog: the person already chose it. */
	private async retry(
		filters: AuditExportFilters,
		format: Format,
		total: AuditExportSummary['total']
	): Promise<void> {
		const outcome = await this.start(filters, format, total);
		if (outcome === 'started' || outcome === 'cancelled' || this._store.isDisposed) return;
		this.pane.toast(this.format.text('auditsExportFailed'), {
			body: outcome === 'tooMany' ? this.format.failure('tooMany') : outcome
		});
	}

	/** "Only you, until 3 Dec" when the viewer may read how long exports are kept. */
	/**
	 * "Only you, until 3 Dec" when the viewer may read how long exports are kept; nothing when
	 * that is 0 days, because then the server creates no export at all.
	 */
	private expiryText(): string | undefined {
		const days = this.retention.data?.exportDays;
		if (days === 0) return undefined;
		return days === undefined
			? this.format.text('auditsExportOnlyYou')
			: this.format.text('auditsExportOnlyYouUntil', {
					date: this.format.shortDate(this.format.now() + days * DAY)
				});
	}

	private formatName(format: Format): string {
		return this.format.text(format === 'csv' ? 'auditsExportCsv' : 'auditsExportJsonl');
	}

	/** "Northbridge University audits 26 Nov"; main adds the extension and keeps it a name. */
	private fileName(): string {
		const date = this.format.shortDate(this.format.now());
		return this.format.institution === undefined
			? this.format.text('auditsExportFileNameGeneric', { date })
			: this.format.text('auditsExportFileName', {
					institution: this.format.institution,
					date
				});
	}
}

/** The export dialog: the list's filters as facts, a format, and the export button. */
class AuditExportDialog extends Disposable {
	private readonly dialog: PageDialog;
	private readonly facts: HTMLElement;
	private readonly formatField: HTMLElement;
	private readonly feedback: PageFeedback;
	private readonly cancel: ButtonControl;
	private readonly confirm: ButtonControl;
	private chosen: Format = 'csv';
	private working = false;
	private tooMany = false;

	constructor(
		private readonly summary: AuditExportSummary,
		private readonly expiry: () => string | undefined,
		onDidChangeExpiry: Event<void>,
		private readonly run: (format: Format) => Promise<string>,
		private readonly onClose: () => void,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext pane: IPagePaneContext
	) {
		super();
		this.dialog = this._register(
			new PageDialog(pane, {
				title: format.text('auditsExportTitle'),
				description: format.text('auditsExportBody'),
				size: 'medium'
			})
		);
		const $ = createElementFactory(this.dialog.element.ownerDocument);
		this.facts = $('div');
		this.dialog.body.append(this.facts);
		const field = pageField(
			this.dialog.body,
			format.text('auditsExportFormat'),
			format.text('auditsExportFormatHint')
		);
		this.formatField = field.element;
		const choice = this._register(
			new SegmentedControl<Format>(field.element, {
				label: format.text('auditsExportFormat'),
				options: [
					{ value: 'csv', label: format.text('auditsExportCsv') },
					{ value: 'jsonl', label: format.text('auditsExportJsonl') }
				],
				value: 'csv'
			})
		);
		choice.element.setAttribute('aria-describedby', field.hint.id);
		choice.element.classList.add('prctr-admin-audit-export__format');
		field.element.append(field.hint);
		this._register(choice.onDidChange((value) => (this.chosen = value)));
		this.feedback = this._register(new PageFeedback(this.dialog.body));
		this.cancel = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'secondary',
				label: format.text('cancel')
			})
		);
		this.confirm = this._register(
			new ButtonControl(this.dialog.actions, {
				variant: 'brand',
				label: this.confirmLabel(),
				icon: proctorIconFactory('action.download')
			})
		);
		this._register(this.cancel.onDidRequest(() => this.close()));
		this._register(this.dialog.onDidRequestCancel(() => this.close()));
		this._register(this.confirm.onDidRequest(() => void this.export()));
		// The retention policy may arrive after the dialog opens; its date joins the facts then.
		this._register(onDidChangeExpiry(() => this.renderFacts()));
		this.renderFacts();
		this.dialog.show(choice.element);
	}

	private renderFacts(): void {
		const tooMany = this.tooMany;
		const expiry = this.expiry();
		const total = this.summary.total;
		const limit = this.format.count(AUDIT_EXPORT_LIMIT);
		renderDetails(
			this.facts,
			[
				{ label: this.format.text('auditsPeriod'), value: this.summary.period },
				{ label: this.format.text('auditsShow'), value: this.summary.show },
				{
					label: this.format.text('auditsExportOtherFilters'),
					value:
						this.summary.others.length === 0
							? this.format.text('auditsExportNone')
							: this.format.list(this.summary.others)
				},
				{
					label: this.format.text('auditsExportEvents'),
					value: tooMany
						? this.format.text('auditsExportMoreThan', { limit })
						: total === undefined
							? '—'
							: this.format.count(total.count) + (total.atLeast ? '+' : '')
				},
				...(tooMany
					? []
					: [
							{
								label: this.format.text('auditsExportDownload'),
								value: expiry ?? '—',
								empty: expiry === undefined
							}
						])
			],
			'panel'
		);
		// Exports kept for 0 days can't be made: say so before the person tries.
		if (tooMany || this.working) return;
		if (expiry === undefined) this.feedback.set(this.format.failure('notConfigured'), 'error');
		else this.feedback.set();
		this.setConfirm(false);
	}

	private setConfirm(busy: boolean): void {
		this.confirm.setState({
			label: this.confirmLabel(),
			icon: proctorIconFactory('action.download'),
			disabled: busy || this.expiry() === undefined,
			busy
		});
	}

	private confirmLabel(): string {
		const total = this.summary.total;
		return total === undefined || total.atLeast
			? this.format.text('auditsExportConfirmSome')
			: this.format.counted('auditsExportConfirm', total.count);
	}

	private async export(): Promise<void> {
		if (this.working) return;
		this.working = true;
		this.feedback.set();
		this.setConfirm(true);
		const outcome = await this.run(this.chosen);
		if (this._store.isDisposed) return;
		this.working = false;
		if (outcome === 'started') {
			this.close();
			return;
		}
		if (outcome === 'tooMany') {
			this.showTooMany();
			return;
		}
		this.setConfirm(false);
		if (outcome !== 'cancelled') this.feedback.set(outcome, 'error');
	}

	/** Too many events for one file: the facts stay, the choice goes, and only Close is left. */
	private showTooMany(): void {
		const limit = this.format.count(AUDIT_EXPORT_LIMIT);
		this.dialog.setHeading(
			this.format.text('auditsExportTooManyTitle'),
			this.format.text('auditsExportTooManyBody', { limit })
		);
		this.tooMany = true;
		this.renderFacts();
		this.formatField.hidden = true;
		this.feedback.set(this.format.text('auditsExportTooManyNote', { limit }), 'error');
		this.confirm.element.hidden = true;
		this.cancel.setState({ label: this.format.text('closeDialog') });
		this.cancel.element.focus();
	}

	private close(): void {
		if (this.working) return;
		this.dispose();
	}

	override dispose(): void {
		if (this._store.isDisposed) return;
		super.dispose();
		this.onClose();
	}
}
