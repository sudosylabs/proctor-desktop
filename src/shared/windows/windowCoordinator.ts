/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import {
	validateWindowDescriptor,
	type AuthenticatedWindowDescriptor,
	type CandidateWindowDescriptor,
	type ProductWindowDescriptor,
	type ProductWindowIntent
} from './windowProtocol.js';

export interface ManagedProductWindow {
	readonly descriptor: ProductWindowDescriptor;
	readonly destroyed: boolean;
	show(): void;
	destroy(): void;
	setCloseVeto(veto: boolean): void;
}

export interface ProductWindowFactory {
	create(
		descriptor: ProductWindowDescriptor,
		onIntent: (intent: ProductWindowIntent) => void,
		onTerminated: (reason: ProductWindowTerminationReason) => void
	): ManagedProductWindow;
}

export type ProductWindowTerminationReason = 'closed' | 'loadFailed';
export interface ProductWindowTermination {
	readonly descriptor: ProductWindowDescriptor;
	readonly reason: ProductWindowTerminationReason;
}

export interface TrustedWindowIntentSink {
	accept(descriptor: ProductWindowDescriptor, intent: ProductWindowIntent): void;
}

export class ProductWindowCoordinator {
	private readonly factory: ProductWindowFactory;
	private readonly intentSink: TrustedWindowIntentSink;
	private readonly terminationListeners = new Set<(termination: ProductWindowTermination) => void>();
	private _current: ManagedProductWindow | undefined;
	private _termination: ProductWindowTermination | undefined;
	private candidateDepartureAllowed = false;

	constructor(factory: ProductWindowFactory, intentSink: TrustedWindowIntentSink) {
		this.factory = factory;
		this.intentSink = intentSink;
	}

	get current(): ProductWindowDescriptor | undefined {
		return this._current?.descriptor;
	}

	get termination(): ProductWindowTermination | undefined {
		return this._termination;
	}

	onDidTerminate(listener: (termination: ProductWindowTermination) => void): { dispose(): void } {
		this.terminationListeners.add(listener);

		return Object.freeze({ dispose: () => this.terminationListeners.delete(listener) });
	}

	openInitial(descriptorValue: unknown): void {
		if (this._current !== undefined) { throw new Error('An initial product window is already open'); }

		const descriptor = validateWindowDescriptor(descriptorValue);

		if (descriptor.kind === 'candidate') { throw new Error('CandidateWindow is never a relaunch entrypoint'); }

		this.replace(descriptor);
	}

	completeSignIn(descriptorValue: unknown): void {
		this.requireCurrent('launch');
		const descriptor = validateWindowDescriptor(descriptorValue);

		if (descriptor.kind !== 'authenticated' || !descriptor.identity) { throw new Error('Sign-in requires a verified authenticated identity'); }

		this.replace(descriptor);
	}

	returnToLaunch(windowId: string): void {
		this.requireCurrent('authenticated');
		this.replace({ kind: 'launch', windowId });
	}

	enterCandidate(descriptorValue: unknown): void {
		const descriptor = validateWindowDescriptor(descriptorValue);
		const current = this.requireCurrent('authenticated');

		if (descriptor.kind !== 'candidate' || !sameBinding(current, descriptor)) {
			throw new Error(
				'Candidate transition does not preserve the trusted Principal, Session, and Institution binding'
			);
		}

		this.candidateDepartureAllowed = false;
		this.replace(descriptor);
		this._current!.setCloseVeto(true);
	}

	allowCandidateDeparture(): void {
		this.requireCurrent('candidate');
		this.candidateDepartureAllowed = true;
		this._current!.setCloseVeto(false);
	}

	leaveCandidate(descriptorValue: unknown): void {
		const descriptor = validateWindowDescriptor(descriptorValue);
		const current = this.requireCurrent('candidate');

		if (!this.candidateDepartureAllowed) { throw new Error('Candidate departure has not been authorized'); }

		if (descriptor.kind !== 'authenticated' || !sameBinding(current, descriptor)) { throw new Error('Authenticated return does not preserve the trusted binding'); }

		this.replace(descriptor);
		this.candidateDepartureAllowed = false;
	}

	shutdown(): void {
		const current = this._current;
		this._current = undefined;
		current?.destroy();
	}

	private replace(descriptor: ProductWindowDescriptor): void {
		const previous = this._current;
		this._current = undefined;
		previous?.destroy();
		let created: ManagedProductWindow | undefined;
		let pendingTermination: ProductWindowTerminationReason | undefined;
		created = this.factory.create(
			descriptor,
			(intent) => {
				if (created === undefined) { throw new Error('Product window intent arrived before creation completed'); }

				this.acceptIntent(created, intent);
			},
			(reason) => {
				if (created === undefined) { pendingTermination = reason; }
				else { this.acceptTermination(created, reason); }
			}
		);

		if (pendingTermination !== undefined) {
			created.destroy();
			this.publishTermination(descriptor, pendingTermination);
			throw new Error(`Product window terminated during creation: ${pendingTermination}`);
		}

		this._termination = undefined;
		this._current = created;
		created.show();
	}

	private acceptIntent(sender: ManagedProductWindow, intent: ProductWindowIntent): void {
		if (sender !== this._current || sender.destroyed) { throw new Error('Intent sender is not the active product window'); }

		this.intentSink.accept(sender.descriptor, intent);
	}

	private acceptTermination(sender: ManagedProductWindow, reason: ProductWindowTerminationReason): void {
		if (sender !== this._current) { return; }
		this._current = undefined;
		this.candidateDepartureAllowed = false;
		this.publishTermination(sender.descriptor, reason);
	}

	private publishTermination(
		descriptor: ProductWindowDescriptor,
		reason: ProductWindowTerminationReason
	): void {
		const termination = Object.freeze({ descriptor, reason });
		this._termination = termination;
		for (const listener of [...this.terminationListeners]) { listener(termination); }
	}

	private requireCurrent<K extends ProductWindowDescriptor['kind']>(
		kind: K
	): Extract<ProductWindowDescriptor, { kind: K }> {
		const descriptor = this._current?.descriptor;
		if (descriptor?.kind !== kind) { throw new Error(`Expected active ${kind} window`); }

		return descriptor as Extract<ProductWindowDescriptor, { kind: K }>;
	}
}

function sameBinding(
	left: AuthenticatedWindowDescriptor | CandidateWindowDescriptor,
	right: AuthenticatedWindowDescriptor | CandidateWindowDescriptor
): boolean {
	return (
		left.institutionOrigin === right.institutionOrigin &&
		left.principalId === right.principalId &&
		left.sessionId === right.sessionId
	);
}
