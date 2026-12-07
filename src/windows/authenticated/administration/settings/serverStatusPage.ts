/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Disposable, DisposableStore, MutableDisposable, type IDisposable } from '../../../../vs/base/common/lifecycle.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import type {
	AdministrationValue,
	SettingsCategory,
	SetupCheck
} from '../../../../shared/administration/administrationProtocol.js';
import {
	hostState,
	nodeSettings,
	serversWithDifferentKey,
	setupFinished,
	type ExecutionHost,
	type NodeSettings,
	type SettingsNode,
	type SettingsStatus
} from '../../../../shared/administration/serverStatus.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import type { StatusBadgeTone } from '../../../workbench/controls/statusBadge.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import { PageDialog } from '../../pages/pageDialog.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext, type PageRecordPart } from '../../pages/pagePaneContext.js';
import { PageSection, type PageRowModel } from '../../pages/pageSection.js';
import { PageStats } from '../../pages/pageStats.js';
import { PageTable, type PageTableCell } from '../../pages/pageTable.js';
import type { ServerRead } from '../../pages/serverRead.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { cpuText, sizeText } from '../execution/resourceText.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { administrationRead, readOnce } from '../widgets/adminReads.js';

type Pending = SettingsStatus['pending'][number];
type Resources = ExecutionHost['free'];

/** Each setup check: its name, why it matters, and the settings category that sets it. */
const setupChecks: Readonly<
	Record<SetupCheck, { title: AdministrationText; text?: AdministrationText; category: SettingsCategory }>
> = Object.freeze({
	public_url: { title: 'serverStatusCheckPublicUrl', category: 'Server' },
	mail: { title: 'serverStatusCheckMail', text: 'serverStatusCheckMailText', category: 'Mail' },
	sign_in: {
		title: 'serverStatusCheckSignIn',
		text: 'serverStatusCheckSignInText',
		category: 'Authentication'
	},
	shared_file_storage: {
		title: 'serverStatusCheckStorage',
		text: 'serverStatusCheckStorageText',
		category: 'VFS'
	},
	setup_secret: {
		title: 'serverStatusCheckSecret',
		text: 'serverStatusCheckSecretText',
		category: 'Authentication'
	}
});

/** A server's settings as a status word, once the server is online. */
const settingsWords: Readonly<
	Record<NodeSettings['kind'], { text: AdministrationText; tone: StatusBadgeTone }>
> = Object.freeze({
	differentKey: { text: 'serverStatusDifferentKey', tone: 'failure' },
	failed: { text: 'serverStatusCouldntApplyWord', tone: 'failure' },
	restart: { text: 'serverStatusRestartToApply', tone: 'attention' },
	upToDate: { text: 'serverStatusOnline', tone: 'neutral' }
});

const hostWords: Readonly<
	Record<ReturnType<typeof hostState>, { text: AdministrationText; tone: StatusBadgeTone }>
> = Object.freeze({
	ready: { text: 'serverStatusReady', tone: 'neutral' },
	notAccepting: { text: 'serverStatusNotAccepting', tone: 'attention' },
	unreachable: { text: 'serverStatusUnreachable', tone: 'failure' }
});

/**
 * How the Proctor server is running, for System Administrators: what is running now, each server
 * with the settings it applied and its key, changes waiting for exams to end, the hosts that run
 * code environments, and what setup still needs. Until setup is finished, setup comes first.
 */
export class ServerStatusPage extends Disposable implements PageView {
	private readonly status: ServerRead<'administration', SettingsStatus>;
	private readonly schema: ServerRead<'administration', AdministrationValue<'settingsSchema'>>;
	private readonly version: ServerRead<'administration', AdministrationValue<'systemVersion'>>;
	private readonly activity: ServerRead<'administration', AdministrationValue<'systemActivity'>>;
	private readonly hosts: ServerRead<'administration', AdministrationValue<'executionHosts'>>;
	private readonly changes: AdminChanges;
	private readonly body: HTMLElement;
	private readonly banner: BannerControl;
	private readonly bannerStore = this._register(new DisposableStore());
	private readonly state: PageSection;
	private readonly now: PageSection;
	private readonly stats: PageStats;
	private readonly servers: PageSection;
	private readonly serverTable: PageTable<SettingsNode>;
	private readonly waiting: PageSection;
	private readonly waitingTable: PageTable<Pending>;
	private readonly hostSection: PageSection;
	private readonly hostTable: PageTable<ExecutionHost>;
	private readonly setup: PageSection;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	/** Who saved each waiting change, by user id. */
	private readonly names = new Map<string, string>();
	private differentKey: ReadonlySet<string> = new Set();

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAuthenticatedNavigationService
		private readonly navigation: IAuthenticatedNavigationService
	) {
		super();
		this.body = body;
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		const settings = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('serverStatusSettings'),
				icon: proctorIconFactory('admin.settings')
			})
		);
		this._register(
			settings.onDidRequest(() => navigation.selectAdministrationPage('serverSettings'))
		);

		this.banner = this._register(new BannerControl(body));
		const section = (title: string, description?: string): PageSection =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					title,
					...(description === undefined ? {} : { description }),
					plain: true
				})
			);
		this.state = this._register(
			instantiationService.createInstance(PageSection, body, {
				title: '',
				plain: true,
				skeleton: { kind: 'rows', count: 4 },
				failure: () => ({
					title: format.text('serverStatusLoadFailed'),
					text: format.text('serverStatusLoadFailedText')
				})
			})
		);
		this.now = section(format.text('serverStatusNow'));
		this.stats = this._register(new PageStats(this.now.content));
		this.servers = section(format.text('serverStatusServers'), format.text('serverStatusServersNote'));
		this.serverTable = this._register(new PageTable<SettingsNode>(this.servers.content, this.serverColumns()));
		this.waiting = section(format.text('serverStatusWaiting'), format.text('serverStatusWaitingNote'));
		this.waitingTable = this._register(new PageTable<Pending>(this.waiting.content, this.waitingColumns()));
		this.hostSection = section(format.text('serverStatusHosts'), format.text('serverStatusHostsNote'));
		this.hostTable = this._register(new PageTable<ExecutionHost>(this.hostSection.content, this.hostColumns()));
		this.setup = section(format.text('serverStatusSetup'));

		this.status = this._register(administrationRead(instantiationService, { kind: 'settingsStatus' }));
		this.schema = this._register(administrationRead(instantiationService, { kind: 'settingsSchema' }));
		this.version = this._register(administrationRead(instantiationService, { kind: 'systemVersion' }));
		this.activity = this._register(administrationRead(instantiationService, { kind: 'systemActivity' }));
		this.hosts = this._register(administrationRead(instantiationService, { kind: 'executionHosts' }));

		for (const read of [this.status, this.schema, this.version, this.activity, this.hosts]) {
			this._register(read.onDidChange(() => this.render()));
		}

		this.render();
	}

	setVisible(visible: boolean): void {
		for (const read of [this.status, this.schema, this.version, this.activity, this.hosts]) {
			read.setActive(visible);
		}
	}

	// #region Words

	/** The category's name as the server's settings schema gives it. */
	private category(category: SettingsCategory): string {
		return (
			this.schema.data?.categories.find((candidate) => candidate.category === category)?.label ??
			category
		);
	}

	/** A moment on its own day as its time alone, else with its day: "08:14", "yesterday, 17:02". */
	private clock(time: number): string {
		const day = (moment: number) => new Date(moment).toDateString();

		return day(time) === day(this.format.now()) ? this.format.time(time) : this.format.relative(time);
	}

	/** A key identifier shortened to its ends, as "7c1e…40a2". */
	private shortKey(id: string): string {
		return id.length > 10 ? `${id.slice(0, 4)}…${id.slice(-4)}` : id;
	}

	private settingsText(node: SettingsNode, settings: NodeSettings): string {
		const format = this.format;

		switch (settings.kind) {
			case 'differentKey':
				return format.text('serverStatusCantRead');

			case 'failed': {
				const { failure } = settings;

				return failure.savedRevision === undefined || failure.appliedRevision === undefined
					? format.text('serverStatusCouldntApplyCategory', { category: this.category(failure.category) })
					: format.text('serverStatusCouldntApply', {
						category: this.category(failure.category),
						saved: format.count(failure.savedRevision),
						applied: format.count(failure.appliedRevision)
					});
			}

			case 'restart':
				return format.text('serverStatusNeedsRestart', {
					categories: format.list(settings.categories.map((category) => this.category(category)))
				});
			case 'upToDate':
				return node.state === 'online'
					? format.text('serverStatusUpToDate')
					: format.text(node.state === 'stopped' ? 'serverStatusUpToDateStopped' : 'serverStatusUpToDateLastSeen');
		}
	}

	private since(node: SettingsNode): string {
		const format = this.format;

		switch (node.state) {
			case 'online':
				return format.text('serverStatusStarted', { when: format.relative(node.startedAt) });
			case 'stopped':
				return format.text('serverStatusStoppedAt', { when: format.relative(node.lastSeenAt) });
			case 'offline':
				return format.text('serverStatusLastSeen', { when: format.relative(node.lastSeenAt) });
		}
	}

	private word(node: SettingsNode, settings: NodeSettings): { text: string; tone: StatusBadgeTone } {
		if (node.state !== 'online') {
			return node.state === 'offline'
				? { text: this.format.text('serverStatusOffline'), tone: 'attention' }
				: { text: this.format.text('serverStatusStopped'), tone: 'neutral' };
		}

		const word = settingsWords[settings.kind];

		return { text: this.format.text(word.text), tone: word.tone };
	}

	/** CPU, memory and disk; a limit of zero reads as no limit. */
	private resources(resources: Resources, limits: boolean): string {
		const format = this.format;
		const none = (value: number, text: AdministrationText, words: string) =>
			limits && value === 0 ? format.text(text) : words;

		return format.text('serverStatusResources', {
			cpu: none(resources.cpuMillis, 'serverStatusNoCpuLimit', cpuText(format, resources.cpuMillis)),
			memory: none(resources.memoryBytes, 'serverStatusNoMemoryLimit', sizeText(format, resources.memoryBytes)),
			disk: none(resources.diskBytes, 'serverStatusNoDiskLimit', sizeText(format, resources.diskBytes))
		});
	}

	// #endregion

	// #region Tables

	private labels() {
		const format = this.format;

		return {
			previous: format.text('pagerPrevious'),
			next: format.text('pagerNext'),
			showing: (first: number, last: number, total: number) =>
				format.text('listShowing', { range: format.pagerLabels('').range(first, last, total, false) })
		};
	}

	private serverColumns() {
		const format = this.format;
		const settingsOf = (node: SettingsNode) => nodeSettings(node, this.differentKey);

		return {
			label: format.text('serverStatusServers'),
			rowId: (node: SettingsNode) => node.hostname,
			pageSize: 50,
			labels: this.labels(),
			actions: {
				menu: this.pane.menu,
				label: (node: SettingsNode) => format.text('serverStatusActions', { name: node.hostname }),
				actions: (node: SettingsNode) =>
					node.state === 'online'
						? []
						: [
							{
								label: format.text('serverStatusOpenAudits'),
								icon: 'admin.audits' as const,
								run: () => this.navigation.selectAdministrationPage('audits')
							},
							{
								label: format.text('serverStatusRemove'),
								icon: 'action.remove' as const,
								destructive: true,
								run: () => this.remove(node)
							}
						]
			},
			columns: [
				{
					label: format.text('serverStatusServer'),
					cell: (node: SettingsNode): PageTableCell => ({
						kind: 'text',
						primary: node.hostname,
						secondary: node.address,
						secondaryMono: true,
						strong: true
					})
				},
				{
					label: format.text('serverStatusSettingsColumn'),
					width: '270px',
					cell: (node: SettingsNode): PageTableCell => {
						const settings = settingsOf(node);
						const problem = settings.kind === 'differentKey' || settings.kind === 'failed';

						return {
							kind: 'text',
							primary: this.settingsText(node, settings),
							wrap: true,
							...(problem ? { tone: 'failure' as const } : {}),
							...(settings.kind === 'restart' ? { tone: 'attention' as const } : {}),
							...(settings.kind === 'upToDate' ? { quiet: true } : {})
						};
					}
				},
				{
					label: format.text('serverStatusKey'),
					width: '120px',
					cell: (node: SettingsNode): PageTableCell => ({
						kind: 'text',
						primary: this.shortKey(node.settingsKeyId),
						code: true,
						...(this.differentKey.has(node.hostname) ? { tone: 'failure' as const } : { quiet: true })
					})
				},
				{
					label: format.text('serverStatusSince'),
					width: '170px',
					cell: (node: SettingsNode): PageTableCell => ({ kind: 'text', primary: this.since(node), quiet: true })
				},
				{
					label: format.text('serverStatusState'),
					width: '130px',
					cell: (node: SettingsNode): PageTableCell => ({ kind: 'word', ...this.word(node, settingsOf(node)) })
				}
			]
		};
	}

	private waitingColumns() {
		const format = this.format;

		return {
			label: format.text('serverStatusWaiting'),
			rowId: (pending: Pending) => pending.id,
			pageSize: 50,
			labels: this.labels(),
			columns: [
				{
					label: format.text('serverStatusChange'),
					cell: (pending: Pending): PageTableCell => ({
						kind: 'text',
						primary: this.category(pending.category),
						strong: true
					})
				},
				{
					label: format.text('serverStatusSavedBy'),
					width: '220px',
					cell: (pending: Pending): PageTableCell => ({
						kind: 'text',
						primary: this.names.get(pending.authorId) ?? '',
						secondary: format.momentStandalone(pending.createdAt)
					})
				},
				{
					label: '',
					width: '96px',
					align: 'end' as const,
					cell: (pending: Pending): PageTableCell => ({
						kind: 'button',
						label: format.text('serverStatusCancel'),
						run: () => this.cancel(pending)
					})
				}
			]
		};
	}

	private hostColumns() {
		const format = this.format;
		const dash = '—';

		return {
			label: format.text('serverStatusHosts'),
			rowId: (host: ExecutionHost) => host.name,
			pageSize: 50,
			labels: this.labels(),
			columns: [
				{
					label: format.text('serverStatusHost'),
					width: '180px',
					cell: (host: ExecutionHost): PageTableCell => ({
						kind: 'text',
						primary: host.name,
						strong: true,
						code: true
					})
				},
				{
					label: format.text('serverStatusImages'),
					cell: (host: ExecutionHost): PageTableCell =>
						host.reachable
							? {
								kind: 'text',
								primary: host.images.join('  '),
								...(host.networks.length === 0
									? {}
									: { secondary: format.text('serverStatusNetworks', { networks: format.listPlain(host.networks) }) }),
								code: true,
								quiet: true,
								wrap: true
							}
							: { kind: 'text', primary: dash, quiet: true }
				},
				{
					label: format.text('serverStatusFree'),
					width: '200px',
					cell: (host: ExecutionHost): PageTableCell =>
						host.reachable
							? { kind: 'text', primary: this.resources(host.free, false) }
							: { kind: 'text', primary: dash, quiet: true }
				},
				{
					label: format.text('serverStatusPerMachine'),
					width: '200px',
					cell: (host: ExecutionHost): PageTableCell => ({
						kind: 'text',
						primary: host.reachable ? this.resources(host.grantMax, true) : dash,
						quiet: true
					})
				},
				{
					label: format.text('serverStatusState'),
					width: '110px',
					cell: (host: ExecutionHost): PageTableCell => {
						const word = hostWords[hostState(host)];

						return { kind: 'word', text: format.text(word.text), tone: word.tone };
					}
				}
			]
		};
	}

	// #endregion

	// #region Drawing

	private render(): void {
		const status = this.status.data;
		this.renderHeading();

		const content = [this.now, this.servers, this.waiting, this.hostSection, this.setup];

		if (status === undefined) {
			this.banner.hide();
			this.state.element.hidden = false;
			this.state.setState(
				this.status.state.kind === 'failed' ? this.status.state : { kind: 'loading' },
				false,
				() => void this.status.refresh()
			);

			for (const part of content) { part.element.hidden = true; }

			return;
		}

		this.state.element.hidden = true;
		this.differentKey = serversWithDifferentKey(status.nodes);
		void this.readNames(status.pending);

		const finished = setupFinished(status);
		this.renderActivity();
		this.serverTable.setItems(status.nodes);
		this.servers.setState({ kind: 'ready' }, false);
		this.servers.element.hidden = false;
		this.waiting.element.hidden = !finished || status.pending.length === 0;
		this.waiting.setState({ kind: 'ready' }, false);
		this.waitingTable.setItems(status.pending);
		this.renderHosts(finished);
		this.renderSetup(status);
		this.renderBanner(status);

		// Until setup is finished, what it needs comes first and the rest follows.
		const order = finished
			? [this.now, this.servers, this.waiting, this.hostSection, this.setup]
			: [this.setup, this.servers, this.now];

		for (const part of order) { this.body.append(part.element); }
	}

	private renderHeading(): void {
		const version = this.version.data;
		const record: PageRecordPart[] = [];

		if (version !== undefined) {
			record.push({ text: version.version, mono: true });
			if (version.commit !== '') { record.push({ text: version.commit.slice(0, 7), mono: true }); }
			const built = Date.parse(version.builtAt);
			if (!Number.isNaN(built)) { record.push(this.format.text('serverStatusBuilt', { date: this.format.date(built) })); }
		}

		this.pane.setHeading({ title: this.format.text('serverStatusTitle'), description: '', record });
	}

	private renderActivity(): void {
		const activity = this.activity.data;
		this.now.element.hidden = activity === undefined;
		if (activity === undefined) { return; }

		const format = this.format;
		this.now.setState({ kind: 'ready' }, false);
		this.stats.set([
			{ id: 'sittings', label: format.text('serverStatusOpenSittings'), value: format.count(activity.openSittings) },
			{ id: 'candidates', label: format.text('serverStatusCandidates'), value: format.count(activity.activeAttempts) },
			{
				id: 'environments',
				label: format.text('serverStatusEnvironments'),
				value: format.count(activity.liveEnvironments)
			}
		]);
	}

	private renderHosts(finished: boolean): void {
		const hosts = this.hosts.data;
		const state = this.hosts.state;
		// Someone who may not see the hosts isn't shown the section at all.
		const refused = state.kind === 'failed' && (state.reason === 'noAccess' || state.reason === 'denied');
		this.hostSection.element.hidden = !finished || refused;

		if (hosts === undefined) {
			this.hostSection.setState(state.kind === 'failed' ? state : { kind: 'loading' }, false, () => void this.hosts.refresh());
			this.hostTable.element.hidden = true;

			return;
		}

		this.hostTable.element.hidden = hosts.items.length === 0;
		this.hostTable.setItems(hosts.items);
		this.hostSection.setState({ kind: 'ready' }, hosts.items.length === 0
			? {
				title: this.format.text('serverStatusNoHosts'),
				text: this.format.text('serverStatusNoHostsText'),
				action: {
					label: this.format.text('serverStatusOpenExecution'),
					icon: 'action.continue',
					run: () => this.openSettings('Execution')
				}
			}
			: false);
	}

	private renderSetup(status: SettingsStatus): void {
		const format = this.format;
		const finished = setupFinished(status);
		const done = status.checklist.filter((check) => check.done).length;
		this.setup.setTitle(
			finished
				? format.text('serverStatusSetup')
				: format.text('serverStatusFinishSetup', {
					done: format.count(done),
					total: format.count(status.checklist.length)
				})
		);
		this.setup.setDescription(finished ? '' : format.text('serverStatusFinishSetupNote'));
		this.setup.element.hidden = status.checklist.length === 0;
		this.setup.setState({ kind: 'ready' }, false);
		this.setup.setRows(
			status.checklist.map((check): PageRowModel => {
				const words = setupChecks[check.key];
				const where = this.category(words.category);

				return {
					id: check.key,
					glyph: check.done ? 'status.success' : 'status.skipped',
					title: format.text(words.title),
					...(check.done
						? { detail: format.text('serverStatusDone', { where }) }
						: words.text === undefined
							? {}
							: { detail: format.text(words.text) }),
					...(check.done
						? {}
						: {
							button: {
								label: format.text('serverStatusOpenCategory', { category: where }),
								icon: 'action.continue',
								run: () => this.openSettings(words.category)
							}
						})
				};
			})
		);
	}

	/** One banner, for what most needs a System Administrator: a key, a change, a host, a server. */
	private renderBanner(status: SettingsStatus): void {
		const format = this.format;
		this.bannerStore.clear();

		const action = (label: string, icon: 'action.continue' | 'action.remove', run: () => void) => {
			const button = this.bannerStore.add(
				new ButtonControl(this.banner.actions, { variant: 'secondary', label, icon: proctorIconFactory(icon) })
			);
			this.bannerStore.add(button.onDidRequest(run));
			this.bannerStore.add({ dispose: () => button.element.remove() });
		};

		const show = (tone: 'failure' | 'warning', text: string) =>
			this.banner.show({ tone, icon: proctorIconFactory('status.attention', 18), text });

		const different = [...this.differentKey];

		if (different.length > 0) {
			show(
				'failure',
				different.length === 1
					? format.text('serverStatusKeyBanner', { server: different[0]! })
					: format.text('serverStatusKeysBanner', { servers: format.list(different) })
			);

			return;
		}

		const failing = status.nodes.find((node) => node.state === 'online' && node.failures.length > 0);

		if (failing !== undefined) {
			const failure = failing.failures[0]!;
			const category = this.category(failure.category);
			show(
				'failure',
				failure.savedRevision === undefined || failure.appliedRevision === undefined
					? format.text('serverStatusApplyBannerCategory', { server: failing.hostname, category })
					: format.text('serverStatusApplyBanner', {
						server: failing.hostname,
						category,
						saved: format.count(failure.savedRevision),
						applied: format.count(failure.appliedRevision)
					})
			);
			action(format.text('serverStatusOpenCategory', { category }), 'action.continue', () =>
				this.openSettings(failure.category)
			);

			return;
		}

		const hosts = setupFinished(status) ? (this.hosts.data?.items ?? []) : [];
		const down = hosts.find((host) => hostState(host) === 'unreachable');

		if (down !== undefined) {
			show('failure', format.text('serverStatusHostDownBanner', { host: down.name }));
			action(format.text('serverStatusOpenExecution'), 'action.continue', () => this.openSettings('Execution'));

			return;
		}

		const offline = status.nodes.find((node) => node.state === 'offline');

		if (offline !== undefined) {
			show(
				'warning',
				format.text('serverStatusOfflineBanner', { server: offline.hostname, time: this.clock(offline.lastSeenAt) })
			);
			action(format.text('serverStatusRemoveNamed', { server: offline.hostname }), 'action.remove', () =>
				this.remove(offline)
			);

			return;
		}

		const busy = hosts.find((host) => hostState(host) === 'notAccepting');

		if (busy !== undefined) {
			const other = hosts.find((host) => hostState(host) === 'ready');
			show(
				'warning',
				other === undefined
					? format.text('serverStatusHostsBusyBanner')
					: format.text('serverStatusHostBusyBanner', { host: busy.name, other: other.name })
			);

			return;
		}

		this.banner.hide();
	}

	// #endregion

	// #region Actions

	private openSettings(category: SettingsCategory): void {
		this.navigation.selectAdministrationPage('serverSettings', category);
	}

	private async readNames(pending: readonly Pending[]): Promise<void> {
		const ids = [...new Set(pending.map((item) => item.authorId))].filter((id) => !this.names.has(id));
		if (ids.length === 0) { return; }

		await Promise.all(
			ids.map(async (id) => {
				const user = await readOnce(this.serverData, { kind: 'user', id });
				if (user.kind === 'data') { this.names.set(id, user.value.displayName); }
			})
		);
		if (this._store.isDisposed) { return; }
		this.waitingTable.setItems(this.status.data?.pending ?? []);
	}

	private remove(node: SettingsNode): void {
		const format = this.format;
		const stopped = node.state === 'stopped';
		const time = this.clock(node.lastSeenAt);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: format.text('serverStatusRemoveTitle', { server: node.hostname }),
				message: format.text(stopped ? 'serverStatusRemoveStoppedBody' : 'serverStatusRemoveOfflineBody', { time }),
				details: [
					{ label: format.text('serverStatusAddress'), value: node.address, mono: true },
					{ label: format.text('serverStatusState'), value: format.text(stopped ? 'serverStatusStopped' : 'serverStatusOffline') },
					{
						label: format.text(stopped ? 'serverStatusStoppedLabel' : 'serverStatusLastSeenLabel'),
						value: format.momentStandalone(node.lastSeenAt)
					}
				],
				confirmLabel: format.text('serverStatusRemoveConfirm', { server: node.hostname }),
				confirmIcon: 'action.remove',
				destructive: true,
				run: () => this.changes.send({ kind: 'forgetSettingsNode', hostname: node.hostname }, [node.hostname]),
				onDidComplete: (result) => {
					void this.status.refresh();

					if (result.kind === 'error' && result.reason === 'nodeOnline') {
						this.showOnlineAgain(node);

						return;
					}

					if (result.kind === 'error') {
						this.pane.toast(format.failure(result.reason));

						return;
					}

					this.pane.notify({
						tone: 'neutral',
						icon: 'action.remove',
						title: format.text('serverStatusRemoved', { server: node.hostname }),
						body: format.text('serverStatusRemovedText')
					});
				}
			},
			() => this.servers.element.focus()
		);
	}

	/** The server reported while it was being removed, so it stays. */
	private showOnlineAgain(node: SettingsNode): void {
		const store = new DisposableStore();
		const dialog = store.add(
			new PageDialog(this.pane, {
				title: this.format.text('serverStatusOnlineAgain', { server: node.hostname }),
				description: this.format.text('serverStatusOnlineAgainText'),
				role: 'alertdialog',
				size: 'small'
			})
		);
		const close = store.add(
			new ButtonControl(dialog.actions, { variant: 'secondary', label: this.pane.closeLabel })
		);

		const dismiss = (): void => {
			if (this.dialog.value === store) { this.dialog.clear(); }
		};

		store.add(close.onDidRequest(dismiss));
		store.add(dialog.onDidRequestCancel(dismiss));
		this.dialog.value = store;
		dialog.show(close.element);
	}

	private cancel(pending: Pending): void {
		const format = this.format;
		const category = this.category(pending.category);
		const name = this.names.get(pending.authorId);
		const when = format.momentStandalone(pending.createdAt);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: format.text('serverStatusCancelTitle', { category }),
				message: format.text('serverStatusCancelBody', { category }),
				details: [{ label: format.text('serverStatusSavedBy'), value: name === undefined ? when : format.join(name, when) }],
				confirmLabel: format.text('serverStatusCancelChange'),
				confirmIcon: 'action.close',
				destructive: true,
				run: () => this.changes.send({ kind: 'cancelPendingSettings', id: pending.id }, [category]),
				onDidComplete: (result) => {
					void this.status.refresh();
					this.pane.toast(
						result.kind === 'error'
							? format.failure(result.reason)
							: format.text('serverStatusCanceled', { category })
					);
				}
			},
			() => this.waiting.element.focus()
		);
	}

	// #endregion
}
