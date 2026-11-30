/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { SyncDescriptor } from '../../../vs/platform/instantiation/common/descriptors.js';
import { addDisposableListener } from '../../../vs/base/browser/dom.js';
import { defineMessage, type MessageDescriptor } from '../../../vs/base/common/localization.js';
import {
	Disposable,
	DisposableStore,
	type IDisposable
} from '../../../vs/base/common/lifecycle.js';
import { IContextKeyService } from '../../../vs/platform/contextkey/common/contextkey.js';
import type { WorkbenchContributionRegistration } from '../../../vs/workbench/browser/bootstrap.js';
import {
	IWorkbenchShellService,
	IWorkbenchWindowService
} from '../../../vs/workbench/browser/workbenchServices.js';
import { CandidateInteractionAllowedContext } from '../../../vs/workbench/common/contextKeys.js';
import { ICandidateSecurityService } from '../../../vs/workbench/services/examSecurity/common/candidateSecurity.js';
import type {
	CandidateCorrectionCapability,
	CandidateSecurityIntent,
	CandidateSecurityProjection,
	SafeSecurityReason
} from '../../../vs/workbench/services/examSecurity/common/securityProjectionProtocol.js';
import { ILocalizationService } from '../../../vs/workbench/services/localization/common/localization.js';
import './media/examSecurity.css';
const messages = Object.freeze({
	checking: defineMessage({
		id: 'candidate.security.checking',
		defaultMessage: 'Exam security checks are in progress.',
		description: 'Candidate notice while required local security checks are incomplete.'
	}),
	attention: defineMessage({
		id: 'candidate.security.attention',
		defaultMessage: 'An exam security condition requires attention.',
		description: 'Candidate notice for a safe local security condition.'
	}),
	correction: defineMessage({
		id: 'candidate.security.correction',
		defaultMessage: 'An exam update is available.',
		description: 'Candidate notice for an immutable live correction.'
	}),
	acknowledge: defineMessage({
		id: 'candidate.security.acknowledge',
		defaultMessage: 'Acknowledge update',
		description: 'Action that acknowledges one exact live correction.'
	}),
	pausedTitle: defineMessage({
		id: 'candidate.security.paused.title',
		defaultMessage: 'Exam paused',
		description: 'Title of the mandatory Candidate pause gate.'
	}),
	pausedMessage: defineMessage({
		id: 'candidate.security.paused.message',
		defaultMessage: 'Work is protected. Editing, browser, and submission actions are paused.',
		description: 'Consequence explained by the Candidate pause gate.'
	}),
	checkingTitle: defineMessage({
		id: 'candidate.security.checking.title',
		defaultMessage: 'Checking exam environment',
		description: 'Title of the Candidate security-check gate.'
	}),
	checkingMessage: defineMessage({
		id: 'candidate.security.checking.message',
		defaultMessage: 'Keep Proctor open while required checks complete.',
		description: 'Instruction in the Candidate security-check gate.'
	}),
	failedTitle: defineMessage({
		id: 'candidate.security.failed.title',
		defaultMessage: 'Exam environment unavailable',
		description: 'Title of the fail-closed Candidate security gate.'
	}),
	failedMessage: defineMessage({
		id: 'candidate.security.failed.message',
		defaultMessage:
			'Work is protected. Follow the displayed guidance or contact approved support.',
		description: 'Consequence shown by the fail-closed Candidate security gate.'
	}),
	requestFailed: defineMessage({
		id: 'candidate.security.request.failed',
		defaultMessage:
			'The update acknowledgement was not accepted. The affected actions remain restricted.',
		description: 'Failure state for an exact correction acknowledgement.'
	})
});
const acknowledgeCorrection = defineMessage({
	id: 'candidate.security.acknowledge.correction',
	defaultMessage: 'Acknowledge {reason} update for {capabilities} ({position} of {total})',
	description:
		'Correction-specific acknowledgement action including its safe reason, affected capabilities, and position.'
});
const correctionReasonMessages: Readonly<Record<SafeSecurityReason, MessageDescriptor>> =
	Object.freeze({
		candidateWindow: defineMessage({
			id: 'candidate.security.reason.candidatewindow',
			defaultMessage: 'candidate window',
			description: 'Safe Candidate correction reason for CandidateWindow state.'
		}),
		connection: defineMessage({
			id: 'candidate.security.reason.connection',
			defaultMessage: 'connection',
			description: 'Safe Candidate correction reason for connection state.'
		}),
		display: defineMessage({
			id: 'candidate.security.reason.display',
			defaultMessage: 'display',
			description: 'Safe Candidate correction reason for display state.'
		}),
		interactiveSession: defineMessage({
			id: 'candidate.security.reason.interactivesession',
			defaultMessage: 'interactive session',
			description: 'Safe Candidate correction reason for interactive-session state.'
		}),
		media: defineMessage({
			id: 'candidate.security.reason.media',
			defaultMessage: 'camera or microphone',
			description: 'Safe Candidate correction reason for media state.'
		}),
		network: defineMessage({
			id: 'candidate.security.reason.network',
			defaultMessage: 'network',
			description: 'Safe Candidate correction reason for network state.'
		}),
		pause: defineMessage({
			id: 'candidate.security.reason.pause',
			defaultMessage: 'pause',
			description: 'Safe Candidate correction reason for pause state.'
		}),
		policy: defineMessage({
			id: 'candidate.security.reason.policy',
			defaultMessage: 'exam policy',
			description: 'Safe Candidate correction reason for exam-policy state.'
		}),
		printing: defineMessage({
			id: 'candidate.security.reason.printing',
			defaultMessage: 'printing',
			description: 'Safe Candidate correction reason for printing state.'
		}),
		processApplication: defineMessage({
			id: 'candidate.security.reason.processapplication',
			defaultMessage: 'running application',
			description: 'Safe Candidate correction reason for process/application state.'
		}),
		removableStorage: defineMessage({
			id: 'candidate.security.reason.removablestorage',
			defaultMessage: 'removable storage',
			description: 'Safe Candidate correction reason for removable-storage state.'
		}),
		sourceCoverage: defineMessage({
			id: 'candidate.security.reason.sourcecoverage',
			defaultMessage: 'security coverage',
			description: 'Safe Candidate correction reason for observation-source coverage.'
		}),
		virtualization: defineMessage({
			id: 'candidate.security.reason.virtualization',
			defaultMessage: 'virtualization',
			description: 'Safe Candidate correction reason for virtualization state.'
		})
	});
const correctionCapabilityMessages: Readonly<
	Record<CandidateCorrectionCapability, MessageDescriptor>
> = Object.freeze({
	browser: defineMessage({
		id: 'candidate.security.capability.browser',
		defaultMessage: 'browser',
		description: 'Candidate capability affected by a live correction.'
	}),
	submission: defineMessage({
		id: 'candidate.security.capability.submission',
		defaultMessage: 'submission',
		description: 'Candidate capability affected by a live correction.'
	}),
	workspace: defineMessage({
		id: 'candidate.security.capability.workspace',
		defaultMessage: 'workspace',
		description: 'Candidate capability affected by a live correction.'
	})
});
const contributionMessages = Object.freeze([
	...Object.values(messages),
	acknowledgeCorrection,
	...Object.values(correctionReasonMessages),
	...Object.values(correctionCapabilityMessages)
]);

/**
 * The Candidate's exam-security banner and gates. The window fails closed until the
 * coordinator's projection says which capabilities may continue.
 */
export class ExamSecurityContribution extends Disposable {
	readonly whenActivated: Promise<void>;

	constructor(
		@ICandidateSecurityService private readonly client: ICandidateSecurityService,
		@IContextKeyService contextKeyService: IContextKeyService,
		@IWorkbenchWindowService window: IWorkbenchWindowService,
		@IWorkbenchShellService shell: IWorkbenchShellService,
		@ILocalizationService localization: ILocalizationService
	) {
		super();
		this.whenActivated = this.activate(
			CandidateInteractionAllowedContext.bindTo(contextKeyService),
			window.document,
			shell,
			localization
		);
	}

	private async activate(
		candidateInteractionAllowed: ReturnType<typeof CandidateInteractionAllowedContext.bindTo>,
		document: Document,
		shell: IWorkbenchShellService,
		localization: ILocalizationService
	): Promise<void> {
		const root = document.createElement('section');
		root.className = 'prctr-exam-security';
		const text = document.createElement('p');
		text.tabIndex = -1;
		const actions = document.createElement('div');
		actions.className = 'prctr-exam-security__actions';
		const actionListeners = new DisposableStore();
		const pendingAcknowledgements = new Map<string, number>();
		root.append(text, actions);
		shell.part('banner').append(root);
		this._register({ dispose: () => root.remove() });
		this._register(actionListeners);
		let gate: IDisposable | undefined;
		let gateKey = '';
		let latestRevision = -1;
		const apply = (value: CandidateSecurityProjection): void => {
			if (value.revision < latestRevision) return;
			latestRevision = value.revision;
			candidateInteractionAllowed.set(
				value.canWorkspaceMutate || value.canUseBrowser || value.canSubmit
			);
			const active = document.activeElement;
			const hadBannerFocus = active instanceof HTMLElement && root.contains(active);
			const focusedCorrectionId =
				active instanceof HTMLElement && actions.contains(active)
					? active.dataset.correctionId
					: undefined;
			actionListeners.clear();
			actions.replaceChildren();
			const condition = value.activeSecurityConditions.some(
				(item) => item.state === 'required'
			)
				? messages.attention
				: value.activeSecurityConditions.length > 0
					? messages.checking
					: undefined;
			const correction = value.activeCorrections.length > 0 ? messages.correction : undefined;
			const visible = condition !== undefined || correction !== undefined;
			text.textContent = localization.format(condition ?? correction ?? messages.checking);
			shell.setPartVisible('banner', visible);
			const acknowledgements = value.activeCorrections.filter(
				(candidate) => candidate.state === 'acknowledgementRequired'
			);
			const activeAcknowledgementKeys = new Set(
				acknowledgements.map((item) => correctionKey(item.correctionId, item.revision))
			);
			for (const key of pendingAcknowledgements.keys())
				if (!activeAcknowledgementKeys.has(key)) pendingAcknowledgements.delete(key);
			for (const [index, item] of acknowledgements.entries()) {
				const button = document.createElement('button');
				button.type = 'button';
				button.dataset.correctionId = item.correctionId;
				button.dataset.correctionRevision = String(item.revision);
				const key = correctionKey(item.correctionId, item.revision);
				button.disabled = pendingAcknowledgements.has(key);
				const reason = localization.format(correctionReasonMessages[item.reason]);
				const capabilities = localizedList(
					localization.locale,
					item.affectedCapabilities.map((capability) =>
						localization.format(correctionCapabilityMessages[capability])
					)
				);
				const label = localization.format(acknowledgeCorrection, {
					reason,
					capabilities,
					position: index + 1,
					total: acknowledgements.length
				});
				button.textContent = label;
				button.setAttribute('aria-label', label);
				actions.append(button);
				actionListeners.add(
					addDisposableListener(button, 'click', () => {
						if (pendingAcknowledgements.has(key)) return;
						button.disabled = true;
						pendingAcknowledgements.set(key, value.revision);
						const intent: CandidateSecurityIntent = {
							kind: 'security.acknowledgeCorrection',
							projectionRevision: value.revision,
							correctionId: item.correctionId,
							correctionRevision: item.revision
						};
						void this.client.intent(intent).then(
							() => {
								if (pendingAcknowledgements.get(key) === value.revision)
									pendingAcknowledgements.delete(key);
							},
							() => {
								if (pendingAcknowledgements.get(key) !== value.revision) return;
								pendingAcknowledgements.delete(key);
								const current = [
									...actions.querySelectorAll<HTMLButtonElement>(
										'button[data-correction-id]'
									)
								].find(
									(candidate) =>
										candidate.dataset.correctionId === item.correctionId &&
										candidate.dataset.correctionRevision ===
											String(item.revision)
								);
								if (current !== undefined) current.disabled = false;
								if (latestRevision === value.revision)
									text.textContent = localization.format(messages.requestFailed);
							}
						);
					})
				);
			}
			if (hadBannerFocus) {
				const replacement =
					(focusedCorrectionId === undefined
						? undefined
						: [
								...actions.querySelectorAll<HTMLButtonElement>(
									'button:not(:disabled)'
								)
							].find(
								(button) => button.dataset.correctionId === focusedCorrectionId
							)) ?? actions.querySelector<HTMLButtonElement>('button:not(:disabled)');
				if (replacement !== null && replacement !== undefined) replacement.focus();
				else if (visible) text.focus();
				else shell.focusVisiblePart(['content', 'panel', 'sidebar', 'titlebar']);
			}
			const nextGate = value.paused
				? 'paused'
				: value.attemptState === 'active' &&
					  (value.posture === 'checking' || value.posture === 'uninitialized')
					? 'checking'
					: value.attemptState === 'active' &&
						  (value.posture === 'contained' || value.posture === 'failed')
						? 'failed'
						: '';
			if (nextGate === gateKey) return;
			gate?.dispose();
			gate = undefined;
			gateKey = nextGate;
			if (nextGate !== '') {
				const checking = nextGate === 'checking';
				const paused = nextGate === 'paused';
				gate = shell.overlayHost.show({
					kind: 'gate',
					title: localization.format(
						paused
							? messages.pausedTitle
							: checking
								? messages.checkingTitle
								: messages.failedTitle
					),
					message: localization.format(
						paused
							? messages.pausedMessage
							: checking
								? messages.checkingMessage
								: messages.failedMessage
					),
					accessibleLabel: localization.format(
						paused
							? messages.pausedTitle
							: checking
								? messages.checkingTitle
								: messages.failedTitle
					),
					actions: Object.freeze([])
				});
			}
		};
		const failClosed = (): void => {
			candidateInteractionAllowed.set(false);
			text.textContent = localization.format(messages.failedMessage);
			shell.setPartVisible('banner', true);
			if (gateKey === 'failed') return;
			gate?.dispose();
			gateKey = 'failed';
			gate = shell.overlayHost.show({
				kind: 'gate',
				title: localization.format(messages.failedTitle),
				message: localization.format(messages.failedMessage),
				accessibleLabel: localization.format(messages.failedTitle),
				actions: Object.freeze([])
			});
		};
		failClosed();
		const disposeChange = this.client.onDidChange(apply);
		this._register({
			dispose: () => {
				disposeChange();
				gate?.dispose();
			}
		});
		try {
			apply(await this.client.projection());
		} catch {
			if (latestRevision < 0) failClosed();
		}
	}
}

export const examSecurityContribution: WorkbenchContributionRegistration = Object.freeze({
	id: 'prctr.candidate.examSecurity' as const,
	phase: 'starting' as const,
	blocksPhase: true,
	dependencies: Object.freeze(['prctr.workbench.desktop' as const]),
	messages: contributionMessages,
	descriptor: new SyncDescriptor(ExamSecurityContribution)
});

function localizedList(locale: string, values: readonly string[]): string {
	try {
		return new Intl.ListFormat(locale === 'pseudo' ? 'en' : locale, {
			style: 'long',
			type: 'conjunction'
		}).format(values);
	} catch {
		return values.join(', ');
	}
}
function correctionKey(correctionId: string, revision: number): string {
	return `${correctionId}:${revision}`;
}
