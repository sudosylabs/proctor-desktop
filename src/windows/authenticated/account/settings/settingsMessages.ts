/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Account Settings page. */
export const settingsMessages = Object.freeze({
	settingsTabAppearance: defineMessage({
		id: 'account.settings.tab.appearance',
		defaultMessage: 'Appearance',
		description: 'Settings tab.'
	}),
	settingsTabEditor: defineMessage({
		id: 'account.settings.tab.editor',
		defaultMessage: 'Exam editor',
		description: 'Settings tab for the exam editor.'
	}),
	settingsTabAccessibility: defineMessage({
		id: 'account.settings.tab.accessibility',
		defaultMessage: 'Accessibility',
		description: 'Settings tab.'
	}),
	settingsTabNotifications: defineMessage({
		id: 'account.settings.tab.notifications',
		defaultMessage: 'Notifications',
		description: 'Settings tab.'
	}),
	settingsGroupThisComputer: defineMessage({
		id: 'account.settings.group.this.computer',
		defaultMessage: 'On this computer',
		description: 'Settings group of choices kept on this computer rather than the account.'
	}),
	systemNotificationsTitle: defineMessage({
		id: 'account.settings.system.notifications.title',
		defaultMessage: 'System notifications',
		description: 'Switch that shows urgent notifications as the operating system’s own banners.'
	}),
	systemNotificationsDescription: defineMessage({
		id: 'account.settings.system.notifications.description',
		defaultMessage: 'Shows the ones that need you when Proctor isn’t in front. Never during an exam.',
		description: 'Description of the System notifications switch.'
	}),
	settingsNotificationsNote: defineMessage({
		id: 'account.settings.notifications.note',
		defaultMessage: 'During an exam nothing reaches you. Notifications wait in the list until it ends.',
		description: 'Note at the top of the Notifications tab.'
	}),
	settingsGroupTheme: defineMessage({
		id: 'account.settings.group.theme',
		defaultMessage: 'Theme',
		description: 'Settings group.'
	}),
	settingsGroupText: defineMessage({
		id: 'account.settings.group.text',
		defaultMessage: 'Text',
		description: 'Settings group for the app font.'
	}),
	fontIbmPlexSans: defineMessage({
		id: 'account.settings.font.ibm.plex.sans',
		defaultMessage: 'IBM Plex Sans',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontAtkinsonHyperlegible: defineMessage({
		id: 'account.settings.font.atkinson.hyperlegible',
		defaultMessage: 'Atkinson Hyperlegible',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontLexend: defineMessage({
		id: 'account.settings.font.lexend',
		defaultMessage: 'Lexend',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontOpenDyslexic: defineMessage({
		id: 'account.settings.font.opendyslexic',
		defaultMessage: 'OpenDyslexic',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontIbmPlexMono: defineMessage({
		id: 'account.settings.font.ibm.plex.mono',
		defaultMessage: 'IBM Plex Mono',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontJetBrainsMono: defineMessage({
		id: 'account.settings.font.jetbrains.mono',
		defaultMessage: 'JetBrains Mono',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontFiraCode: defineMessage({
		id: 'account.settings.font.fira.code',
		defaultMessage: 'Fira Code',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontCascadiaCode: defineMessage({
		id: 'account.settings.font.cascadia.code',
		defaultMessage: 'Cascadia Code',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontSourceCodePro: defineMessage({
		id: 'account.settings.font.source.code.pro',
		defaultMessage: 'Source Code Pro',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontAtkinsonHyperlegibleMono: defineMessage({
		id: 'account.settings.font.atkinson.hyperlegible.mono',
		defaultMessage: 'Atkinson Hyperlegible Mono',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontComicMono: defineMessage({
		id: 'account.settings.font.comic.mono',
		defaultMessage: 'Comic Mono',
		description: 'The name of a bundled font. Usually left as it is.'
	}),
	fontSystem: defineMessage({
		id: 'account.settings.font.system',
		defaultMessage: 'System font',
		description: 'The operating system’s own interface font.'
	}),
	fontHintDefault: defineMessage({
		id: 'account.settings.font.hint.default',
		defaultMessage: 'Default',
		description: 'Quiet word after a font in the font menu: the font used unless the person chooses another.'
	}),
	fontHintLegible: defineMessage({
		id: 'account.settings.font.hint.legible',
		defaultMessage: 'Clear letters',
		description: 'Quiet words after a font in the font menu: its letters are designed not to be confused.'
	}),
	fontHintDyslexia: defineMessage({
		id: 'account.settings.font.hint.dyslexia',
		defaultMessage: 'For dyslexia',
		description: 'Quiet words after a font in the font menu: it is made for readers with dyslexia.'
	}),
	fontHintEasierReading: defineMessage({
		id: 'account.settings.font.hint.easier.reading',
		defaultMessage: 'Easier reading',
		description: 'Quiet words after a font in the font menu: it is designed to be easier to read.'
	}),
	fontHintLigatures: defineMessage({
		id: 'account.settings.font.hint.ligatures',
		defaultMessage: 'Ligatures',
		description: 'Quiet word after a code font in the font menu: it joins character pairs such as => into one symbol.'
	}),
	fontHintSystemMac: defineMessage({
		id: 'account.settings.font.hint.system.mac',
		defaultMessage: 'SF Pro on this Mac',
		description: 'Quiet words after System font in the font menu on macOS. SF Pro is the name of Apple’s font.'
	}),
	fontHintSystemWindows: defineMessage({
		id: 'account.settings.font.hint.system.windows',
		defaultMessage: 'Segoe UI on this PC',
		description: 'Quiet words after System font in the font menu on Windows. Segoe UI is the name of Microsoft’s font.'
	}),
	settingsKeywordsAppFont: defineMessage({
		id: 'account.settings.keywords.app.font',
		defaultMessage: 'font typeface text letters reading dyslexia',
		description: 'Everyday words, separated by spaces, that find the app font in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsEditorFont: defineMessage({
		id: 'account.settings.keywords.editor.font',
		defaultMessage: 'font typeface monospace text letters dyslexia',
		description: 'Everyday words, separated by spaces, that find the editor font in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsLigatures: defineMessage({
		id: 'account.settings.keywords.ligatures',
		defaultMessage: 'font arrows symbols',
		description: 'Everyday words, separated by spaces, that find font ligatures in Find a setting. Translate freely; they are never shown.'
	}),
	settingsGroupSize: defineMessage({
		id: 'account.settings.group.size',
		defaultMessage: 'Size',
		description: 'Settings group.'
	}),
	settingsGroupLook: defineMessage({
		id: 'account.settings.group.look',
		defaultMessage: 'Look',
		description: 'Settings group for how the editor looks.'
	}),
	settingsGroupLayout: defineMessage({
		id: 'account.settings.group.layout',
		defaultMessage: 'Layout',
		description: 'Settings group for editor layout.'
	}),
	settingsGroupMotion: defineMessage({
		id: 'account.settings.group.motion',
		defaultMessage: 'Motion and timing',
		description: 'Settings group.'
	}),
	settingsGroupScreenReaders: defineMessage({
		id: 'account.settings.group.screen.readers',
		defaultMessage: 'Screen readers',
		description: 'Settings group.'
	}),
	settingsSearchResults: defineMessage({
		id: 'account.settings.search.results',
		defaultMessage: 'Matching settings',
		description: 'Group title while finding a setting.'
	}),
	settingsNoMatch: defineMessage({
		id: 'account.settings.no.match',
		defaultMessage: 'No setting matches “{query}”',
		description: 'Find a setting found nothing; {query} is what the person typed.'
	}),
	settingsNoMatchHint: defineMessage({
		id: 'account.settings.no.match.hint',
		defaultMessage: 'Try another word, such as zoom, theme or font.',
		description: 'Hint under a search that found nothing.'
	}),
	clearSearch: defineMessage({
		id: 'account.settings.clear.search',
		defaultMessage: 'Clear search',
		description: 'Empties Find a setting and shows the tabs again.'
	}),
	settingsSearchCount: defineMessage({
		id: 'account.settings.search.count',
		defaultMessage: 'Matching settings · {count}',
		description:
			'Heading of the search results, also announced; {count} is how many settings match.'
	}),
	settingsResultPlace: defineMessage({
		id: 'account.settings.result.place',
		defaultMessage: '{tab} · {group}',
		description: 'Where a found setting lives, above its title, as in Appearance · Size.'
	}),
	findSetting: defineMessage({
		id: 'account.settings.find',
		defaultMessage: 'Find a setting',
		description: 'Accessible name and placeholder of the settings filter.'
	}),
	settingsSaved: defineMessage({
		id: 'account.settings.saved',
		defaultMessage: 'Saved',
		description: 'Every change is saved.'
	}),
	settingsSaving: defineMessage({
		id: 'account.settings.saving',
		defaultMessage: 'Saving…',
		description: 'A change is being saved.'
	}),
	settingsNotSavedShort: defineMessage({
		id: 'account.settings.not.saved.short',
		defaultMessage: 'Not saved',
		description: 'The last change could not be saved.'
	}),
	settingsReadOnly: defineMessage({
		id: 'account.settings.read.only',
		defaultMessage: 'Read only',
		description: 'Settings cannot be changed right now.'
	}),
	settingsNotSaved: defineMessage({
		id: 'account.settings.not.saved',
		defaultMessage: 'Your changes weren’t saved',
		description: 'Toast title when a save of several settings fails.'
	}),
	settingNotSavedNamed: defineMessage({
		id: 'account.settings.not.saved.named',
		defaultMessage: '{name} wasn’t saved',
		description: 'Toast title when a save of one setting fails; {name} is the setting.'
	}),
	settingsKeptHere: defineMessage({
		id: 'account.settings.kept.here',
		defaultMessage:
			'It still applies on this computer. Proctor saves it to your account when the server answers.',
		description: 'Toast body when a save of one setting fails and the institution is unknown.'
	}),
	settingsKeptHereNamed: defineMessage({
		id: 'account.settings.kept.here.named',
		defaultMessage:
			'It still applies on this computer. Proctor saves it to your account when {institution} answers.',
		description: 'Toast body when a save of one setting fails; {institution} is its name.'
	}),
	settingsKeptHereMany: defineMessage({
		id: 'account.settings.kept.here.many',
		defaultMessage:
			'They still apply on this computer. Proctor saves them to your account when the server answers.',
		description:
			'Toast body when a save of several settings fails and the institution is unknown.'
	}),
	settingsKeptHereManyNamed: defineMessage({
		id: 'account.settings.kept.here.many.named',
		defaultMessage:
			'They still apply on this computer. Proctor saves them to your account when {institution} answers.',
		description: 'Toast body when a save of several settings fails; {institution} is its name.'
	}),
	settingsInvalid: defineMessage({
		id: 'account.settings.invalid',
		defaultMessage: 'That value isn’t allowed.',
		description: 'Toast body when a value is refused.'
	}),
	settingsUnavailable: defineMessage({
		id: 'account.settings.unavailable',
		defaultMessage: 'Settings can’t be changed right now. Your current settings still apply.',
		description: 'Banner when settings are read only or unavailable.'
	}),
	settingsExamOverride: defineMessage({
		id: 'account.settings.exam.override',
		defaultMessage:
			'When you join an exam, these settings are copied into it and stay fixed until it ends. An exam can only make text larger or contrast stronger, never less.',
		description: 'Note at the top of the Exam editor tab.'
	}),
	settingsAccessibilityNote: defineMessage({
		id: 'account.settings.accessibility.note',
		defaultMessage: 'High contrast and Interface size are under Appearance.',
		description: 'Note at the top of the Accessibility tab.'
	}),
	openAppearance: defineMessage({
		id: 'account.settings.open.appearance',
		defaultMessage: 'Open Appearance',
		description: 'Opens the Appearance tab from the Accessibility note.'
	}),
	resetSetting: defineMessage({
		id: 'account.settings.reset',
		defaultMessage: 'Reset to {value}',
		description:
			'Puts one setting back to its default; {value} is the default, as in Reset to 14 px.'
	}),
	resetSettingNamed: defineMessage({
		id: 'account.settings.reset.named',
		defaultMessage: 'Reset {name} to {value}',
		description: 'Accessible name of a setting’s Reset button, as in Reset Font size to 14 px.'
	}),
	themeSystem: defineMessage({
		id: 'account.settings.theme.system',
		defaultMessage: 'System',
		description: 'Window theme follows the operating system.'
	}),
	themeLight: defineMessage({
		id: 'account.settings.theme.light',
		defaultMessage: 'Light',
		description: 'Window theme choice.'
	}),
	themeDark: defineMessage({
		id: 'account.settings.theme.dark',
		defaultMessage: 'Dark',
		description: 'Window theme choice.'
	}),
	choiceOn: defineMessage({
		id: 'account.settings.choice.on',
		defaultMessage: 'On',
		description: 'A setting choice.'
	}),
	choiceOff: defineMessage({
		id: 'account.settings.choice.off',
		defaultMessage: 'Off',
		description: 'A setting choice.'
	}),
	lineNumbersRelative: defineMessage({
		id: 'account.settings.line.numbers.relative',
		defaultMessage: 'Relative',
		description: 'Line numbers counted from the cursor line.'
	}),
	cursorLine: defineMessage({
		id: 'account.settings.cursor.line',
		defaultMessage: 'Line',
		description: 'Cursor shape.'
	}),
	cursorBlock: defineMessage({
		id: 'account.settings.cursor.block',
		defaultMessage: 'Block',
		description: 'Cursor shape.'
	}),
	cursorUnderline: defineMessage({
		id: 'account.settings.cursor.underline',
		defaultMessage: 'Underline',
		description: 'Cursor shape.'
	}),
	blinkBlink: defineMessage({
		id: 'account.settings.blink.blink',
		defaultMessage: 'Blink',
		description: 'Cursor animation.'
	}),
	blinkSmooth: defineMessage({
		id: 'account.settings.blink.smooth',
		defaultMessage: 'Smooth',
		description: 'Cursor animation.'
	}),
	blinkPhase: defineMessage({
		id: 'account.settings.blink.phase',
		defaultMessage: 'Phase',
		description: 'Cursor animation.'
	}),
	blinkExpand: defineMessage({
		id: 'account.settings.blink.expand',
		defaultMessage: 'Expand',
		description: 'Cursor animation.'
	}),
	blinkSolid: defineMessage({
		id: 'account.settings.blink.solid',
		defaultMessage: 'Solid',
		description: 'Cursor animation: no blinking.'
	}),
	delayNone: defineMessage({
		id: 'account.settings.delay.none',
		defaultMessage: 'None',
		description: 'Tooltip delay choice.'
	}),
	delayShort: defineMessage({
		id: 'account.settings.delay.short',
		defaultMessage: 'Short · 0.3 s',
		description: 'Tooltip delay choice.'
	}),
	delayMedium: defineMessage({
		id: 'account.settings.delay.medium',
		defaultMessage: 'Medium · 0.5 s',
		description: 'Tooltip delay choice.'
	}),
	delayLong: defineMessage({
		id: 'account.settings.delay.long',
		defaultMessage: 'Long · 1 s',
		description: 'Tooltip delay choice.'
	}),
	delayLonger: defineMessage({
		id: 'account.settings.delay.longer',
		defaultMessage: 'Longer · 1.5 s',
		description: 'Tooltip delay choice.'
	}),
	screenReaderAuto: defineMessage({
		id: 'account.settings.screen.reader.auto',
		defaultMessage: 'Detect automatically',
		description: 'Screen reader mode choice.'
	}),
	motionFollowSystem: defineMessage({
		id: 'account.settings.motion.follow.system',
		defaultMessage: 'Follow {system}',
		description:
			'Reduced motion choice: reduce motion only when the operating system asks; {system} is macOS, Windows or Linux.'
	}),
	motionAlwaysReduce: defineMessage({
		id: 'account.settings.motion.always',
		defaultMessage: 'Always reduce',
		description: 'Reduced motion choice: reduce motion whatever the operating system says.'
	}),
	announceBrief: defineMessage({
		id: 'account.settings.announce.brief',
		defaultMessage: 'Brief',
		description: 'Announcement detail choice.'
	}),
	announceDetailed: defineMessage({
		id: 'account.settings.announce.detailed',
		defaultMessage: 'Detailed',
		description: 'Announcement detail choice.'
	}),
	percentValue: defineMessage({
		id: 'account.settings.percent',
		defaultMessage: '{value}%',
		description: 'A percentage.'
	}),
	smaller: defineMessage({
		id: 'account.settings.smaller',
		defaultMessage: 'Smaller',
		description: 'Decreases a number.'
	}),
	larger: defineMessage({
		id: 'account.settings.larger',
		defaultMessage: 'Larger',
		description: 'Increases a number.'
	}),
	editorPreview: defineMessage({
		id: 'account.settings.editor.preview',
		defaultMessage: 'Editor preview',
		description: 'Accessible name of the code preview.'
	}),
	editorPreviewLabel: defineMessage({
		id: 'account.settings.editor.preview.label',
		defaultMessage: 'Preview · {theme}, {size} px',
		description: 'Label above the code preview.'
	}),
	settingsKeywordsWindowTheme: defineMessage({
		id: 'account.settings.keywords.window.theme',
		defaultMessage: 'colour color scheme appearance dark light mode',
		description:
			'Everyday words, separated by spaces, that find the window theme in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsEditorTheme: defineMessage({
		id: 'account.settings.keywords.editor.theme',
		defaultMessage: 'colour color scheme syntax dark light',
		description:
			'Everyday words, separated by spaces, that find the editor theme in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsContrast: defineMessage({
		id: 'account.settings.keywords.contrast',
		defaultMessage: 'colour color borders visibility',
		description:
			'Everyday words, separated by spaces, that find high contrast in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsInterfaceSize: defineMessage({
		id: 'account.settings.keywords.interface.size',
		defaultMessage: 'zoom scale bigger smaller larger',
		description:
			'Everyday words, separated by spaces, that find interface size in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsBrowserZoom: defineMessage({
		id: 'account.settings.keywords.browser.zoom',
		defaultMessage: 'zoom scale bigger smaller larger pages web',
		description:
			'Everyday words, separated by spaces, that find exam browser zoom in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsFontSize: defineMessage({
		id: 'account.settings.keywords.font.size',
		defaultMessage: 'text zoom bigger smaller larger',
		description:
			'Everyday words, separated by spaces, that find editor font size in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsLineHeight: defineMessage({
		id: 'account.settings.keywords.line.height',
		defaultMessage: 'spacing text',
		description:
			'Everyday words, separated by spaces, that find editor line height in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsMotion: defineMessage({
		id: 'account.settings.keywords.motion',
		defaultMessage: 'animation movement',
		description:
			'Everyday words, separated by spaces, that find reduced motion in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsScreenReader: defineMessage({
		id: 'account.settings.keywords.screen.reader',
		defaultMessage: 'voiceover narrator nvda jaws',
		description:
			'Everyday words, separated by spaces, that find screen reader mode in Find a setting. Translate freely; they are never shown.'
	}),
	settingsKeywordsSystemNotifications: defineMessage({
		id: 'account.settings.keywords.system.notifications',
		defaultMessage: 'alert banner macos windows',
		description:
			'Everyday words, separated by spaces, that find system notifications in Find a setting. Translate freely; they are never shown.'
	})
});
