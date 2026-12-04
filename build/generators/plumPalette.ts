/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { writeGeneratedFile } from '../lib/licenseHeader.ts';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Generator } from './registry.ts';

/*
 * The Plum palette (accepted 2026-11-23): one tinted neutral and one accent, 12 steps each, made
 * in OKLCH so every step weighs the same in Light and Dark. Step jobs: 1 app background, 2 subtle
 * background, 3–5 element rest/hover/selected, 6–8 borders, 9–10 solid, 11–12 text.
 */

const paletteOutput = 'src/shared/theme/plumPalette.generated.ts';
const lightThemeOutput = 'resources/themes/proctor/light.json';
const darkThemeOutput = 'resources/themes/proctor/dark.json';
const highContrastLightOutput = 'resources/themes/proctor/hc-light.json';
const highContrastDarkOutput = 'resources/themes/proctor/hc-dark.json';

/** The neutral leans toward plum (hue 318) with a faint chroma, a little stronger at the ends. */
const NEUTRAL_HUE = 318;
const NEUTRAL_CHROMA = 0.0075;
const NEUTRAL_LIGHTNESS = {
	light: [0.994, 0.978, 0.958, 0.94, 0.922, 0.895, 0.86, 0.79, 0.64, 0.6, 0.505, 0.235],
	dark: [0.185, 0.212, 0.245, 0.268, 0.292, 0.32, 0.365, 0.44, 0.54, 0.585, 0.76, 0.945]
} as const;
/** Dark neutrals carry slightly more chroma, so they don't read as plain grey. */
const DARK_CHROMA_FACTOR = 1.15;

const ACCENT_HUE = 303;
/** Lightness and chroma per accent step. */
const ACCENT_STEPS = {
	light: [
		[0.985, 0.012],
		[0.965, 0.025],
		[0.93, 0.05],
		[0.89, 0.075],
		[0.84, 0.1],
		[0.77, 0.13],
		[0.68, 0.16],
		[0.6, 0.19],
		[0.425, 0.215],
		[0.39, 0.2],
		[0.42, 0.21],
		[0.3, 0.15]
	],
	dark: [
		[0.2, 0.03],
		[0.23, 0.05],
		[0.28, 0.08],
		[0.32, 0.1],
		[0.36, 0.12],
		[0.42, 0.14],
		[0.5, 0.16],
		[0.58, 0.18],
		[0.5, 0.21],
		[0.56, 0.2],
		[0.8, 0.12],
		[0.93, 0.04]
	]
} as const;

/** Status hues, generated at the same weight: text for words, soft for tinted surfaces. */
const SEMANTIC = {
	red: { hue: 27, light: [0.48, 0.14], dark: [0.78, 0.12] },
	amber: { hue: 70, light: [0.5, 0.11], dark: [0.78, 0.11] },
	green: { hue: 150, light: [0.48, 0.14], dark: [0.78, 0.12] }
} as const;
const SOFT = { light: [0.955, 0.025], dark: [0.27, 0.04] } as const;

/**
 * Values the boards fix by hand rather than by step: the desk behind the window, the window
 * glass, the selected row, and the solid red of a destructive button. The glass is the frame's
 * opaque colour where no window material shows.
 */
const FIXED = {
	light: {
		desk: '#DCD5E0',
		glass: '#F4EFF6',
		glassEdge: '#201C221A',
		glassSelected: '#201C2212',
		glassHover: '#201C220A',
		glassPressed: '#201C221F',
		selectedRow: '#F6F0FC',
		redSolid: '#B3261E',
		shadow: '#00000029'
	},
	dark: {
		desk: '#0E0B10',
		glass: '#1B171D',
		glassEdge: '#FFFFFF1A',
		glassSelected: '#FFFFFF17',
		glassHover: '#FFFFFF0D',
		glassPressed: '#FFFFFF24',
		selectedRow: '#2A2338',
		redSolid: '#C9463D',
		shadow: '#0000008C'
	}
} as const;

type Mode = 'light' | 'dark';

/**
 * High contrast, light and dark (accepted 2026-11-26): no tints between steps; every text colour
 * at least 7:1 on every surface it sits on, hairlines at least 4.5:1. Tinted surfaces are kept
 * faint and gain an outline (the `outline.*` tokens); shadows give way to a solid edge.
 */
const HIGH_CONTRAST = {
	light: {
		surface: '#FFFFFF',
		card: '#FFFFFF',
		panel: '#F3F0F4',
		hover: '#EAE6EB',
		selected: '#F1E8FB',
		navigationSelected: '#ECE6EF',
		accentSoft: '#EDE2FA',
		hair: '#6A656D',
		border: '#2E2A30',
		ink: '#0D0B0E',
		muted: '#2E2A30',
		faint: '#3E3A41',
		accent: '#4A0580',
		onAccent: '#FFFFFF',
		red: '#8A1A14',
		amber: '#5A3900',
		green: '#00561F',
		backdrop: '#0000004D'
	},
	dark: {
		surface: '#0B0A0C',
		card: '#0B0A0C',
		panel: '#161318',
		hover: '#211D23',
		selected: '#2A1F3A',
		navigationSelected: '#252028',
		accentSoft: '#2A1D3A',
		hair: '#9A949D',
		border: '#E6E0E8',
		ink: '#FFFFFF',
		muted: '#E6E0E8',
		faint: '#D2CBD4',
		accent: '#D8BCFF',
		onAccent: '#0B0A0C',
		red: '#FFB0A6',
		amber: '#FFD27D',
		green: '#93E3A6',
		backdrop: '#0000008C'
	}
} as const;

export type PlumHighContrast = (typeof HIGH_CONTRAST)[Mode];

export interface PlumMode {
	readonly neutral: readonly string[];
	readonly accent: readonly string[];
	readonly red: string;
	readonly redSoft: string;
	readonly redSolid: string;
	readonly amber: string;
	readonly amberSoft: string;
	readonly green: string;
	readonly greenSoft: string;
	readonly desk: string;
	readonly glass: string;
	readonly glassEdge: string;
	readonly glassSelected: string;
	/** Laid over any surface or the window material: half the selected overlay. */
	readonly glassHover: string;
	/** Laid over any surface while pressed: past the selected overlay. */
	readonly glassPressed: string;
	readonly selectedRow: string;
	readonly shadow: string;
}

export function plumPalette(): Readonly<Record<Mode, PlumMode>> {
	const make = (mode: Mode): PlumMode => {
		const chroma = NEUTRAL_CHROMA * (mode === 'dark' ? DARK_CHROMA_FACTOR : 1);

		const semantic = (name: keyof typeof SEMANTIC) => {
			const [lightness, c] = SEMANTIC[name][mode];

			return {
				text: oklchToHex(lightness, c, SEMANTIC[name].hue),
				soft: oklchToHex(SOFT[mode][0], SOFT[mode][1], SEMANTIC[name].hue)
			};
		};

		const red = semantic('red');
		const amber = semantic('amber');
		const green = semantic('green');

		return {
			neutral: NEUTRAL_LIGHTNESS[mode].map((lightness, index) =>
				oklchToHex(
					lightness,
					chroma * (1 + (0.6 * Math.abs(index - 5.5)) / 5.5),
					NEUTRAL_HUE
				)
			),
			accent: ACCENT_STEPS[mode].map(([lightness, c]) =>
				oklchToHex(lightness, c, ACCENT_HUE)
			),
			red: red.text,
			redSoft: red.soft,
			amber: amber.text,
			amberSoft: amber.soft,
			green: green.text,
			greenSoft: green.soft,
			...FIXED[mode]
		};
	};

	return { light: make('light'), dark: make('dark') };
}

/**
 * The colours of a Proctor high-contrast theme, by VS Code colour id. Every role the design
 * tokens read is set here, so nothing falls back to another theme's high-contrast defaults.
 */
function highContrastColors(h: PlumHighContrast): Record<string, string> {
	return {
		foreground: h.ink,
		descriptionForeground: h.muted,
		disabledForeground: h.faint,
		errorForeground: h.red,
		focusBorder: h.accent,
		contrastBorder: h.hair,
		contrastActiveBorder: h.accent,
		'widget.shadow': h.backdrop,
		'titleBar.activeBackground': h.surface,
		'titleBar.activeForeground': h.ink,
		'titleBar.inactiveBackground': h.surface,
		'titleBar.inactiveForeground': h.muted,
		'editor.background': h.surface,
		'editor.foreground': h.ink,
		'surface.background': h.surface,
		'surface.border': h.hair,
		'sideBar.background': h.surface,
		'panel.background': h.surface,
		'panel.border': h.hair,
		'editorWidget.background': h.panel,
		'editorWidget.border': h.border,
		'editorWarning.foreground': h.amber,
		'editorError.foreground': h.red,
		'editorInfo.foreground': h.accent,
		'charts.green': h.green,
		'charts.red': h.red,
		'charts.yellow': h.amber,
		'input.background': h.card,
		'input.border': h.border,
		'input.foreground': h.ink,
		'input.placeholderForeground': h.faint,
		'inputValidation.errorBorder': h.red,
		'inputValidation.errorForeground': h.red,
		'inputValidation.errorBackground': h.card,
		'inputValidation.warningBackground': h.panel,
		'inputValidation.warningBorder': h.amber,
		'inputValidation.infoBackground': h.panel,
		'button.background': h.accent,
		'button.foreground': h.onAccent,
		'button.hoverBackground': h.accent,
		'button.secondaryBackground': h.card,
		'button.secondaryForeground': h.ink,
		'button.secondaryHoverBackground': h.hover,
		'button.border': h.border,
		'textLink.foreground': h.accent,
		'textLink.activeForeground': h.accent,
		'toolbar.hoverBackground': h.hover,
		'toolbar.activeBackground': h.selected,
		'list.activeSelectionBackground': h.selected,
		'list.activeSelectionForeground': h.ink,
		'selection.background': h.accentSoft,
		'scrollbarSlider.background': `${h.ink}66`,
		'scrollbarSlider.hoverBackground': `${h.ink}99`,
		'scrollbarSlider.activeBackground': `${h.ink}99`,
		'proctor.cardBackground': h.card,
		'proctor.tertiaryForeground': h.faint,
		'proctor.pendingForeground': h.faint,
		'proctor.disabledBackground': h.panel,
		'proctor.brandAccent': h.accent,
		'proctor.brandAccentHover': h.accent,
		'proctor.brandAccentForeground': h.onAccent,
		'proctor.brandLink': h.accent,
		'proctor.brandMark': h.accent,
		'proctor.fieldBorder': h.border,
		'proctor.divider': h.hair,
		'proctor.controlOutline': h.border,
		'proctor.accentLine': h.accent,
		'proctor.selectedRowBackground': h.selected,
		'proctor.statusSafeguardForeground': h.green,
		'proctor.statusAttentionForeground': h.amber,
		'proctor.errorSolidBackground': h.red,
		'proctor.developmentBackground': h.surface,
		'proctor.developmentStripe': h.panel,
		'proctor.developmentForeground': h.amber,
		'proctor.frameBackground': h.surface,
		'proctor.frameDivider': h.hair,
		'proctor.frameLabelForeground': h.muted,
		'proctor.frameItemForeground': h.ink,
		'proctor.navigationSelectedBackground': h.navigationSelected,
		'proctor.navigationSelectedForeground': h.ink,
		'proctor.avatarBackground': h.accentSoft,
		'proctor.avatarForeground': h.ink
	};
}

/** The colours of one Proctor theme, by VS Code colour id, from its palette. */
function themeColors(mode: Mode, p: PlumMode): Record<string, string> {
	const n = (step: number) => p.neutral[step - 1] as string;
	const a = (step: number) => p.accent[step - 1] as string;
	const dark = mode === 'dark';
	const surface = n(2);
	const card = dark ? n(3) : n(1);
	const panel = dark ? n(4) : n(3);
	const hair = dark ? n(4) : n(5);
	const ink = n(12);
	const muted = n(11);
	const faint = n(10);
	const accent = dark ? a(11) : a(9);

	return {
		foreground: ink,
		descriptionForeground: muted,
		disabledForeground: faint,
		errorForeground: p.red,
		focusBorder: dark ? a(11) : a(9),
		'widget.shadow': p.shadow,
		'titleBar.activeBackground': surface,
		'titleBar.activeForeground': ink,
		'titleBar.inactiveBackground': surface,
		'titleBar.inactiveForeground': muted,
		'editor.background': surface,
		'editor.foreground': ink,
		'surface.background': surface,
		'surface.border': hair,
		'sideBar.background': surface,
		'panel.background': surface,
		'panel.border': hair,
		'editorWidget.background': panel,
		'editorWidget.border': hair,
		'editorWarning.foreground': p.amber,
		'editorError.foreground': p.red,
		'charts.green': p.green,
		'charts.red': p.red,
		'charts.yellow': p.amber,
		'input.background': card,
		'input.border': n(9),
		'input.foreground': ink,
		'input.placeholderForeground': faint,
		'inputValidation.errorBorder': p.red,
		'inputValidation.errorForeground': p.red,
		'inputValidation.errorBackground': card,
		'inputValidation.warningBackground': panel,
		'inputValidation.warningBorder': p.amber,
		'inputValidation.infoBackground': panel,
		'button.secondaryBackground': card,
		'button.secondaryForeground': ink,
		'button.secondaryHoverBackground': panel,
		'button.border': n(6),
		'textLink.foreground': accent,
		'textLink.activeForeground': accent,
		'toolbar.hoverBackground': p.glassHover,
		'toolbar.activeBackground': p.glassPressed,
		'scrollbarSlider.background': `${ink}26`,
		'scrollbarSlider.hoverBackground': `${ink}47`,
		'scrollbarSlider.activeBackground': `${ink}47`,
		'proctor.tertiaryForeground': faint,
		'proctor.pendingForeground': n(8),
		'proctor.disabledBackground': panel,
		'proctor.developmentBackground': p.amberSoft,
		'proctor.developmentStripe': dark ? '#30260D' : '#FBE6AE',
		'proctor.developmentForeground': p.amber
	};
}

export const plumPaletteGenerator: Generator = {
	id: 'theme.plum-palette',
	inputs: ['build/generators/plumPalette.ts'],
	committedOutputs: [
		paletteOutput,
		lightThemeOutput,
		darkThemeOutput,
		highContrastLightOutput,
		highContrastDarkOutput
	],
	buildOutputs: [],
	generate(_repository, outputRoot) {
		const palette = plumPalette();

		const write = (path: string, content: string) => {
			mkdirSync(dirname(join(outputRoot, path)), { recursive: true });
			writeGeneratedFile(join(outputRoot, path), content);
		};

		write(
			paletteOutput,
			'// Generated by theme.plum-palette from build/generators/plumPalette.ts. Do not edit.\n' +
			'/** The Plum palette by theme: 12 neutral and 12 accent steps, the status hues and the fixed values. */\n' +
			`export const plumPalette = ${JSON.stringify(palette, null, '\t')} as const;\n` +
			'/** High contrast, light and dark: every text 7:1 on every surface. */\n' +
			`export const plumHighContrast = ${JSON.stringify(HIGH_CONTRAST, null, '\t')} as const;\n`
		);

		for (const mode of ['light', 'dark'] as const) {
			write(
				mode === 'light' ? highContrastLightOutput : highContrastDarkOutput,
				`${JSON.stringify(
					{
						name:
							mode === 'light'
								? 'Proctor High Contrast Light'
								: 'Proctor High Contrast Dark',
						type: mode === 'light' ? 'hcLight' : 'hcDark',
						include: `../github/${mode}-high-contrast.json`,
						colors: highContrastColors(HIGH_CONTRAST[mode])
					},
					null,
					2
				)}\n`
			);
		}

		for (const mode of ['light', 'dark'] as const) {
			write(
				mode === 'light' ? lightThemeOutput : darkThemeOutput,
				`${JSON.stringify(
					{
						name: mode === 'light' ? 'Proctor Light' : 'Proctor Dark',
						type: mode,
						include: `../github/${mode}-default.json`,
						colors: themeColors(mode, palette[mode])
					},
					null,
					2
				)}\n`
			);
		}
	}
};

/** OKLCH to sRGB hex, clamped to the gamut. */
export function oklchToHex(lightness: number, chroma: number, hue: number): string {
	const radians = (hue * Math.PI) / 180;
	const a = chroma * Math.cos(radians);
	const b = chroma * Math.sin(radians);
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const linear = [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
	];

	return `#${linear
		.map((value) => {
			const x = Math.max(0, Math.min(1, value));
			const encoded = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;

			return Math.round(encoded * 255)
				.toString(16)
				.padStart(2, '0')
				.toUpperCase();
		})
		.join('')}`;
}
