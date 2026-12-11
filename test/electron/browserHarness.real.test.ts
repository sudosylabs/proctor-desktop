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

interface HarnessReport {
	readonly chrome?: unknown;
	readonly electron?: unknown;
	readonly preferences?: unknown;
	readonly renderer?: Record<string, unknown>;
	readonly zoomFactor?: unknown;
}

/** Launches Electron once on the browser harness and returns what its renderer reported. */
function runHarness(): HarnessReport {
	const electronExecutable: unknown = preparedElectron();

	if (typeof electronExecutable !== 'string') {
		throw new TypeError('Electron package did not resolve to an executable path');
	}

	const output = execFileSync(electronExecutable, ['.build/browser-harness'], {
		encoding: 'utf8',
		cwd: repositoryRoot,
		// Chromium on Linux takes its regional format from these rather than from --lang.
		env: { ...process.env, LANG: 'en_GB.UTF-8', LANGUAGE: 'en_GB', LC_ALL: 'en_GB.UTF-8' },
		timeout: 50_000
	}).trim();
	const report = JSON.parse(output) as HarnessReport;
	assert.ok(typeof report.renderer === 'object' && report.renderer !== null, 'the renderer reported');

	return report;
}

// One launch serves every fact; each is its own subtest so a failure names it.
void test('sandboxed Chromium renderer runs deterministic browser fixtures', async (t) => {
	const report = runHarness();
	const renderer = report.renderer!;

	await t.test('it runs the pinned Electron and Chromium', () => {
		assert.equal(report.electron, '44.11.3');
		assert.equal(report.chrome, '152.0.7977.169');
		assert.match(String(renderer.userAgent), /\bChrome\/152\.0\.7977\.169\b/u);
		assert.match(String(renderer.userAgent), /\bElectron\/44\.11\.3\b/u);
	});

	await t.test('its web preferences stay locked', () => {
		assert.deepEqual(report.preferences, {
			contextIsolation: true,
			nodeIntegration: false,
			nodeIntegrationInSubFrames: false,
			nodeIntegrationInWorker: false,
			sandbox: true,
			webSecurity: true,
			webviewTag: false
		});
	});

	await t.test('its page reaches no Node', () => {
		assert.equal(renderer.hasNodeProcess, false, 'process');
		assert.equal(renderer.hasNodeRequire, false, 'require');
	});

	await t.test('it lays out Arabic right to left at double zoom', () => {
		assert.equal(report.zoomFactor, 2, 'zoom');
		assert.equal(renderer.locale, 'ar', 'locale');
		assert.equal(renderer.direction, 'rtl', 'direction');
		assert.equal(renderer.heading, 'بيئة اختبار Proctor', 'heading');
	});

	await t.test('it applies the requested high-contrast, reduced-motion presentation once', () => {
		assert.deepEqual(renderer.presentation, {
			density: 'compact',
			motion: 'reduced',
			theme: 'highContrastLight',
			themeContrast: 'high',
			transparency: 'reduced'
		});
		assert.equal(renderer.motionDuration, '0ms', 'motion');
		assert.equal(renderer.overlayBackdrop, '#ffffff', 'backdrop');
		assert.equal(renderer.themeChanges, '1', 'theme changes');
	});

	await t.test('its semantic icons carry the codicon font and their accessible names', () => {
		assert.deepEqual(renderer.semanticIcons, [
			{
				ariaHidden: 'true',
				ariaLabel: null,
				fontFamily: 'prctr-codicon',
				id: 'action.settings',
				modifier: null,
				role: null,
				size: '16px'
			},
			{
				ariaHidden: null,
				ariaLabel: 'Loading examination workspace',
				fontFamily: 'prctr-codicon',
				id: 'state.loading',
				modifier: 'spin',
				role: 'img',
				size: '20px'
			}
		]);
	});

	await t.test('none of its browser tests threw', () => {
		assert.equal(renderer.browserOwnerError, undefined, String(renderer.browserOwnerError));
	});

	await t.test('its renderer reports nothing beyond these facts', () => {
		assert.deepEqual(Object.keys(renderer).sort(), [
			'activations',
			'browserOwnerTests',
			'controlExplorer',
			'direction',
			'fixture',
			'hasNodeProcess',
			'hasNodeRequire',
			'heading',
			'locale',
			'motionDuration',
			'overlayBackdrop',
			'presentation',
			'ready',
			'semanticIcons',
			'themeChanges',
			'userAgent',
			'workbenchKernelTests'
		]);
	});

	await t.test('every browser fixture suite ran to completion', () => {
		assert.equal(renderer.fixture, 'browser-harness', 'fixture');
		assert.equal(renderer.ready, 'true', 'ready');
		assert.equal(renderer.activations, '1', 'activations');
		assert.equal(renderer.browserOwnerTests, '141', 'browser owner tests');
		assert.equal(renderer.workbenchKernelTests, '27', 'workbench kernel tests');
		assert.equal(
			renderer.controlExplorer,
			'{"fixtures":7,"states":88,"interactions":94,"themes":4}',
			'Control Explorer'
		);
	});
});
