/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { defineMessage } from '../../shared/localization.js';

/** Text of AuthenticatedWindow's frame: the sidebar, its account menu and the content top bar. */
export const authenticatedMessages = Object.freeze({
	sidebarLabel: defineMessage({
		id: 'authenticated.sidebar.label',
		defaultMessage: 'Sidebar',
		description:
			'Accessible name of the sidebar that holds every area the person can use, their name and the bell.'
	}),
	accountButton: defineMessage({
		id: 'authenticated.sidebar.account.button',
		defaultMessage: '{name}: account and settings',
		description:
			'Accessible name of the sidebar button with the person’s picture and name, which opens the account menu; name is the signed-in user.'
	}),
	accountMenu: defineMessage({
		id: 'authenticated.sidebar.account.menu',
		defaultMessage: 'Account and settings',
		description: 'Accessible name of the menu of Account pages, Settings and Sign out.'
	}),
	currentPage: defineMessage({
		id: 'authenticated.sidebar.current.page',
		defaultMessage: '{label}, current page',
		description: 'Accessible name of the account menu entry for the page shown; label is its name.'
	}),
	signOutMenu: defineMessage({
		id: 'authenticated.sidebar.sign.out',
		defaultMessage: 'Sign out…',
		description: 'Account menu entry that asks before signing out.'
	}),
	collapseSidebar: defineMessage({
		id: 'authenticated.sidebar.collapse',
		defaultMessage: 'Collapse sidebar',
		description: 'Button that narrows the sidebar to a column of icons.'
	}),
	expandSidebar: defineMessage({
		id: 'authenticated.sidebar.expand',
		defaultMessage: 'Expand sidebar',
		description: 'Button that opens the sidebar to its full width from its column of icons.'
	}),
	pageCount: defineMessage({
		id: 'authenticated.sidebar.page.count',
		defaultMessage: '{label}, {count}',
		description:
			'Accessible name of a page in the collapsed sidebar that carries a count; label is the page, count says what it counts.'
	}),
	notifications: defineMessage({
		id: 'authenticated.notifications.title',
		defaultMessage: 'Notifications',
		description: 'Title of the notification panel, and the name of the sidebar bell that opens it.'
	}),
	notificationsUnreadLabel: defineMessage({
		id: 'authenticated.notifications.bell.unread',
		defaultMessage: 'Notifications, {count} unread',
		description: 'Accessible name of the sidebar bell while some notifications are unread.'
	}),
	notificationsShow: defineMessage({
		id: 'authenticated.notifications.show',
		defaultMessage: 'Show',
		description: 'Accessible name of the tabs that choose which notifications are listed.'
	}),
	notificationsAll: defineMessage({
		id: 'authenticated.notifications.all',
		defaultMessage: 'All',
		description: 'Tab listing every notification.'
	}),
	notificationsUnread: defineMessage({
		id: 'authenticated.notifications.unread',
		defaultMessage: 'Unread',
		description:
			'Tab listing only unread notifications, and what a screen reader says of an unread one.'
	}),
	notificationsMarkAllRead: defineMessage({
		id: 'authenticated.notifications.mark.all.read',
		defaultMessage: 'Mark all as read',
		description: 'Marks every notification as read.'
	}),
	notificationsMarkRead: defineMessage({
		id: 'authenticated.notifications.mark.read',
		defaultMessage: 'Mark as read',
		description: 'Marks one notification as read.'
	}),
	notificationsDismiss: defineMessage({
		id: 'authenticated.notifications.dismiss',
		defaultMessage: 'Dismiss',
		description: 'Removes one notification from the list.'
	}),
	notificationsToday: defineMessage({
		id: 'authenticated.notifications.today',
		defaultMessage: 'Today',
		description: 'Heads the notifications from today.'
	}),
	notificationsEarlier: defineMessage({
		id: 'authenticated.notifications.earlier',
		defaultMessage: 'Earlier',
		description: 'Heads the notifications from before today.'
	}),
	notificationsEmptyTitle: defineMessage({
		id: 'authenticated.notifications.empty.title',
		defaultMessage: 'Nothing new',
		description: 'Shown in the notification panel when there are no notifications.'
	}),
	notificationsNoneUnreadTitle: defineMessage({
		id: 'authenticated.notifications.none.unread.title',
		defaultMessage: 'Nothing unread',
		description: 'Shown under the Unread tab when every notification has been read.'
	}),
	notificationsNoneUnreadBody: defineMessage({
		id: 'authenticated.notifications.none.unread.body',
		defaultMessage: 'You’ve read everything here. All keeps the earlier ones.',
		description: 'Explains the empty Unread tab; All is the other tab.'
	}),
	notificationsSettings: defineMessage({
		id: 'authenticated.notifications.settings',
		defaultMessage: 'Notification settings',
		description: 'Opens Settings › Notifications from the notification panel.'
	}),
	notificationsResolved: defineMessage({
		id: 'authenticated.notifications.resolved',
		defaultMessage: 'Resolved',
		description: 'Shown in place of the time on a notification whose problem was settled.'
	}),
	notificationsShowMore: defineMessage({
		id: 'authenticated.notifications.show.more',
		defaultMessage: 'Show more',
		description: 'Reads older notifications at the end of the panel.'
	}),
	notificationsLoading: defineMessage({
		id: 'authenticated.notifications.loading',
		defaultMessage: 'Loading notifications',
		description: 'Names the placeholder rows while notifications load.'
	}),
	notificationsFailedTitle: defineMessage({
		id: 'authenticated.notifications.failed.title',
		defaultMessage: 'Couldn’t load your notifications',
		description: 'Shown when the notification inbox could not be read.'
	}),
	notificationsFailedBody: defineMessage({
		id: 'authenticated.notifications.failed.body',
		defaultMessage: '{institution} didn’t answer in time.',
		description: 'Explains a failed notification read; {institution} is the institution’s name.'
	}),
	notificationsFailedBodyServer: defineMessage({
		id: 'authenticated.notifications.failed.body.server',
		defaultMessage: 'Your server didn’t answer in time.',
		description: 'Explains a failed notification read when the institution has no name.'
	}),
	notificationsTryAgain: defineMessage({
		id: 'authenticated.notifications.try.again',
		defaultMessage: 'Try again',
		description: 'Reads the notification inbox again after it failed.'
	}),
	notificationsOffline: defineMessage({
		id: 'authenticated.notifications.offline',
		defaultMessage: 'You’re offline. These are your notifications as of {time}; you can mark them read once Proctor reconnects.',
		description: 'Shown above the notification list while the server cannot be reached; {time} is when it was last read, such as 10:58.'
	}),
	notificationsMarkedAllRead: defineMessage({
		id: 'authenticated.notifications.marked.all.read',
		defaultMessage: 'All notifications marked as read',
		description: 'Announced after Mark all as read.'
	}),
	activityTitle: defineMessage({
		id: 'authenticated.sidebar.activity',
		defaultMessage: 'Activity',
		description: 'Sidebar title of the student exam activity area.'
	}),
	managementTitle: defineMessage({
		id: 'authenticated.sidebar.management',
		defaultMessage: 'Exams',
		description: 'Sidebar title of the exam management area.'
	}),
	administrationTitle: defineMessage({
		id: 'authenticated.sidebar.administration',
		defaultMessage: 'Administration',
		description: 'Sidebar title of the institution administration area.'
	}),
	accountTitle: defineMessage({
		id: 'authenticated.sidebar.account',
		defaultMessage: 'Account',
		description: 'Sidebar title of the Account space.'
	}),
	overview: defineMessage({
		id: 'authenticated.nav.overview',
		defaultMessage: 'Overview',
		description: 'Sidebar page that summarizes an area.'
	}),
	adminUsers: defineMessage({
		id: 'authenticated.nav.administration.users',
		defaultMessage: 'Users',
		description: 'Administration sidebar page listing people.'
	}),
	adminInvitations: defineMessage({
		id: 'authenticated.nav.administration.invitations',
		defaultMessage: 'Invitations',
		description: 'Administration sidebar page listing invitations.'
	}),
	adminImports: defineMessage({
		id: 'authenticated.nav.administration.imports',
		defaultMessage: 'Imports',
		description: 'Administration sidebar page for onboarding imports.'
	}),
	adminStructure: defineMessage({
		id: 'authenticated.nav.administration.structure',
		defaultMessage: 'Structure',
		description: 'Administration sidebar page for academic units, programmes and classes.'
	}),
	adminPeriods: defineMessage({
		id: 'authenticated.nav.administration.periods',
		defaultMessage: 'Academic periods',
		description: 'Administration sidebar page for academic periods.'
	}),
	adminProgression: defineMessage({
		id: 'authenticated.nav.administration.progression',
		defaultMessage: 'Progression',
		description: 'Administration sidebar page for moving students on to their next class.'
	}),
	adminRoles: defineMessage({
		id: 'authenticated.nav.administration.roles',
		defaultMessage: 'Roles',
		description: 'Administration sidebar page for roles.'
	}),
	adminInstitution: defineMessage({
		id: 'authenticated.nav.administration.institution',
		defaultMessage: 'Institution',
		description: 'Administration sidebar page for how the institution appears.'
	}),
	adminDesktop: defineMessage({
		id: 'authenticated.nav.administration.desktop',
		defaultMessage: 'Proctor Desktop',
		description: 'Administration sidebar page for which Desktop releases may connect.'
	}),
	adminIntegrations: defineMessage({
		id: 'authenticated.nav.administration.integrations',
		defaultMessage: 'Plugins',
		description:
			'Administration sidebar page for the server’s plugins, such as sign-in providers.'
	}),
	adminAssistant: defineMessage({
		id: 'authenticated.nav.administration.assistant',
		defaultMessage: 'Assistant',
		description: 'Administration sidebar page for the AI assistant profiles exams can use.'
	}),
	adminEnvironments: defineMessage({
		id: 'authenticated.nav.administration.environments',
		defaultMessage: 'Code environments',
		description: 'Administration sidebar page for where candidates’ code runs.'
	}),
	adminPolicy: defineMessage({
		id: 'authenticated.nav.administration.policy',
		defaultMessage: 'Access policy',
		description: 'Administration sidebar page for how people sign in.'
	}),
	adminAudits: defineMessage({
		id: 'authenticated.nav.administration.audits',
		defaultMessage: 'Audits',
		description: 'Administration sidebar page for the institution’s audit events.'
	}),
	adminRetention: defineMessage({
		id: 'authenticated.nav.administration.retention',
		defaultMessage: 'Data retention',
		description: 'Administration sidebar page for how long records are kept.'
	}),
	adminJobs: defineMessage({
		id: 'authenticated.nav.administration.jobs',
		defaultMessage: 'Jobs',
		description: 'Administration sidebar page for background jobs.'
	}),
	adminMail: defineMessage({
		id: 'authenticated.nav.administration.mail',
		defaultMessage: 'Mail',
		description: 'Administration sidebar page for mail delivery.'
	}),
	adminKeys: defineMessage({
		id: 'authenticated.nav.administration.keys',
		defaultMessage: 'Keys',
		description: 'Administration sidebar page for the keys that seal mail and two-step secrets.'
	}),
	adminServerStatus: defineMessage({
		id: 'authenticated.nav.administration.server.status',
		defaultMessage: 'Status',
		description: 'Administration sidebar page: how the server and its machines are running.'
	}),
	adminServerSettings: defineMessage({
		id: 'authenticated.nav.administration.server.settings',
		defaultMessage: 'Settings',
		description: 'Administration sidebar page for the server’s own settings.'
	}),
	adminGroupPeople: defineMessage({
		id: 'authenticated.nav.administration.group.people',
		defaultMessage: 'People',
		description: 'Administration sidebar heading over Users, Invitations and Imports.'
	}),
	adminGroupOrganisation: defineMessage({
		id: 'authenticated.nav.administration.group.organisation',
		defaultMessage: 'Organisation',
		description: 'Administration sidebar heading over Structure and Academic periods.'
	}),
	adminGroupAccess: defineMessage({
		id: 'authenticated.nav.administration.group.access',
		defaultMessage: 'Access',
		description: 'Administration sidebar heading over Roles, Access policy and Integrations.'
	}),
	adminGroupExams: defineMessage({
		id: 'authenticated.nav.administration.group.exams',
		defaultMessage: 'Exams',
		description: 'Administration sidebar heading over Assistant and Code environments.'
	}),
	adminGroupRecords: defineMessage({
		id: 'authenticated.nav.administration.group.records',
		defaultMessage: 'Records',
		description: 'Administration sidebar heading over Audits and Data retention.'
	}),
	adminGroupServer: defineMessage({
		id: 'authenticated.nav.administration.group.server',
		defaultMessage: 'Server',
		description: 'Administration sidebar heading over the server’s own pages, such as Plugins.'
	}),
	adminGroupOperations: defineMessage({
		id: 'authenticated.nav.administration.group.operations',
		defaultMessage: 'Operations',
		description: 'Administration sidebar heading over Jobs and Mail.'
	}),
	managementExams: defineMessage({
		id: 'authenticated.nav.management.exams',
		defaultMessage: 'Exams',
		description: 'Exams sidebar page: every exam the person runs.'
	}),
	managementLive: defineMessage({
		id: 'authenticated.nav.management.live',
		defaultMessage: 'Live now',
		description: 'Exams sidebar page: sittings running now.'
	}),
	managementReview: defineMessage({
		id: 'authenticated.nav.management.review',
		defaultMessage: 'To review',
		description: 'Exams sidebar page: submissions waiting for review.'
	}),
	managementSchedule: defineMessage({
		id: 'authenticated.nav.management.schedule',
		defaultMessage: 'Schedule',
		description: 'Exams sidebar page: sittings coming up, by day.'
	}),
	activityHome: defineMessage({
		id: 'authenticated.nav.activity.home',
		defaultMessage: 'Your exams',
		description: 'Activity sidebar page: the next exam and what was handed in recently.'
	}),
	activityExams: defineMessage({
		id: 'authenticated.nav.activity.exams',
		defaultMessage: 'All exams',
		description: 'Activity sidebar page: every sitting the student is part of.'
	}),
	activityResults: defineMessage({
		id: 'authenticated.nav.activity.results',
		defaultMessage: 'Results',
		description: 'Activity sidebar page: released results.'
	}),
	profile: defineMessage({
		id: 'authenticated.account.nav.profile',
		defaultMessage: 'Profile',
		description: 'Account page with the signed-in user’s photo and details.'
	}),
	security: defineMessage({
		id: 'authenticated.account.nav.security',
		defaultMessage: 'Sign-in and security',
		description: 'Account page about how the user signs in.'
	}),
	sessions: defineMessage({
		id: 'authenticated.account.nav.sessions',
		defaultMessage: 'Sessions and devices',
		description: 'Account page listing signed-in sessions and registered desktops.'
	}),
	tokens: defineMessage({
		id: 'authenticated.account.nav.tokens',
		defaultMessage: 'Access tokens',
		description: 'Account page for personal access tokens.'
	}),
	history: defineMessage({
		id: 'authenticated.account.nav.history',
		defaultMessage: 'Account history',
		description: 'Account page listing what was done with the account.'
	}),
	settings: defineMessage({
		id: 'authenticated.account.nav.settings',
		defaultMessage: 'Settings',
		description: 'Account item that opens User Settings.'
	}),
	signOut: defineMessage({
		id: 'authenticated.account.sign.out',
		defaultMessage: 'Sign out',
		description: 'Ends the current desktop session.'
	}),
	signOutConfirmTitle: defineMessage({
		id: 'authenticated.account.sign.out.confirm.title',
		defaultMessage: 'Sign out of Proctor?',
		description: 'Title of the confirmation before signing out.'
	}),
	signOutConfirmBody: defineMessage({
		id: 'authenticated.account.sign.out.confirm.body',
		defaultMessage:
			'Anything you submitted stays submitted.',
		description:
			'What signing out does, in the confirmation. {institution} is the institution’s name.'
	}),
	signOutRunningNote: defineMessage({
		id: 'authenticated.account.sign.out.running.note',
		defaultMessage: 'Quitting Proctor or going offline doesn’t stop it.',
		description:
			'Under the sign-out confirmation while a change for many people runs: only signing out stops it.'
	}),
	signOutRunningStay: defineMessage({
		id: 'authenticated.account.sign.out.running.stay',
		defaultMessage: 'Stay signed in',
		description: 'Closes the sign-out confirmation, so the running change keeps going.'
	}),
	closeDialog: defineMessage({
		id: 'authenticated.dialog.close',
		defaultMessage: 'Close',
		description: 'Accessible name of the × that closes a dialog without doing anything.'
	}),
	cancel: defineMessage({
		id: 'authenticated.cancel',
		defaultMessage: 'Cancel',
		description: 'Closes a confirmation without doing anything.'
	}),
	signOutFailedTitle: defineMessage({
		id: 'authenticated.shell.sign.out.failed.title',
		defaultMessage: 'Still signed in',
		description: 'Title of the dialog shown when signing out failed.'
	}),
	signOutFailed: defineMessage({
		id: 'authenticated.account.sign.out.failed',
		defaultMessage: 'Sign-out could not be completed.',
		description: 'Shown when ending the desktop session fails.'
	}),
	retry: defineMessage({
		id: 'authenticated.shell.retry',
		defaultMessage: 'Try again',
		description: 'In the sidebar’s note about a problem reaching the server: reads access again.'
	}),
	toggleSidebar: defineMessage({
		id: 'authenticated.shell.toggle.sidebar',
		defaultMessage: 'Collapse or Expand Sidebar',
		description: 'Command that collapses the sidebar to icons or expands it again.'
	}),
	sidebarShown: defineMessage({
		id: 'authenticated.shell.sidebar.shown',
		defaultMessage: 'Sidebar expanded',
		description: 'Announcement after the sidebar opens to its full width.'
	}),
	sidebarHidden: defineMessage({
		id: 'authenticated.shell.sidebar.hidden',
		defaultMessage: 'Sidebar collapsed to icons',
		description: 'Announcement after the sidebar narrows to a column of icons.'
	}),
	back: defineMessage({
		id: 'authenticated.shell.back',
		defaultMessage: 'Back',
		description: 'Returns to the previous page.'
	}),
	forward: defineMessage({
		id: 'authenticated.shell.forward',
		defaultMessage: 'Forward',
		description: 'Goes to the next page after going back.'
	}),
	navigateBack: defineMessage({
		id: 'authenticated.shell.navigate.back',
		defaultMessage: 'Go Back',
		description: 'Command that returns to the previous page.'
	}),
	navigateForward: defineMessage({
		id: 'authenticated.shell.navigate.forward',
		defaultMessage: 'Go Forward',
		description: 'Command that goes to the next page after going back.'
	}),
	search: defineMessage({
		id: 'authenticated.shell.search',
		defaultMessage: 'Search',
		description: 'Accessible name of the window search field.'
	}),
	searchPlaceholder: defineMessage({
		id: 'authenticated.shell.search.placeholder',
		defaultMessage: 'Search exams, classes and people',
		description: 'Placeholder of the window search field.'
	}),
	searchUnavailable: defineMessage({
		id: 'authenticated.shell.search.unavailable',
		defaultMessage: 'Search isn’t available yet.',
		description: 'Announced when the user submits a search before search exists.'
	}),
	focusSearch: defineMessage({
		id: 'authenticated.shell.search.focus',
		defaultMessage: 'Focus Search',
		description: 'Command that moves focus to the window search field.'
	}),
	productName: defineMessage({
		id: 'authenticated.shell.product',
		defaultMessage: 'Proctor',
		description: 'Product name in the Windows title bar.'
	}),
	waiting: defineMessage({
		id: 'authenticated.shell.waiting',
		defaultMessage: 'Exam activity is not available yet.',
		description: 'Unavailable examination destination.'
	}),
	account: defineMessage({
		id: 'authenticated.shell.account',
		defaultMessage: 'Account',
		description: 'Fallback name of the signed-in user.'
	})
});

export type AuthenticatedMessage = keyof typeof authenticatedMessages;
