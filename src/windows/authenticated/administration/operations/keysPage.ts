/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import {
	Disposable,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import type { AdministrationValue } from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext } from '../../pages/pagePaneContext.js';
import { PageSection } from '../../pages/pageSection.js';
import { PageTable, type PageTableColumn } from '../../pages/pageTable.js';
import { readSignIn } from '../../pages/serverRead.js';
import type { SignInRequirement } from '../../pages/signInCheck.js';
import { IAuthenticatedNavigationService } from '../../../../shared/authenticatedNavigation/authenticatedNavigation.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { strongSignInStep } from '../../../../shared/identity/signInStanding.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { AdminChanges, AdminConfirmation } from '../widgets/adminChanges.js';
import { readOnce } from '../widgets/adminReads.js';

type MailKeys = AdministrationValue<'mailKeys'>;
type MfaKeys = AdministrationValue<'mfaKeys'>;
type Rotation = 'startMailRekey' | 'startMfaRekey';

/** One key as its table shows it. */
interface KeyRow {
	readonly keyId: string;
	/** How many stored items it seals. */
	readonly seals: number;
	readonly primary: boolean;
	/** Two-step keys only: whether this server has it in its configuration. */
	readonly configured?: boolean;
}

/**
 * The keys that seal stored mail and two-step secrets. Rotating re-seals what an old key holds
 * with the primary key, so it can then be removed from each server's configuration. The keys are
 * shown only to a recent sign-in with two-step verification; without one the page says so.
 */
export class KeysPage extends Disposable implements PageView {
	private readonly banner: BannerControl;
	private readonly bannerAction: ButtonControl;
	private readonly locked: PageSection;
	private readonly mail: PageSection;
	private readonly mfa: PageSection;
	private readonly mailTable: PageTable<KeyRow>;
	private readonly mfaTable: PageTable<KeyRow>;
	private readonly changes: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private loaded = false;
	private rekeyJob: string | undefined;

	constructor(
		body: HTMLElement,
		_headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IAuthenticatedNavigationService navigation: IAuthenticatedNavigationService
	) {
		super();
		this.changes = this._register(instantiationService.createInstance(AdminChanges));
		this.banner = this._register(new BannerControl(body));
		this.bannerAction = this._register(
			new ButtonControl(this.banner.actions, {
				variant: 'secondary',
				size: 'small',
				label: format.text('keysOpenJob'),
				icon: proctorIconFactory('action.continue', 14)
			})
		);
		this._register(
			this.bannerAction.onDidRequest(() => {
				if (this.rekeyJob !== undefined) { navigation.selectAdministrationPage('job', this.rekeyJob); }
			})
		);
		this.locked = this._register(
			instantiationService.createInstance(PageSection, body, { title: '', plain: true })
		);
		this.locked.hidden = true;
		const section = (title: AdministrationText) =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					title: format.text(title),
					plain: true
				})
			);
		this.mail = section('keysMail');
		this.mfa = section('keysMfa');
		this.mfa.setDescription(format.text('keysMfaDescription'));
		this.mailTable = this._register(
			this.table(this.mail, 'keysMail', 'keysInUseMessages', false)
		);
		this.mfaTable = this._register(this.table(this.mfa, 'keysMfa', 'keysInUseSecrets', true));
	}

	setVisible(visible: boolean): void {
		if (visible && !this.loaded) {
			this.loaded = true;
			void this.load();
		}
	}

	private table(
		section: PageSection,
		label: AdministrationText,
		seals: AdministrationText,
		configured: boolean
	): PageTable<KeyRow> {
		const format = this.format;
		const columns: PageTableColumn<KeyRow>[] = [
			{
				label: format.text('keysKey'),
				cell: (key) => ({
					kind: 'text',
					primary: this.short(key.keyId),
					code: true,
					strong: key.primary
				})
			},
			{
				label: format.text('keysSeals'),
				width: '180px',
				align: 'end',
				cell: (key) => ({ kind: 'text', primary: format.counted(seals, key.seals), mono: true })
			}
		];

		if (configured) {
			columns.push({
				label: format.text('keysOnThisServer'),
				width: '130px',
				cell: (key) =>
					key.configured === false
						? { kind: 'text', primary: format.text('keysMissing'), tone: 'failure' }
						: { kind: 'text', primary: format.text('keysConfigured') }
			});
		}

		columns.push({
			label: '',
			width: '110px',
			cell: (key) =>
				key.primary
					? { kind: 'word', text: format.text('mailKeyPrimary'), tone: 'neutral' }
					: { kind: 'text', primary: '' }
		});

		return new PageTable<KeyRow>(section.content, {
			label: format.text(label),
			rowId: (key) => key.keyId,
			pageSize: 20,
			labels: {
				previous: format.text('pagerPrevious'),
				next: format.text('pagerNext'),
				showing: (first, last, total) =>
					format.text('listShowing', {
						range: format.pagerLabels('').range(first, last, total, false)
					})
			},
			columns
		});
	}

	/** A key as people compare them: its first and last four characters, as "8d41…c02f". */
	private short(keyId: string): string {
		return keyId.length <= 9 ? keyId : `${keyId.slice(0, 4)}…${keyId.slice(-4)}`;
	}

	private async load(): Promise<void> {
		for (const section of [this.mail, this.mfa]) { section.setState({ kind: 'loading' }, false); }
		const [mail, mfa] = await Promise.all([
			readOnce(this.serverData, { kind: 'mailKeys' }),
			readOnce(this.serverData, { kind: 'mfaKeys' })
		]);
		if (this._store.isDisposed) { return; }

		if (mail.kind === 'failure' && mfa.kind === 'failure') {
			if (mail.reason === 'strongRequired' || mail.reason === 'reauthenticationRequired') {
				await this.showLocked(mail.reason === 'strongRequired' ? 'twoStep' : 'recent');

				return;
			}

			this.mfa.hidden = true;
			this.mail.setState(
				{ kind: 'failed', reason: mail.reason },
				false,
				mail.reason === 'noAccess' ? undefined : () => void this.load()
			);

			return;
		}

		this.locked.hidden = true;
		this.mail.hidden = false;
		this.mfa.hidden = false;
		this.renderMail(mail.kind === 'data' ? mail.value : undefined);
		this.renderMfa(mfa.kind === 'data' ? mfa.value : undefined);
	}

	private renderMail(keys: MailKeys | undefined): void {
		this.mail.hidden = keys === undefined;
		if (keys === undefined) { return; }
		const rows = keys.keys.map((key) => ({
			keyId: key.keyId,
			seals: key.references,
			primary: key.keyId === keys.primaryKeyId
		}));
		const retiring = this.retiring(rows);
		this.mail.setDescription(
			retiring === undefined
				? this.format.text('keysMailDescription')
				: this.format.text('keysMailDescriptionRotate', {
					count: this.format.count(retiring.seals),
					key: this.short(retiring.keyId)
				})
		);
		this.mail.setState({ kind: 'ready' }, false);
		this.mailTable.setItems(rows);
		this.mail.setActions(
			retiring === undefined ? [] : [this.rotateAction('startMailRekey', retiring.keyId)]
		);
	}

	private renderMfa(keys: MfaKeys | undefined): void {
		this.mfa.hidden = keys === undefined;
		if (keys === undefined) { return; }
		const rows = keys.keys.map((key) => ({
			keyId: key.keyId,
			seals: key.credentials,
			primary: key.keyId === keys.primaryKeyId,
			configured: key.configured
		}));
		this.rekeyJob = keys.activeRekeyJobId;
		const retiring = this.retiring(rows);
		this.mfa.setState({ kind: 'ready' }, false);
		this.mfaTable.setItems(rows);
		this.mfa.setActions(
			retiring === undefined || this.rekeyJob !== undefined
				? []
				: [this.rotateAction('startMfaRekey', retiring.keyId)]
		);

		if (this.rekeyJob === undefined) {
			this.banner.hide();

			return;
		}

		this.banner.show({
			tone: 'info',
			icon: proctorIconFactory('action.retry', 18),
			text: this.format.text('keysMfaRotating', { key: this.short(keys.primaryKeyId) })
		});
	}

	/** The old key that still seals the most, which rotating retires next. */
	private retiring(rows: readonly KeyRow[]): KeyRow | undefined {
		return rows
			.filter((row) => !row.primary && row.seals > 0)
			.sort((a, b) => b.seals - a.seals)[0];
	}

	private rotateAction(kind: Rotation, retiringKeyId: string) {
		return {
			label: this.format.text('keysRotate'),
			icon: 'action.retry' as const,
			run: () => this.rotate(kind, retiringKeyId)
		};
	}

	private rotate(kind: Rotation, retiringKeyId: string): void {
		const key = this.short(retiringKeyId);
		this.dialog.value = this.instantiationService.createInstance(
			AdminConfirmation,
			{
				title: this.format.text('keysRotateTitle', { key }),
				message: this.format.text(
					kind === 'startMailRekey' ? 'keysRotateMailBody' : 'keysRotateMfaBody'
				),
				confirmLabel: this.format.text('keysRotate'),
				confirmIcon: 'action.retry',
				destructive: false,
				run: () => this.changes.send({ kind, retiringKeyId }, [key]),
				onDidComplete: (result) => {
					this.pane.toast(
						result.kind === 'error'
							? this.format.failure(result.reason)
							: this.format.text('mailKeyRetiring')
					);
					void this.load();
				}
			},
			() => this.pane.focusPage()
		);
	}

	/**
	 * Keys this sign-in can't read: why, and Confirm it's you, which reads them again once it's
	 * done. A sign-in that can't reach two-step verification learns why instead.
	 */
	private async showLocked(requirement: SignInRequirement): Promise<void> {
		const standing = requirement === 'twoStep' ? await readSignIn(this.serverData) : undefined;
		if (this._store.isDisposed) { return; }
		const step = standing === undefined ? 'confirm' : strongSignInStep(standing);
		this.banner.hide();
		this.mail.hidden = true;
		this.mfa.hidden = true;
		this.locked.hidden = false;
		const confirm = requirement === 'recent' || (step !== 'turnOn' && step !== 'unavailable');
		this.locked.setState({ kind: 'ready' }, {
			title: this.format.text('mailKeysLocked'),
			text: this.format.text(
				requirement === 'recent'
					? 'mailKeysLockedRecent'
					: step === 'turnOn'
						? 'mailKeysLockedTurnOn'
						: step === 'unavailable'
							? 'mailKeysLockedUnavailable'
							: 'mailKeysLockedCode'
			),
			...(confirm
				? {
					action: {
						label: this.format.text('confirmItsYouTitle'),
						icon: 'action.unlock' as const,
						run: () =>
							void this.changes
								.checkSignIn(requirement, [this.format.text('keysTitle')])
								.then((confirmed) => {
									if (confirmed && !this._store.isDisposed) { void this.load(); }
								})
					}
				}
				: {})
		});
	}
}
