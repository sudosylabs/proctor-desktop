/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { electronExecutable as preparedElectron } from '../../build/lib/electron.ts';
import { repositoryRoot } from '../../build/lib/paths.ts';
import test from 'node:test';

// One launch serves every fact; each is its own subtest so a failure names it.
void test('three product windows use isolated capability-specific preloads and locked production preferences', async (t) => {
	const electron: unknown = preparedElectron();

	if (typeof electron !== 'string') { throw new TypeError('Electron did not resolve to an executable'); }

	const result = JSON.parse(
		execFileSync(electron, ['.build/window-skeleton'], {
			encoding: 'utf8',
			cwd: repositoryRoot,
			timeout: 25_000,
			killSignal: 'SIGKILL'
		}).trim()
	) as {
		readonly results: readonly Record<string, any>[];
		readonly integratedBrowser: Record<string, any>;
		readonly transactionalRollback: Record<string, any>;
		readonly candidateSurface: Record<string, any>;
		readonly candidateContentBounds: Record<string, any>;
		readonly chromeUpdateRecovery: Record<string, any>;
		readonly windowChromeOptions: Record<string, Record<string, any>>;
		readonly applicationMenuRemoved: boolean;
		readonly runtimeIconForwarded: boolean;
	};
	await t.test('each window exposes only its own preload API and intents', () => {
		assert.deepEqual(
			result.results.map((item) => ({
				kind: item.kind,
				names: item.renderer.names,
				intent: item.intents[0]
			})),
			[
				{ kind: 'launch', names: ['proctorLaunch'], intent: { kind: 'launch.exit' } },
				{
					kind: 'authenticated',
					names: ['proctorAuthenticated'],
					intent: { kind: 'authenticated.joinAttempt', attemptId: 'attempt-2' }
				},
				{
					kind: 'candidate',
					names: ['proctorCandidate'],
					intent: { kind: 'candidate.requestDeparture' }
				}
			]
		);
	});

	await t.test('each window keeps locked web preferences and reaches no Node', () => {
		for (const item of result.results) {
			assert.equal(item.renderer.bootstrap.kind, item.kind, item.kind);
			assert.equal(item.renderer.hasNodeProcess, false, item.kind);
			assert.equal(item.renderer.hasNodeRequire, false, item.kind);
			assert.deepEqual(item.preferences, {
				allowRunningInsecureContent: false,
				contextIsolation: true,
				nodeIntegration: false,
				nodeIntegrationInSubFrames: false,
				nodeIntegrationInWorker: false,
				sandbox: true,
				webSecurity: true,
				webviewTag: false
			}, item.kind);
		}
	});

	await t.test('each window denies popups, DevTools, reload and subframe authorization', () => {
		for (const item of result.results) {
			assert.equal(item.renderer.popupDenied, true, `${item.kind} popups`);
			assert.equal(item.devToolsDisabled, true, `${item.kind} DevTools`);
			assert.equal(item.reloadDenied, true, `${item.kind} reload`);
			assert.equal(item.subframeAuthorizationRejected, true, `${item.kind} subframes`);
		}
	});

	await t.test('Launch and Authenticated windows report this platform’s chrome; CandidateWindow none', () => {
		for (const item of result.results) {
			if (item.kind === 'candidate') { assert.equal(item.renderer.windowChrome, undefined); }
			else {
				assert.equal(
					item.renderer.windowChrome.platform,
					process.platform === 'darwin' || process.platform === 'win32'
						? process.platform
						: 'linux'
				);
				assert.equal(
					item.renderer.windowChrome.mode,
					process.platform === 'darwin' ? 'nativeTrafficLights' : 'nativeOverlay'
				);
				assert.equal(item.renderer.windowChrome.fullscreen, false);
				assert.ok(item.renderer.windowChrome.titlebarHeight >= 24);
			}
		}
	});

	const launchFrame = {
		width: 440,
		height: 600,
		minWidth: 440,
		minHeight: 600,
		fullscreenable: false,
		maximizable: false,
		resizable: false,
		title: 'Proctor'
	};


	await t.test('LaunchWindow on macOS opens clear over vibrancy, also right to left', () => {
		// macOS 15 shows vibrancy behind a clear window.
		assert.deepEqual(result.windowChromeOptions.darwin, {
			...launchFrame,
			backgroundColor: '#00000000',
			vibrancy: 'sidebar',
			titleBarStyle: 'hidden',
			titleBarOverlay: true,
			acceptFirstMouse: true
		});
		// macOS 26 shows the same vibrancy.
		assert.deepEqual(result.windowChromeOptions.darwinRtl, {
			...launchFrame,
			backgroundColor: '#00000000',
			vibrancy: 'sidebar',
			titleBarStyle: 'hidden',
			titleBarOverlay: true,
			acceptFirstMouse: true
		});
	});

	await t.test('with Reduce Transparency, LaunchWindow opens opaque in the theme’s canvas colour', () => {
		// Reduce Transparency opens the window opaque in the theme's canvas colour.
		assert.deepEqual(result.windowChromeOptions.darwinReducedTransparency, {
			...launchFrame,
			backgroundColor: '#fbf6fd',
			titleBarStyle: 'hidden',
			titleBarOverlay: true,
			acceptFirstMouse: true
		});
	});

	await t.test('LaunchWindow on Windows and Linux keeps its own 32 px title bar', () => {
		for (const platform of ['win32', 'linux']) {
			const options = result.windowChromeOptions[platform]!;
			assert.equal(options.frame, false);
			assert.equal(options.title, 'Proctor');
			assert.equal(options.backgroundColor, '#1b171d');
			assert.equal(options.titleBarStyle, 'hidden');
			// LaunchWindow keeps the design's 32 px title bar; the overlay leaves its bottom pixel to the page.
			assert.deepEqual(options.titleBarOverlay, {
				color: '#1b171d',
				symbolColor: '#f1eaf3',
				height: 31
			});
		}
	});

	await t.test('LaunchWindow on Windows 11 shows Mica under the caption buttons', () => {
		// Windows 11 shows Mica, with the caption buttons on the material.
		assert.equal(result.windowChromeOptions.win32Mica!.backgroundMaterial, 'mica');
		assert.equal(result.windowChromeOptions.win32Mica!.backgroundColor, '#00000000');
		assert.deepEqual(result.windowChromeOptions.win32Mica!.titleBarOverlay, {
			color: '#00000000',
			symbolColor: '#f1eaf3',
			height: 31
		});
	});

	await t.test('AuthenticatedWindow shows the same material, stays resizable and keeps its own title bar', () => {
		// AuthenticatedWindow shows the same material, stays resizable, and keeps its own title bar.
		assert.deepEqual(result.windowChromeOptions.authenticatedDarwin, {
			width: 1180,
			height: 760,
			minWidth: 640,
			minHeight: 480,
			title: 'Proctor',
			backgroundColor: '#00000000',
			vibrancy: 'sidebar',
			titleBarStyle: 'hidden',
			titleBarOverlay: true,
			acceptFirstMouse: true
		});
		assert.deepEqual(result.windowChromeOptions.authenticatedWin32Mica, {
			width: 1180,
			height: 760,
			minWidth: 640,
			minHeight: 480,
			title: 'Proctor',
			backgroundColor: '#00000000',
			backgroundMaterial: 'mica',
			frame: false,
			titleBarStyle: 'hidden',
			titleBarOverlay: { color: '#00000000', symbolColor: '#f1eaf3', height: 31 }
		});
	});

	await t.test('CandidateWindow cannot be closed, moved, resized or made full screen by the frame', () => {
		assert.deepEqual(result.windowChromeOptions.candidate, {
			width: 1280,
			height: 800,
			titleBarStyle: 'hidden',
			closable: false,
			frame: false,
			fullscreenable: false,
			maximizable: false,
			minimizable: false,
			movable: false,
			resizable: false
		});
	});

	await t.test('window chrome updates are retried until they apply', () => {
		assert.deepEqual(result.chromeUpdateRecovery, {
			overlayAttempts: 4,
			dimmedOverlay: {
				color: 'rgb(7, 9, 12)',
				symbolColor: 'rgb(63, 67, 72)',
				height: 35
			},
			trafficLightAttempts: 3,
			sheetAttempts: 3
		});
	});

	await t.test('the application menu is removed and the runtime icon forwarded', () => {
		assert.equal(result.applicationMenuRemoved, true);
		assert.equal(result.runtimeIconForwarded, true);
	});

	await t.test('the candidate browser surface is validated and fills the content below the bar', () => {
		assert.equal(
			result.results.find((item) => item.kind === 'candidate')?.renderer
				.browserSurfaceValidationRejected,
			true
		);
		assert.deepEqual(result.candidateSurface, {
			visible: true,
			focus: true,
			bounds: {
				x: 0,
				y: 10,
				width: result.candidateContentBounds.width,
				height: result.candidateContentBounds.height - 10
			}
		});
	});

	await t.test('the integrated browser denies popups, permissions and unlisted requests and keeps activity minimal', () => {
		assert.deepEqual(
			{
				popupDenied: result.integratedBrowser.popupDenied,
				permissionDenied: result.integratedBrowser.permissionDenied,
				subresourceBlocked: result.integratedBrowser.subresourceBlocked,
				secretContacted: result.integratedBrowser.secretContacted,
				redirectTargetContacted: result.integratedBrowser.redirectTargetContacted,
				devToolsDisabled: result.integratedBrowser.devToolsDisabled,
				sandbox: result.integratedBrowser.sandbox,
				surfaceVisible: result.integratedBrowser.surfaceVisible,
				surfaceBounds: result.integratedBrowser.surfaceBounds,
				surfaceFocusedOnce: result.integratedBrowser.surfaceFocusedOnce,
				surfaceFocusReleased: result.integratedBrowser.surfaceFocusReleased,
				focusObserverReported: result.integratedBrowser.focusObserverReported,
				activityContainsSensitivePayload:
					result.integratedBrowser.activityContainsSensitivePayload
			},
			{
				popupDenied: true,
				permissionDenied: true,
				subresourceBlocked: true,
				secretContacted: false,
				redirectTargetContacted: false,
				devToolsDisabled: true,
				sandbox: true,
				surfaceVisible: true,
				surfaceBounds: { x: 8, y: 12, width: 640, height: 480 },
				surfaceFocusedOnce: true,
				surfaceFocusReleased: true,
				focusObserverReported: true,
				activityContainsSensitivePayload: false
			}
		);
		assert.equal(
			result.integratedBrowser.activityKinds.includes('blockedTopLevelNavigation'),
			true
		);
	});

	await t.test('a failed browser composition rolls back completely', () => {
		assert.deepEqual(result.integratedBrowser.compositionRollback, {
			rejected: true,
			handlersRemaining: 0,
			detached: 1,
			activityDisposed: 1,
			destroyed: true
		});
	});

	await t.test('failed settings, security and window compositions roll back', () => {
		assert.deepEqual(result.transactionalRollback, {
			settings: { rejected: true, handlersRemaining: 0 },
			security: { rejected: true, handlersRemaining: 0 },
			productWindow: { rejected: true, handlersRemaining: 0, windowDestroyed: true }
		});
	});
});
