/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { suite, test } from '../../../base/common/upstream/testAdapter.ts';
import { WindowMaterial } from '../../../../src/prctr/platform/windows/electron-main/windowMaterial.ts';

class FakeTheme {
	shouldUseDarkColors = false;
	prefersReducedTransparency = false;
	shouldUseHighContrastColors = false;
	readonly listeners = new Set<() => void>();
	on(_event: string, listener: () => void): this {
		this.listeners.add(listener);
		return this;
	}
	off(_event: string, listener: () => void): this {
		this.listeners.delete(listener);
		return this;
	}
	update(): void {
		for (const listener of this.listeners) listener();
	}
}

class FakeWindow {
	readonly calls: string[] = [];
	isDestroyed(): boolean {
		return false;
	}
	setVibrancy(value: string | null): void {
		this.calls.push(`vibrancy:${value}`);
	}
	setBackgroundMaterial(value: string): void {
		this.calls.push(`material:${value}`);
	}
	setBackgroundColor(value: string): void {
		this.calls.push(`color:${value}`);
	}
}

function create(platform: string, release: string) {
	const theme = new FakeTheme();
	const window = new FakeWindow();
	const material = new WindowMaterial(window, {
		platform,
		osRelease: release,
		theme,
		background: (dark) => (dark ? '#1B1C1F' : '#FBFBFA')
	});
	return { theme, window, material };
}

suite('WindowMaterial', () => {
	test('uses vibrancy on macOS, including macOS 26, behind a clear window', () => {
		for (const release of ['25.1.0', '24.6.0']) {
			const { window, material } = create('darwin', release);
			assert.strictEqual(material.material, 'vibrancy');
			assert.deepStrictEqual(window.calls, ['vibrancy:sidebar', 'color:#00000000']);
			material.dispose();
		}
	});

	test('follows Reduce Transparency and turns the material back on afterwards', () => {
		const { theme, window, material } = create('darwin', '25.1.0');
		const changes: string[] = [];
		material.onDidChange((value) => changes.push(value));
		theme.prefersReducedTransparency = true;
		theme.update();
		assert.strictEqual(material.material, 'none');
		assert.strictEqual(window.calls.at(-1), 'color:#FBFBFA');
		theme.prefersReducedTransparency = false;
		theme.shouldUseDarkColors = true;
		theme.update();
		assert.strictEqual(material.material, 'vibrancy');
		assert.deepStrictEqual(changes, ['none', 'vibrancy']);
		material.dispose();
		assert.strictEqual(theme.listeners.size, 0);
	});

	test('uses Mica on Windows 11 and an opaque window before it', () => {
		const mica = create('win32', '10.0.22631');
		assert.strictEqual(mica.material.material, 'mica');
		assert.deepStrictEqual(mica.window.calls, ['material:mica', 'color:#00000000']);
		mica.material.dispose();
		const older = create('win32', '10.0.19045');
		assert.strictEqual(older.material.material, 'none');
		assert.deepStrictEqual(older.window.calls, ['color:#FBFBFA']);
		older.material.dispose();
	});
});
