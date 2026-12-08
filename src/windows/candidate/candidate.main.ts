/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

// First, so its stylesheet declares the cascade layer order before any other.
import '../workbench/documentLayout.js';
import type { ServiceCollection } from '../../vs/platform/instantiation/common/serviceCollection.js';
import type { StorageClient } from '../../shared/storage/storageProtocol.js';
import type { CandidateWindowDescriptor } from '../../shared/windows/windowProtocol.js';
import { bootstrapWorkbench } from '../workbench/bootstrap.js';
import { candidateComposition } from './candidateManifest.js';
import { attemptWorkspaceContribution } from './attemptWorkspace/attemptWorkspace.contribution.js';
import { examSecurityContribution } from './examSecurity/examSecurity.contribution.js';
import { integratedBrowserContribution } from './integratedBrowser/integratedBrowser.contribution.js';
import {
	CandidateSecurityService,
	ICandidateSecurityService,
	type CandidateSecurityRendererClient
} from '../../shared/examSecurity/candidateSecurity.js';
import {
	IIntegratedBrowserService,
	IntegratedBrowserService,
	type IntegratedBrowserRendererClient
} from '../../shared/integratedBrowser/integratedBrowser.js';
import { commonWorkbenchContributions } from '../workbench/workbench.common.main.js';
import { createDesktopWorkbenchContribution } from '../workbench/workbench.desktop.main.js';

interface CandidatePreloadApi {
	bootstrap(): Promise<CandidateWindowDescriptor>;
	readonly security: CandidateSecurityRendererClient;
	readonly browser: IntegratedBrowserRendererClient;
	readonly storage: StorageClient;
}
const api = (globalThis as unknown as { readonly proctorCandidate?: CandidatePreloadApi })
	.proctorCandidate;
if (api === undefined) { throw new Error('Candidate preload API is unavailable'); }
const preload = api;

/** The preload's capabilities, each as the window service that presents it. */
function registerPreloadServices(services: ServiceCollection): void {
	services.set(ICandidateSecurityService, new CandidateSecurityService(preload.security));
	services.set(IIntegratedBrowserService, new IntegratedBrowserService(preload.browser));
}

const candidateWindow = await bootstrapWorkbench(
	document,
	candidateComposition,
	[
		...commonWorkbenchContributions,
		createDesktopWorkbenchContribution('candidate', () => preload.bootstrap()),
		attemptWorkspaceContribution,
		integratedBrowserContribution,
		examSecurityContribution
	],
	{ storage: preload.storage, services: [registerPreloadServices] }
);
globalThis.addEventListener('pagehide', () => candidateWindow.disposables.dispose(), {
	once: true
});
