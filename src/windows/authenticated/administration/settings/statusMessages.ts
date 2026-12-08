/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../../../shared/localization.js';

/** Text of the Server status page. */
export const statusMessages = Object.freeze({
	serverStatusTitle: defineMessage({
		id: 'administration.server.status.title',
		defaultMessage: 'Server status',
		description: 'Heading of the page showing how the Proctor server is running.'
	}),
	serverStatusSettings: defineMessage({
		id: 'administration.server.status.settings',
		defaultMessage: 'Settings',
		description: 'Button beside the heading: opens the server’s settings.'
	}),
	serverStatusBuilt: defineMessage({
		id: 'administration.server.status.built',
		defaultMessage: 'Built {date}',
		description: 'When the server was built, as "Built 20 Aug 2026".'
	}),
	serverStatusLoadFailed: defineMessage({
		id: 'administration.server.status.load.failed',
		defaultMessage: 'Couldn’t load the server’s status',
		description: 'Title when the status page couldn’t be read.'
	}),
	serverStatusLoadFailedText: defineMessage({
		id: 'administration.server.status.load.failed.text',
		defaultMessage: 'The server answered, but couldn’t read its settings. Try again in a moment.',
		description: 'Under the title when the status page couldn’t be read.'
	}),
	// Right now
	serverStatusNow: defineMessage({
		id: 'administration.server.status.now',
		defaultMessage: 'Right now',
		description: 'Section: what is running across the installation at this moment.'
	}),
	serverStatusOpenSittings: defineMessage({
		id: 'administration.server.status.now.sittings',
		defaultMessage: 'Open sittings',
		description: 'Figure: sittings open, paused or closing.'
	}),
	serverStatusCandidates: defineMessage({
		id: 'administration.server.status.now.candidates',
		defaultMessage: 'Candidates in an exam',
		description: 'Figure: candidates whose attempt is active or suspended.'
	}),
	serverStatusEnvironments: defineMessage({
		id: 'administration.server.status.now.environments',
		defaultMessage: 'Live code environments',
		description: 'Figure: code environments running now.'
	}),
	// Servers
	serverStatusServers: defineMessage({
		id: 'administration.server.status.servers',
		defaultMessage: 'Servers',
		description: 'Section: each Proctor server of the installation.'
	}),
	serverStatusServersNote: defineMessage({
		id: 'administration.server.status.servers.note',
		defaultMessage:
			'A server that can’t apply a change keeps the previous revision. Stopped and offline servers show what they last reported.',
		description: 'Under the Servers heading.'
	}),
	serverStatusServer: defineMessage({
		id: 'administration.server.status.column.server',
		defaultMessage: 'Server',
		description: 'Column: the server’s name and address.'
	}),
	serverStatusSettingsColumn: defineMessage({
		id: 'administration.server.status.column.settings',
		defaultMessage: 'Settings',
		description: 'Column: whether the server runs the latest settings.'
	}),
	serverStatusKey: defineMessage({
		id: 'administration.server.status.column.key',
		defaultMessage: 'Settings key',
		description: 'Column: the key the server reads saved secrets with.'
	}),
	serverStatusSince: defineMessage({
		id: 'administration.server.status.column.since',
		defaultMessage: 'Since',
		description: 'Column: when the server started, stopped or was last seen.'
	}),
	serverStatusState: defineMessage({
		id: 'administration.server.status.column.status',
		defaultMessage: 'Status',
		description: 'Column: a status word.'
	}),
	serverStatusUpToDate: defineMessage({
		id: 'administration.server.status.up.to.date',
		defaultMessage: 'Up to date',
		description: 'A server runs every saved settings revision.'
	}),
	serverStatusUpToDateLastSeen: defineMessage({
		id: 'administration.server.status.up.to.date.last.seen',
		defaultMessage: 'Up to date when last seen',
		description: 'An offline server ran every saved revision when it last reported.'
	}),
	serverStatusUpToDateStopped: defineMessage({
		id: 'administration.server.status.up.to.date.stopped',
		defaultMessage: 'Up to date when it stopped',
		description: 'A stopped server ran every saved revision when it shut down.'
	}),
	serverStatusNeedsRestart: defineMessage({
		id: 'administration.server.status.needs.restart',
		defaultMessage: '{categories} needs a restart',
		description: 'Settings that apply only once the server restarts, as "Application server needs a restart".'
	}),
	serverStatusCouldntApply: defineMessage({
		id: 'administration.server.status.couldnt.apply',
		defaultMessage: 'Couldn’t apply {category} revision {saved} · Still on {applied}',
		description: 'A server kept an earlier revision, as "Couldn’t apply Mail revision 15 · Still on 14".'
	}),
	serverStatusCouldntApplyCategory: defineMessage({
		id: 'administration.server.status.couldnt.apply.category',
		defaultMessage: 'Couldn’t apply {category}',
		description: 'A server couldn’t apply a category’s settings.'
	}),
	serverStatusCantRead: defineMessage({
		id: 'administration.server.status.cant.read',
		defaultMessage: 'Can’t read encrypted settings',
		description: 'A server has a different settings key from the others.'
	}),
	serverStatusStarted: defineMessage({
		id: 'administration.server.status.started',
		defaultMessage: 'Started {when}',
		description: 'When an online server started, as "Started today, 06:02".'
	}),
	serverStatusStoppedAt: defineMessage({
		id: 'administration.server.status.stopped.at',
		defaultMessage: 'Stopped {when}',
		description: 'When a server shut down, as "Stopped today, 07:30".'
	}),
	serverStatusLastSeen: defineMessage({
		id: 'administration.server.status.last.seen',
		defaultMessage: 'Last seen {when}',
		description: 'When an offline server last reported, as "Last seen today, 08:14".'
	}),
	serverStatusOnline: defineMessage({
		id: 'administration.server.status.word.online',
		defaultMessage: 'Online',
		description: 'Status word: the server is running.'
	}),
	serverStatusRestartToApply: defineMessage({
		id: 'administration.server.status.word.restart',
		defaultMessage: 'Restart to apply',
		description: 'Status word: the server needs a restart to apply saved settings.'
	}),
	serverStatusCouldntApplyWord: defineMessage({
		id: 'administration.server.status.word.couldnt.apply',
		defaultMessage: 'Couldn’t apply',
		description: 'Status word: the server couldn’t apply a saved change.'
	}),
	serverStatusDifferentKey: defineMessage({
		id: 'administration.server.status.word.key',
		defaultMessage: 'Different key',
		description: 'Status word: the server’s settings key isn’t the others’.'
	}),
	serverStatusOffline: defineMessage({
		id: 'administration.server.status.word.offline',
		defaultMessage: 'Offline',
		description: 'Status word: the server stopped reporting without shutting down.'
	}),
	serverStatusStopped: defineMessage({
		id: 'administration.server.status.word.stopped',
		defaultMessage: 'Stopped',
		description: 'Status word: the server shut down.'
	}),
	serverStatusActions: defineMessage({
		id: 'administration.server.status.actions',
		defaultMessage: 'Actions for {name}',
		description: 'Accessible name of a server’s ⋯ menu.'
	}),
	serverStatusOpenAudits: defineMessage({
		id: 'administration.server.status.open.audits',
		defaultMessage: 'Open in Audits',
		description: 'Menu action: the audit events.'
	}),
	serverStatusRemove: defineMessage({
		id: 'administration.server.status.remove',
		defaultMessage: 'Remove from the list…',
		description: 'Menu action: removes a stopped or offline server from the list.'
	}),
	// Banners
	serverStatusApplyBanner: defineMessage({
		id: 'administration.server.status.banner.apply',
		defaultMessage: '{server} couldn’t apply {category} revision {saved}. It still uses revision {applied}.',
		description: 'Banner: a server kept an earlier revision of a category.'
	}),
	serverStatusApplyBannerCategory: defineMessage({
		id: 'administration.server.status.banner.apply.category',
		defaultMessage: '{server} couldn’t apply its {category} settings.',
		description: 'Banner: a server couldn’t apply a category, with no earlier revision to name.'
	}),
	serverStatusOpenCategory: defineMessage({
		id: 'administration.server.status.open.category',
		defaultMessage: 'Open {category}',
		description: 'Button: opens a settings category, as "Open Mail".'
	}),
	serverStatusKeyBanner: defineMessage({
		id: 'administration.server.status.banner.key',
		defaultMessage:
			'{server} has a different settings key, so it can’t read saved passwords and keys. Give it the same key as the other servers, then restart it.',
		description: 'Banner: one server’s settings key differs from the others’.'
	}),
	serverStatusKeysBanner: defineMessage({
		id: 'administration.server.status.banner.keys',
		defaultMessage:
			'{servers} have a different settings key, so they can’t read saved passwords and keys. Give every server the same key, then restart them.',
		description: 'Banner: no settings key is shared by most servers.'
	}),
	serverStatusOfflineBanner: defineMessage({
		id: 'administration.server.status.banner.offline',
		defaultMessage: '{server} hasn’t reported since {time}. If you shut it down, remove it from the list.',
		description: 'Banner: a server went quiet without shutting down.'
	}),
	serverStatusRemoveNamed: defineMessage({
		id: 'administration.server.status.remove.named',
		defaultMessage: 'Remove {server}…',
		description: 'Banner button: removes the named server from the list.'
	}),
	serverStatusHostBusyBanner: defineMessage({
		id: 'administration.server.status.banner.host.busy',
		defaultMessage: '{host} isn’t accepting new code environments. New ones start on {other}.',
		description: 'Banner: a host takes no new environments, and another does.'
	}),
	serverStatusHostsBusyBanner: defineMessage({
		id: 'administration.server.status.banner.hosts.busy',
		defaultMessage: 'No execution host is accepting new code environments.',
		description: 'Banner: no host takes new environments.'
	}),
	serverStatusHostDownBanner: defineMessage({
		id: 'administration.server.status.banner.host.down',
		defaultMessage: '{host} didn’t answer its last check, so no new code environments start there.',
		description: 'Banner: a host didn’t answer.'
	}),
	// Waiting to apply
	serverStatusWaiting: defineMessage({
		id: 'administration.server.status.waiting',
		defaultMessage: 'Waiting to apply',
		description: 'Section: changes saved to apply later.'
	}),
	serverStatusWaitingNote: defineMessage({
		id: 'administration.server.status.waiting.note',
		defaultMessage: 'These apply once no exam is running.',
		description: 'Under the Waiting to apply heading.'
	}),
	serverStatusChange: defineMessage({
		id: 'administration.server.status.column.change',
		defaultMessage: 'Change',
		description: 'Column: the settings category a waiting change is for.'
	}),
	serverStatusSavedBy: defineMessage({
		id: 'administration.server.status.column.saved.by',
		defaultMessage: 'Saved by',
		description: 'Column: who saved a waiting change, and when.'
	}),
	serverStatusCancel: defineMessage({
		id: 'administration.server.status.cancel',
		defaultMessage: 'Cancel',
		description: 'Button on a waiting change: discards it.'
	}),
	serverStatusCancelTitle: defineMessage({
		id: 'administration.server.status.cancel.title',
		defaultMessage: 'Cancel the waiting change to {category}?',
		description: 'Title of the dialog that discards a waiting change.'
	}),
	serverStatusCancelBody: defineMessage({
		id: 'administration.server.status.cancel.body',
		defaultMessage: 'The change is discarded, and {category} stays as it is.',
		description: 'Body of the dialog that discards a waiting change.'
	}),
	serverStatusCancelChange: defineMessage({
		id: 'administration.server.status.cancel.change',
		defaultMessage: 'Cancel change',
		description: 'Button: discards the waiting change.'
	}),
	serverStatusCanceled: defineMessage({
		id: 'administration.server.status.canceled',
		defaultMessage: 'Waiting change to {category} canceled',
		description: 'Toast once a waiting change is discarded.'
	}),
	// Execution hosts
	serverStatusHosts: defineMessage({
		id: 'administration.server.status.hosts',
		defaultMessage: 'Execution hosts',
		description: 'Section: the machines that run code environments.'
	}),
	serverStatusHostsNote: defineMessage({
		id: 'administration.server.status.hosts.note',
		defaultMessage: 'As last reported to this server. A host that doesn’t answer gets no new environments.',
		description: 'Under the Execution hosts heading.'
	}),
	serverStatusHost: defineMessage({
		id: 'administration.server.status.column.host',
		defaultMessage: 'Host',
		description: 'Column: the host’s name.'
	}),
	serverStatusImages: defineMessage({
		id: 'administration.server.status.column.images',
		defaultMessage: 'Images',
		description: 'Column: the images a host can run.'
	}),
	serverStatusNetworks: defineMessage({
		id: 'administration.server.status.networks',
		defaultMessage: 'Networks: {networks}',
		description: 'Under a host’s images: its network policies, as "Networks: allowlist, none".'
	}),
	serverStatusFree: defineMessage({
		id: 'administration.server.status.column.free',
		defaultMessage: 'Free now',
		description: 'Column: CPU, memory and disk the host has free.'
	}),
	serverStatusPerMachine: defineMessage({
		id: 'administration.server.status.column.per.machine',
		defaultMessage: 'One machine at most',
		description: 'Column: the most one code environment may ask for.'
	}),
	serverStatusResources: defineMessage({
		id: 'administration.server.status.resources',
		defaultMessage: '{cpu} · {memory} · {disk}',
		description: 'CPU, memory and disk, as "14 CPUs · 48 GiB · 820 GiB".'
	}),
	serverStatusNoCpuLimit: defineMessage({
		id: 'administration.server.status.no.cpu.limit',
		defaultMessage: 'No CPU limit',
		description: 'A host sets no CPU limit for one machine.'
	}),
	serverStatusNoMemoryLimit: defineMessage({
		id: 'administration.server.status.no.memory.limit',
		defaultMessage: 'No memory limit',
		description: 'A host sets no memory limit for one machine.'
	}),
	serverStatusNoDiskLimit: defineMessage({
		id: 'administration.server.status.no.disk.limit',
		defaultMessage: 'No disk limit',
		description: 'A host sets no disk limit for one machine.'
	}),
	serverStatusReady: defineMessage({
		id: 'administration.server.status.word.ready',
		defaultMessage: 'Ready',
		description: 'Status word: the host takes new code environments.'
	}),
	serverStatusNotAccepting: defineMessage({
		id: 'administration.server.status.word.not.accepting',
		defaultMessage: 'Not accepting',
		description: 'Status word: the host takes no new code environments.'
	}),
	serverStatusUnreachable: defineMessage({
		id: 'administration.server.status.word.unreachable',
		defaultMessage: 'Unreachable',
		description: 'Status word: the host didn’t answer its last check.'
	}),
	serverStatusNoHosts: defineMessage({
		id: 'administration.server.status.no.hosts',
		defaultMessage: 'No execution hosts',
		description: 'Title when no host runs code environments.'
	}),
	serverStatusNoHostsText: defineMessage({
		id: 'administration.server.status.no.hosts.text',
		defaultMessage: 'Execution is turned off, so exams can’t run code.',
		description: 'Under the title when no host runs code environments.'
	}),
	serverStatusOpenExecution: defineMessage({
		id: 'administration.server.status.open.execution',
		defaultMessage: 'Open Execution',
		description: 'Button: opens the Execution settings.'
	}),
	// Setup
	serverStatusSetup: defineMessage({
		id: 'administration.server.status.setup',
		defaultMessage: 'Setup',
		description: 'Section: the setup checks, all done.'
	}),
	serverStatusFinishSetup: defineMessage({
		id: 'administration.server.status.setup.finish',
		defaultMessage: 'Finish setting up · {done} of {total} done',
		description: 'Section: the setup checks while some are left, as "Finish setting up · 1 of 5 done".'
	}),
	serverStatusFinishSetupNote: defineMessage({
		id: 'administration.server.status.setup.finish.note',
		defaultMessage: 'Exams can’t start until these are done.',
		description: 'Under the heading while setup isn’t finished.'
	}),
	serverStatusDone: defineMessage({
		id: 'administration.server.status.setup.done',
		defaultMessage: 'Done · {where}',
		description: 'A finished setup check and where it is set, as "Done · Mail".'
	}),
	serverStatusCheckPublicUrl: defineMessage({
		id: 'administration.server.status.check.public.url',
		defaultMessage: 'Public address',
		description: 'Setup check: the address people use.'
	}),
	serverStatusCheckMail: defineMessage({
		id: 'administration.server.status.check.mail',
		defaultMessage: 'Mail',
		description: 'Setup check: sending email.'
	}),
	serverStatusCheckMailText: defineMessage({
		id: 'administration.server.status.check.mail.text',
		defaultMessage: 'Needed for invitations and sign-in links.',
		description: 'Why the Mail setup check matters.'
	}),
	serverStatusCheckSignIn: defineMessage({
		id: 'administration.server.status.check.sign.in',
		defaultMessage: 'Sign-in',
		description: 'Setup check: a way to sign in.'
	}),
	serverStatusCheckSignInText: defineMessage({
		id: 'administration.server.status.check.sign.in.text',
		defaultMessage: 'At least one way to sign in besides the setup account.',
		description: 'What the Sign-in setup check needs.'
	}),
	serverStatusCheckStorage: defineMessage({
		id: 'administration.server.status.check.storage',
		defaultMessage: 'Shared file storage',
		description: 'Setup check: storage every server can reach.'
	}),
	serverStatusCheckStorageText: defineMessage({
		id: 'administration.server.status.check.storage.text',
		defaultMessage: 'Needed before a second server joins.',
		description: 'Why the shared file storage check matters.'
	}),
	serverStatusCheckSecret: defineMessage({
		id: 'administration.server.status.check.secret',
		defaultMessage: 'Setup secret retired',
		description: 'Setup check: the first-run secret is no longer set.'
	}),
	serverStatusCheckSecretText: defineMessage({
		id: 'administration.server.status.check.secret.text',
		defaultMessage: 'The secret used to create the first administrator.',
		description: 'What the setup secret is.'
	}),
	// Removing a server
	serverStatusRemoveTitle: defineMessage({
		id: 'administration.server.status.remove.title',
		defaultMessage: 'Remove {server} from the list?',
		description: 'Title of the dialog that removes a stopped or offline server.'
	}),
	serverStatusRemoveStoppedBody: defineMessage({
		id: 'administration.server.status.remove.stopped.body',
		defaultMessage: 'It stopped at {time}. If it starts again, it rejoins the list.',
		description: 'Body of the removal dialog for a stopped server.'
	}),
	serverStatusRemoveOfflineBody: defineMessage({
		id: 'administration.server.status.remove.offline.body',
		defaultMessage: 'It hasn’t reported since {time}. If it starts again, it rejoins the list.',
		description: 'Body of the removal dialog for an offline server.'
	}),
	serverStatusAddress: defineMessage({
		id: 'administration.server.status.address',
		defaultMessage: 'Address',
		description: 'Detail: the server’s address.'
	}),
	serverStatusStoppedLabel: defineMessage({
		id: 'administration.server.status.stopped.label',
		defaultMessage: 'Stopped',
		description: 'Detail: when the server shut down.'
	}),
	serverStatusLastSeenLabel: defineMessage({
		id: 'administration.server.status.last.seen.label',
		defaultMessage: 'Last seen',
		description: 'Detail: when the server last reported.'
	}),
	serverStatusRemoveConfirm: defineMessage({
		id: 'administration.server.status.remove.confirm',
		defaultMessage: 'Remove {server}',
		description: 'Button: removes the server from the list.'
	}),
	serverStatusRemoved: defineMessage({
		id: 'administration.server.status.removed',
		defaultMessage: '{server} removed from the list',
		description: 'Toast once a server is removed from the list.'
	}),
	serverStatusRemovedText: defineMessage({
		id: 'administration.server.status.removed.text',
		defaultMessage: 'If it starts again, it rejoins the list.',
		description: 'Under the toast once a server is removed.'
	}),
	serverStatusOnlineAgain: defineMessage({
		id: 'administration.server.status.online.again',
		defaultMessage: '{server} is online again',
		description: 'Title when a server reported while being removed.'
	}),
	serverStatusOnlineAgainText: defineMessage({
		id: 'administration.server.status.online.again.text',
		defaultMessage: 'It reported while you were removing it. Shut it down first.',
		description: 'Body when a server reported while being removed.'
	})
});
