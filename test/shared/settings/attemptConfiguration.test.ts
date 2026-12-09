/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { ATTEMPT_CONFIGURATION_MANIFEST_FINGERPRINT } from '../../../src/shared/settings/attemptConfigurationManifest.ts';
import assert from 'node:assert';
import { suite, test } from '../../vs/base/common/upstream/testAdapter.ts';
import {
	checkAttemptConfigurationCompatibility,
	deriveAttemptConfiguration,
	projectFrozenAttemptConfiguration,
	validateFrozenAttemptConfiguration,
	type FrozenAttemptConfiguration
} from '../../../src/shared/settings/attemptConfiguration.ts';
import { parseSettingsDocument } from '../../../src/shared/settings/settingsDocument.ts';
import { EffectiveSettings } from '../../../src/shared/settings/settingsResolution.ts';
import { settingsRegistry } from '../../../src/shared/settings/settingsRegistry.ts';

void suite('Attempt Configuration', () => {
	test('derives a closed immutable candidate-safe object', () => {
		const effective = new EffectiveSettings(
			parseSettingsDocument('{"editor.fontSize":18,"editor.tabSize":2,"http.proxy":"x"}'),
			{ window: 'candidate' }
		);
		const candidate = deriveAttemptConfiguration(
			effective,
			{
				registryFingerprint: settingsRegistry.fingerprint,
				desktopBuild: '1.0.0',
				desktopTarget: 'darwin-arm64',
				userSettingsRevision: 'rev-1'
			},
			[],
			[]
		);
		assert.strictEqual(candidate.presentation.editorFontSize, 18);
		assert.strictEqual('tabSize' in candidate.presentation, false);
		assert.strictEqual('source' in candidate, false);
		assert.deepStrictEqual(candidate.approvedCommands, []);
		assert.deepStrictEqual(candidate.approvedKeybindings, []);
		assert.ok(Object.isFrozen(candidate.presentation));
		assert.throws(
			() =>
				deriveAttemptConfiguration(
					effective,
					{
						registryFingerprint: settingsRegistry.fingerprint,
						desktopBuild: '1.0.0',
						desktopTarget: 'darwin-arm64',
						userSettingsRevision: 'rev-1'
					},
					Array(129).fill('candidate.submit'),
					[]
				),
			/too large/u
		);
		assert.throws(
			() =>
				deriveAttemptConfiguration(
					effective,
					{
						registryFingerprint: settingsRegistry.fingerprint,
						desktopBuild: '1.0.0',
						desktopTarget: 'darwin-arm64',
						userSettingsRevision: 'rev-1'
					},
					[],
					Array(129).fill('ctrl+enter')
				),
			/too large/u
		);
	});

	test('freezes the chosen app and editor fonts, and defaults to the bundled Plex faces', () => {
		const identity = {
			registryFingerprint: settingsRegistry.fingerprint,
			desktopBuild: '1.0.0',
			desktopTarget: 'darwin-arm64',
			userSettingsRevision: 'rev-1'
		};
		const chosen = deriveAttemptConfiguration(
			new EffectiveSettings(
				parseSettingsDocument(
					'{"workbench.fontFamily":"opendyslexic","editor.fontFamily":"jetbrains-mono","editor.fontLigatures":true}'
				),
				{ window: 'candidate' }
			),
			identity,
			[],
			[]
		);
		const unset = deriveAttemptConfiguration(
			new EffectiveSettings(parseSettingsDocument('{"editor.fontFamily":"Comic Sans MS"}'), {
				window: 'candidate'
			}),
			identity,
			[],
			[]
		);

		assert.deepStrictEqual(
			[chosen.presentation.uiFontFamily, chosen.presentation.editorFontFamily, chosen.presentation.editorFontLigatures],
			['opendyslexic', 'jetbrains-mono', true]
		);
		assert.deepStrictEqual(
			[unset.presentation.uiFontFamily, unset.presentation.editorFontFamily, unset.presentation.editorFontLigatures],
			['ibm-plex-sans', 'ibm-plex-mono', false]
		);
	});

	/** A configuration the server froze on build 1 for Windows. */
	function frozenConfiguration(): FrozenAttemptConfiguration {
		const base = deriveAttemptConfiguration(
			new EffectiveSettings(parseSettingsDocument('{}'), { window: 'candidate' }),
			{
				registryFingerprint: settingsRegistry.fingerprint,
				desktopBuild: '1',
				desktopTarget: 'win32-x64',
				userSettingsRevision: 'r'
			},
			[],
			[]
		);

		return Object.freeze({
			...base,
			attemptConfigurationRevision: 'a1',
			digest: 'sha256:server'
		}) as FrozenAttemptConfiguration;
	}

	test('a frozen configuration is accepted exactly as the server froze it', () => {
		const frozen = frozenConfiguration();

		assert.deepStrictEqual(validateFrozenAttemptConfiguration(frozen), frozen);
	});

	test('re-entry accepts the build the configuration was frozen on and a patched one', () => {
		for (const desktopBuild of ['1', '2']) {
			assert.deepStrictEqual(
				checkAttemptConfigurationCompatibility(frozenConfiguration(), {
					manifestFingerprint: ATTEMPT_CONFIGURATION_MANIFEST_FINGERPRINT,
					registryFingerprint: settingsRegistry.fingerprint,
					desktopBuild,
					desktopTarget: 'win32-x64'
				}),
				{ compatible: true },
				`build ${desktopBuild}`
			);
		}
	});

	test('a local constraint strengthens the projection without changing what was frozen', () => {
		const frozen = frozenConfiguration();

		const projection = projectFrozenAttemptConfiguration(frozen, [
			{ id: 'accessibility.reducedMotion', value: true, reason: 'OS request' }
		]);

		assert.strictEqual(projection.presentation.reducedMotion, true, 'the projection');
		assert.strictEqual(frozen.presentation.reducedMotion, false, 'the frozen configuration');
	});

	test('constraints apply their values and keep their reasons on one line', () => {
		const frozen = frozenConfiguration();

		const strengthened = projectFrozenAttemptConfiguration(frozen, [
			{ id: 'workbench.preferHighContrast', value: true, reason: '  OS\ncontrast request  ' },
			{ id: 'editor.fontSize', value: frozen.presentation.editorFontSize + 2, reason: 'larger type' }
		]);

		assert.strictEqual(strengthened.presentation.preferHighContrast, true, 'contrast');
		assert.strictEqual(strengthened.presentation.editorFontSize, frozen.presentation.editorFontSize + 2, 'type');
		assert.deepStrictEqual(strengthened.appliedConstraintReasons, ['OS contrast request', 'larger type']);
	});

	test('a constraint on a setting that is not candidate-safe is refused', () => {
		assert.throws(() =>
			projectFrozenAttemptConfiguration(frozenConfiguration(), [
				{ id: 'editor.tabSize', value: 2, reason: 'not candidate-safe' }
			])
		);
	});

	test('a constraint that would weaken an already strong setting is refused', () => {
		const frozen = frozenConfiguration();
		const alreadyStrong = {
			...frozen,
			presentation: {
				...frozen.presentation,
				reducedMotion: true,
				screenReaderMode: 'auto' as const,
				announcementMode: 'auto' as const
			}
		};

		for (const constraint of [
			{ id: 'accessibility.reducedMotion', value: false, reason: 'weaker' },
			{ id: 'accessibility.screenReaderMode', value: 'off', reason: 'weaker' },
			{ id: 'accessibility.announcementMode', value: 'minimal', reason: 'weaker' }
		] as const) {
			assert.throws(
				() => projectFrozenAttemptConfiguration(alreadyStrong, [constraint]),
				/preserve or strengthen/u,
				constraint.id
			);
		}
	});

	test('a constraint whose value has the wrong type is refused', () => {
		assert.throws(
			() =>
				projectFrozenAttemptConfiguration(frozenConfiguration(), [
					{ id: 'window.zoomLevel', value: 'large', reason: 'invalid' } as never
				]),
			/preserve or strengthen/u
		);
	});

	test('the same setting constrained twice is refused', () => {
		const frozen = frozenConfiguration();

		assert.throws(
			() =>
				projectFrozenAttemptConfiguration(frozen, [
					{ id: 'window.zoomLevel', value: frozen.presentation.zoomPercent, reason: 'one' },
					{ id: 'window.zoomLevel', value: frozen.presentation.zoomPercent, reason: 'two' }
				]),
			/duplicated/u
		);
	});

	test('rejects malformed or non-canonical frozen values before projection', () => {
		const effective = new EffectiveSettings(parseSettingsDocument('{}'), {
			window: 'candidate'
		});
		const base = deriveAttemptConfiguration(
			effective,
			{
				registryFingerprint: settingsRegistry.fingerprint,
				desktopBuild: '1',
				desktopTarget: 'darwin-arm64',
				userSettingsRevision: 'r1'
			},
			[],
			[]
		);
		const frozen = {
			...base,
			attemptConfigurationRevision: 'a1',
			digest: 'sha256:server'
		} as FrozenAttemptConfiguration;

		for (const invalid of [
			{ ...frozen, unexpected: true },
			{ ...frozen, presentation: { ...frozen.presentation, zoomPercent: Number.NaN } },
			{ ...frozen, presentation: { ...frozen.presentation, editorFontFamily: 'comic-sans' } },
			{ ...frozen, digest: 'not-a-digest' },
			{ ...frozen, approvedCommands: ['bad value'] },
			{ ...frozen, approvedCommands: Array(129).fill('candidate.submit') },
			{ ...frozen, approvedKeybindings: ['ctrl+enter', 'ctrl+enter'] }
		]) { assert.throws(() => validateFrozenAttemptConfiguration(invalid)); }
	});
});
