/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { isHTMLElement } from '../../../../vs/base/browser/dom.js';
import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { TextAreaControl } from '../../../workbench/controls/textAreaControl.js';
import { SegmentedControl } from '../../../workbench/controls/segmentedControl.js';
import { SelectControl } from '../../../workbench/controls/selectControl.js';
import {
	Disposable,
	MutableDisposable,
	type DisposableStore,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import { reasonMaxLength, type AdministrationIntentOf, type AdministrationValue, type desktopArchitectures, type desktopPlatforms } from '../../../../shared/administration/administrationProtocol.js';
import { IClipboardService } from '../../../../vs/platform/clipboard/common/clipboardService.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { PageSection } from '../../pages/pageSection.js';
import { PageSettings } from '../../pages/pageSettings.js';
import { PageTable } from '../../pages/pageTable.js';
import type { ServerRead } from '../../pages/serverRead.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';
import { administrationRead, readOnce } from '../widgets/adminReads.js';
import { PageListPicker } from '../../pages/pageListPicker.js';
import type { PageFindEntry } from '../../pages/pageFindList.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';

type Desktop = AdministrationValue<'desktopCompatibility'>;
type Build = Desktop['revokedBuilds'][number];
type Releases = AdministrationValue<'desktopReleases'>;
type Release = Releases['items'][number];
type Availability = Desktop['availability'];
type Platform = (typeof desktopPlatforms)[number];
type Architecture = (typeof desktopArchitectures)[number];

interface Draft {
	availability: Availability;
	message: string;
	/** Undefined sets no time. */
	retryAt: number | undefined;
	minimumRelease: string;
}

const HOUR = 60 * 60 * 1000;
/** The most characters the server keeps in the message Desktop shows. */
const MESSAGE_MAXIMUM = 500;
/** A plain release version, as the server takes it: "1.4.0". */

/**
 * Which builds of Proctor Desktop may connect, and whether exams are open on Desktop, edited in
 * place: availability with its message and return time, the oldest release accepted, the builds
 * blocked from signing in, and the releases this server verifies.
 */
export class DesktopPage extends Disposable implements PageView {
	private readonly desktop: ServerRead<'administration', Desktop>;
	private readonly releaseList: ServerRead<'administration', Releases>;
	private readonly availability: PageSection;
	private readonly releases: PageSection;
	private readonly blocked: PageSection;
	private readonly verified: PageSection;
	private readonly banner: BannerControl;
	private readonly availabilityRows: PageSettings;
	private readonly releaseRows: PageSettings;
	private readonly builds: PageTable<Build>;
	private readonly releaseTable: PageTable<Release>;
	private readonly discard: ButtonControl;
	private readonly save: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private draft: Draft | undefined;
	private saving = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IClipboardService private readonly clipboard: IClipboardService,
		@IPageFormatService private readonly pageFormat: IPageFormatService,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.discard = this._register(
			new ButtonControl(headerActions, {
				variant: 'ghost',
				label: format.text('policyDiscard')
			})
		);
		this.save = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('settingsSave'),
				icon: proctorIconFactory('action.confirm')
			})
		);
		const section = (title: string, description?: string, action?: boolean): PageSection =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					title,
					...(description === undefined ? {} : { description }),
					...(action === true
						? {
							action: {
								label: format.text('desktopBlockBuild'),
								icon: 'status.prohibited' as const
							}
						}
						: {}),
					plain: true
				})
			);
		this.banner = this._register(new BannerControl(body));
		this.availability = section(format.text('desktopAvailability'));
		this.releases = section(format.text('desktopReleases'));
		this.blocked = section(
			format.text('desktopBlocked'),
			format.text('desktopBlockedNote'),
			true
		);
		this.verified = section(format.text('desktopVerified'), format.text('desktopVerifiedNote'));
		const changed = format.text('settingsChanged');
		this.availabilityRows = this._register(
			new PageSettings(this.availability.content, changed)
		);
		this.releaseRows = this._register(new PageSettings(this.releases.content, changed));
		this.builds = this._register(
			new PageTable<Build>(this.blocked.content, {
				label: format.text('desktopBlocked'),
				rowId: (build) => build.buildId,
				pageSize: 20,
				labels: {
					previous: format.text('pagerPrevious'),
					next: format.text('pagerNext'),
					showing: (first, last, total) =>
						format.text('listShowing', {
							range: format.pagerLabels('').range(first, last, total, false)
						})
				},
				actions: {
					menu: pane.menu,
					label: (build) => this.buildName(build),
					actions: (build) => [
						{
							label: format.text('desktopCopyBuild'),
							icon: 'action.copy',
							run: () => void this.copy(build)
						},
						{
							label: format.text('desktopUnblock'),
							icon: 'action.unlock',
							destructive: true,
							run: () => this.unblock(build)
						}
					]
				},
				columns: [
					{
						label: format.text('desktopBuild'),
						cell: (build) =>
							build.release === undefined
								? {
									kind: 'text',
									primary: build.buildId,
									secondary: format.text('desktopUnknownBuild'),
									strong: true,
									code: true
								}
								: {
									kind: 'text',
									primary: this.buildName(build),
									secondary: build.buildId,
									secondaryMono: true,
									strong: true
								}
					},
					{
						label: format.text('desktopWhy'),
						width: '260px',
						cell: (build) => ({ kind: 'text', primary: build.reason, wrap: true })
					},
					{
						label: format.text('desktopBlockedColumn'),
						width: '150px',
						cell: (build) => ({
							kind: 'text',
							primary: format.shortDate(build.revokedAt)
						})
					}
				]
			})
		);
		this.releaseTable = this._register(
			new PageTable<Release>(this.verified.content, {
				label: format.text('desktopVerified'),
				rowId: (release) => release.buildId,
				pageSize: 50,
				labels: {
					previous: format.text('pagerPrevious'),
					next: format.text('pagerNext'),
					showing: (first, last, total) =>
						format.text('listShowing', {
							range: format.pagerLabels('').range(first, last, total, false)
						})
				},
				columns: [
					{
						label: format.text('desktopReleaseColumn'),
						cell: (release) => ({
							kind: 'text',
							primary: release.release,
							secondary: release.buildId,
							secondaryMono: true,
							strong: true,
							code: true
						})
					},
					{
						label: '',
						width: '90px',
						cell: (release) => ({
							kind: 'text',
							primary: release.newest ? format.text('desktopNewestMark') : '',
							quiet: true
						})
					},
					{
						label: format.text('desktopPlatformColumn'),
						width: '150px',
						cell: (release) => ({
							kind: 'text',
							primary: format.text('desktopPlatformLine', {
								platform: this.platform(release.platform),
								architecture: release.architecture
							})
						})
					},
					{
						label: format.text('desktopReleasedColumn'),
						width: '100px',
						align: 'end',
						cell: (release) => ({
							kind: 'text',
							primary: format.shortDate(release.releasedAt),
							mono: true
						})
					}
				]
			})
		);
		this.desktop = this._register(
			administrationRead(instantiationService, { kind: 'desktopCompatibility' })
		);
		this.releaseList = this._register(
			administrationRead(instantiationService, { kind: 'desktopReleases', limit: 50 })
		);
		this._register(this.desktop.onDidChange(() => this.render()));
		this._register(this.releaseList.onDidChange(() => this.render()));
		this._register(
			this.discard.onDidRequest(() => {
				this.draft = undefined;
				this.render();
			})
		);
		this._register(this.save.onDidRequest(() => this.requestSave()));
		this._register(this.blocked.onDidRequestAction(() => this.block()));
		this.render();
	}

	setVisible(visible: boolean): void {
		this.desktop.setActive(visible);
		this.releaseList.setActive(visible);
	}

	private fresh(desktop: Desktop): Draft {
		return {
			availability: desktop.availability,
			message: desktop.message,
			retryAt: desktop.retryAt,
			minimumRelease: desktop.minimumRelease
		};
	}

	private changed(desktop: Desktop, draft: Draft): boolean {
		return (
			draft.availability !== desktop.availability ||
			draft.message.trim() !== desktop.message ||
			draft.retryAt !== desktop.retryAt ||
			draft.minimumRelease !== desktop.minimumRelease
		);
	}

	/** A build as the boards write it: "1.6.1 · macOS · arm64". */
	private buildLine(build: Release): string {
		return this.format.text('desktopBuildFor', {
			release: build.release,
			platform: this.format.text('desktopPlatformLine', {
				platform: this.platform(build.platform),
				architecture: build.architecture
			})
		});
	}

	/** A build to block, with its ID under it; one already blocked is listed but can't be chosen. */
	private buildEntry(build: Release, value: string | undefined, blocked: boolean): PageFindEntry {
		return {
			kind: 'choice',
			id: build.buildId,
			label: this.buildLine(build),
			detail: build.buildId,
			checked: build.buildId === value,
			...(blocked ? { hint: this.format.text('desktopBlockedColumn'), disabled: true } : {})
		};
	}

	private buildName(build: Build): string {
		return build.release === undefined || build.platform === undefined
			? build.buildId
			: this.format.text('desktopBuildFor', {
				release: build.release,
				platform: this.platformWith(build.platform, build.architecture)
			});
	}

	/** "Windows x64", or the platform alone when the processor isn't known. */
	private platformWith(platform: Platform, architecture: Architecture | undefined): string {
		return architecture === undefined
			? this.platform(platform)
			: this.format.text('desktopPlatformArch', {
				platform: this.platform(platform),
				architecture
			});
	}

	private platform(platform: Platform): string {
		return this.format.text(
			platform === 'darwin'
				? 'desktopMac'
				: platform === 'win32'
					? 'desktopWindows'
					: 'desktopLinux'
		);
	}

	private availabilityLabel(availability: Availability): string {
		return this.format.text(
			availability === 'maintenance' ? 'desktopMaintenance' : 'desktopOpen'
		);
	}

	private render(): void {
		const desktop = this.desktop.data;
		const retry = () => void this.desktop.refresh();
		this.availability.setState(this.desktop.state, false, retry);
		this.releases.setState(this.desktop.state, false, retry);
		this.blocked.element.hidden = desktop === undefined;
		this.blocked.setAction(desktop !== undefined && !this.saving);
		this.renderReleases();

		if (desktop === undefined) {
			this.updateButtons();

			return;
		}

		this.pane.setHeading({
			title: this.format.text('desktopTitle'),
			description: this.format.institutionText('desktopDescription', 'desktopDescriptionGeneric'),
			record: [
				this.format.text('desktopRevision', { revision: String(desktop.revision) }),
				this.format.text('desktopChangedOn', { date: this.format.shortDate(desktop.updatedAt) })
			]
		});

		// A refreshed policy replaces an unchanged draft, never one the person is editing.
		if (this.draft === undefined || !this.changed(desktop, this.draft)) { this.draft = this.fresh(desktop); }

		const draft = this.draft;
		const maintenance = draft.availability === 'maintenance';
		const availabilityChanged = draft.availability !== desktop.availability;
		const messageError = this.messageError(draft);
		this.availabilityRows.render([
			{
				id: 'availability',
				title: this.format.text('desktopExams'),
				description: availabilityChanged
					? this.format.text('desktopChangedFrom', {
						value: this.availabilityLabel(desktop.availability)
					})
					: this.format.text('desktopExamsDescription'),
				changed: availabilityChanged,
				control: (host, store) => {
					const segments = store.add(
						new SegmentedControl<Availability>(host, {
							label: this.format.text('desktopExams'),
							value: draft.availability,
							disabled: this.saving,
							options: [
								{ value: 'ready', label: this.format.text('desktopOpen') },
								{
									value: 'maintenance',
									label: this.format.text('desktopMaintenance')
								}
							]
						})
					);
					store.add(
						segments.onDidChange((value) => {
							draft.availability = value;
							this.renderKeepingFocus();
						})
					);
				}
			},
			{
				id: 'message',
				title: this.format.text('desktopMessage'),
				description: this.format.text('desktopMessageDescription'),
				changed: draft.message.trim() !== desktop.message,
				...(messageError === undefined ? {} : { error: messageError }),
				stacked: true,
				control: (host: HTMLElement, store: DisposableStore) => {
					const area = store.add(
						new TextAreaControl(host, {
							value: draft.message,
							rows: 3,
							label: this.format.text('desktopMessage'),
							maximum: MESSAGE_MAXIMUM,
							count: (length, maximum) => this.pageFormat.text('textCount', {
								length: this.pageFormat.count(length),
								maximum: this.pageFormat.count(maximum)
							}),
							disabled: this.saving
						})
					);
					store.add(
						area.onDidChange((value) => {
							const before = draft.message.trim() !== desktop.message;
							draft.message = value;

							if (before !== (value.trim() !== desktop.message) || messageError !== this.messageError(draft)) {
								this.renderKeepingFocus();
							} else { this.updateButtons(); }
						})
					);
				}
			},
			...(maintenance
				? [
					{
						id: 'retryAt',
						title: this.format.text('desktopBackAt'),
						description: this.format.text('desktopBackAtDescription'),
						changed: draft.retryAt !== desktop.retryAt,
						short: 'choice' as const,
						control: (host: HTMLElement, store: DisposableStore) =>
							this.retryControl(host, store, draft)
					}
				]
				: [])
		]);
		this.releaseRows.render([
			{
				id: 'minimumRelease',
				title: this.format.text('desktopOldest'),
				description: this.format.text('desktopOldestHelp'),
				changed: draft.minimumRelease !== desktop.minimumRelease,
				width: 340,
				control: (host, store) => this.releaseControl(host, store, draft)
			}
		]);
		this.blocked.setState(
			{ kind: 'ready' },
			desktop.revokedBuilds.length === 0
				? {
					title: this.format.text('desktopNoneBlockedTitle'),
					text: this.format.text('desktopNoneBlockedText')
				}
				: false
		);
		this.builds.setItems(desktop.revokedBuilds);
		this.builds.element.hidden = desktop.revokedBuilds.length === 0;
		this.updateButtons();
	}

	private retryControl(host: HTMLElement, store: DisposableStore, draft: Draft): void {
		const now = this.format.now();
		const next = Math.ceil(now / HOUR) * HOUR;
		const tomorrow = new Date(now);
		tomorrow.setDate(tomorrow.getDate() + 1);
		tomorrow.setHours(9, 0, 0, 0);
		const times = [next + HOUR, next + 2 * HOUR, next + 4 * HOUR, tomorrow.getTime()];

		if (draft.retryAt !== undefined && !times.includes(draft.retryAt)) { times.unshift(draft.retryAt); }

		const select = store.add(
			new SelectControl<string>(host, {
				label: this.format.text('desktopBackAt'),
				value: draft.retryAt === undefined ? '' : String(draft.retryAt),
				caret: proctorIconFactory('action.expand', 14),
				disabled: this.saving,
				choices: [
					{ value: '', label: this.format.text('desktopBackAtNone') },
					...times.map((time) => ({
						value: String(time),
						label: this.format.relativeStandalone(time)
					}))
				]
			})
		);
		store.add(
			select.onDidChange((value) => {
				draft.retryAt = value === '' ? undefined : Number(value);
				this.renderKeepingFocus();
			})
		);
	}

	/** The oldest release accepted, chosen from this server's releases, or any release. */
	private releaseControl(host: HTMLElement, store: DisposableStore, draft: Draft): void {
		const releases = this.releaseList.data?.items;
		const picker = store.add(
			this.instantiationService.createInstance(PageListPicker, host, {
				label: this.format.text('desktopOldest'),
				placeholder: this.format.text('desktopReleaseFind'),
				emptyText: this.format.text('desktopAnyRelease'),
				icon: 'device.desktop',
				value: draft.minimumRelease,
				width: 'fill',
				finding: this.format.text('desktopReleaseLoading'),
				...(releases !== undefined && releases.length > 0 ? { foot: this.format.text('desktopReleaseFoot') } : {}),
				textFor: (value) => (value === '' ? this.format.text('desktopAnyRelease') : value),
				entries: (text, value) => this.releaseEntries(text, value ?? '')
			})
		);

		if (this.saving) { picker.setUnavailable(draft.minimumRelease === '' ? this.format.text('desktopAnyRelease') : draft.minimumRelease); }
		else if (releases === undefined && this.releaseList.state.kind === 'loading') { picker.setUnavailable(this.format.text('desktopReleaseLoading'), true); }

		store.add(
			picker.onDidChange((value) => {
				draft.minimumRelease = value;
				this.renderKeepingFocus();
			})
		);
	}

	/** Any release, then the releases newest first; typing asks the server, older ones too. */
	private releaseEntries(text: string, value: string): readonly PageFindEntry[] | Promise<readonly PageFindEntry[]> {
		const any: PageFindEntry = { kind: 'choice', id: '', label: this.format.text('desktopAnyRelease'), checked: value === '' };

		if (text === '') {
			const listed = this.releaseGroups(this.releaseList.data?.items ?? [], value);
			// A release chosen before stays offered, ticked, though this server no longer lists it.
			const releases: readonly PageFindEntry[] =
				value === '' || listed.some((entry) => entry.kind === 'choice' && entry.id === value)
					? listed
					: [{ kind: 'choice', id: value, label: value, checked: true }, ...listed];

			return releases.length === 0
				? [any, { kind: 'note', text: this.format.text('desktopReleasesNone') }]
				: [any, { kind: 'separator' }, ...releases];
		}

		return this.findReleases(text).then((found) => {
			if (found === undefined) { return [{ kind: 'note', text: this.format.failure('unavailable') }]; }
			const groups = this.releaseGroups(found, value);

			return groups.length === 0 ? [{ kind: 'note', text: this.format.text('desktopReleaseNoMatch', { text }) }] : groups;
		});
	}

	/** Builds matching what was typed, as the server finds them; undefined when the search failed. */
	private async findReleases(text: string): Promise<readonly Release[] | undefined> {
		const read = await readOnce(this.serverData, { kind: 'desktopReleases', q: text.slice(0, 100), limit: 50 });

		return read.kind === 'data' ? read.value.items : undefined;
	}

	/** One row per release, newest first: when it came out, on how many platforms, and if newest. */
	private releaseGroups(builds: readonly Release[], value: string): PageFindEntry[] {
		const groups = new Map<string, { releasedAt: number; platforms: Set<string>; newest: boolean }>();

		for (const build of builds) {
			const group = groups.get(build.release) ?? { releasedAt: build.releasedAt, platforms: new Set(), newest: false };
			group.releasedAt = Math.max(group.releasedAt, build.releasedAt);
			group.platforms.add(build.platform);
			group.newest ||= build.newest;
			groups.set(build.release, group);
		}

		return [...groups]
			.sort(([, first], [, second]) => second.releasedAt - first.releasedAt)
			.map(([release, group]) => ({
				kind: 'choice',
				id: release,
				label: release,
				detail: this.format.counted('desktopReleaseDetail', group.platforms.size, {
					date: this.format.longDate(group.releasedAt)
				}),
				...(group.newest ? { hint: this.format.text('desktopNewestMark') } : {}),
				checked: release === value
			}));
	}

	/** The releases this server verifies, newest first, or why there are none. */
	private renderReleases(): void {
		const releases = this.releaseList.data?.items;
		this.verified.setState(
			this.releaseList.state,
			releases !== undefined && releases.length === 0
				? {
					title: this.format.text('desktopNoReleasesTitle'),
					text: this.format.text('desktopNoReleasesText')
				}
				: false,
			() => void this.releaseList.refresh()
		);
		this.releaseTable.element.hidden = releases === undefined || releases.length === 0;
		this.releaseTable.setItems(
			[...(releases ?? [])].sort((first, second) => second.releasedAt - first.releasedAt)
		);
	}

	/** Redraws after a change and puts focus back on the setting the person was using. */
	private renderKeepingFocus(): void {
		const document = this.availability.element.ownerDocument;
		const active = document.activeElement;
		const setting = isHTMLElement(active)
			? active.closest<HTMLElement>('[data-setting]')?.dataset.setting
			: undefined;
		const caret =
			isHTMLElement(active) && active.tagName === 'TEXTAREA'
				? (active as HTMLTextAreaElement).selectionStart
				: null;
		this.render();
		if (setting === undefined) { return; }
		const row = document.querySelector<HTMLElement>(
			`.prctr-page-settings [data-setting="${CSS.escape(setting)}"]`
		);
		const target = row?.querySelector<HTMLElement>('textarea, input, select, [aria-checked="true"], button');
		target?.focus();

		if (caret !== null && target?.tagName === 'TEXTAREA') { (target as HTMLTextAreaElement).setSelectionRange(caret, caret); }
	}

	private updateButtons(): void {
		const desktop = this.desktop.data;
		const draft = this.draft;
		const changed =
			desktop !== undefined && draft !== undefined && this.changed(desktop, draft);
		const starting = desktop?.availability === 'ready' && draft?.availability === 'maintenance';

		if (starting) {
			this.banner.show({
				tone: 'warning',
				icon: proctorIconFactory('status.warning', 18),
				text: this.format.text('desktopMaintenanceBanner')
			});
		} else { this.banner.hide(); }

		this.discard.element.hidden = !changed && !this.saving;
		this.save.element.hidden = !changed && !this.saving;
		this.discard.setState({
			label: this.format.text('policyDiscard'),
			disabled: this.saving
		});
		this.save.element.dataset.variant = starting ? 'danger' : 'brand';
		this.save.setState({
			label: this.format.text(starting ? 'desktopStartMaintenance' : 'settingsSave'),
			icon: proctorIconFactory(starting ? 'action.maintenance' : 'action.confirm'),
			disabled: draft !== undefined && this.messageError(draft) !== undefined,
			busy: this.saving
		});
	}

	private messageError(draft: Draft): string | undefined {
		return draft.message.trim().length > MESSAGE_MAXIMUM
			? this.pageFormat.text('textTooLong', {
				name: this.format.text('desktopMessage'),
				maximum: this.pageFormat.count(MESSAGE_MAXIMUM)
			})
			: undefined;
	}

	private intent(
		desktop: Desktop,
		draft: Draft
	): AdministrationIntentOf<'replaceDesktopCompatibility'> {
		return {
			kind: 'replaceDesktopCompatibility',
			expectedRevision: desktop.revision,
			availability: draft.availability,
			minimumRelease: draft.minimumRelease.trim(),
			message: draft.message.trim(),
			...(draft.availability === 'maintenance' && draft.retryAt !== undefined
				? { retryAt: draft.retryAt }
				: {}),
			revokedBuilds: desktop.revokedBuilds.map(({ buildId, reason }) => ({ buildId, reason }))
		};
	}

	private requestSave(): void {
		const desktop = this.desktop.data;
		const draft = this.draft;
		if (desktop === undefined || draft === undefined || this.saving) { return; }

		if (desktop.availability === 'ready' && draft.availability === 'maintenance') {
			this.dialog.value = this.instantiationService.createInstance(
				AdminConfirmation,
				{
					title: this.format.text('desktopMaintenanceTitle'),
					message: this.format.text('desktopMaintenanceBody'),
					confirmLabel: this.format.text('desktopStartMaintenance'),
					confirmIcon: 'action.maintenance',
					destructive: true,
					run: () =>
						this.changes.send(this.intent(desktop, draft), [
							this.format.text('desktopTitle')
						]),
					onDidComplete: (result) => {
						if (result.kind === 'error') {
							this.pane.toast(this.format.failure(result.reason), {
								retry: () => this.requestSave()
							});
						}
						else { this.saved(); }
					}
				},
				() => this.save.element.focus()
			);

			return;
		}

		void this.saveDraft(desktop, draft);
	}

	private async saveDraft(desktop: Desktop, draft: Draft): Promise<void> {
		this.saving = true;
		this.render();
		const result = await this.changes.send(this.intent(desktop, draft), [
			this.format.text('desktopTitle')
		]);
		if (this._store.isDisposed) { return; }
		this.saving = false;

		if (result === 'busy' || result.kind === 'error') {
			const text = this.changes.describe(result);
			if (text !== '') { this.pane.toast(text, { retry: () => this.requestSave() }); }
			this.render();

			return;
		}

		this.saved();
	}

	private saved(): void {
		this.draft = undefined;
		this.pane.toast(this.format.text('policyDesktopSaved'));
		void this.desktop.refresh();
	}

	private changeBuilds(
		revokedBuilds: AdministrationIntentOf<'replaceDesktopCompatibility'>['revokedBuilds']
	): AdministrationIntentOf<'replaceDesktopCompatibility'> | undefined {
		const desktop = this.desktop.data;
		if (desktop === undefined) { return undefined; }

		// Blocking or unblocking keeps every other setting as the server has it.
		return { ...this.intent(desktop, this.fresh(desktop)), revokedBuilds };
	}

	private block(): void {
		const desktop = this.desktop.data;
		if (desktop === undefined) { return; }
		const blocked = new Set(desktop.revokedBuilds.map((build) => build.buildId));
		const listed = this.releaseList.data?.items ?? [];
		// The builds a search found, so the chosen one reads by its release and platform.
		const known = new Map(listed.map((build) => [build.buildId, build]));
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('desktopBlockTitle'),
			description: this.format.text('desktopBlockDescription'),
			confirmLabel: this.format.text('desktopBlockConfirm'),
			confirmIcon: 'status.prohibited',
			size: 'compact',
			ready: (values) => values.build !== undefined,
			fields: [
				{
					kind: 'list',
					id: 'build',
					label: this.format.text('desktopBlockWhich'),
					required: true,
					picker: {
						placeholder: this.format.text('desktopBuildFind'),
						emptyText: this.format.text('listChoose'),
						icon: 'device.desktop',
						finding: this.format.text('desktopReleaseLoading'),
						foot: this.format.text('desktopBuildFoot'),
						textFor: (id) => {
							const build = known.get(id);

							return build === undefined
								? id
								: this.format.text('desktopBuildChosen', { build: this.buildLine(build), id });
						},
						entries: (text, value) => {
							const entries = (builds: readonly Release[]): readonly PageFindEntry[] => {
								for (const build of builds) { known.set(build.buildId, build); }

								return builds.length === 0
									? [{ kind: 'note', text: this.format.text('desktopBuildNoMatch', { text }) }]
									: builds.map((build) => this.buildEntry(build, value, blocked.has(build.buildId) || build.blocked));
							};

							return text === ''
								? listed.map((build) => this.buildEntry(build, value, blocked.has(build.buildId) || build.blocked))
								: this.findReleases(text).then((found) =>
									found === undefined
										? [{ kind: 'note', text: this.format.failure('unavailable') }]
										: entries(found)
								);
						}
					},
					bind: (picker, below) => {
						if (listed.length > 0) { return undefined; }
						picker.setUnavailable(this.format.text('desktopBuildsNone'));
						below.textContent = this.format.text('desktopBuildsNoneHint');

						return undefined;
					}
				},
				{
					kind: 'longText',
					id: 'reason',
					label: this.format.text('desktopBlockReason'),
					hint: this.format.text('desktopBlockReasonHint'),
					value: '',
					rows: 2,
					maximum: reasonMaxLength,
					required: true
				}
			],
			submit: (values) =>
				this.changeBuilds([
					...desktop.revokedBuilds.map(({ buildId, reason }) => ({ buildId, reason })),
					{
						buildId: String(values.build ?? '').trim(),
						reason: String(values.reason ?? '').trim()
					}
				])!,
			summary: () => [this.format.text('desktopBlockTitle')],
			onDidComplete: (result) => {
				this.pane.toast(
					result.kind === 'error'
						? this.format.failure(result.reason)
						: this.format.text('desktopBlockedToast')
				);
				void this.desktop.refresh();
			}
		});
	}

	private unblock(build: Build): void {
		const desktop = this.desktop.data;
		if (desktop === undefined) { return; }
		const name = this.buildName(build);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('desktopUnblockTitle', { build: name }),
				message: this.format.text('desktopUnblockBody'),
				confirmLabel: this.format.text('desktopUnblockConfirm'),
				confirmIcon: 'action.unlock',
				destructive: true,
				run: () =>
					this.changes.send(
						this.changeBuilds(
							desktop.revokedBuilds
								.filter((other) => other.buildId !== build.buildId)
								.map(({ buildId, reason }) => ({ buildId, reason }))
						)!,
						[name]
					),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('desktopUnblocked')
					);
					void this.desktop.refresh();
				}
			},
			() => this.blocked.element.focus()
		);
	}

	private async copy(build: Build): Promise<void> {
		await this.clipboard.writeText(build.buildId);
		if (!this._store.isDisposed) { this.pane.toast(this.format.text('desktopCopied')); }
	}
}
