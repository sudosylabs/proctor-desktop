/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createHash, randomBytes } from 'node:crypto';
import { basename, dirname } from 'node:path';
import {
	isLostReply,
	ServerApiError,
	type ApiInput,
	type ApiOperationId,
	type ApiResponse
} from '../../shared/serverApi/serverApi.js';
import type { components } from '../../shared/serverApi/serverApi.generated.js';
import { combinedDisposable, type IDisposable } from '../../vs/base/common/lifecycle.js';
import type { SessionBinding } from '../../shared/serverApi/projection.js';
import { operationContract } from '../serverApi/serverContract.js';
import type { ServerEventSubscription } from '../../shared/serverApi/serverEvents.js';
import type { SessionApi } from '../serverApi/sessionApi.js';
import {
	isAdministrationRead,
	validateAdministrationIntent,
	validateAdministrationResponse,
	type AdministrationChangeIntent,
	type AdministrationFailure,
	type AdministrationIntent,
	type AdministrationIntentOf,
	type AdministrationReadIntent,
	type AdministrationResponse
} from '../../shared/administration/administrationProtocol.js';
import type { ServerChangeTags, ServerDataTag } from '../../shared/serverApi/serverDataTags.js';
import { TagChangeQueue } from '../../shared/serverApi/tagChangeQueue.js';
import {
	administrationChangeTags,
	administrationEventTags,
	administrationReadTags,
	administrationValueTags
} from './administrationData.js';
import * as wire from './administrationWire.js';
import { savedFileName, type SavedFileHost } from '../../shared/files/savedFiles.js';
import { IDesktopAuthorizationService } from '../identity/desktopAuthorization.js';
import type { IAdministrationMainService } from './administration.js';

type AuditAction = components['schemas']['AuditAction'];
type ResourceType = components['schemas']['ResourceType'];
type JobType = components['schemas']['JobType'];
type MailTemplateKey = components['schemas']['MailTemplateKey'];

export type AdministrationApi = Pick<SessionApi, 'request' | 'reads' | 'events'>;

/** What one window lends Administration to save a file. */
export type AdministrationFileHost = SavedFileHost;


/**
 * Every server operation Administration may send. A route outside this set is refused before
 * anything is sent, so a mistaken table entry can never reach another product capability.
 */
export const administrationOperations: ReadonlySet<ApiOperationId> = new Set<ApiOperationId>([
	'searchUsers',
	'getUserProfile',
	'getUserProfilePicture',
	'listUserProfilePictures',
	'uploadUserProfilePicture',
	'removeUserProfilePicture',
	'runAcademicAdministrationBatch',
	'createAcademicAdministrationPreview',
	'listAcademicAdministrationPreviews',
	'getAcademicAdministrationPreview',
	'listAcademicAdministrationPreviewRows',
	'commitAcademicAdministrationPreview',
	'cancelAcademicAdministrationPreview',
	'getAdministrationCounts',
	'listOnboardingImports',
	'listStudentProgressions',
	'getStudentProgression',
	'dryRunStudentProgression',
	'cancelStudentProgression',
	'commitStudentProgression',
	'listAcademicUnitMembers',
	'createAcademicUnitMember',
	'endAcademicUnitMember',
	'listJobAttempts',
	'getMailDelivery',
	'updateUserProfile',
	'disableUser',
	'enableUser',
	'listUserSessions',
	'revokeUserSessions',
	'revokeUserSession',
	'resetUserMFA',
	'changeUserEmail',
	'verifyUserEmailPrivileged',
	'listAffiliations',
	'listUserMemberships',
	'createAffiliation',
	'endAffiliation',
	'listInvitations',
	'getInvitation',
	'issueInstitutionRoleInvitation',
	'issueAcademicUnitRoleInvitation',
	'issueTeacherAcademicUnitInvitation',
	'issueStudentClassInvitation',
	'runInvitationBatch',
	'replaceInvitation',
	'resendInvitation',
	'revokeInvitation',
	'uploadOnboardingImport',
	'getOnboardingImport',
	'cancelOnboardingImport',
	'commitOnboardingImport',
	'getInstitution',
	'updateInstitution',
	'listAcademicUnits',
	'createRootAcademicUnit',
	'createAcademicUnitChild',
	'listAcademicUnitChildren',
	'updateAcademicUnit',
	'archiveAcademicUnit',
	'searchClasses',
	'listProgrammes',
	'createProgramme',
	'updateProgramme',
	'archiveProgramme',
	'listProgrammeLevels',
	'createProgrammeLevel',
	'updateProgrammeLevel',
	'archiveProgrammeLevel',
	'listClasses',
	'createClass',
	'getProgramme',
	'getProgrammeLevel',
	'getClass',
	'updateClass',
	'archiveClass',
	'listClassMembers',
	'enrollClassMember',
	'endClassMember',
	'listAcademicPeriods',
	'createAcademicPeriod',
	'updateAcademicPeriod',
	'archiveAcademicPeriod',
	'listRoles',
	'listPermissions',
	'createRole',
	'updateRole',
	'deleteRole',
	'listRoleBindings',
	'createRoleBinding',
	'endRoleBinding',
	'getAccessPolicy',
	'preflightAccessPolicy',
	'replaceAccessPolicy',
	'getDesktopCompatibilityPolicy',
	'replaceDesktopCompatibilityPolicy',
	'listDesktopReleases',
	'createAuditExport',
	'getAuditExport',
	'downloadAuditExport',
	'listAuditEvents',
	'getRetentionPolicy',
	'replaceRetentionPolicy',
	'getRetentionControl',
	'changeRetentionControl',
	'createRetentionPreview',
	'getRetentionPreview',
	'listRetentionRecords',
	'listJobs',
	'getJob',
	'cancelJob',
	'retryJob',
	'listMailDeliveries',
	'getMailMetrics',
	'cancelMailDelivery',
	'retryMailDelivery',
	'sendControlledTestMail',
	'inspectMailKeyState',
	'startMailRekey',
	'getMailRekeyStatus',
	'inspectMFAKeyState',
	'startMFARekey',
	'getMFARekeyStatus',
	'exportRetentionRecords',
	'listAssistantProfiles',
	'createAssistantProfile',
	'getAssistantProfileUsage',
	'retireAssistantProfile',
	'listEnvironmentProfiles',
	'createEnvironmentProfile',
	'retireEnvironmentProfile',
	'listPlugins',
	'replacePluginSettings',
	'getInstallationSettingsSchema',
	'getInstallationSettings',
	'listInstallationSettingsHistory',
	'getInstallationSettingsStatus',
	'previewInstallationSettings',
	'saveInstallationSettings',
	'testInstallationSettings',
	'rollbackInstallationSettings',
	'cancelPendingSettings',
	'forgetSettingsNode',
	'getSystemVersion',
	'getSystemActivity',
	'listExecutionHosts',
	'listSystemLocales',
	'listSystemTimezones',
	'listAssistantProviders',
	'listAssistantProviderModels'
]);

/** Refuses any operation outside {@link administrationOperations} before it is sent. */
export function guardAdministrationApi(
	api: Pick<SessionApi, 'request'>
): Pick<SessionApi, 'request'> {
	return {
		request: (operation, input, options) => {
			if (!administrationOperations.has(operation)) { return Promise.reject(new ServerApiError('invalidRequest')); }

			return api.request(operation, input, options);
		}
	};
}

/** Whether the contract has the server deduplicate the operation by an `Idempotency-Key`. */
export function requiresIdempotencyKey(operation: ApiOperationId): boolean {
	return operationContract(operation).idempotency === 'required';
}

/** An audit export's file name: a plain name with the export's own extension. */
export function exportFileName(suggested: string, format: 'csv' | 'jsonl'): string {
	return savedFileName(suggested, format, 'Audits');
}

// #region Routes

type RoutedKind = Exclude<
	AdministrationIntent['kind'],
	| 'reauthenticate'
	| 'cancelReauthentication'
	| 'saveAuditExport'
	| 'saveRetentionRecords'
	| 'revealSavedFile'
>;
type Success<K extends ApiOperationId> = Extract<
	ApiResponse<K>,
	{ readonly status: 200 | 201 | 202 | 204 }
>['value'];
interface Route<I extends RoutedKind> {
	readonly operation: ApiOperationId;
	call(
		api: Pick<SessionApi, 'request'>,
		intent: AdministrationIntentOf<I>,
		idempotencyKey: string,
		signal?: AbortSignal,
		tags?: ServerChangeTags
	): Promise<AdministrationResponse>;
}

function route<I extends RoutedKind, K extends ApiOperationId>(
	operation: K,
	input: (intent: AdministrationIntentOf<I>, idempotencyKey: string) => ApiInput<K>,
	project: (
		value: Success<K>,
		intent: AdministrationIntentOf<I>,
		headers: Readonly<Record<string, string>>
	) => AdministrationResponse
): Route<I> {
	return {
		operation,
		async call(api, intent, idempotencyKey, signal, tags) {
			const result = await api.request(operation, input(intent, idempotencyKey), {
				signal,
				...(tags ? { fence: tags.writes } : {}),
				...(tags?.record === undefined ? {} : { record: tags.record })
			});
			const response = project(result.value as Success<K>, intent, result.headers ?? {});

			// A page never holds more than the person asked for.
			if (
				'limit' in intent &&
				response.kind === 'data' &&
				'items' in response.data.value &&
				response.data.value.items.length > intent.limit
			) { throw new ServerApiError('invalidResponse'); }

			return response;
		}
	};
}

const success = (): AdministrationResponse => ({ kind: 'success' });
const created = (id: string): AdministrationResponse =>
	validateAdministrationResponse({ kind: 'created', id });
const iso = (value: number | undefined): string | undefined =>
	value === undefined ? undefined : new Date(value).toISOString();

/** A request body without the fields the intent left out. */
function body<T extends object>(value: T): T {
	return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined)) as T;
}

/** The most pages one whole-list read follows, so a looping cursor cannot run forever. */
const WHOLE_LIST_PAGES = 16;

type PageItems<K extends ApiOperationId> = Success<K> extends { readonly items: readonly (infer T)[] } ? T : never;

/**
 * A short list read in full, following its cursor, for a picker that filters as the person
 * types. The projection's own bounds refuse a list longer than the picker can hold.
 */
function wholeList<I extends RoutedKind, K extends ApiOperationId>(
	operation: K,
	input: (cursor: string | undefined, intent: AdministrationIntentOf<I>) => ApiInput<K>,
	project: (items: readonly PageItems<K>[]) => AdministrationResponse
): Route<I> {
	return {
		operation,
		async call(api, intent, _idempotencyKey, signal) {
			const items: PageItems<K>[] = [];
			let cursor: string | undefined;

			for (let pages = 0; pages < WHOLE_LIST_PAGES; pages++) {
				const result = await api.request(operation, input(cursor, intent), { signal });
				const value = result.value as { readonly items: readonly PageItems<K>[]; readonly next_cursor?: string };
				items.push(...value.items);
				cursor = value.next_cursor;

				if (cursor === undefined) { return project(items); }
			}

			throw new ServerApiError('invalidResponse');
		}
	};
}

const page = (intent: { readonly limit: number; readonly cursor?: string }) => ({
	limit: intent.limit,
	cursor: intent.cursor
});
const key = (idempotencyKey: string) => ({ 'Idempotency-Key': idempotencyKey });
/** The User directory's filters in the server's names, for the list and for a preview. */
const directoryFilter = (filter: AdministrationIntentOf<'createAcademicPreview'>['filter']) => ({
	q: filter.q,
	affiliation: filter.affiliation && [...filter.affiliation],
	academic_unit_id: filter.academicUnitId,
	role_id: filter.roleIds && [...filter.roleIds],
	state: filter.state,
	never_signed_in: filter.neverSignedIn,
	last_active_after: iso(filter.lastActiveAfter),
	last_active_before: iso(filter.lastActiveBefore)
});
const period = (intent: { readonly startAt?: number; readonly endAt?: number }) => ({
	start_at: iso(intent.startAt),
	end_at: iso(intent.endAt)
});
const expiry = (intent: { readonly expiresInDays?: number }) => ({
	expires_in_days: intent.expiresInDays
});
const naming = (intent: {
	readonly name?: string;
	readonly displayName?: string;
	readonly description?: string;
}) => ({ name: intent.name, display_name: intent.displayName, description: intent.description });
const accessSettings = (intent: Omit<AdministrationIntentOf<'replaceAccessPolicy'>, 'kind'>) => ({
	expected_revision: intent.expectedRevision,
	local_login_enabled: intent.localLogin,
	public_registration_enabled: intent.publicRegistration,
	invitation_admission_enabled: intent.invitationAdmission,
	invitation_local_credential_enabled: intent.invitationLocalCredential,
	desktop_authorization_enabled: intent.desktopAuthorization,
	provider_admissions: Object.fromEntries(
		intent.providerAdmissions.map((admission) => [admission.providerId, admission.mode])
	),
	role_holder_mfa_required: intent.roleHolderMfaRequired,
	session_idle_minutes: intent.sessionIdleMinutes ?? null,
	session_absolute_minutes: intent.sessionAbsoluteMinutes ?? null,
	revoke_existing_sessions: intent.revokeExistingSessions
});

/** Each category's revision, as the server names them. */
const revisions = (
	list: AdministrationIntentOf<'saveSettings'>['expectedRevisions']
): Record<string, number> =>
	Object.fromEntries(list.map((item) => [item.category, item.revision]));
/** A settings draft: the category's value as the object the server reads, and its revisions. */
const settingsDraft = (intent: Omit<AdministrationIntentOf<'previewSettings'>, 'kind'>) => ({
	value: JSON.parse(intent.value) as Record<string, never>,
	expected_revisions: revisions(intent.expectedRevisions)
});

const routes: { readonly [I in RoutedKind]: Route<I> } = {
	// Users
	users: route(
		'searchUsers',
		(i) => ({
			query: {
				...page(i),
				...directoryFilter(i),
				include_disabled: i.includeDisabled,
				sort: i.sort,
				dir: i.dir
			}
		}),
		(v, _i, headers) =>
			// Without the header the directory is read as scoped, the narrower reach.
			wire.projectPage('users', v, wire.userEntry, {
				institutionWide: headers['proctor-directory-institution-wide'] === 'true'
			})
	),
	userPhoto: route(
		'getUserProfilePicture',
		(i) => ({ path: { user_id: i.userId }, query: { size: 256 as const } }),
		(v, _i, headers) => wire.userPhoto(v, headers)
	),
	userPhotos: route(
		'listUserProfilePictures',
		(i) => ({ query: { user_id: i.userIds } }),
		(v, i) => wire.userPhotos(v, i.userIds)
	),
	replaceUserPhoto: route(
		'uploadUserProfilePicture',
		(i) => ({
			path: { user_id: i.userId },
			...(i.etag === undefined ? {} : { header: { 'If-Match': i.etag } }),
			body: i.image,
			mediaType: i.mediaType
		}),
		success
	),
	removeUserPhoto: route(
		'removeUserProfilePicture',
		(i) => ({ path: { user_id: i.userId }, header: { 'If-Match': i.etag } }),
		success
	),
	runAcademicBatch: route(
		'runAcademicAdministrationBatch',
		(i, k) => ({
			header: key(k),
			body: {
				operation: i.operation,
				scope_type: i.scopeType,
				scope_id: i.scopeId,
				items: i.items.map((item) =>
					body({
						key: item.key,
						user_id: item.userId,
						relationship_id: item.relationshipId,
						role_id: item.roleId,
						affiliation_kind: item.affiliationKind,
						...period(item)
					})
				)
			}
		}),
		(v) => wire.academicBatch(v)
	),
	createAcademicPreview: route(
		'createAcademicAdministrationPreview',
		(i) => ({
			body: body({
				operation: i.operation,
				scope_type: i.scopeType,
				scope_id: i.scopeId,
				filter: body(directoryFilter(i.filter)),
				role_id: i.roleId,
				affiliation_kind: i.affiliationKind,
				...period(i)
			})
		}),
		(v) => created(v.id)
	),
	academicPreviews: route(
		'listAcademicAdministrationPreviews',
		(i) => ({ query: { ...page(i), state: i.state && [...i.state] } }),
		(v) => wire.projectPage('academicPreviews', v, wire.academicPreview)
	),
	academicPreview: route(
		'getAcademicAdministrationPreview',
		(i) => ({ path: { academic_administration_preview_id: i.id } }),
		(v) => wire.projectData('academicPreview', wire.academicPreview(v))
	),
	academicPreviewRows: route(
		'listAcademicAdministrationPreviewRows',
		(i) => ({
			path: { academic_administration_preview_id: i.id },
			query: { ...page(i), group: i.group, reason: i.reason }
		}),
		(v) => wire.projectPage('academicPreviewRows', v, wire.academicPreviewRow)
	),
	commitAcademicPreview: route(
		'commitAcademicAdministrationPreview',
		(i, k) => ({
			path: { academic_administration_preview_id: i.id },
			header: key(k),
			body: { expected_revision: i.expectedRevision, preview_digest: i.previewDigest }
		}),
		success
	),
	cancelAcademicPreview: route(
		'cancelAcademicAdministrationPreview',
		(i) => ({ path: { academic_administration_preview_id: i.id } }),
		success
	),
	user: route(
		'getUserProfile',
		(i) => ({ path: { user_id: i.id } }),
		(v) => wire.projectData('user', wire.user(v))
	),
	userSessions: route(
		'listUserSessions',
		(i) => ({
			path: { user_id: i.userId },
			query: { ...page(i), include_revoked: i.includeRevoked }
		}),
		(v) => wire.projectPage('userSessions', v, wire.userSession)
	),
	affiliations: route(
		'listAffiliations',
		(i) => ({ path: { user_id: i.userId }, query: page(i) }),
		(v) => wire.projectPage('affiliations', v, wire.affiliation)
	),
	userMemberships: route(
		'listUserMemberships',
		(i) => ({ path: { user_id: i.userId }, query: page(i) }),
		(v) => wire.projectPage('userMemberships', v, wire.userMembership)
	),
	updateUser: route(
		'updateUserProfile',
		(i) => ({
			path: { user_id: i.id },
			body: body({
				username: i.username,
				display_name: i.displayName,
				first_name: i.firstName,
				last_name: i.lastName,
				locale: i.locale,
				timezone: i.timezone
			})
		}),
		success
	),
	disableUser: route(
		'disableUser',
		(i) => ({ path: { user_id: i.id }, body: { reason: i.reason ?? '' } }),
		success
	),
	enableUser: route('enableUser', (i) => ({ path: { user_id: i.id } }), success),
	revokeUserSessions: route(
		'revokeUserSessions',
		(i) => ({ path: { user_id: i.userId } }),
		success
	),
	revokeUserSession: route(
		'revokeUserSession',
		(i) => ({ path: { user_id: i.userId, session_id: i.sessionId } }),
		success
	),
	resetUserMfa: route(
		'resetUserMFA',
		(i) => ({
			path: { user_id: i.userId },
			body: {
				identity_verified: i.identityVerified,
				reason: i.reason,
				verification_reference: i.verificationReference
			}
		}),
		success
	),
	changeUserEmail: route(
		'changeUserEmail',
		(i) => ({ path: { user_id: i.userId }, body: { email: i.email } }),
		success
	),
	verifyUserEmail: route(
		'verifyUserEmailPrivileged',
		(i) => ({ path: { user_id: i.userId } }),
		success
	),
	createAffiliation: route(
		'createAffiliation',
		(i) => ({ path: { user_id: i.userId }, body: body({ kind: i.affiliation, ...period(i) }) }),
		(v) => created(v.id)
	),
	endAffiliation: route('endAffiliation', (i) => ({ path: { affiliation_id: i.id } }), success),
	// Invitations and onboarding imports
	invitations: route(
		'listInvitations',
		(i) => ({
			query: {
				...page(i),
				purpose: i.purpose,
				state: i.state,
				email: i.email,
				target_id: i.targetId,
				sort: i.sort,
				dir: i.dir
			}
		}),
		(v) => wire.projectPage('invitations', v, wire.invitation)
	),
	invitation: route(
		'getInvitation',
		(i) => ({ path: { invitation_id: i.id } }),
		(v) => wire.projectData('invitation', wire.invitation(v))
	),
	inviteToInstitution: route(
		'issueInstitutionRoleInvitation',
		(i) => ({
			path: { institution_id: i.institutionId },
			body: body({ email: i.email, role_id: i.roleId, ...period(i), ...expiry(i) })
		}),
		(v) => created(v.id)
	),
	inviteToUnit: route(
		'issueAcademicUnitRoleInvitation',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			body: body({ email: i.email, role_id: i.roleId, ...period(i), ...expiry(i) })
		}),
		(v) => created(v.id)
	),
	inviteTeacher: route(
		'issueTeacherAcademicUnitInvitation',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			body: body({ email: i.email, role_id: i.roleId, ...period(i), ...expiry(i) })
		}),
		(v) => created(v.id)
	),
	inviteStudent: route(
		'issueStudentClassInvitation',
		(i) => ({
			path: { class_id: i.classId },
			body: body({ email: i.email, ...period(i), ...expiry(i) })
		}),
		(v) => created(v.id)
	),
	runInvitationBatch: route(
		'runInvitationBatch',
		(i, k) => ({
			header: key(k),
			body: {
				operation: i.operation,
				scope_type: i.scopeType,
				scope_id: i.scopeId,
				items: i.items.map((item) =>
					body({
						key: item.key,
						email: item.email,
						role_id: item.roleId,
						invitation_id: item.invitationId,
						expected_revision: item.expectedRevision,
						...period(item),
						...expiry(item)
					})
				)
			}
		}),
		(v) => wire.invitationBatch(v)
	),
	replaceInvitation: route(
		'replaceInvitation',
		(i) => ({
			path: { invitation_id: i.id },
			body: body({
				expected_revision: i.expectedRevision,
				purpose: i.purpose,
				email: i.email,
				role_id: i.roleId,
				institution_id: i.institutionId,
				academic_unit_id: i.academicUnitId,
				class_id: i.classId,
				...period(i),
				...expiry(i)
			})
		}),
		(v) => created(v.id)
	),
	resendInvitation: route(
		'resendInvitation',
		(i) => ({
			path: { invitation_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	revokeInvitation: route(
		'revokeInvitation',
		(i) => ({
			path: { invitation_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	onboardingImports: route(
		'listOnboardingImports',
		(i) => ({ query: { ...page(i), state: i.state && [...i.state], order: i.order } }),
		(v) => wire.projectPage('onboardingImports', v, wire.importSummary)
	),
	studentProgressions: route(
		'listStudentProgressions',
		(i) => ({
			query: {
				...page(i),
				state: i.state && [...i.state],
				source_class_id: i.sourceClassId,
				destination_class_id: i.destinationClassId
			}
		}),
		(v) => wire.projectPage('studentProgressions', v, wire.importSummary)
	),
	studentProgression: route(
		'getStudentProgression',
		(i) => ({ path: { student_progression_id: i.id } }),
		(v) => wire.projectData('studentProgression', wire.onboardingImport(v))
	),
	checkProgression: route(
		'dryRunStudentProgression',
		(i) => ({
			body: {
				source_period_id: i.sourcePeriodId,
				source_class_id: i.sourceClassId,
				destination_period_id: i.destinationPeriodId,
				destination_class_id: i.destinationClassId,
				effective_at: iso(i.effectiveAt)!
			}
		}),
		(v) => created(v.id)
	),
	cancelProgression: route(
		'cancelStudentProgression',
		(i) => ({ path: { student_progression_id: i.id } }),
		success
	),
	commitProgression: route(
		'commitStudentProgression',
		(i, k) => ({
			path: { student_progression_id: i.id },
			header: key(k),
			body: { expected_revision: i.expectedRevision, preview_digest: i.previewDigest }
		}),
		success
	),
	onboardingImport: route(
		'getOnboardingImport',
		(i) => ({ path: { onboarding_import_id: i.id } }),
		(v) => wire.projectData('onboardingImport', wire.onboardingImport(v))
	),
	uploadImport: route(
		'uploadOnboardingImport',
		(i) => ({
			query: {
				mode: i.mode,
				scope_type: i.scopeType,
				scope_id: i.scopeId,
				role_id: i.roleId,
				file_name: i.fileName
			},
			body: i.csv,
			mediaType: 'text/csv'
		}),
		(v) => created(v.id)
	),
	cancelImport: route(
		'cancelOnboardingImport',
		(i) => ({ path: { onboarding_import_id: i.id } }),
		success
	),
	commitImport: route(
		'commitOnboardingImport',
		(i, k) => ({
			path: { onboarding_import_id: i.id },
			header: key(k),
			body: {
				expected_revision: i.expectedRevision,
				policy: i.policy,
				preview_digest: i.previewDigest
			}
		}),
		success
	),
	// Academic structure
	institution: route(
		'getInstitution',
		() => ({}),
		(v) => wire.projectData('institution', wire.institution(v))
	),
	updateInstitution: route(
		'updateInstitution',
		(i) => ({
			body: body({
				...naming(i),
				exam_capacity:
					i.examCapacity === undefined
						? undefined
						: {
							resource_maximum_bytes: i.examCapacity.resourceMaximumBytes,
							resource_maximum_count: i.examCapacity.resourceMaximumCount,
							workspace_maximum_entries: i.examCapacity.workspaceMaximumEntries,
							workspace_maximum_file_bytes:
								i.examCapacity.workspaceMaximumFileBytes,
							workspace_maximum_total_bytes:
								i.examCapacity.workspaceMaximumTotalBytes
						}
			})
		}),
		success
	),
	academicUnits: route(
		'listAcademicUnits',
		(i) => ({ query: { ...page(i), q: i.q } }),
		(v) => wire.projectPage('academicUnits', v, wire.academicUnit)
	),
	unitChildren: route(
		'listAcademicUnitChildren',
		(i) => ({ path: { academic_unit_id: i.unitId }, query: page(i) }),
		(v) => wire.projectPage('unitChildren', v, wire.academicUnit)
	),
	createRootUnit: route(
		'createRootAcademicUnit',
		(i) => ({ body: body({ ...naming(i), name: i.name, display_name: i.displayName }) }),
		(v) => created(v.id)
	),
	createChildUnit: route(
		'createAcademicUnitChild',
		(i) => ({
			path: { academic_unit_id: i.parentId },
			body: body({ ...naming(i), name: i.name, display_name: i.displayName })
		}),
		(v) => created(v.id)
	),
	updateUnit: route(
		'updateAcademicUnit',
		(i) => ({
			path: { academic_unit_id: i.id },
			body: body({
				expected_revision: i.expectedRevision,
				...naming(i),
				parent_id: i.parentId
			})
		}),
		success
	),
	archiveUnit: route(
		'archiveAcademicUnit',
		(i) => ({
			path: { academic_unit_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	unitProgrammes: route(
		'listProgrammes',
		(i) => ({ path: { academic_unit_id: i.unitId }, query: { ...page(i), q: i.q } }),
		(v) => wire.projectPage('unitProgrammes', v, wire.programme)
	),
	createProgramme: route(
		'createProgramme',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			body: body({ ...naming(i), name: i.name, display_name: i.displayName })
		}),
		(v) => created(v.id)
	),
	updateProgramme: route(
		'updateProgramme',
		(i) => ({
			path: { programme_id: i.id },
			body: body({ expected_revision: i.expectedRevision, ...naming(i) })
		}),
		success
	),
	archiveProgramme: route(
		'archiveProgramme',
		(i) => ({
			path: { programme_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	programmeLevels: route(
		'listProgrammeLevels',
		(i) => ({ path: { programme_id: i.programmeId }, query: { ...page(i), q: i.q } }),
		(v) => wire.projectPage('programmeLevels', v, wire.programmeLevel)
	),
	createLevel: route(
		'createProgrammeLevel',
		(i) => ({
			path: { programme_id: i.programmeId },
			body: body({ ...naming(i), name: i.name, display_name: i.displayName })
		}),
		(v) => created(v.id)
	),
	updateLevel: route(
		'updateProgrammeLevel',
		(i) => ({
			path: { programme_level_id: i.id },
			body: body({ expected_revision: i.expectedRevision, ...naming(i) })
		}),
		success
	),
	archiveLevel: route(
		'archiveProgrammeLevel',
		(i) => ({
			path: { programme_level_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	unitClasses: route(
		'searchClasses',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			query: { ...page(i), q: i.q, academic_period_id: i.academicPeriodId, dir: i.dir }
		}),
		(v) => wire.projectPage('unitClasses', v, wire.classOf)
	),
	levelClasses: route(
		'listClasses',
		(i) => ({ path: { programme_level_id: i.levelId }, query: { ...page(i), dir: i.dir } }),
		(v) => wire.projectPage('levelClasses', v, wire.classOf)
	),
	programme: route(
		'getProgramme',
		(i) => ({ path: { programme_id: i.id } }),
		(v) => wire.projectData('programme', wire.programme(v))
	),
	level: route(
		'getProgrammeLevel',
		(i) => ({ path: { programme_level_id: i.id } }),
		(v) => wire.projectData('level', wire.programmeLevel(v))
	),
	class: route(
		'getClass',
		(i) => ({ path: { class_id: i.id } }),
		(v) => wire.projectData('class', wire.classOf(v))
	),
	createClass: route(
		'createClass',
		(i) => ({
			path: { programme_level_id: i.levelId },
			body: body({
				...naming(i),
				name: i.name,
				display_name: i.displayName,
				academic_period_id: i.academicPeriodId
			})
		}),
		(v) => created(v.id)
	),
	updateClass: route(
		'updateClass',
		(i) => ({
			path: { class_id: i.id },
			body: body({
				expected_revision: i.expectedRevision,
				...naming(i),
				academic_period_id: i.academicPeriodId,
				programme_level_id: i.levelId
			})
		}),
		success
	),
	archiveClass: route(
		'archiveClass',
		(i) => ({ path: { class_id: i.id }, body: { expected_revision: i.expectedRevision } }),
		success
	),
	unitMembers: route(
		'listAcademicUnitMembers',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			query: { ...page(i), history: i.history, sort: i.sort, dir: i.dir }
		}),
		(v) => wire.projectPage('unitMembers', v, wire.unitMember)
	),
	addUnitMember: route(
		'createAcademicUnitMember',
		(i) => ({
			path: { academic_unit_id: i.unitId },
			body: body({ user_id: i.userId, start_at: iso(i.startAt) })
		}),
		(v) => created(v.id)
	),
	endUnitMember: route(
		'endAcademicUnitMember',
		(i) => ({ path: { academic_unit_member_id: i.id } }),
		success
	),
	classMembers: route(
		'listClassMembers',
		(i) => ({
			path: { class_id: i.classId },
			query: { ...page(i), history: i.history, sort: i.sort, dir: i.dir }
		}),
		(v) => wire.projectPage('classMembers', v, wire.classMember)
	),
	enrollClassMember: route(
		'enrollClassMember',
		(i) => ({
			path: { class_id: i.classId },
			body: body({ user_id: i.userId, ...period(i) })
		}),
		(v) => created(v.membership.id)
	),
	endClassMember: route('endClassMember', (i) => ({ path: { class_member_id: i.id } }), success),
	academicPeriods: route(
		'listAcademicPeriods',
		(i) => ({
			query: {
				...page(i),
				q: i.q,
				owner_type: i.ownerType,
				overlaps_from: iso(i.overlapsFrom),
				overlaps_until: iso(i.overlapsUntil),
				sort: i.sort,
				dir: i.dir
			}
		}),
		(v) => wire.projectPage('academicPeriods', v, wire.academicPeriod)
	),
	createAcademicPeriod: route(
		'createAcademicPeriod',
		(i) => ({
			body: body({
				...naming(i),
				name: i.name,
				display_name: i.displayName,
				owner_type: i.ownerType,
				owner_id: i.ownerId,
				start_at: iso(i.startAt)!,
				end_at: iso(i.endAt)!
			})
		}),
		(v) => created(v.id)
	),
	updateAcademicPeriod: route(
		'updateAcademicPeriod',
		(i) => ({
			path: { academic_period_id: i.id },
			body: body({ expected_revision: i.expectedRevision, ...naming(i), ...period(i) })
		}),
		success
	),
	archiveAcademicPeriod: route(
		'archiveAcademicPeriod',
		(i) => ({
			path: { academic_period_id: i.id },
			body: { expected_revision: i.expectedRevision }
		}),
		success
	),
	// Roles and role bindings
	roles: route(
		'listRoles',
		(i) => ({ query: page(i) }),
		(v) => wire.projectPage('roles', v, wire.role)
	),
	permissions: route(
		'listPermissions',
		() => ({}),
		(v) => wire.projectData('permissions', wire.permissions(v))
	),
	createRole: route(
		'createRole',
		(i) => ({
			body: body({
				...naming(i),
				name: i.name,
				display_name: i.displayName,
				permissions: [...i.permissions]
			})
		}),
		(v) => created(v.id)
	),
	updateRole: route(
		'updateRole',
		(i) => ({
			path: { role_id: i.id },
			body: body({
				display_name: i.displayName,
				description: i.description,
				permissions: i.permissions && [...i.permissions]
			})
		}),
		success
	),
	deleteRole: route('deleteRole', (i) => ({ path: { role_id: i.id } }), success),
	roleBindings: route(
		'listRoleBindings',
		(i) => ({
			query: {
				...page(i),
				role_id: i.roleIds && [...i.roleIds],
				user_id: i.userId,
				scope_type: i.scopeType,
				scope_id: i.scopeId
			}
		}),
		(v) => wire.projectPage('roleBindings', v, wire.roleBinding)
	),
	createRoleBinding: route(
		'createRoleBinding',
		(i) => ({
			body: body({
				role_id: i.roleId,
				user_id: i.userId,
				scope_type: i.scopeType,
				scope_id: i.scopeId,
				...period(i)
			})
		}),
		(v) => created(v.id)
	),
	endRoleBinding: route('endRoleBinding', (i) => ({ path: { role_binding_id: i.id } }), success),
	// Access policy and Desktop compatibility
	accessPolicy: route(
		'getAccessPolicy',
		() => ({}),
		(v) => wire.projectData('accessPolicy', wire.accessPolicy(v))
	),
	preflightAccessPolicy: route(
		'preflightAccessPolicy',
		(i) => ({ body: accessSettings(i) }),
		(v) => wire.projectData('accessPolicyPreflight', wire.accessPolicyPreflight(v))
	),
	replaceAccessPolicy: route(
		'replaceAccessPolicy',
		(i, k) => ({ header: key(k), body: accessSettings(i) }),
		// The reply is the applied policy, with how many sessions applying it ended.
		(v) => wire.projectData('accessPolicy', wire.accessPolicy(v))
	),
	desktopCompatibility: route(
		'getDesktopCompatibilityPolicy',
		() => ({}),
		(v) => wire.projectData('desktopCompatibility', wire.desktopCompatibility(v))
	),
	desktopReleases: route(
		'listDesktopReleases',
		(i) => ({ query: { ...page(i), q: i.q } }),
		(v) => wire.projectPage('desktopReleases', v, wire.desktopRelease)
	),
	replaceDesktopCompatibility: route(
		'replaceDesktopCompatibilityPolicy',
		(i, k) => ({
			header: key(k),
			body: body({
				expected_revision: i.expectedRevision,
				availability: i.availability,
				minimum_desktop_release: i.minimumRelease,
				administrator_message: i.message,
				retry_at: iso(i.retryAt),
				revoked_desktop_builds: i.revokedBuilds.map((b) => ({
					build_id: b.buildId,
					reason: b.reason
				}))
			})
		}),
		success
	),
	// Audits
	auditExport: route(
		'getAuditExport',
		(i) => ({ path: { audit_export_id: i.id } }),
		(v) => wire.projectData('auditExport', wire.auditExport(v))
	),
	createAuditExport: route(
		'createAuditExport',
		(i, idempotencyKey) => ({
			header: key(idempotencyKey),
			body: body({
				format: i.format,
				order: 'desc' as const,
				actor_id: i.actorId,
				subject_user_id: i.subjectUserId,
				kind: i.auditKind,
				action: i.actions && (i.actions as readonly AuditAction[]),
				status: i.status,
				resource_type: i.resourceType as ResourceType | undefined,
				resource_id: i.resourceId,
				created_after: iso(i.createdAfter),
				created_before: iso(i.createdBefore)
			})
		}),
		(v) => created(v.id)
	),
	audits: route(
		'listAuditEvents',
		(i) => ({
			query: {
				...page(i),
				actor_id: i.actorId,
				subject_user_id: i.subjectUserId,
				kind: i.auditKind,
				// The contract's request validation refuses a name outside its catalogue.
				action: i.actions && (i.actions as readonly AuditAction[]),
				status: i.status,
				resource_type: i.resourceType as ResourceType | undefined,
				resource_id: i.resourceId,
				created_after: iso(i.createdAfter),
				created_before: iso(i.createdBefore),
				order: i.order
			}
		}),
		(v) => wire.projectPage('audits', v, wire.audit)
	),
	// Retention
	retentionPolicy: route(
		'getRetentionPolicy',
		() => ({}),
		(v) => wire.projectData('retentionPolicy', wire.retentionPolicy(v))
	),
	replaceRetentionPolicy: route(
		'replaceRetentionPolicy',
		(i, k) => ({
			header: key(k),
			body: body({
				expected_revision: i.expectedRevision,
				audit_retention_days: i.auditDays,
				browser_activity_retention_days: i.browserActivityDays,
				deletion_grace_days: i.deletionGraceDays,
				export_retention_days: i.exportDays,
				integrity_retention_days: i.integrityDays,
				security_operational_retention_days: i.securityOperationalDays,
				submission_retention_days: i.submissionDays,
				candidate_notices: i.candidateNotices
			})
		}),
		success
	),
	retentionControl: route(
		'getRetentionControl',
		() => ({}),
		(v) => wire.projectData('retentionControl', wire.retentionControl(v))
	),
	changeRetentionControl: route(
		'changeRetentionControl',
		(i, k) => ({
			header: key(k),
			body: body({
				expected_revision: i.expectedRevision,
				expected_policy_revision: i.expectedPolicyRevision,
				state: i.state,
				preview_id: i.previewId
			})
		}),
		success
	),
	createRetentionPreview: route(
		'createRetentionPreview',
		(i, k) => ({ header: key(k), body: { expected_revision: i.expectedRevision } }),
		(v) => created(v.id)
	),
	retentionPreview: route(
		'getRetentionPreview',
		(i) => ({ path: { retention_preview_id: i.id } }),
		(v) => wire.projectData('retentionPreview', wire.retentionPreview(v))
	),
	retentionRecords: route(
		'listRetentionRecords',
		(i) => ({ query: page(i) }),
		// Without `group_by` the server lists Submission rows; validating the projection
		// refuses any other shape.
		(v) => wire.retentionRecords(v as Parameters<typeof wire.retentionRecords>[0])
	),
	retentionExams: route(
		'listRetentionRecords',
		(i) => ({ query: { ...page(i), group_by: 'exam' as const } }),
		(v) => wire.retentionExams(v as Parameters<typeof wire.retentionExams>[0])
	),
	// Exams' assistant and code environments, and the server's plugins
	assistantProfiles: route(
		'listAssistantProfiles',
		(i) => ({ query: { ...page(i), include_retired: i.includeRetired } }),
		(v) => wire.projectPage('assistantProfiles', v, wire.assistantProfile)
	),
	assistantUsage: route(
		'getAssistantProfileUsage',
		(i) => ({ path: { assistant_profile_id: i.id } }),
		(v) => wire.projectData('assistantUsage', wire.assistantUsage(v))
	),
	createAssistantProfile: route(
		'createAssistantProfile',
		(i, k) => ({
			header: key(k),
			body: {
				name: i.name,
				display_name: i.displayName,
				provider: i.provider,
				model: i.model,
				max_level: i.maxLevel,
				data_handling: i.dataHandling,
				pseudonymize: i.pseudonymize,
				budgets: {
					turns: i.budgets.turns,
					tool_calls: i.budgets.toolCalls,
					commands: i.budgets.commands,
					command_seconds: i.budgets.commandSeconds,
					command_timeout_seconds: i.budgets.commandTimeoutSeconds,
					input_tokens: i.budgets.inputTokens,
					output_tokens: i.budgets.outputTokens
				}
			}
		}),
		(v) => created(v.id)
	),
	retireAssistantProfile: route(
		'retireAssistantProfile',
		(i, k) => ({ header: key(k), path: { assistant_profile_id: i.id } }),
		success
	),
	environmentProfiles: route(
		'listEnvironmentProfiles',
		(i) => ({ query: { ...page(i), include_retired: i.includeRetired } }),
		(v) => wire.projectPage('environmentProfiles', v, wire.environmentProfile)
	),
	createEnvironmentProfile: route(
		'createEnvironmentProfile',
		(i, k) => ({
			header: key(k),
			body: {
				name: i.name,
				image: i.image,
				cpu_millis: i.cpuMillis,
				memory_bytes: i.memoryBytes,
				disk_bytes: i.diskBytes,
				idle_window_seconds: i.idleWindowSeconds,
				max_terminals: i.maxTerminals,
				network: i.network
			}
		}),
		(v) => created(v.id)
	),
	retireEnvironmentProfile: route(
		'retireEnvironmentProfile',
		(i, k) => ({ header: key(k), path: { environment_profile_id: i.id } }),
		success
	),
	plugins: route(
		'listPlugins',
		(i) => ({ query: page(i) }),
		(v) => wire.projectPage('plugins', v, wire.plugin)
	),
	replacePluginSettings: route(
		'replacePluginSettings',
		(i, k) => ({
			header: key(k),
			path: { plugin_id: i.id },
			body: {
				enabled: i.enabled,
				expected_revision: i.expectedRevision,
				settings: i.settings
			}
		}),
		success
	),
	// Server settings
	settingsSchema: route(
		'getInstallationSettingsSchema',
		() => ({}),
		(v) => wire.projectData('settingsSchema', wire.settingsSchema(v))
	),
	settings: route(
		'getInstallationSettings',
		() => ({}),
		(v) => wire.projectData('settings', wire.settings(v))
	),
	settingsHistory: route(
		'listInstallationSettingsHistory',
		(i) => ({ path: { category: i.category }, query: page(i) }),
		(v) => wire.settingsHistory(v)
	),
	settingsStatus: route(
		'getInstallationSettingsStatus',
		() => ({}),
		(v) => wire.projectData('settingsStatus', wire.settingsStatus(v))
	),
	systemVersion: route(
		'getSystemVersion',
		() => ({}),
		(v) => wire.projectData('systemVersion', wire.systemVersion(v))
	),
	systemActivity: route(
		'getSystemActivity',
		() => ({}),
		(v) => wire.projectData('systemActivity', wire.systemActivity(v))
	),
	// A few hosts at most; the first page holds them all.
	executionHosts: route(
		'listExecutionHosts',
		() => ({ query: { limit: 200 } }),
		(v) => wire.projectData('executionHosts', wire.executionHosts(v))
	),
	// Short closed lists a picker filters as the person types
	systemLocales: wholeList(
		'listSystemLocales',
		(cursor) => ({ query: { limit: 200, cursor } }),
		(items) => wire.projectData('systemLocales', { items: items.map((item) => item.tag) })
	),
	systemTimezones: wholeList(
		'listSystemTimezones',
		(cursor) => ({ query: { limit: 200, cursor } }),
		(items) => wire.projectData('systemTimezones', { items: items.map((item) => item.name) })
	),
	assistantProviders: wholeList(
		'listAssistantProviders',
		(cursor) => ({ query: { limit: 200, cursor } }),
		(items) => wire.projectData('assistantProviders', { items: items.map(wire.assistantProvider) })
	),
	assistantModels: wholeList(
		'listAssistantProviderModels',
		(cursor, i) => ({ path: { provider_name: i.provider }, query: { limit: 200, cursor } }),
		(items) =>
			wire.projectData('assistantModels', {
				items: items.map((model) => ({ id: model.id, displayName: model.display_name }))
			})
	),
	previewSettings: route(
		'previewInstallationSettings',
		(i) => ({ path: { category: i.category }, body: settingsDraft(i) }),
		(v) => wire.projectData('settingsPreview', wire.settingsPreview(v))
	),
	saveSettings: route(
		'saveInstallationSettings',
		(i) => ({
			path: { category: i.category },
			body: body({ ...settingsDraft(i), apply_when_idle: i.applyWhenIdle })
		}),
		(v) => wire.projectData('settingsSaved', wire.settingsSaved(v))
	),
	testSettings: route(
		'testInstallationSettings',
		(i) => ({
			path: { category: i.category },
			body: body({ ...settingsDraft(i), send_to_me: i.sendToMe })
		}),
		(v) => wire.projectData('settingsTest', wire.settingsTest(v))
	),
	rollbackSettings: route(
		'rollbackInstallationSettings',
		(i) => ({
			path: { category: i.category },
			body: { revision: i.revision, expected_revisions: revisions(i.expectedRevisions) }
		}),
		(v) => wire.projectData('settingsSaved', wire.settingsSaved(v))
	),
	cancelPendingSettings: route(
		'cancelPendingSettings',
		(i) => ({ path: { pending_id: i.id } }),
		success
	),
	forgetSettingsNode: route(
		'forgetSettingsNode',
		(i, k) => ({ header: key(k), path: { hostname: i.hostname } }),
		success
	),
	// Jobs
	jobs: route(
		'listJobs',
		(i) => ({
			query: {
				...page(i),
				status: i.status && [...i.status],
				// A kind the server doesn't know is refused there as an invalid query.
				type: i.type && (i.type as readonly JobType[]),
				order: i.order
			}
		}),
		(v) => wire.projectPage('jobs', v, wire.job)
	),
	job: route(
		'getJob',
		(i) => ({ path: { job_id: i.id } }),
		(v) => wire.projectData('job', wire.job(v))
	),
	jobAttempts: route(
		'listJobAttempts',
		(i) => ({ path: { job_id: i.jobId }, query: page(i) }),
		(v) => wire.projectPage('jobAttempts', v, wire.jobAttempt)
	),
	cancelJob: route('cancelJob', (i) => ({ path: { job_id: i.id } }), success),
	retryJob: route('retryJob', (i) => ({ path: { job_id: i.id } }), success),
	// Mail and MFA keys
	mailDeliveries: route(
		'listMailDeliveries',
		(i) => ({
			query: {
				...page(i),
				state: i.state && [...i.state],
				template_key: i.templateKey && (i.templateKey as readonly MailTemplateKey[]),
				recipient_user_id: i.recipientUserId,
				created_after: iso(i.createdAfter),
				created_before: iso(i.createdBefore),
				sort: i.sort,
				dir: i.dir
			}
		}),
		(v) => wire.projectPage('mailDeliveries', v, wire.mailDelivery)
	),
	mailDelivery: route(
		'getMailDelivery',
		(i) => ({ path: { mail_delivery_id: i.id } }),
		(v) => wire.projectData('mailDelivery', wire.mailDeliveryDetail(v))
	),
	counts: route(
		'getAdministrationCounts',
		() => ({}),
		(v) => wire.projectData('counts', wire.administrationCounts(v))
	),
	mailMetrics: route(
		'getMailMetrics',
		() => ({}),
		(v) => wire.projectData('mailMetrics', wire.mailMetrics(v))
	),
	cancelMailDelivery: route(
		'cancelMailDelivery',
		(i) => ({ path: { mail_delivery_id: i.id } }),
		success
	),
	retryMailDelivery: route(
		'retryMailDelivery',
		(i) => ({ path: { mail_delivery_id: i.id } }),
		success
	),
	sendTestMail: route(
		'sendControlledTestMail',
		() => ({}),
		(v) => created(v.id)
	),
	mailKeys: route(
		'inspectMailKeyState',
		() => ({}),
		(v) => wire.projectData('mailKeys', wire.mailKeys(v))
	),
	startMailRekey: route(
		'startMailRekey',
		(i) => ({ body: { retiring_key_id: i.retiringKeyId } }),
		(v) => created(v.job_id)
	),
	mailRekey: route(
		'getMailRekeyStatus',
		(i) => ({ path: { job_id: i.jobId } }),
		(v) => wire.projectData('mailRekey', wire.rekey(v))
	),
	mfaKeys: route(
		'inspectMFAKeyState',
		() => ({}),
		(v) => wire.projectData('mfaKeys', wire.mfaKeys(v))
	),
	startMfaRekey: route(
		'startMFARekey',
		(i) => ({ body: { retiring_key_id: i.retiringKeyId } }),
		(v) => created(v.job_id)
	),
	mfaRekey: route(
		'getMFARekeyStatus',
		(i) => ({ path: { job_id: i.jobId } }),
		(v) => wire.projectData('mfaRekey', wire.rekey(v))
	)
};

/** The operation a routed intent sends; for tests and diagnostics. */
export function administrationOperationOf(kind: RoutedKind): ApiOperationId {
	return routes[kind].operation;
}

// #endregion

const failureFields = /^[A-Za-z0-9_.[\]-]{1,128}$/u;
/** Reads that name one collection; the server hides a collection it will not show with 404. */
const collections = new Set<AdministrationIntent['kind']>([
	'users',
	'userSessions',
	'affiliations',
	'invitations',
	'academicUnits',
	'unitChildren',
	'unitClasses',
	'unitProgrammes',
	'programmeLevels',
	'levelClasses',
	'classMembers',
	'unitMembers',
	'onboardingImports',
	'studentProgressions',
	'jobAttempts',
	'academicPeriods',
	'roles',
	'roleBindings',
	'audits',
	'retentionRecords',
	'retentionExams',
	'assistantProfiles',
	'environmentProfiles',
	'plugins',
	'jobs',
	'mailDeliveries'
]);
/** Server codes with a reason of their own, ahead of their status. */
const failureCodes: Readonly<Record<string, AdministrationFailure>> = {
	'academic_administration_preview.expired': 'expired',
	'academic_administration_preview.authorization_lost': 'accessChanged',
	'role_binding.scope_member_required': 'notUnitMember',
	'audit.export.limit': 'tooMany',
	'audit.export.policy_unconfigured': 'notConfigured',
	'audit.export.expired': 'expired',
	'retention.invalid': 'tooMany',
	'settings.storage_move_conflict': 'storageInUse',
	'settings.node_online': 'nodeOnline',
	'settings.test.rate_limited': 'busy'
};

/**
 * The cache policy of a read: what it holds before it answers, then one per listed row. An audit
 * export's state is followed while the server prepares it, so it is never answered from cache.
 */
function readTags(intent: AdministrationReadIntent): {
	readonly tags: readonly ServerDataTag[];
	readonly valueTags?: (value: unknown) => readonly ServerDataTag[];
	readonly staleTime?: number;
} {
	const valueTags = administrationValueTags(intent);

	return {
		tags: administrationReadTags(intent),
		...(valueTags ? { valueTags } : {}),
		...(intent.kind === 'auditExport' ? { staleTime: 0 } : {})
	};
}

/** How often a page with no server event is re-read. */
const POLL_MS = 60_000;
/** How often a page its server event keeps current is re-read anyway. */
const SAFETY_POLL_MS = 300_000;

/**
 * The privileged Administration capability. Every intent becomes one allow-listed operation on
 * the bound Session's typed client; replies are whitelist projections, and failures are closed
 * reasons. Changes that touch overlapping data run one after another; the rest run together.
 */
export class AdministrationService implements IAdministrationMainService {
	declare readonly _serviceBrand: undefined;

	/** One queue per Session, so a change never waits on another Session's. */
	private readonly queues = new WeakMap<AdministrationApi, TagChangeQueue>();
	private disposed = false;
	constructor(
		@IDesktopAuthorizationService private readonly session: IDesktopAuthorizationService
	) { }

	async administration(
		binding: SessionBinding,
		raw: AdministrationIntent,
		files?: AdministrationFileHost
	): Promise<AdministrationResponse> {
		const intent = validateAdministrationIntent(raw);
		if (intent.kind === 'saveAuditExport') { return this.saveAuditExport(binding, intent, files); }

		if (intent.kind === 'saveRetentionRecords') { return this.saveRetentionRecords(binding, intent, files); }

		if (intent.kind === 'revealSavedFile') {
			return files?.revealLastSaved()
				? { kind: 'success' }
				: { kind: 'error', reason: 'notFound' };
		}

		if (!isAdministrationRead(intent)) { return this.change(binding, intent); }

		try {
			return await this.api(binding).reads.read(
				['administration', intent],
				(signal) => this.read(binding, intent, signal),
				readTags(intent)
			);
		} catch (error) {
			return this.failure(error, intent);
		}
	}

	observeAdministration(
		binding: SessionBinding,
		raw: AdministrationIntent,
		listener: (response: AdministrationResponse) => void
	): IDisposable {
		const intent = validateAdministrationIntent(raw);
		if (!isAdministrationRead(intent)) { throw new ServerApiError('invalidRequest'); }
		const api = this.api(binding);
		const key = ['administration', intent] as const;
		const refresh = () => api.reads.refresh(key);
		const changes = this.subscribeChanges(binding, intent.kind, (tags) =>
			api.reads.refreshTags(tags)
		);
		// Events are best-effort after commit, so a page they cover is still re-read now and then;
		// a page with no event, or whose subscription the server refuses, is polled.
		const observation = api.reads.observe(
			key,
			(signal) => this.read(binding, intent, signal),
			(state) => {
				if (state.error) { listener(this.failure(state.error, intent)); }
				else if (state.value) { listener(state.value); }
			},
			{ pollIntervalMs: changes ? SAFETY_POLL_MS : POLL_MS, ...readTags(intent) }
		);
		if (!changes) { return observation; }
		let fallback: ReturnType<typeof setInterval> | undefined;
		let disposed = false;
		void changes.accepted.then((accepted) => {
			if (!accepted && !disposed) { fallback = setInterval(refresh, POLL_MS); }
		});

		return combinedDisposable(observation, changes, {
			dispose: () => {
				disposed = true;
				clearInterval(fallback);
			}
		});
	}

	/**
	 * Subscribes to the server event that reports changes to a page, when there is one. Jobs,
	 * imports, Invitations and the Access Policy are subscribed to on the Institution; a viewer
	 * the server doesn't let see them there is refused, and the page falls back to polling. An
	 * event hints the tags it names, so every page holding them refreshes once.
	 */
	private subscribeChanges(
		binding: SessionBinding,
		kind: AdministrationReadIntent['kind'],
		hint: (tags: readonly ServerDataTag[]) => void
	): ServerEventSubscription | undefined {
		const events = this.api(binding).events;
		const institution = <A extends string>(action: A) =>
			({
				action,
				resourceType: 'institution',
				resourceId: this.session.institutionId(binding)
			}) as const;

		switch (kind) {
			case 'accessPolicy':
				return events.on('access_policy_changed', institution('access_policy.view'), () =>
					hint(administrationEventTags.access_policy_changed)
				);
			case 'invitations':
			case 'invitation':
				// Delivered at the Invitation's scope and every scope enclosing it.
				return events.on('invitation.changed', institution('invitation.view'), () =>
					hint(administrationEventTags['invitation.changed'])
				);
			case 'jobs':
			case 'job':
			case 'jobAttempts':
				return events.on('job.changed', institution('job.view'), () =>
					hint(administrationEventTags['job.changed'])
				);
			case 'onboardingImports':

			case 'onboardingImport': {
				const imported = () => hint(administrationEventTags['onboarding_import.changed']);
				const subscribed = events.on(
					'onboarding_import.changed',
					institution('onboarding_batch.view'),
					imported
				);
				// An import only its creator may read is announced to the creator alone.
				const mine = events.on('onboarding_import.changed', undefined, imported);

				return {
					accepted: subscribed.accepted,
					dispose: () => combinedDisposable(subscribed, mine).dispose()
				};
			}

			case 'academicPreviews':
			case 'academicPreview':
				// A preview is announced to its creator alone, at most once a second while it runs.
				return events.on('onboarding_import.changed', undefined, () =>
					hint(['preview'])
				);
			case 'plugins':
				return events.on('plugin_settings_changed', institution('plugin.manage'), () =>
					hint(administrationEventTags.plugin_settings_changed)
				);
			case 'settings':
			case 'settingsHistory':
			case 'settingsStatus':
				return events.on('settings.changed', institution('settings.view'), () =>
					hint(administrationEventTags['settings.changed'])
				);
			default:
				return undefined;
		}
	}

	dispose(): void {
		this.disposed = true;
	}

	/**
	 * Saves a ready export: the person chooses where first, then the file is downloaded, checked
	 * against the hash the server gave and written. Nothing is written if any step fails.
	 */
	private async saveAuditExport(
		binding: SessionBinding,
		intent: AdministrationIntentOf<'saveAuditExport'>,
		files: AdministrationFileHost | undefined
	): Promise<AdministrationResponse> {
		if (files === undefined) { return { kind: 'error', reason: 'unavailable' }; }

		try {
			const api = guardAdministrationApi(this.api(binding));
			const exported = (
				await api.request('getAuditExport', { path: { audit_export_id: intent.id } })
			).value as components['schemas']['AuditExportResponse'];
			if (exported.state === 'expired') { return { kind: 'error', reason: 'expired' }; }

			if (exported.state !== 'ready' || exported.sha256 === undefined) { return { kind: 'error', reason: 'conflict' }; }

			const path = await files.chooseSavePath(
				exportFileName(intent.fileName, exported.format),
				exported.format
			);
			if (path === undefined) { return { kind: 'error', reason: 'cancelled' }; }
			const download = await api.request('downloadAuditExport', {
				path: { audit_export_id: intent.id }
			});
			const bytes = download.value as unknown;

			if (
				!(bytes instanceof Uint8Array) ||
				(exported.size_bytes !== undefined && bytes.byteLength !== exported.size_bytes) ||
				createHash('sha256').update(bytes).digest('hex') !== exported.sha256
			) { return { kind: 'error', reason: 'unavailable' }; }

			await files.writeFile(path, bytes);

			return { kind: 'saved', fileName: basename(path), folder: basename(dirname(path)) };
		} catch (error) {
			return this.failure(error, intent);
		}
	}

	/**
	 * Saves every retention record as CSV: the person chooses where first, then the server's
	 * export is downloaded and written. Nothing is written if any step fails.
	 */
	private async saveRetentionRecords(
		binding: SessionBinding,
		intent: AdministrationIntentOf<'saveRetentionRecords'>,
		files: AdministrationFileHost | undefined
	): Promise<AdministrationResponse> {
		if (files === undefined) { return { kind: 'error', reason: 'unavailable' }; }

		try {
			const path = await files.chooseSavePath(exportFileName(intent.fileName, 'csv'), 'csv');
			if (path === undefined) { return { kind: 'error', reason: 'cancelled' }; }
			const api = guardAdministrationApi(this.api(binding));
			const download = (await api.request('exportRetentionRecords', {})).value as unknown;
			const bytes =
				typeof download === 'string'
					? new TextEncoder().encode(download)
					: download instanceof Uint8Array
						? download
						: undefined;
			if (bytes === undefined) { return { kind: 'error', reason: 'unavailable' }; }
			await files.writeFile(path, bytes);

			return { kind: 'saved', fileName: basename(path), folder: basename(dirname(path)) };
		} catch (error) {
			return this.failure(error, intent);
		}
	}

	private api(binding: SessionBinding): AdministrationApi {
		if (this.disposed) { throw new ServerApiError('sessionEnded'); }

		return this.session.apiForSession(binding);
	}

	/** One read. It throws on failure, so the cache retries only what is transient. */
	private read(
		binding: SessionBinding,
		intent: AdministrationReadIntent,
		signal: AbortSignal
	): Promise<AdministrationResponse> {
		const api = guardAdministrationApi(this.api(binding));

		return (routes[intent.kind] as Route<RoutedKind>).call(
			api,
			intent as AdministrationIntentOf<RoutedKind>,
			'',
			signal
		);
	}

	private async change(
		binding: SessionBinding,
		intent: AdministrationChangeIntent
	): Promise<AdministrationResponse> {
		// Stopping a confirmation is never blocked by the confirmation it stops.
		if (intent.kind === 'cancelReauthentication') {
			try {
				this.api(binding);
				this.session.cancelReauthentication(binding);

				return { kind: 'success' };
			} catch (error) {
				return this.failure(error, intent);
			}
		}

		let session: AdministrationApi;

		try {
			session = this.api(binding);
		} catch (error) {
			return this.failure(error, intent);
		}

		let queue = this.queues.get(session);
		if (!queue) { this.queues.set(session, (queue = new TagChangeQueue())); }
		const tags = administrationChangeTags(intent, binding.principalId);
		const result = await queue.run(tags.locks, () => this.apply(binding, intent, tags));

		return result === 'busy' ? { kind: 'error', reason: 'busy' } : result;
	}

	private async apply(
		binding: SessionBinding,
		intent: Exclude<AdministrationChangeIntent, { kind: 'cancelReauthentication' }>,
		tags: ServerChangeTags
	): Promise<AdministrationResponse> {
		try {
			const api = guardAdministrationApi(this.api(binding));

			if (intent.kind === 'reauthenticate') {
				const outcome = await this.session.reauthenticate(binding);
				if (outcome === 'success') { return { kind: 'success' }; }

				return {
					kind: 'error',
					reason: outcome === 'strongAuthenticationRequired' ? 'strongRequired' : outcome
				};
			}

			const route = routes[intent.kind as RoutedKind] as Route<RoutedKind>;
			const typed = intent as AdministrationIntentOf<RoutedKind>;
			const idempotent = requiresIdempotencyKey(route.operation);
			// One key per change; the single retry after a lost reply reuses it.
			const idempotencyKey = idempotent ? randomBytes(32).toString('base64url') : '';

			try {
				return await route.call(api, typed, idempotencyKey, undefined, tags);
			} catch (error) {
				if (!idempotent || !isLostReply(error)) { throw error; }

				return await route.call(
					guardAdministrationApi(this.api(binding)),
					typed,
					idempotencyKey,
					undefined,
					tags
				);
			}
		} catch (error) {
			return this.failure(error, intent);
		}
	}

	/** The closed failure reply for an error; the Session signer already ended a refused Session. */
	private failure(error: unknown, intent: AdministrationIntent): AdministrationResponse {
		const change = !isAdministrationRead(intent);
		const fail = (reason: AdministrationFailure): AdministrationResponse => ({
			kind: 'error',
			reason
		});
		if (this.disposed) { return fail('sessionEnded'); }
		if (!(error instanceof ServerApiError)) { return fail(change ? 'unconfirmed' : 'unavailable'); }
		if (error.kind === 'sessionEnded') { return fail('sessionEnded'); }
		if (error.kind === 'invalidRequest') { return fail('invalid'); }
		if (error.kind !== 'server') { return fail(change ? 'unconfirmed' : 'unavailable'); }
		const status = error.status ?? 0;
		const code = error.problem?.code;
		if (status === 401) { return fail('sessionEnded'); }

		if (code === 'authentication.reauthentication_required') { return fail('reauthenticationRequired'); }

		if (code === 'authentication.strong_required') { return fail('strongRequired'); }

		if (code !== undefined && Object.hasOwn(failureCodes, code)) { return fail(failureCodes[code]!); }

		if (status === 403) { return fail('noAccess'); }

		if (status === 404) { return fail(!change && collections.has(intent.kind) ? 'noAccess' : 'notFound'); }

		if (status === 409 || status === 412) { return fail('conflict'); }

		if (status === 400 || status === 422) {
			const fields = Object.keys(error.problem?.fields ?? {})
				.filter((field) => failureFields.test(field))
				.slice(0, 32);

			return fields.length
				? { kind: 'error', reason: 'invalid', fields: Object.freeze(fields) }
				: fail('invalid');
		}

		return fail(change && status >= 500 ? 'unconfirmed' : 'unavailable');
	}
}
