/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { IBrowserThemeService } from '../../src/windows/workbench/theme/themeService.js';
import { bootstrapWorkbench } from '../../src/windows/workbench/bootstrap.js';
import { authenticatedComposition } from '../../src/windows/authenticated/authenticatedManifest.js';
import { commonWorkbenchContributions } from '../../src/windows/workbench/workbench.common.main.js';
import { createDesktopWorkbenchContribution } from '../../src/windows/workbench/workbench.desktop.main.js';
import { authenticatedFrameContribution } from '../../src/windows/authenticated/authenticated.contribution.js';
import { examActivityContribution } from '../../src/windows/authenticated/examActivity/examActivity.contribution.js';
import { accountContribution } from '../../src/windows/authenticated/account/account.contribution.js';
import { IAuthenticatedNavigationService } from '../../src/shared/authenticatedNavigation/authenticatedNavigation.js';
import { memorySystemNotifications } from './accountTestServices.ts';
import { authenticatedWindowServices } from '../../src/windows/authenticated/authenticatedServices.js';
import type { SettingsRendererClient } from '../../src/shared/settings/settingsRendererClient.js';
import {
	inertContribution,
	unavailableAccount,
	unavailableAdministration,
	unusedClipboard
} from './authenticatedTestServices.js';
import type {
	ExamActivity,
	ExamActivityClient
} from '../../src/shared/examActivity/examActivityProtocol.js';
import type { ProductArea } from '../../src/shared/identity/authenticatedIdentity.js';
import { isMacintosh } from '../../src/vs/base/common/platform.js';

export const sampleExams: readonly ExamActivity[] = [
	{
		sittingId: 'y'.repeat(26),
		title: 'Algorithms and data structures',
		academicUnit: 'School of Computing',
		className: 'Computer Science · Year 2',
		startsAt: '2026-09-21T08:00:00Z',
		endsAt: '2026-09-21T10:00:00Z',
		sitting: 'open',
		joinOpensAt: null,
		joinClosesAt: null,
		activity: 'available',
		access: 'joinable',
		actions: ['enter'],
		attemptId: null,
		attempt: null,
		submittedAt: null,
		receiptCode: null,
		handedIn: null,
		resultReleasedAt: null
	},
	{
		sittingId: 'b'.repeat(26),
		title: 'Database systems',
		academicUnit: 'School of Computing',
		className: 'Computer Science · Year 2',
		startsAt: '2026-09-24T12:00:00Z',
		endsAt: '2026-09-24T14:00:00Z',
		sitting: 'scheduled',
		joinOpensAt: null,
		joinClosesAt: null,
		activity: 'upcoming',
		access: 'not_open',
		actions: [],
		attemptId: null,
		attempt: null,
		submittedAt: null,
		receiptCode: null,
		handedIn: null,
		resultReleasedAt: null
	},
	{
		sittingId: 'n'.repeat(26),
		title: 'Introduction to programming',
		academicUnit: 'School of Computing',
		className: 'Computer Science · Year 1',
		startsAt: '2026-09-02T08:00:00Z',
		endsAt: '2026-09-02T10:00:00Z',
		sitting: 'closed',
		joinOpensAt: null,
		joinClosesAt: null,
		activity: 'results_available',
		access: 'result_available',
		actions: ['view_result'],
		attemptId: 'r'.repeat(26),
		attempt: {
			state: 'submitted',
			savedAt: null,
			suspendedAt: null,
			reallowedAt: null,
			suspensionReason: null
		},
		submittedAt: '2026-09-02T09:46:00Z',
		receiptCode: '7K2P-9QXR-M4TA-61BD',
		handedIn: 'candidate_submitted',
		resultReleasedAt: '2026-09-05T09:00:00Z'
	}
];

export async function mountExamActivityFixture(
	document: Document,
	client: ExamActivityClient,
	areas: readonly ProductArea[] = [
		'account',
		'settings',
		'student_activity',
		'exam_management',
		'administration'
	]
) {
	// The harness keeps local storage between runs; news read in an earlier run starts unread.
	const storage = document.defaultView?.localStorage;

	for (const key of Object.keys(storage ?? {})) { if (key.startsWith('prctr.authenticated.notifications.')) { storage?.removeItem(key); } }

	const settings: SettingsRendererClient = {
		projection: () => new Promise(() => { }),
		async preview() { },
		async cancelPreview() { },
		async commit() {
			return { kind: 'unavailable' as const };
		},
		onDidChange: () => () => { }
	};
	const result = await bootstrapWorkbench(
		document,
		authenticatedComposition,
		[
			...commonWorkbenchContributions,
			createDesktopWorkbenchContribution('authenticated', async () => ({
				kind: 'authenticated',
				windowId: 'window:exam-activity-fixture',
				institutionOrigin: 'https://institution.example.test',
				principalId: 'y'.repeat(26),
				sessionId: 'b'.repeat(26),
				initialDestination: 'activity',
				identity: {
					principalId: 'y'.repeat(26),
					sessionId: 'b'.repeat(26),
					institutionOrigin: 'https://institution.example.test',
					institutionName: 'Northbridge University',
					displayName: 'Alex Lawson',
					availableProductAreas: areas,
					noCurrentAffiliation: false,
					noAssignedAccess: false
				}
			})),
			authenticatedFrameContribution,
			examActivityContribution,
			accountContribution,
			inertContribution('prctr.authenticated.administration', [
				'prctr.authenticated.navigation'
			]),
			inertContribution('prctr.authenticated.settings', ['prctr.authenticated.navigation'])
		],
		{
			windowChrome: {
				async configuration() {
					return {
						platform: isMacintosh ? 'darwin' : 'linux',
						mode: isMacintosh ? 'nativeTrafficLights' : 'nativeOverlay',
						controlsLocation: isMacintosh ? 'left' : 'right',
						titlebarHeight: 35,
						fullscreen: false,
						material: 'none' as const
					};
				},
				setColorScheme: async (scheme) =>
					scheme !== 'system'
						? scheme
						: matchMedia('(prefers-color-scheme: dark)').matches
							? 'dark'
							: 'light',
				onDidChangeMaterial: () => ({ dispose() { } }),
				onDidChangeFullscreen() {
					return { dispose() { } };
				},
				zoomFactor() {
					return 1;
				},
				async update() { }
			},
			services: authenticatedWindowServices({
				log() { },
				async signOut() { },
				account: unavailableAccount,
				administration: unavailableAdministration,
				settings,
				clipboard: unusedClipboard,
				examActivity: client,
				systemNotifications: memorySystemNotifications()
			})
		}
	);
	const [navigation, theme] = result.instantiationService.invokeFunction(
		(accessor) =>
			[
				accessor.get(IAuthenticatedNavigationService),
				accessor.get(IBrowserThemeService)
			] as const
	);

	return { ...result, navigation, theme };
}
