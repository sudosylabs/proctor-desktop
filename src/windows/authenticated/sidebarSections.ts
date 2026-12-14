/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import {
	activitySidebarViews,
	type ActivitySidebarView,
	type ProductDestination
} from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import type { AuthenticatedMessage } from './authenticatedMessages.js';

/** One page of a section. */
export interface SidebarEntry {
	readonly id: string;
	readonly label: AuthenticatedMessage;
	/** Every entry has an icon; the current page shows its fill weight. */
	readonly icon: ProctorIconId;
	/** A count of something happening now, such as sittings running, is drawn in the accent. */
	readonly live?: boolean;
}

/** Pages under one heading; the first group of a section may have none. */
export interface SidebarGroup {
	readonly label?: AuthenticatedMessage;
	/** Stands for the whole group in the collapsed sidebar, which opens its pages as a menu. */
	readonly icon?: ProctorIconId;
	readonly entries: readonly SidebarEntry[];
}

/** One product area the person can use: Activity, Exams or Administration. */
export interface SidebarSection {
	readonly destination: ProductDestination;
	readonly title: AuthenticatedMessage;
	readonly groups: readonly SidebarGroup[];
}

const activityIcons: Readonly<Record<ActivitySidebarView, ProctorIconId>> = Object.freeze({
	home: 'area.overview',
	exams: 'activity.exams',
	results: 'activity.results'
});
const activityLabels: Readonly<Record<ActivitySidebarView, AuthenticatedMessage>> = Object.freeze({
	home: 'activityHome',
	exams: 'activityExams',
	results: 'activityResults'
});

/** Every section in the order the sidebar shows them; the frame shows those the person has. */
export const sidebarSections: readonly SidebarSection[] = Object.freeze([
	{
		destination: 'activity',
		title: 'activityTitle',
		groups: [
			{
				entries: activitySidebarViews.map((view) => ({
					id: view,
					label: activityLabels[view],
					icon: activityIcons[view]
				}))
			}
		]
	},
	{
		destination: 'management',
		title: 'managementTitle',
		groups: [
			{
				entries: [
					{ id: 'exams', label: 'managementExams', icon: 'area.exams' },
					{ id: 'live', label: 'managementLive', icon: 'exams.live', live: true },
					{ id: 'review', label: 'managementReview', icon: 'exams.review' },
					{ id: 'schedule', label: 'managementSchedule', icon: 'area.activity' }
				]
			}
		]
	},
	{
		destination: 'administration',
		title: 'administrationTitle',
		groups: [
			{ entries: [{ id: 'overview', label: 'overview', icon: 'area.overview' }] },
			{
				label: 'adminGroupPeople',
				icon: 'admin.users',
				entries: [
					{ id: 'users', label: 'adminUsers', icon: 'admin.users' },
					{ id: 'invitations', label: 'adminInvitations', icon: 'admin.invitations' },
					{ id: 'imports', label: 'adminImports', icon: 'admin.imports' }
				]
			},
			{
				label: 'adminGroupOrganisation',
				icon: 'area.administration',
				entries: [
					{ id: 'institution', label: 'adminInstitution', icon: 'object.institution' },
					{ id: 'structure', label: 'adminStructure', icon: 'admin.structure' },
					{ id: 'periods', label: 'adminPeriods', icon: 'admin.periods' },
					{ id: 'progression', label: 'adminProgression', icon: 'admin.progression' }
				]
			},
			{
				label: 'adminGroupAccess',
				icon: 'admin.policy',
				entries: [
					{ id: 'roles', label: 'adminRoles', icon: 'admin.roles' },
					{ id: 'policy', label: 'adminPolicy', icon: 'admin.policy' },
					{ id: 'desktop', label: 'adminDesktop', icon: 'device.desktop' }
				]
			},
			{
				label: 'adminGroupExams',
				icon: 'admin.settings',
				entries: [
					{ id: 'assistants', label: 'adminAssistant', icon: 'admin.assistant' },
					{ id: 'environments', label: 'adminEnvironments', icon: 'admin.environments' }
				]
			},
			{
				label: 'adminGroupRecords',
				icon: 'admin.retention',
				entries: [
					{ id: 'audits', label: 'adminAudits', icon: 'admin.audits' },
					{ id: 'retention', label: 'adminRetention', icon: 'admin.retention' }
				]
			},
			{
				label: 'adminGroupOperations',
				icon: 'admin.jobs',
				entries: [
					{ id: 'jobs', label: 'adminJobs', icon: 'admin.jobs' },
					{ id: 'mail', label: 'adminMail', icon: 'admin.mail' },
					{ id: 'keys', label: 'adminKeys', icon: 'object.key' }
				]
			},
			{
				label: 'adminGroupServer',
				icon: 'admin.status',
				entries: [
					{ id: 'serverStatus', label: 'adminServerStatus', icon: 'admin.status' },
					{ id: 'serverSettings', label: 'adminServerSettings', icon: 'admin.settings' },
					{ id: 'integrations', label: 'adminIntegrations', icon: 'admin.integrations' }
				]
			}
		]
	}
] satisfies SidebarSection[]);

/** A short count after a page: how many wait for the person, never a total. */
export interface SidebarCount {
	readonly text: string;
	/** Something failed, such as a job: the one loud count. */
	readonly attention: boolean;
	/** What the number counts, read aloud in its place. */
	readonly label?: string;
}

/** Which page is shown; the sidebar marks it, and its group when collapsed. */
export interface SidebarCurrent {
	readonly destination: string;
	readonly entry: string;
}

export interface SidebarSelection {
	readonly destination: ProductDestination;
	readonly entry: string;
}

/** What both widths of the sidebar show. */
export interface SidebarViewState {
	/** The sections the person has, in order. */
	readonly destinations: readonly ProductDestination[];
	readonly current: SidebarCurrent;
	/** Sections the person closed; their pages stay out of view until opened again. */
	readonly closed: ReadonlySet<ProductDestination>;
	/** An Account page or Settings is shown, so the name is marked. */
	readonly onAccount: boolean;
}
