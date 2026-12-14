/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { proctorIconGlyphs } from './proctorIconGlyphs.generated.js';

type PhosphorName = keyof typeof proctorIconGlyphs;

/**
 * Proctor's icons for LaunchWindow and AuthenticatedWindow, by meaning. Callers name what the
 * icon stands for; which Phosphor glyph draws it stays here. CandidateWindow keeps Codicons
 * through semantic icons.
 */
const icons = {
	'area.activity': 'calendar-check',
	'area.exams': 'exam',
	'area.administration': 'buildings',
	'area.overview': 'squares-four',
	'area.notifications': 'bell',

	'activity.exam': 'calendar-blank',
	'activity.exams': 'list',
	'activity.results': 'exam',
	'activity.check': 'monitor',
	'exams.live': 'play-circle',
	'exams.review': 'list-checks',

	'account.profile': 'user-circle',
	'account.security': 'shield-check',
	'account.sessions': 'devices',
	'account.tokens': 'key',
	'account.history': 'clock-counter-clockwise',
	'account.settings': 'gear-six',

	'admin.users': 'users-three',
	'object.person': 'user-circle',
	'admin.invitations': 'envelope-simple',
	'admin.imports': 'upload-simple',
	'admin.structure': 'tree-structure',
	'admin.periods': 'calendar-dots',
	'admin.roles': 'identification-card',
	'admin.policy': 'lock-key',
	'admin.audits': 'clock-counter-clockwise',
	'admin.retention': 'archive',
	'admin.jobs': 'queue',
	'admin.mail': 'paper-plane-tilt',
	'admin.progression': 'graduation-cap',
	'admin.assistant': 'sparkle',
	'admin.environments': 'terminal-window',
	'admin.integrations': 'plugs-connected',
	'admin.settings': 'sliders-horizontal',
	'admin.status': 'hard-drives',
	'action.history': 'clock-counter-clockwise',
	'action.test': 'list-checks',

	'action.add': 'plus',
	'action.saveView': 'bookmark-simple',
	'action.back': 'caret-left',
	'action.changePhoto': 'camera',
	'action.close': 'x',
	'action.confirm': 'check',
	'action.continue': 'arrow-right',
	'action.copy': 'copy',
	'action.decrease': 'minus',
	'action.delete': 'trash',
	'action.download': 'download-simple',
	'action.edit': 'pencil-simple',
	'action.disable': 'pause-circle',
	'action.enable': 'play-circle',
	'action.end': 'prohibit',
	'action.maintenance': 'power',
	'action.collapse': 'caret-up',
	'action.expand': 'caret-down',
	'action.filter': 'funnel',
	'action.filterMore': 'sliders-horizontal',
	'filter.show': 'eye',
	'action.forward': 'caret-right',
	'action.increase': 'plus',
	'action.invite': 'user-plus',
	'action.move': 'arrows-left-right',
	'action.more': 'dots-three',
	'action.openExternal': 'arrow-square-out',
	'action.remove': 'minus-circle',
	'action.reset': 'arrow-counter-clockwise',
	'action.retry': 'arrow-clockwise',
	'action.reveal': 'folder-open',
	'action.search': 'magnifying-glass',
	'action.sendEmail': 'envelope-simple',
	'action.send': 'paper-plane-tilt',
	'action.sortAscending': 'arrow-up',
	'action.sortDescending': 'arrow-down',
	'action.goToDate': 'calendar-blank',
	'action.signOut': 'sign-out',
	'action.stop': 'x-circle',
	'action.toggleSidebar': 'sidebar-simple',
	'action.openAccountMenu': 'caret-up-down',
	'action.unlock': 'lock-key-open',
	'action.upload': 'upload-simple',

	'status.attention': 'warning-circle',
	'status.busy': 'circle-notch',
	'status.prohibited': 'prohibit',
	'status.review': 'eye',
	'status.waiting': 'hourglass',
	'status.failed': 'x-circle',
	'status.info': 'info',
	'status.locked': 'lock-simple',
	'status.offline': 'cloud-slash',
	'status.disconnected': 'wifi-slash',
	'status.saved': 'cloud-check',
	'status.skipped': 'minus-circle',
	'status.saving': 'cloud-arrow-up',
	'status.success': 'check-circle',
	'status.time': 'clock',
	'status.verified': 'seal-check',
	'status.warning': 'warning',

	'device.apple': 'apple-logo',
	'device.browser': 'globe',
	'device.cli': 'terminal-window',
	'device.desktop': 'desktop',
	'device.laptop': 'laptop',
	'device.linux': 'linux-logo',
	'device.windows': 'windows-logo',

	'object.browserActivity': 'browser',
	'object.conversation': 'chat-circle-text',
	'object.cpu': 'cpu',
	'object.disk': 'hard-drives',
	'object.folder': 'folder',
	'object.link': 'link-simple',
	'object.tool': 'wrench',
	'object.calendar': 'calendar-blank',
	'object.class': 'graduation-cap',
	'object.students': 'users-three',
	'object.csv': 'file-csv',
	'object.student': 'student',
	'object.staff': 'identification-card',
	'object.file': 'file-text',
	'object.image': 'image',
	'object.institution': 'buildings',
	'object.language': 'globe',
	'object.timezone': 'clock',
	'object.key': 'key',
	'object.mail': 'envelope-simple',
	'object.access': 'user-gear',
	'object.password': 'lock-key',
	'object.role': 'chalkboard-teacher',
	'object.zoom': 'magnifying-glass-plus',

	'settings.accessibility': 'person-simple-circle',
	'settings.appearance': 'palette',
	'settings.editor': 'code',
	'theme.dark': 'moon',
	'theme.light': 'sun',
	'theme.system': 'monitor'
} as const satisfies Readonly<Record<string, PhosphorName>>;

export type ProctorIconId = keyof typeof icons;
export type ProctorIconSize = 12 | 14 | 16 | 18 | 20 | 22 | 24;

/** One glyph: path data on a 256-unit grid, filled with the current color. */
export interface ProctorIconGlyph {
	readonly id: ProctorIconId;
	readonly d: string;
}

/**
 * The glyph for an icon. `filled` draws the fill weight where one exists, marking the selected
 * place in the rail and sidebar; elsewhere the regular weight is used.
 */
export function resolveProctorIcon(id: ProctorIconId, filled = false): ProctorIconGlyph {
	const glyph: { readonly regular: string; readonly fill?: string } =
		proctorIconGlyphs[icons[id]];

	return { id, d: filled && glyph.fill !== undefined ? glyph.fill : glyph.regular };
}

export function hasFilledProctorIcon(id: ProctorIconId): boolean {
	return 'fill' in proctorIconGlyphs[icons[id]];
}

export function getProctorIconIds(): readonly ProctorIconId[] {
	return Object.freeze(Object.keys(icons).sort() as ProctorIconId[]);
}
