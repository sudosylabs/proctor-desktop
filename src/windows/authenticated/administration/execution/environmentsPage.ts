/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import type { environmentNetworks } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { IAdministrationFormatService } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';
import { AdminList, type AdminListItem } from '../widgets/adminList.js';
import { SHORT_NAME } from './assistantsPage.js';
import type { PageFormField } from '../../pages/pageFormDialog.js';
import { loadPickerList } from '../../pages/pageListPicker.js';
import { readOnce } from '../widgets/adminReads.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { cpuText, GB, MB, sizeText } from './resourceText.js';

type Environment = AdminListItem<'environmentProfiles'>;
type Network = (typeof environmentNetworks)[number];

const cpus = [500, 1000, 2000, 4000, 8000];
const memories = [512 * MB, GB, 2 * GB, 4 * GB, 8 * GB, 16 * GB];
const disks = [GB, 2 * GB, 5 * GB, 10 * GB, 20 * GB, 50 * GB];
const idles = [5, 15, 30, 60, 240].map((minutes) => minutes * 60);

/**
 * Where candidates' code runs: each environment's image, resources, network and terminals. An
 * environment is fixed once saved; a new one is added and the old one retired.
 */
export class EnvironmentsPage extends Disposable implements PageView {
	private readonly list: AdminList<'environmentProfiles'>;
	private readonly create: ButtonControl;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly retiredToggle: ButtonControl;
	private showRetired = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.create = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('environmentsNew'),
				icon: proctorIconFactory('action.add')
			})
		);
		this.create.element.hidden = true;
		this.retiredToggle = this._register(
			new ButtonControl(headerActions, {
				variant: 'secondary',
				label: format.text('assistantShowRetired'),
				icon: proctorIconFactory('filter.show')
			})
		);
		this.retiredToggle.element.hidden = true;
		this._register(this.retiredToggle.onDidRequest(() => this.toggleRetired()));
		headerActions.prepend(this.retiredToggle.element);
		this._register(this.create.onDidRequest(() => this.newEnvironment()));
		this.list = this._register(
			instantiationService.createInstance(
				AdminList<'environmentProfiles'>,
				body,
				'environmentProfiles',
				{ includeRetired: false },
				{
					label: format.text('environmentsTable'),
					description: format.text('environmentsNote'),
					bareWhenEmpty: true,
					fixedPageSize: true,
					columns: [
						{
							label: format.text('environmentColumn'),
							min: 220,
							cell: (environment) => ({
								kind: 'text',
								primary: environment.name,
								secondary: environment.image,
								code: true,
								secondaryMono: true,
								strong: true
							})
						},
						{
							label: format.text('environmentResources'),
							width: '250px',
							priority: 2,
							cell: (environment) => ({
								kind: 'text',
								primary: this.resources(environment)
							})
						},
						{
							label: format.text('environmentNetwork'),
							width: '110px',
							priority: 3,
							cell: (environment) => ({
								kind: 'text',
								primary: this.network(environment.network)
							})
						},
						{
							label: format.text('environmentTerminals'),
							width: '90px',
							align: 'end',
							priority: 4,
							cell: (environment) => ({
								kind: 'text',
								primary: format.count(environment.maxTerminals),
								mono: true
							})
						},
						{
							label: format.text('assistantStatus'),
							width: '110px',
							cell: (environment) => ({
								kind: 'status',
								text:
									environment.retiredAt === undefined
										? format.text('assistantActive')
										: format.text('assistantRetiredOn', {
											date: format.shortDate(environment.retiredAt)
										}),
								tone: 'neutral'
							})
						}
					],
					rowId: (environment) => environment.id,
					rowName: (environment) => environment.name,
					actions: (environment) =>
						environment.retiredAt !== undefined
							? []
							: [
								{
									label: format.text('assistantRetire'),
									icon: 'admin.retention',
									destructive: true,
									run: () => this.retire(environment)
								}
							],
					empty: {
						title: format.text('environmentsEmpty'),
						text: format.text('environmentsEmptyText'),
						action: {
							label: format.text('environmentsNew'),
							icon: 'action.add',
							run: () => this.newEnvironment()
						}
					}
				}
			)
		);
		this._register(
			this.list.onDidLoad((environments) => {
				// The header offers its actions once there is a list to act on.
				const empty = environments.length === 0 && !this.showRetired;
				this.create.element.hidden = empty;
				this.retiredToggle.element.hidden = empty;
			})
		);
	}

	/**
	 * Image, from what the execution hosts have, each counted over the hosts that take new
	 * environments; one no usable host has is listed but can't be chosen.
	 */
	private imageField(): PageFormField {
		const f = this.format;
		let images: readonly { readonly name: string; readonly hosts: number }[] = [];
		let usable = 0;

		const where = (hosts: number): string =>
			hosts === 0
				? f.text('environmentImageNoHost')
				: hosts === usable
					? f.text('environmentImageEveryHost')
					: f.text('environmentImageSomeHosts', { count: hosts, total: usable });

		return {
			kind: 'list',
			id: 'image',
			label: f.text('environmentImage'),
			required: true,
			picker: {
				placeholder: f.text('environmentImageFind'),
				emptyText: f.text('listChoose'),
				icon: 'object.disk',
				textFor: (name) => name,
				entries: (text, value) => {
					const wanted = text.toLocaleLowerCase();
					const found = images.filter((image) => wanted === '' || image.name.toLocaleLowerCase().includes(wanted));

					if (found.length === 0) { return [{ kind: 'note', text: f.text('environmentImageNoMatch', { text }) }]; }

					return found.map((image) => ({
						kind: 'choice',
						id: image.name,
						label: image.name,
						hint: where(image.hosts),
						checked: image.name === value,
						...(image.hosts === 0 ? { disabled: true } : {})
					}));
				}
			},
			bind: (picker, below) => {
				const store = new DisposableStore();
				store.add(
					picker.onDidChange((name) => {
						const hosts = images.find((image) => image.name === name)?.hosts ?? 0;
						below.textContent =
							hosts === usable
								? f.text('environmentImageOnEvery')
								: f.text('environmentImageOnSome', { count: hosts, total: usable });
					})
				);
				store.add(
					loadPickerList(
						picker,
						below,
						{ loading: f.text('environmentImageLoading'), emptyText: f.text('listChoose'), retry: f.text('retry') },
						async () => {
							const read = await readOnce(this.serverData, { kind: 'executionHosts' });
							if (read.kind === 'failure') { return f.text('environmentImageFailed'); }
							const counts = new Map<string, number>();
							const open = read.value.items.filter((host) => host.reachable && host.usable);
							usable = open.length;

							for (const host of read.value.items) {
								for (const image of host.images) {
									counts.set(image, (counts.get(image) ?? 0) + (host.reachable && host.usable ? 1 : 0));
								}
							}

							// The ones that can run first, then by name.
							images = [...counts]
								.map(([name, hosts]) => ({ name, hosts }))
								.sort((a, b) => Number(b.hosts > 0) - Number(a.hosts > 0) || a.name.localeCompare(b.name));

							return undefined;
						},
						() => {
							if (images.length > 0) { return; }
							picker.setUnavailable(f.text('environmentImagesNone'));
							below.textContent = f.text('environmentImagesNoneHint');
						}
					)
				);

				return store;
			}
		};
	}

	private toggleRetired(): void {
		this.showRetired = !this.showRetired;
		this.retiredToggle.setState({
			label: this.format.text(this.showRetired ? 'assistantHideRetired' : 'assistantShowRetired'),
			icon: proctorIconFactory('filter.show')
		});
		this.list.setQuery({ includeRetired: this.showRetired });
	}

	setVisible(visible: boolean): void {
		this.list.setActive(visible);
	}

	private network(network: Network): string {
		return this.format.text(network === 'none' ? 'networkNone' : 'networkAllowlist');
	}

	private cpu(millis: number): string {
		return cpuText(this.format, millis);
	}

	private size(bytes: number): string {
		return sizeText(this.format, bytes);
	}

	private resources(environment: Environment): string {
		return this.format.text('environmentResourcesValue', {
			cpu: this.cpu(environment.cpuMillis),
			memory: this.size(environment.memoryBytes),
			disk: this.size(environment.diskBytes)
		});
	}

	private idle(seconds: number): string {
		const minutes = seconds / 60;
		if (minutes < 60) { return this.format.text('minutes', { count: this.format.count(minutes) }); }

		return this.format.counted('hours', minutes / 60);
	}

	private newEnvironment(): void {
		const f = this.format;
		let saved = '';
		const select = (
			id: string,
			label: string,
			values: readonly number[],
			value: number,
			show: (value: number) => string,
			icon: 'object.cpu' | 'object.disk' | 'status.time'
		) => ({
			kind: 'select' as const,
			id,
			label,
			icon,
			value: String(value),
			choices: values.map((choice) => ({ value: String(choice), label: show(choice) })),
			half: true
		});
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: f.text('environmentNewTitle'),
			description: f.text('environmentNewDescription'),
			confirmLabel: f.text('environmentSave'),
			confirmIcon: 'action.confirm',
			footnote: () => f.text('assistantFootnote'),
			ready: (values) => values.image !== undefined,
			fields: [
				{
					kind: 'text',
					id: 'name',
					label: f.text('environmentName'),
					hint: f.text('environmentNameHint'),
					required: true,
					mono: true
				},
				this.imageField(),
				select(
					'cpu',
					f.text('environmentCpu'),
					cpus,
					1000,
					(v) => this.cpu(v),
					'object.cpu'
				),
				select(
					'memory',
					f.text('environmentMemory'),
					memories,
					2 * GB,
					(v) => this.size(v),
					'object.disk'
				),
				select(
					'disk',
					f.text('environmentDisk'),
					disks,
					5 * GB,
					(v) => this.size(v),
					'object.disk'
				),
				{
					kind: 'select',
					id: 'terminals',
					label: f.text('environmentTerminalsField'),
					icon: 'device.cli',
					value: '3',
					choices: [1, 2, 3, 4, 5, 6, 7, 8].map((count) => ({
						value: String(count),
						label: f.count(count)
					})),
					half: true
				},
				{
					kind: 'segmented',
					id: 'network',
					label: f.text('environmentNetwork'),
					value: 'none',
					choices: [
						{ value: 'none', label: f.text('networkNone') },
						{ value: 'allowlist', label: f.text('networkAllowlist') }
					]
				},
				{
					kind: 'note',
					id: 'networkNote',
					icon: 'status.info',
					text: f.text('environmentNetworkHint')
				},
				{
					...select(
						'idle',
						f.text('environmentIdle'),
						idles,
						15 * 60,
						(v) => this.idle(v),
						'status.time'
					),
					half: false,
					hint: f.text('environmentIdleHint')
				}
			],
			submit: (values) => {
				const name = String(values.name ?? '');

				if (!SHORT_NAME.test(name)) { return { field: 'name', error: f.text('environmentNameInvalid') }; }

				const image = String(values.image ?? '');

				saved = name;

				return {
					kind: 'createEnvironmentProfile',
					name,
					image,
					cpuMillis: Number(values.cpu),
					memoryBytes: Number(values.memory),
					diskBytes: Number(values.disk),
					idleWindowSeconds: Number(values.idle),
					maxTerminals: Number(values.terminals),
					network: values.network as Network
				};
			},
			summary: (values) => [String(values.name ?? '')],
			onDidComplete: (result) => {
				if (result.kind !== 'error') {
					this.pane.toast(f.text('environmentCreatedToast', { name: saved }));
					void this.list.refresh();
				} else { this.pane.toast(f.failure(result.reason)); }
			}
		});
	}

	private retire(environment: Environment): void {
		const f = this.format;
		const name = environment.name;
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: f.text('environmentRetireTitle', { name }),
				message: f.text('environmentRetireBody'),
				confirmLabel: f.text('environmentRetireConfirm'),
				confirmIcon: 'admin.retention',
				destructive: true,
				details: [
					{ label: f.text('environmentImage'), value: environment.image, mono: true },
					{ label: f.text('assistantSaved'), value: f.date(environment.createdAt) }
				],
				run: () =>
					this.changes.send({ kind: 'retireEnvironmentProfile', id: environment.id }, [
						name
					]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? f.failure(result.reason)
							: f.text('environmentRetiredToast', { name })
					);
					void this.list.refresh();
				}
			},
			() => this.list.focusRow(environment.id)
		);
	}
}
