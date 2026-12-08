/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { BannerControl } from '../../../workbench/controls/bannerControl.js';
import { ButtonControl } from '../../../workbench/controls/buttonControl.js';
import { SelectControl } from '../../../workbench/controls/selectControl.js';
import { SwitchControl } from '../../../workbench/controls/switchControl.js';
import { IPageFormatService } from '../../pages/pageFormat.js';
import { PageValuePicker, valueWords, type PageValueTyping } from '../../pages/pageValuePicker.js';
import { parseValue, valueProblem, type ValueRange } from '../../../../shared/values/valueScale.js';
import { PageSettings, type PageSettingRow } from '../../pages/pageSettings.js';
import {
	Disposable,
	DisposableStore,
	MutableDisposable,
	type IDisposable
} from '../../../../vs/base/common/lifecycle.js';
import { TimeoutTimer } from '../../../../vs/base/common/async.js';
import {
	providerAdmissionModes,
	type AdministrationFailure,
	type AdministrationIntentOf,
	type AdministrationResponse,
	type AdministrationValue
} from '../../../../shared/administration/administrationProtocol.js';
import { IInstantiationService } from '../../../../vs/platform/instantiation/common/instantiation.js';
import { proctorIconFactory } from '../../../workbench/theme/proctorIcon.js';
import type { PageView } from '../../pages/pagePane.js';
import { IPagePaneContext, type PageRecordPart, type PageToast } from '../../pages/pagePaneContext.js';
import type { PageRead } from '../../pages/pageRead.js';
import { PageSection, type PageRowModel } from '../../pages/pageSection.js';
import { PageTable } from '../../pages/pageTable.js';
import { IServerDataService } from '../../../../shared/serverData/serverData.js';
import { IWorkbenchWindowService } from '../../../workbench/workbenchServices.js';
import { IAdministrationFormatService, type AdministrationText } from '../administrationFormat.js';
import { readableCode } from '../../../../shared/administration/administrationPresentation.js';
import { AdminChanges } from '../widgets/adminChanges.js';
import { AdminFormDialog } from '../widgets/adminFormDialog.js';
import { adminRead, readOnce } from '../widgets/adminReads.js';

type Policy = AdministrationValue<'accessPolicy'>;
type Preflight = AdministrationValue<'accessPolicyPreflight'>;
type Provider = Policy['providers'][number];
type Change = Policy['history'][number];
type Mode = (typeof providerAdmissionModes)[number];
/** A provider's admission, or `off` while it has none and can't be used to sign in. */
type Admission = Mode | 'off';
type Flag =
	| 'localLogin'
	| 'publicRegistration'
	| 'invitationAdmission'
	| 'invitationLocalCredential'
	| 'desktopAuthorization';
type Length = 'sessionIdleMinutes' | 'sessionAbsoluteMinutes';
type Settings = Omit<AdministrationIntentOf<'replaceAccessPolicy'>, 'kind'>;

interface Draft {
	localLogin: boolean;
	publicRegistration: boolean;
	invitationAdmission: boolean;
	invitationLocalCredential: boolean;
	desktopAuthorization: boolean;
	admissions: Map<string, Mode>;
	roleHolderMfaRequired: boolean;
	/** Undefined keeps the deployment's default. */
	sessionIdleMinutes: number | undefined;
	sessionAbsoluteMinutes: number | undefined;
	/** A length being typed as a custom value, kept across a redraw until it is finished. */
	typed: Partial<Record<Length, PageValueTyping>>;
}

/** What the server said of the draft: nothing yet, checking, or its answer. */
type Check =
	| { readonly kind: 'none' }
	| { readonly kind: 'checking' }
	| { readonly kind: 'checked'; readonly preflight: Preflight }
	| { readonly kind: 'unchecked' };

const FLAGS: Readonly<Record<Flag, { readonly title: AdministrationText; readonly description: AdministrationText }>> = {
	localLogin: { title: 'policyLocalLogin', description: 'policyLocalLoginDescription' },
	desktopAuthorization: { title: 'policyDesktop', description: 'policyDesktopDescription' },
	invitationAdmission: { title: 'policyInvitations', description: 'policyInvitationsDescription' },
	invitationLocalCredential: {
		title: 'policyInvitationPassword',
		description: 'policyInvitationPasswordDescription'
	},
	publicRegistration: { title: 'policyRegistration', description: 'policyRegistrationDescription' }
};

const ADMISSION_TEXT: Readonly<Record<Admission, AdministrationText>> = {
	off: 'policyOff',
	linked_only: 'policyLinkedOnly',
	invitation_required: 'policyInvitationRequired',
	auto_provision: 'policyAutoProvision'
};

const LENGTHS: readonly {
	readonly length: Length;
	readonly title: AdministrationText;
	readonly description: AdministrationText;
	readonly fallback: 'sessionIdleDefault' | 'sessionAbsoluteDefault';
	readonly maximum: 'sessionIdleMaximum' | 'sessionAbsoluteMaximum';
	/** Lengths worth offering, in minutes; the server's maximum is added to them. */
	readonly suggestions: readonly number[];
}[] = [
		{
			length: 'sessionIdleMinutes',
			title: 'policySessionIdle',
			description: 'policySessionIdleDescription',
			fallback: 'sessionIdleDefault',
			maximum: 'sessionIdleMaximum',
			suggestions: [15, 30, 60, 4 * 60, 8 * 60]
		},
		{
			length: 'sessionAbsoluteMinutes',
			title: 'policySessionAbsolute',
			description: 'policySessionAbsoluteDescription',
			fallback: 'sessionAbsoluteDefault',
			maximum: 'sessionAbsoluteMaximum',
			suggestions: [8 * 60, 24 * 60, 7 * 24 * 60, 14 * 24 * 60]
		}
	];

/** The setting each history field names, as words in a change sentence. */
const FIELD_TEXT: Readonly<Record<string, AdministrationText>> = {
	local_login_enabled: 'policyFieldLocalLogin',
	public_registration_enabled: 'policyFieldRegistration',
	invitation_admission_enabled: 'policyFieldInvitations',
	invitation_local_credential_enabled: 'policyFieldInvitationPassword',
	desktop_authorization_enabled: 'policyFieldDesktop',
	provider_admissions: 'policyFieldProviders',
	role_holder_mfa_required: 'policyFieldMfa',
	session_idle_minutes: 'policyFieldIdle',
	session_absolute_minutes: 'policyFieldAbsolute',
	revoke_existing_sessions: 'policyFieldRevoke'
};

/** How long the page waits after a change before asking the server what it would do. */
const CHECK_DELAY = 400;

const MINUTE = 60;
/** The picker's value for "Server default": no length the server takes is this short. */
const SERVER_DEFAULT = 0;

/**
 * Who can sign in and how, how long sessions last, and who may join. Changes are a draft the
 * server checks as it changes: the page shows what applying it would do, or what blocks it,
 * until the person applies or discards it.
 */
export class PolicyPage extends Disposable implements PageView {
	private readonly policy: PageRead<Policy, AdministrationFailure, AdministrationResponse>;
	private readonly banner: BannerControl;
	private readonly signIn: PageSection;
	private readonly external: PageSection;
	private readonly joining: PageSection;
	private readonly twoStep: PageSection;
	private readonly sessions: PageSection;
	private readonly signInRows: PageSettings;
	private readonly joiningRows: PageSettings;
	private readonly twoStepRows: PageSettings;
	private readonly sessionRows: PageSettings;
	private readonly providers: PageTable<Provider>;
	private readonly effects: PageSection;
	private readonly history: PageSection;
	private readonly changes: PageTable<Change>;
	private readonly apply: ButtonControl;
	private readonly discard: ButtonControl;
	private readonly sender: AdminChanges;
	private readonly dialog = this._register(new MutableDisposable<IDisposable>());
	private readonly checkTimer = this._register(new TimeoutTimer());
	private readonly principalId: string | undefined;
	/** The names of the people in the policy's history, as the server lets the viewer see them. */
	private readonly names = new Map<string, string | undefined>();
	private draft: Draft | undefined;
	private check: Check = { kind: 'none' };
	/** Counts the checks sent, so only the latest one's answer is shown. */
	private checks = 0;
	private working = false;

	constructor(
		body: HTMLElement,
		headerActions: HTMLElement,
		@IInstantiationService private readonly instantiationService: IInstantiationService,
		@IServerDataService private readonly serverData: IServerDataService,
		@IAdministrationFormatService private readonly format: IAdministrationFormatService,
		@IPagePaneContext private readonly pane: IPagePaneContext,
		@IWorkbenchWindowService windowService: IWorkbenchWindowService,
		@IPageFormatService private readonly pageFormat: IPageFormatService
	) {
		super();
		const binding = windowService.binding;
		this.principalId = binding.kind === 'authenticated' ? binding.principalId : undefined;
		this.sender = this._register(instantiationService.createInstance(AdminChanges));
		this.discard = this._register(
			new ButtonControl(headerActions, {
				variant: 'ghost',
				label: format.text('policyDiscard'),
				disabled: true
			})
		);
		this.apply = this._register(
			new ButtonControl(headerActions, {
				variant: 'brand',
				label: format.text('policyApply'),
				icon: proctorIconFactory('action.confirm'),
				disabled: true
			})
		);
		this._register(this.discard.onDidRequest(() => this.reset()));
		this._register(this.apply.onDidRequest(() => void this.applyDraft()));
		this.banner = this._register(new BannerControl(body));
		const section = (title: AdministrationText, description?: AdministrationText) =>
			this._register(
				instantiationService.createInstance(PageSection, body, {
					title: format.text(title),
					...(description === undefined ? {} : { description: format.text(description) }),
					plain: true
				})
			);
		const changed = format.text('settingsChanged');
		this.signIn = section('policySignIn');
		this.signInRows = this._register(new PageSettings(this.signIn.content, changed));
		this.external = section('policyExternal', 'policyExternalDescription');
		this.providers = this._register(
			new PageTable<Provider>(this.external.content, {
				label: format.text('policyExternal'),
				rowId: (provider) => provider.id,
				pageSize: 64,
				labels: this.tableLabels(),
				columns: [
					{
						label: format.text('policyProviderColumn'),
						cell: (provider) => ({
							kind: 'text',
							primary: provider.displayName,
							secondary: format.text('policyProviderLine', {
								id: provider.id,
								type: provider.type
							}),
							secondaryMono: true,
							strong: true
						})
					},
					{
						label: format.text('policyAdmissionColumn'),
						width: '300px',
						cell: (provider) => ({
							kind: 'control',
							render: (host, store) => this.admissionControl(host, store, provider)
						})
					}
				]
			})
		);
		this.joining = section('policyJoining');
		this.joiningRows = this._register(new PageSettings(this.joining.content, changed));
		this.twoStep = section('policyTwoStep');
		this.twoStepRows = this._register(new PageSettings(this.twoStep.content, changed));
		this.sessions = section('policySessions');
		this.sessionRows = this._register(new PageSettings(this.sessions.content, changed));
		this.effects = section('policyWouldChange');
		this.history = section('policyHistory', 'policyHistoryDescription');
		this.changes = this._register(
			new PageTable<Change>(this.history.content, {
				label: format.text('policyHistory'),
				rowId: (change) => String(change.toRevision),
				pageSize: 10,
				labels: this.tableLabels(),
				columns: [
					{
						label: format.text('policyRevisionColumn'),
						width: '90px',
						cell: (change) => ({
							kind: 'text',
							primary: format.text('policyRevisions', {
								from: String(change.fromRevision),
								to: String(change.toRevision)
							}),
							mono: true
						})
					},
					{
						label: format.text('policyChangeColumn'),
						cell: (change) => ({ kind: 'text', primary: this.sentence(change), wrap: true })
					},
					{
						label: format.text('policyWhenColumn'),
						width: '130px',
						align: 'end',
						cell: (change) => ({
							kind: 'text',
							primary: format.text('policyWhen', {
								date: format.shortDate(change.changedAt),
								time: format.time(change.changedAt)
							}),
							mono: true
						})
					}
				]
			})
		);
		this.policy = this._register(adminRead(serverData, { kind: 'accessPolicy' }));
		this._register(this.policy.onDidChange(() => this.renderPolicy()));
		this.renderPolicy();
	}

	setVisible(visible: boolean): void {
		this.policy.setActive(visible);
	}

	private tableLabels() {
		return {
			previous: this.format.text('pagerPrevious'),
			next: this.format.text('pagerNext'),
			showing: (first: number, last: number, total: number) =>
				this.format.text('listShowing', {
					range: this.format.pagerLabels('').range(first, last, total, false)
				})
		};
	}

	private fresh(policy: Policy): Draft {
		return {
			localLogin: policy.localLogin,
			publicRegistration: policy.publicRegistration,
			invitationAdmission: policy.invitationAdmission,
			invitationLocalCredential: policy.invitationLocalCredential,
			desktopAuthorization: policy.desktopAuthorization,
			admissions: new Map(
				policy.providerAdmissions.map((admission) => [admission.providerId, admission.mode])
			),
			roleHolderMfaRequired: policy.roleHolderMfaRequired,
			sessionIdleMinutes: policy.sessionIdleMinutes,
			sessionAbsoluteMinutes: policy.sessionAbsoluteMinutes,
			typed: {}
		};
	}

	private admission(admissions: ReadonlyMap<string, Mode>, provider: string): Admission {
		return admissions.get(provider) ?? 'off';
	}

	private changed(): boolean {
		const policy = this.policy.data;
		const draft = this.draft;
		if (policy === undefined || draft === undefined) { return false; }
		if ((Object.keys(FLAGS) as Flag[]).some((flag) => draft[flag] !== policy[flag])) { return true; }

		if (
			draft.roleHolderMfaRequired !== policy.roleHolderMfaRequired ||
			draft.sessionIdleMinutes !== policy.sessionIdleMinutes ||
			draft.sessionAbsoluteMinutes !== policy.sessionAbsoluteMinutes ||
			this.hasTypingErrors()
		) { return true; }

		const current = new Map(
			policy.providerAdmissions.map((admission) => [admission.providerId, admission.mode])
		);

		return policy.providers.some(
			(provider) =>
				this.admission(draft.admissions, provider.id) !== this.admission(current, provider.id)
		);
	}

	private reset(): void {
		this.draft = undefined;
		this.check = { kind: 'none' };
		this.checkTimer.cancel();
		this.banner.hide();
		this.renderPolicy();
	}

	/** Records a change to the draft: redraws, and asks the server again once typing settles. */
	private edited(): void {
		this.check = this.changed() ? { kind: 'checking' } : { kind: 'none' };
		this.checks++;
		this.checkTimer.cancelAndSet(() => void this.runCheck(), CHECK_DELAY);
		this.renderPolicy();
	}

	private renderPolicy(): void {
		const policy = this.policy.data;
		const state = this.policy.state;

		for (const section of [this.signIn, this.external, this.joining, this.twoStep, this.sessions, this.history]) { section.setState(state, false, () => void this.policy.refresh()); }

		if (policy === undefined) {
			this.effects.hidden = true;
			this.updateButtons();

			return;
		}

		// A refreshed policy replaces an unchanged draft, never one the person is editing.
		if (this.draft === undefined || !this.changed()) { this.draft = this.fresh(policy); }
		this.renderHeading(policy);
		this.signInRows.render([this.flagRow('localLogin'), this.flagRow('desktopAuthorization')]);
		this.external.hidden = policy.providers.length === 0;
		this.providers.setItems(policy.providers);
		this.joiningRows.render([
			this.flagRow('invitationAdmission'),
			this.flagRow('invitationLocalCredential'),
			this.flagRow('publicRegistration')
		]);
		this.twoStepRows.render([this.twoStepRow(policy)]);
		this.sessionRows.render(LENGTHS.map((entry) => this.lengthRow(policy, entry)));
		this.renderEffects();
		this.renderHistory(policy);
		this.updateButtons();
	}

	/** "Revision 14 · Changed by you on 27 Oct", from the policy's last change. */
	private renderHeading(policy: Policy): void {
		const last = policy.history.at(-1);
		const date = this.format.shortDate(last?.changedAt ?? policy.updatedAt);
		const changedBy =
			last === undefined
				? this.format.text('policyChangedOn', { date })
				: last.actorId === this.principalId
					? this.format.text('policyChangedByYou', { date })
					: this.names.get(last.actorId) === undefined
						? this.format.text('policyChangedOn', { date })
						: this.format.text('policyChangedBy', { name: this.names.get(last.actorId)!, date });
		const record: PageRecordPart[] = [
			this.format.text('policyRevision', { revision: String(policy.revision) }),
			changedBy
		];
		this.pane.setHeading({
			title: this.format.text('policyTitle'),
			description: this.format.institutionText('policyDescription', 'policyDescriptionGeneric'),
			record
		});
	}

	private flagRow(flag: Flag): PageSettingRow {
		const policy = this.policy.data!;
		const draft = this.draft!;
		const { title, description } = FLAGS[flag];

		return {
			id: flag,
			title: this.format.text(title),
			description: this.format.text(description),
			changed: draft[flag] !== policy[flag],
			control: (host, store) => {
				const toggle = store.add(
					new SwitchControl(host, {
						label: this.format.text(title),
						on: draft[flag],
						disabled: this.working
					})
				);
				store.add(
					toggle.onDidChange((on) => {
						draft[flag] = on;
						this.edited();
					})
				);
			}
		};
	}

	private admissionControl(host: HTMLElement, store: DisposableStore, provider: Provider): void {
		const draft = this.draft;
		if (draft === undefined) { return; }
		const select = store.add(
			new SelectControl<Admission>(host, {
				label: provider.displayName,
				value: this.admission(draft.admissions, provider.id),
				caret: proctorIconFactory('action.expand', 14),
				fit: 'content',
				choices: (['off', ...providerAdmissionModes] as const).map((mode) => ({
					value: mode,
					label: this.format.text(ADMISSION_TEXT[mode])
				})),
				disabled: this.working
			})
		);
		store.add(
			select.onDidChange((mode) => {
				if (mode === 'off') { draft.admissions.delete(provider.id); }
				else { draft.admissions.set(provider.id, mode); }

				this.edited();
			})
		);
	}

	private twoStepRow(policy: Policy): PageSettingRow {
		const draft = this.draft!;
		const changed = draft.roleHolderMfaRequired !== policy.roleHolderMfaRequired;
		const description = changed
			? draft.roleHolderMfaRequired
				? 'policyStaffMfaChanged'
				: 'policyStaffMfaOffChanged'
			: !policy.roleHolderMfaRequired
				? 'policyStaffMfaDescription'
				: policy.roleHolderMfaEnforced
					? 'policyStaffMfaOn'
					: 'policyStaffMfaWaiting';

		return {
			id: 'twoStep',
			title: this.format.text('policyStaffMfa'),
			description: this.format.text(description),
			changed,
			control: (host, store) => {
				const toggle = store.add(
					new SwitchControl(host, {
						label: this.format.text('policyStaffMfa'),
						on: draft.roleHolderMfaRequired,
						disabled: this.working
					})
				);
				store.add(
					toggle.onDidChange((on) => {
						draft.roleHolderMfaRequired = on;
						this.edited();
					})
				);
			}
		};
	}

	/** A session length, chosen from suggested lengths with the server's default first. */
	private lengthRow(policy: Policy, entry: (typeof LENGTHS)[number]): PageSettingRow {
		const draft = this.draft!;
		const { length, title, description } = entry;
		const fallback = this.lengthWords(policy[entry.fallback] * MINUTE);
		const error = this.lengthError(policy, entry);
		const typing = draft.typed[length];
		const defaultLabel = this.format.text('policyServerDefault');

		return {
			id: length,
			title: this.format.text(title),
			description: this.format.text(description, {
				maximum: this.lengthWords(policy[entry.maximum] * MINUTE)
			}),
			changed: typing !== undefined || draft[length] !== policy[length],
			...(error === undefined ? {} : { error }),
			short: 'choice',
			control: (host, store) => {
				const picker = store.add(
					this.instantiationService.createInstance(PageValuePicker, host, {
						label: this.format.text(title),
						scale: 'seconds',
						range: this.lengthRange(policy, entry),
						value: draft[length] === undefined ? SERVER_DEFAULT : draft[length] * MINUTE,
						suggestions: entry.suggestions.map((minutes) => minutes * MINUTE),
						named: [
							{
								value: SERVER_DEFAULT,
								label: defaultLabel,
								hint: fallback,
								shown: this.pageFormat.join(defaultLabel, fallback)
							}
						],
						...(typing === undefined ? {} : { typing }),
						invalid: error !== undefined,
						disabled: this.working,
						width: 216
					})
				);
				store.add(
					picker.onDidChoose((seconds) => {
						delete draft.typed[length];
						draft[length] = seconds === SERVER_DEFAULT ? undefined : seconds / MINUTE;
						this.edited();
					})
				);
				store.add(picker.onDidType((next) => this.typeLength(policy, entry, next, error)));
				store.add(
					picker.onDidCancelTyping(() => {
						delete draft.typed[length];
						this.edited();
					})
				);
			}
		};
	}

	private lengthRange(policy: Policy, entry: (typeof LENGTHS)[number]): ValueRange {
		return { minimum: MINUTE, maximum: policy[entry.maximum] * MINUTE };
	}

	/** A length being typed counts once it is valid; only a change of error redraws. */
	private typeLength(
		policy: Policy,
		entry: (typeof LENGTHS)[number],
		typing: PageValueTyping,
		shownError: string | undefined
	): void {
		const draft = this.draft!;
		draft.typed[entry.length] = typing;
		const error = this.lengthError(policy, entry);
		const seconds = parseValue('seconds', typing.text, typing.unit);
		if (error === undefined && seconds !== undefined) { draft[entry.length] = seconds / MINUTE; }

		if (error !== shownError) {
			this.editedKeepingFocus(entry.length);

			return;
		}

		this.check = this.changed() ? { kind: 'checking' } : { kind: 'none' };
		this.checks++;
		this.checkTimer.cancelAndSet(() => void this.runCheck(), CHECK_DELAY);
		this.updateButtons();
	}

	/** Why a length being typed can't be kept, in place of its description. */
	private lengthError(policy: Policy, entry: (typeof LENGTHS)[number]): string | undefined {
		const typing = this.draft?.typed[entry.length];
		if (typing === undefined) { return undefined; }

		const name = this.format.text(entry.title);
		const seconds = parseValue('seconds', typing.text, typing.unit);

		if (seconds === undefined || seconds % MINUTE !== 0) {
			return this.pageFormat.text('valueNotNumber', { name, example: '30' });
		}

		const range = this.lengthRange(policy, entry);

		switch (valueProblem(seconds, range)) {
			case 'tooLarge':
				return this.pageFormat.text('valueTooLarge', { name, maximum: this.lengthWords(range.maximum) });
			case 'tooSmall':
				return this.pageFormat.text('valueTooSmall', { name, minimum: this.lengthWords(range.minimum) });
			default:
				return undefined;
		}
	}

	/** Redraws after a change and puts focus back in the length the person was typing. */
	private editedKeepingFocus(length: Length): void {
		const selector = `[data-setting="${CSS.escape(length)}"] :is(input, .prctr-value-picker__trigger)`;
		const input = this.sessions.content.querySelector<HTMLInputElement>(selector);
		const caret = input instanceof HTMLInputElement ? input.selectionStart ?? undefined : undefined;
		this.edited();
		const next = this.sessions.content.querySelector<HTMLElement>(selector);

		if (input !== null && next !== null) {
			next.focus();
			if (caret !== undefined && next instanceof HTMLInputElement) { next.setSelectionRange(caret, caret); }
		}
	}

	/** "12 hours", "30 days", "90 minutes". */
	private lengthWords(seconds: number): string {
		return valueWords(this.pageFormat, 'seconds', seconds);
	}

	/** Asks the server what the draft would do; a later edit makes this answer stale. */
	private async runCheck(): Promise<void> {
		const settings = this.settings();

		if (settings === undefined || !this.changed()) {
			this.check = { kind: 'none' };
			this.renderPolicy();

			return;
		}

		if (this.hasTypingErrors()) {
			this.check = { kind: 'unchecked' };
			this.renderPolicy();

			return;
		}

		const sent = this.checks;
		const result = await this.serverData.change('administration', {
			kind: 'preflightAccessPolicy',
			...settings
		});
		if (this._store.isDisposed || sent !== this.checks) { return; }
		this.check =
			result.kind === 'data' && result.data.resource === 'accessPolicyPreflight'
				? { kind: 'checked', preflight: result.data.value }
				: { kind: 'unchecked' };
		this.renderPolicy();
	}

	private hasTypingErrors(): boolean {
		const policy = this.policy.data;

		return (
			policy !== undefined &&
			LENGTHS.some((entry) => this.lengthError(policy, entry) !== undefined)
		);
	}

	private blocked(): boolean {
		return this.check.kind === 'checked' && this.check.preflight.blockers.length > 0;
	}

	/** While a change is previewed: what applying it does, or what stops it, in place of the history. */
	private renderEffects(): void {
		const previewing = this.changed();
		this.effects.hidden = !previewing;
		this.history.hidden = previewing;

		if (!previewing) { return; }

		const check = this.check;
		this.effects.setState(
			check.kind === 'checking' ? { kind: 'loading' } : { kind: 'ready' },
			false
		);

		if (check.kind !== 'checked') {
			this.effects.setRows(check.kind === 'checking' ? [] : this.plainEffects());

			return;
		}

		const preflight = check.preflight;

		if (preflight.blockers.length > 0) {
			this.effects.setRows(
				preflight.blockers.map((blocker, index) => ({
					id: `blocker-${index}`,
					glyph: 'status.failed',
					glyphTone: 'failure',
					title: this.blocker(blocker.code, blocker.providerId),
					...(blocker.code === 'last_system_administrator_path'
						? { detail: this.format.text('policyBlockerAdminDetail') }
						: {})
				}))
			);

			return;
		}

		this.effects.setRows(this.mfaEffects(preflight) ?? this.plainEffects());
	}

	/** What newly requiring two-step verification does to role holders, from the server's count. */
	private mfaEffects(preflight: Preflight): PageRowModel[] | undefined {
		const policy = this.policy.data;
		const draft = this.draft;
		if (policy === undefined || draft === undefined || !draft.roleHolderMfaRequired || policy.roleHolderMfaRequired) { return undefined; }
		const rows: PageRowModel[] = [];

		if (preflight.roleHoldersWithoutMfa > 0) {
			rows.push({
				id: 'holders',
				glyph: 'status.verified',
				glyphTone: 'attention',
				title: this.format.counted('policyEffectStaffTitle', preflight.roleHoldersWithoutMfa),
				detail: this.format.text('policyEffectStaffDetail')
			});
		}

		if (preflight.singleFactorSessions > 0) {
			rows.push({
				id: 'sessions',
				glyph: 'action.signOut',
				title: this.format.counted('policyEffectSessionsTitle', preflight.singleFactorSessions),
				detail: this.format.text('policyEffectSessionsDetail')
			});
		}

		rows.push({
			id: 'others',
			glyph: 'status.success',
			title: this.format.text('policyEffectOthers'),
			detail: this.format.text('policyEffectOthersDetail')
		});

		return rows;
	}

	/** A change that leaves two-step verification as it is: shorter sessions, or nothing at once. */
	private plainEffects(): PageRowModel[] {
		const policy = this.policy.data;
		const draft = this.draft;
		if (policy === undefined || draft === undefined) { return []; }
		const shorter = (next: number | undefined, now: number | undefined, fallback: number) =>
			(next ?? fallback) < (now ?? fallback);

		if (
			shorter(draft.sessionIdleMinutes, policy.sessionIdleMinutes, policy.sessionIdleDefault) ||
			shorter(draft.sessionAbsoluteMinutes, policy.sessionAbsoluteMinutes, policy.sessionAbsoluteDefault)
		) {
			return [
				{
					id: 'shorter',
					glyph: 'status.time',
					title: this.format.text('policyEffectShorterTitle'),
					detail: this.format.text('policyEffectShorter')
				}
			];
		}

		return [
			{
				id: 'none',
				glyph: 'status.success',
				title: this.format.text('policyEffectNone'),
				detail: this.format.text('policyEffectNoneDetail')
			}
		];
	}

	private renderHistory(policy: Policy): void {
		this.history.setState(
			this.policy.state,
			policy.history.length === 0 ? this.format.text('policyHistoryEmpty') : false
		);
		this.changes.element.hidden = policy.history.length === 0;
		this.changes.setItems([...policy.history].reverse());
		void this.readNames(policy);
	}

	/** Reads the names of the people in the history once, then shows them. */
	private async readNames(policy: Policy): Promise<void> {
		const unknown = [
			...new Set(policy.history.map((change) => change.actorId))
		].filter((id) => id !== this.principalId && !this.names.has(id));
		if (unknown.length === 0) { return; }

		for (const id of unknown) { this.names.set(id, undefined); }

		const people = await Promise.all(
			unknown.map((id) => readOnce(this.serverData, { kind: 'user', id }))
		);
		if (this._store.isDisposed) { return; }
		unknown.forEach((id, index) => {
			const person = people[index];
			if (person?.kind === 'data') { this.names.set(id, person.value.displayName); }
		});
		const current = this.policy.data;

		if (current !== undefined) {
			this.renderHeading(current);
			this.changes.setItems([...current.history].reverse());
		}
	}

	/** "You turned … ", from the fields the server says a change touched. */
	private sentence(change: Change): string {
		const fields = this.format.list(
			change.changedFields.map((field) =>
				FIELD_TEXT[field] === undefined ? readableCode(field) : this.format.text(FIELD_TEXT[field])
			)
		);

		if (change.actorId === this.principalId) { return this.format.text('policyChangeByYou', { fields }); }
		const name = this.names.get(change.actorId);

		return name === undefined
			? this.format.text('policyChangeByFormer', { fields })
			: this.format.text('policyChangeBy', { name, fields });
	}

	private updateButtons(): void {
		const changed = this.changed();
		const blocked = this.blocked();

		if (!changed || this.working) { this.banner.hide(); }
		else if (blocked) {
			this.banner.show({
				tone: 'failure',
				icon: proctorIconFactory('status.attention', 18),
				text: this.format.text('policyBlocked')
			});
		} else if (this.check.kind === 'checked') {
			this.banner.show({
				tone: 'info',
				icon: proctorIconFactory('status.info', 18),
				text: this.format.text('policyChecked')
			});
		} else {
			this.banner.show({
				tone: 'info',
				icon: proctorIconFactory('status.info', 18),
				text: this.format.text(this.check.kind === 'checking' ? 'policyChecking' : 'policyPreviewing')
			});
		}

		this.apply.setState({
			label: this.format.text('policyApply'),
			icon: proctorIconFactory('action.confirm'),
			disabled: !changed || blocked || this.hasTypingErrors(),
			busy: this.working
		});
		this.discard.setState({
			label: this.format.text('policyDiscard'),
			disabled: !changed || this.working
		});
		// As the board draws it: the page's actions appear only while a change is previewed.
		this.apply.element.hidden = !changed && !this.working;
		this.discard.element.hidden = !changed && !this.working;
	}

	private settings(revokeExistingSessions = false): Settings | undefined {
		const policy = this.policy.data;
		const draft = this.draft;
		if (policy === undefined || draft === undefined) { return undefined; }

		return {
			expectedRevision: policy.revision,
			localLogin: draft.localLogin,
			publicRegistration: draft.publicRegistration,
			invitationAdmission: draft.invitationAdmission,
			invitationLocalCredential: draft.invitationLocalCredential,
			desktopAuthorization: draft.desktopAuthorization,
			providerAdmissions: [...draft.admissions].map(([providerId, mode]) => ({
				providerId,
				mode
			})),
			roleHolderMfaRequired: draft.roleHolderMfaRequired,
			...(draft.sessionIdleMinutes === undefined
				? {}
				: { sessionIdleMinutes: draft.sessionIdleMinutes }),
			...(draft.sessionAbsoluteMinutes === undefined
				? {}
				: { sessionAbsoluteMinutes: draft.sessionAbsoluteMinutes }),
			revokeExistingSessions
		};
	}

	private async applyDraft(): Promise<void> {
		const settings = this.settings();
		const policy = this.policy.data;
		if (settings === undefined || policy === undefined || this.working) { return; }
		this.working = true;
		this.renderPolicy();
		const summary = [this.format.text('policyApply')];
		// The server checks it again as it applies; this check asks the person what to end.
		const check = await this.sender.send({ kind: 'preflightAccessPolicy', ...settings }, summary);
		if (this._store.isDisposed) { return; }

		if (check === 'busy' || check.kind === 'error') {
			this.finish();
			this.failed(check);

			return;
		}

		const preflight =
			check.kind === 'data' && check.data.resource === 'accessPolicyPreflight'
				? check.data.value
				: undefined;

		if (preflight !== undefined && preflight.blockers.length > 0) {
			this.check = { kind: 'checked', preflight };
			this.finish();

			return;
		}

		if (preflight !== undefined && this.mfaEffects(preflight) !== undefined) {
			this.finish();
			this.confirm(policy, preflight);

			return;
		}

		const result = await this.sender.send({ kind: 'replaceAccessPolicy', ...settings }, summary);
		if (this._store.isDisposed) { return; }
		this.finish();
		this.applied(result);
	}

	/** Newly requiring two-step verification: how many it touches, and whether their sessions end now. */
	private confirm(policy: Policy, preflight: Preflight): void {
		const next = policy.revision + 1;
		const sessions = preflight.singleFactorSessions;
		this.dialog.value = this.instantiationService.createInstance(AdminFormDialog, {
			title: this.format.text('policyEffectTitle'),
			description: this.format.text('policyApplyBody', {
				from: String(policy.revision),
				to: String(next)
			}),
			confirmLabel: this.format.text('policyApplyRevision', { revision: String(next) }),
			confirmIcon: 'action.confirm',
			fields: [
				{
					kind: 'details',
					id: 'counts',
					rows: [
						{
							label: this.format.text('policyApplyHolders'),
							value: this.format.counted('policyApplyPeople', preflight.roleHoldersWithoutMfa)
						},
						{
							label: this.format.text('policyApplySessions'),
							value: this.format.counted('policyApplySessionsCount', sessions)
						}
					]
				},
				...(sessions === 0
					? []
					: [
						{
							kind: 'check' as const,
							id: 'revoke',
							label: this.format.text('policyApplySignOut', {
								count: this.format.count(sessions)
							}),
							hint: this.format.text('policyApplySignOutHint'),
							value: true
						}
					])
			],
			submit: (values) => ({
				kind: 'replaceAccessPolicy',
				...this.settings(values.revoke === true)!
			}),
			summary: () => [this.format.text('policyApply')],
			onDidComplete: (result) => this.applied(result)
		});
	}

	private failed(result: AdministrationResponse | 'busy'): void {
		if (result !== 'busy' && result.kind === 'error' && result.reason === 'cancelled') { return; }

		this.banner.show({
			tone: 'failure',
			icon: proctorIconFactory('status.attention', 18),
			text: this.sender.describe(result) ?? this.format.failure('invalid')
		});
	}

	private applied(result: AdministrationResponse | 'busy'): void {
		if (result !== 'busy' && result.kind !== 'error') {
			this.draft = undefined;
			this.check = { kind: 'none' };
			this.pane.notify(this.appliedToast(result));
			void this.policy.refresh();

			return;
		}

		this.failed(result);
		if (result !== 'busy' && result.reason === 'conflict') { void this.policy.refresh(); }
	}

	/** The revision the policy became and, when it ended any, how many sessions it ended. */
	private appliedToast(result: AdministrationResponse): PageToast {
		const value =
			result.kind === 'data' && result.data.resource === 'accessPolicy'
				? result.data.value
				: undefined;
		// Every applied change raises the revision by one, should the reply lack it.
		const revision = value?.revision ?? (this.policy.data?.revision ?? 0) + 1;
		const ended = value?.sessionsEnded ?? 0;

		return {
			tone: 'success',
			icon: 'status.success',
			title: this.format.text('policyApplied', { revision: String(revision) }),
			...(ended === 0 ? {} : { body: this.format.counted('policyAppliedEnded', ended) })
		};
	}

	private finish(): void {
		this.working = false;
		this.renderPolicy();
	}

	private blocker(code: string, providerId: string | undefined): string {
		const provider =
			this.policy.data?.providers.find((candidate) => candidate.id === providerId)
				?.displayName ??
			providerId ??
			'';

		if (code === 'provider_unavailable') { return this.format.text('policyBlockerProvider', { provider }); }

		if (code === 'provider_admission_unsupported') { return this.format.text('policyBlockerAdmission', { provider }); }

		if (code === 'invitation_delivery_unavailable') { return this.format.text('policyBlockerMail'); }

		if (code === 'mfa_unavailable') { return this.format.text('policyBlockerMfa'); }

		if (code === 'last_system_administrator_path') { return this.format.text('policyBlockerAdmin'); }

		return this.format.text('policyBlockerOther', { code: readableCode(code) });
	}
}
