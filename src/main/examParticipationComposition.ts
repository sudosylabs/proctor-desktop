/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { safeStorage } from 'electron';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import type { IInstantiationService } from '../vs/platform/instantiation/common/instantiation.js';
import { ScreenRecordingKeys } from './native/screenRecordingKey.js';
import { openOsProtectedRecordStore } from './protectedStorage/osProtectedRecordStore.js';
import type { SessionApi } from './serverApi/sessionApi.js';
import type { CertificationEvidence } from '../shared/examSecurity/certification.js';
import { ExamParticipationService } from './examSecurity/examParticipationService.js';
import { SPOOL_BYTES } from './examSecurity/nativeDeliveryService.js';

export interface ExamParticipationCompositionOptions {
	/** The bound Session's client; its realtime events carry the command channel. */
	readonly api: SessionApi;
	readonly certification: CertificationEvidence;
	readonly nativeRegistryDigest: string;
	readonly configurationManifestFingerprint: string;
	/** Privileged per-principal state directory, never supplied by a renderer. */
	readonly stateDirectory: string;
	/** Opaque principal/Session binding for the protected spool's scope. */
	readonly scope: string;
	/** Whether the Session is still the one this composition was made for. */
	readonly authorized: () => boolean;
}

/**
 * Composes one Session's exam participation: the native delivery spool in OS-protected storage,
 * the per-Attempt screen recording key sealed by the OS keystore, and the realtime command
 * channel, on the native agent the instantiation service provides. The returned owner must be
 * disposed when the Session ends.
 */
export function createExamParticipationComposition(
	instantiationService: IInstantiationService,
	options: ExamParticipationCompositionOptions
): ExamParticipationService {
	const recordings = new ScreenRecordingKeys(
		join(options.stateDirectory, 'recordings'),
		safeStorage
	);

	return instantiationService.createInstance(ExamParticipationService, {
		api: options.api,
		events: options.api.events,
		certification: options.certification,
		nativeRegistryDigest: options.nativeRegistryDigest,
		configurationManifestFingerprint: options.configurationManifestFingerprint,
		openSpool: (attemptId) =>
			openOsProtectedRecordStore({
				directory: join(options.stateDirectory, 'native-delivery'),
				scope: `native-delivery:${options.scope}:${attemptId}`,
				maximumRecordBytes: SPOOL_BYTES + 1024 * 1024,
				maximumTotalBytes: 4 * (SPOOL_BYTES + 1024 * 1024),
				maximumRecords: 64,
				authorized: options.authorized
			}),
		recordings,
		randomBytes: (length) => new Uint8Array(randomBytes(length))
	});
}
