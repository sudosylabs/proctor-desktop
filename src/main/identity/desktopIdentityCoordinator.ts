/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	validateDesktopSessionOutcome,
	type DesktopSessionOutcome
} from '../../shared/identity/desktopSessionOutcome.js';
import { DesktopAuthorizationError } from './desktopAuthorizationError.js';
import type { ServerOriginStore } from './serverOriginStore.js';
import {
	CancellationTokenSource,
	type CancellationToken
} from '../../vs/base/common/cancellation.js';
import { Emitter } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import {
	validateLaunchIdentityIntent,
	validateLaunchIdentityProjection,
	type LaunchBuild,
	type LaunchIdentityProjection
} from '../../shared/identity/launchIdentity.js';
import {
	evaluateServerReadiness,
	normalizeServerOrigin,
	validateDesktopReleaseTarget,
	type DesktopReleaseTarget,
	type ServerReadinessTransport,
	type VerifiedServerIdentity
} from './serverReadiness.js';

export interface DesktopIdentityCoordinatorOptions {
	readonly target: DesktopReleaseTarget;
	readonly transport: ServerReadinessTransport;
	readonly allowDevelopmentLoopback: boolean;
	/** The hosted-auth owner supplies this only when its complete privileged flow is available. */
	readonly authorization?: {
		start(identity: VerifiedServerIdentity, token: CancellationToken): Promise<void>;
		/** Opens the pending sign-in page again; does nothing when no sign-in is waiting. */
		reopenBrowser(): Promise<void>;
	};
	readonly now?: () => number;
	/**
	 * The origin last verified on this computer. LaunchWindow starts by checking it; a verified
	 * Institution replaces it and Change server forgets it.
	 */
	readonly rememberedServer?: ServerOriginStore;
}

/** Privileged owner of selected-server readiness; renderers cannot assert readiness or choose build metadata. */
export class DesktopIdentityCoordinator extends Disposable {
	private readonly changes = this._register(new Emitter<LaunchIdentityProjection>());
	readonly onDidChange = this.changes.event;
	private readonly target: DesktopReleaseTarget;
	private readonly now: () => number;
	private _projection: LaunchIdentityProjection;
	private operation: CancellationTokenSource | undefined;
	private verifiedIdentity: VerifiedServerIdentity | undefined;
	private generation = 0;
	private disposed = false;
	private signingIn = false;
	/** The last session outcome, shown until the candidate acts. */
	private sessionOutcome: DesktopSessionOutcome | undefined;

	constructor(private readonly options: DesktopIdentityCoordinatorOptions) {
		const target = validateDesktopReleaseTarget(options.target);
		super();
		this.target = target;
		this.now = options.now ?? Date.now;
		this._projection = this.makeProjection({ state: 'selectingServer' }, 0);
		const remembered = this.rememberedOrigin();
		if (remembered !== undefined) { void this.check(remembered, false); }
	}

	/** The stored origin, held to the same rules as a typed address; anything else is forgotten. */
	private rememberedOrigin(): string | undefined {
		const store = this.options.rememberedServer;
		const stored = store?.read();
		if (stored === undefined) { return undefined; }

		try {
			return normalizeServerOrigin(stored, this.options.allowDevelopmentLoopback);
		} catch {
			store?.clear();

			return undefined;
		}
	}

	projection(): LaunchIdentityProjection {
		return this._projection;
	}

	acceptSessionOutcome(value: DesktopSessionOutcome): void {
		if (this.disposed) { return; }
		const outcome = validateDesktopSessionOutcome(value);
		const previous = this.sessionOutcome;
		if (previous && outcome.sequence < previous.sequence) { return; }
		this.sessionOutcome = outcome;
		this.cancel();

		if (outcome.authentication === 'ending') {
			this.publish({
				state: 'authorizationFailed',
				origin: outcome.origin,
				institutionName: outcome.institutionName,
				authorizationFailure: 'verificationRequired'
			});

			return;
		}

		// The window shows the outcome over a fresh check, so its checks are never stale.
		void this.check(outcome.origin, false);
	}

	async handleIntent(value: unknown): Promise<void> {
		if (this.disposed) { throw new Error('Launch identity is disposed'); }
		const intent = validateLaunchIdentityIntent(value);
		if (this._projection.sessionOutcome?.authentication === 'ending') { return; }
		// The outcome notice stays until the candidate acts.
		this.sessionOutcome = undefined;

		switch (intent.kind) {
			case 'changeServer':
				this.cancel();
				this.options.rememberedServer?.clear();
				this.publish({ state: 'selectingServer' });

				return;

			case 'selectServer': {
				this.cancel();
				let origin: string;

				try {
					origin = normalizeServerOrigin(
						intent.address,
						this.options.allowDevelopmentLoopback
					);
				} catch {
					this.publish({ state: 'invalidServer' });

					return;
				}

				await this.check(origin, false);

				return;
			}

			case 'cancel':
				this.cancelOperation();

				return;
			case 'reopenBrowser':
				if (this._projection.state === 'authorizing') { await this.options.authorization?.reopenBrowser(); }

				return;
			case 'retry':
				if (
					!this._projection.origin ||
					this._projection.state === 'checking' ||
					this.signingIn
				) { return; }

				await this.check(this._projection.origin, false);

				return;
			case 'signIn':
				if (
					!this._projection.canSignIn ||
					this.signingIn ||
					!this._projection.origin ||
					!this.options.authorization
				) {
					throw new Error('Sign-in is not available');
				}

				await this.check(this._projection.origin, true);
		}
	}

	private async check(origin: string, startAuthorization: boolean): Promise<void> {
		const expectedIdentity = this.verifiedIdentity;
		this.cancel();
		const generation = this.generation;
		const operation = new CancellationTokenSource();
		this.operation = operation;
		this.signingIn = startAuthorization;
		const current = (): boolean =>
			!this.disposed &&
			generation === this.generation &&
			!operation.token.isCancellationRequested;
		this.publish({ state: 'checking', origin });

		try {
			if (!current()) { return; }
			const probe = await this.options.transport.probe(origin, this.target, operation.token);
			if (!current()) { return; }
			const evaluation = evaluateServerReadiness(origin, this.target, probe, this.now());
			const { identity, ...presentation } = evaluation;

			if (
				startAuthorization &&
				identity &&
				(!expectedIdentity ||
					identity.institutionId !== expectedIdentity.institutionId ||
					identity.installationId !== expectedIdentity.installationId ||
					identity.origin !== expectedIdentity.origin)
			) {
				this.publish({ ...presentation, state: 'identityChanged', origin });

				return;
			}

			this.verifiedIdentity = identity;
			if (identity) { this.options.rememberedServer?.write(identity.origin); }

			if (
				startAuthorization &&
				identity &&
				evaluation.state === 'ready' &&
				this.options.authorization
			) {
				this.publish({ ...presentation, state: 'authorizing', origin });
				if (!current()) { return; }

				try {
					await this.options.authorization.start(identity, operation.token);
				} catch (error) {
					if (current()) {
						this.publish({
							...presentation,
							state: 'authorizationFailed',
							origin,
							authorizationFailure:
								error instanceof DesktopAuthorizationError
									? error.reason
									: 'unavailable'
						});
					}

					return;
				}

				if (!current()) { return; }
			}

			this.signingIn = false;
			this.publish({ ...presentation, origin });
		} catch {
			if (current()) { this.publish({ state: 'unreachable', origin }); }
		} finally {
			if (this.operation === operation) {
				this.operation = undefined;
				this.signingIn = false;
			}

			operation.dispose();
		}
	}

	private makeProjection(
		presentation: Pick<LaunchIdentityProjection, 'state'> & Partial<LaunchIdentityProjection>,
		revision: number
	): LaunchIdentityProjection {
		return validateLaunchIdentityProjection({
			...presentation,
			...(this.sessionOutcome === undefined ? {} : { sessionOutcome: this.sessionOutcome }),
			revision,
			build: {
				release: this.target.release,
				platform: launchPlatform(this.target.platform)
			},
			developmentOrigin: presentation.origin?.startsWith('http:') ?? false,
			authorizationAvailable: this.options.authorization !== undefined,
			canSignIn:
				presentation.state === 'ready' &&
				this.options.authorization !== undefined &&
				!this.signingIn
		});
	}

	private publish(
		presentation: Pick<LaunchIdentityProjection, 'state'> & Partial<LaunchIdentityProjection>
	): void {
		if (this.disposed) { return; }
		this._projection = this.makeProjection(presentation, this._projection.revision + 1);
		this.changes.fire(this._projection);
	}

	/**
	 * Stops the running check or browser sign-in. A cancelled check returns to server
	 * selection; a cancelled sign-in keeps the selected Institution so it can be retried.
	 */
	private cancelOperation(): void {
		const { state, origin, institutionName } = this._projection;

		if (state === 'checking') {
			this.cancel();
			this.publish({ state: 'selectingServer' });

			return;
		}

		if (state === 'authorizing') {
			this.cancel();
			this.publish({
				state: 'authorizationFailed',
				...(origin === undefined ? {} : { origin }),
				...(institutionName === undefined ? {} : { institutionName }),
				authorizationFailure: 'cancelled'
			});
		}
	}

	private cancel(): void {
		this.generation++;
		this.verifiedIdentity = undefined;
		const previous = this.operation;
		this.operation = undefined;
		this.signingIn = false;
		previous?.dispose(true);
	}

	override dispose(): void {
		if (this.disposed) { return; }
		this.disposed = true;
		this.cancel();
		super.dispose();
	}
}

function launchPlatform(platform: string): LaunchBuild['platform'] {
	if (platform === 'darwin') { return 'macos'; }
	if (platform === 'win32') { return 'windows'; }

	return 'linux';
}
