/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { DesktopIdentityCoordinator } from '../../src/main/identity/desktopIdentityCoordinator.js';
import {
	HttpServerReadinessTransport,
	READINESS_TIMEOUT_MS
} from '../../src/main/identity/httpServerReadinessTransport.js';
import { DesktopAuthCallbackPages, IDesktopAuthCallbackPages } from '../../src/main/identity/desktopAuthCallbackPages.js';
import { acquireDesktopInstanceLock } from '../../src/main/identity/desktopInstanceLock.js';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';
import { app, BrowserWindow } from 'electron';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { loadNativeDesktopKeyCustody } from '../../src/main/identity/nativeDesktopKeyCustody.js';
import { OsDesktopCredentialStore } from '../../src/main/identity/osDesktopCredentialStore.js';
import { DesktopAuthorizationService } from '../../src/main/identity/desktopAuthorizationService.js';
import { AdministrationService } from '../../src/main/administration/administrationService.js';
import { UserSettingsServer } from '../../src/main/settings/userSettingsServer.js';
import { ExamActivityService } from '../../src/main/examActivity/examActivityService.js';
import { AccountService } from '../../src/main/account/accountService.js';
import { IServerHttpTransport, ServerHttpTransport } from '../../src/main/serverApi/serverHttpTransport.js';
import {
	installationKeyScope,
	createDPoPProof
} from '../../src/main/identity/desktopSigningKey.js';
import { CancellationToken } from '../../src/vs/base/common/cancellation.js';
import { ProductWindowCoordinator } from '../../src/shared/windows/windowCoordinator.js';
import { ElectronProductWindowFactory } from '../../src/main/windows/electronProductWindowFactory.js';
import { Event } from '../../src/vs/base/common/event.js';
import { SyncDescriptor } from '../../src/vs/platform/instantiation/common/descriptors.js';
import type { IInstantiationService } from '../../src/vs/platform/instantiation/common/instantiation.js';
import { ServiceCollection } from '../../src/vs/platform/instantiation/common/serviceCollection.js';
import { IUserSettingsSessionService } from '../../src/shared/settings/userSettingsSession.js';
import { IAccountMainService } from '../../src/main/account/account.js';
import { IAdministrationMainService } from '../../src/main/administration/administration.js';
import { IExamActivityMainService } from '../../src/main/examActivity/examActivity.js';
import { IDesktopAuthorizationService } from '../../src/main/identity/desktopAuthorization.js';
import { IDesktopCredentialStore } from '../../src/main/identity/desktopCredentialStore.js';
import { IDesktopIdentityService } from '../../src/main/identity/desktopIdentity.js';
import { IDesktopKeyCustody } from '../../src/main/identity/desktopSigningKey.js';
import { IServerReadinessTransport } from '../../src/main/identity/serverReadiness.js';
import { INativeHostMainService } from '../../src/main/nativeHost/nativeHost.js';
import { createMainTestServices } from './mainTestComposition.js';

const random = (): string => randomBytes(32).toString('base64url');
/** Its own identity, so the test never touches a development or installed application's keys. */
const applicationId = 'fr.sudosy.proctor.test';
const probe = process.argv[2] === '--probe-instance';
const stateDirectory = probe
	? process.argv[3]!
	: await mkdtemp(join(tmpdir(), 'proctor-identity-test-'));
// The coordinator owns closure; a secure replacement briefly has no window.
app.on('window-all-closed', () => { });
app.setPath('userData', stateDirectory);
const instanceLock = acquireDesktopInstanceLock(() => { });

if (probe) {
	process.stdout.write(JSON.stringify({ acquired: instanceLock !== undefined }));
	instanceLock?.dispose();
	app.exit(instanceLock ? 1 : 0);
} else {
	assert.ok(instanceLock);
	void app
		.whenReady()
		.then(async () => {
			const child = await promisify(execFile)(
				process.execPath,
				[resolve('.build/desktop-identity-tests'), '--probe-instance', stateDirectory],
				{ timeout: 15000 }
			);
			assert.deepEqual(JSON.parse(child.stdout), { acquired: false });
			const root = resolve('.build/desktop-development');
			const keys = loadNativeDesktopKeyCustody(join(root, 'desktop_key_custody.node'));
			const origin = 'https://identity-test.example';
			const institutionId = randomBytes(13).toString('hex');
			const scope = installationKeyScope(applicationId, origin, institutionId);
			const credentials = new OsDesktopCredentialStore(join(stateDirectory, 'credentials'));
			const principalId = 'a'.repeat(26),
				sessionId = 'b'.repeat(26),
				registrationId = 'c'.repeat(26);
			let started: Record<string, unknown>;
			let refreshToken = random();
			let browserOpens = 0;
			let service: DesktopAuthorizationService | undefined;
			let windows: ProductWindowCoordinator | undefined;
			let launch: DesktopIdentityCoordinator | undefined;
			let windowServices: IInstantiationService | undefined;

			try {
				const key = await keys.loadOrCreate(scope);
				assert.deepEqual((await keys.loadOrCreate(scope)).publicJwk, key.publicJwk);
				// createDPoPProof independently verifies the native signature against the public key.
				await createDPoPProof(key, 'POST', `${origin}/api/v1/auth/refresh`, random());

				const createWindows = (): ProductWindowCoordinator => {
					if (!service) { throw new Error('Authorization service is not initialized'); }
					launch?.dispose();
					const instantiationService = createMainTestServices({
						root,
						services: [
							[IDesktopAuthorizationService, service],
							[IAccountMainService, new SyncDescriptor(AccountService)],
							[IAdministrationMainService, new SyncDescriptor(AdministrationService)],
							[IExamActivityMainService, new SyncDescriptor(ExamActivityService)],
							[IUserSettingsSessionService, new SyncDescriptor(UserSettingsServer)],
							[
								IServerHttpTransport,
								new ServerHttpTransport(async () => {
									throw Error('Readiness network is outside this authentication fixture');
								})
							],
							[
								IServerReadinessTransport,
								new SyncDescriptor(HttpServerReadinessTransport, [READINESS_TIMEOUT_MS])
							]
						]
					});
					launch = instantiationService.createInstance(DesktopIdentityCoordinator, Date.now);
					windowServices = instantiationService;

					return new ProductWindowCoordinator(
						instantiationService
							.createChild(new ServiceCollection([IDesktopIdentityService, launch]))
							.createInstance(ElectronProductWindowFactory, {}),
						{ accept: () => { } }
					);
				};

				const http = new ServerHttpTransport(async (input, init) => {
					const path = new URL(String(input)).pathname;
					const response = (value: unknown, status = 200): Response =>
						new Response(JSON.stringify(value), {
							status,
							headers: { 'Content-Type': 'application/json', 'DPoP-Nonce': random() }
						});

					if (path.endsWith('/authorizations')) {
						started = JSON.parse(String(init?.body));

						return response(
							{
								authorization_url: `${origin}/authorize`,
								expires_at: new Date(Date.now() + 60000).toISOString()
							},
							201
						);
					}

					if (path.endsWith('/token') || path.endsWith('/refresh')) {
						if (path.endsWith('/token')) {
							const body = JSON.parse(String(init?.body));
							assert.equal(
								createHash('sha256').update(body.code_verifier).digest('base64url'),
								started.code_challenge
							);
						}

						refreshToken = random();

						return response({
							session: {
								id: sessionId,
								user_id: principalId,
								desktop_registration_id: registrationId,
								client_type: 'desktop',
								mfa_recovery_required: false,
								mfa_enrollment_required: false,
								authentication_method: 'password',
								authentication_strength: 'single_factor',
								created_at: new Date().toISOString(),
								updated_at: new Date().toISOString(),
								authenticated_at: new Date().toISOString(),
								last_activity_at: new Date().toISOString(),
								idle_expires_at: new Date(Date.now() + 3600000).toISOString(),
								expires_at: new Date(Date.now() + 3600000).toISOString()
							},
							tokens: {
								token_type: 'DPoP',
								access_token: random(),
								refresh_token: refreshToken,
								access_expires_at: new Date(Date.now() + 300000).toISOString(),
								refresh_expires_at: new Date(Date.now() + 3600000).toISOString()
							}
						});
					}

					if (path.endsWith('/context')) {
						return response({
							user: {
								id: principalId,
								username: 'identity-test',
								profile_picture_reference: '',
								profile_picture_kind: 'default',
								display_name: 'Identity Test',
								locale: 'en',
								timezone: 'UTC'
							},
							unresolved_attempt: null,
							session_management_available: true,
							current_desktop_registration_id: registrationId,
							available_product_areas: ['account', 'settings'],
							no_current_affiliation: true,
							no_assigned_access: true,
							management_scopes: [],
							management_scopes_has_more: false
						});
					}

					if (path === '/api/v1/users/me/exam-activity') {
						assert.equal(new URL(String(input)).search, '?limit=20');
						assert.equal(init?.method, 'GET');
						const headers = new Headers(init?.headers);
						assert.ok(headers.get('Authorization')?.startsWith('DPoP '));
						assert.ok(headers.get('DPoP'));

						return response({ server_time: '2026-09-11T08:00:00Z', items: [] });
					}

					if (path === '/api/v1/institution') {
						assert.equal(init?.method, 'GET');
						assert.ok(new Headers(init?.headers).get('DPoP'));

						return response({
							id: 'e'.repeat(26),
							name: 'test',
							display_name: 'Test Institution',
							description: '',
							exam_capacity: {
								resource_maximum_bytes: 1,
								resource_maximum_count: 1,
								workspace_maximum_entries: 1,
								workspace_maximum_file_bytes: 1,
								workspace_maximum_total_bytes: 1
							},
							created_at: '1970-01-01T00:00:00Z',
							updated_at: '1970-01-01T00:00:00Z'
						});
					}

					if (path === '/api/v1/users/me') {
						return response({
							id: principalId,
							username: 'identity-test',
							display_name: 'Identity Test',
							first_name: 'Identity',
							last_name: 'Test',
							created_at: '1970-01-01T00:00:00Z',
							updated_at: '1970-01-01T00:00:00Z',
							profile_picture_url: ''
						});
					}

					if (path === '/api/v1/users/me/settings') {
						return response({
							source: '{}',
							revision: 'b'.repeat(26),
							format_version: 1,
							updated_at: '1970-01-01T00:00:00Z',
							writable: true
						});
					}

					if (path === '/api/v1/authentication-methods') { return response({ password: true, providers: [] }); }

					if (path === '/api/v1/users/me/mfa') {
						return response(
							{
								type: 'about:blank',
								title: 'Not found',
								status: 404,
								code: 'resource.not_found'
							},
							404
						);
					}

					if (path.endsWith('/profile-picture')) {
						return response(
							{
								type: 'about:blank',
								title: 'Not found',
								status: 404,
								code: 'resource.not_found'
							},
							404
						);
					}

					if (path.endsWith('/logout')) { return new Response(null, { status: 204 }); }
					throw new Error('Unexpected test route');
				});

				const createService = (): DesktopAuthorizationService => {
					const authorization = createMainTestServices({
						root,
						services: [
							[IDesktopKeyCustody, keys],
							[IDesktopCredentialStore, credentials],
							[IServerHttpTransport, http],
							[IDesktopAuthCallbackPages, new SyncDescriptor(DesktopAuthCallbackPages)],
							[
								INativeHostMainService,
								{
									_serviceBrand: undefined,
									onDidResume: Event.None,
									isOnline: () => true,
									openExternal: async () => {
										browserOpens++;
										const callback = new URL(String(started.callback_url));
										callback.searchParams.set('state', String(started.state));
										callback.searchParams.set('code', random());
										assert.equal((await fetch(callback)).status, 200);
									}
								}
							]
						]
					}).createInstance(DesktopAuthorizationService);
					authorization.onDidAuthenticate((event) => {
						const identity = event.identity;
						event.join((async () => {
							windows!.completeSignIn({
								kind: 'authenticated',
								windowId: 'identity-test-account',
								principalId,
								sessionId,
								institutionOrigin: origin,
								initialDestination: 'account',
								identity
							});
						})());
					});

					return authorization;
				};

				service = createService();
				windows = createWindows();
				windows.openInitial({
					kind: 'launch',
					windowId: 'identity-test-launch'
				});
				await service.start(
					{
						origin,
						institutionId,
						institutionName: 'Test Institution',
						installationId: 'test-installation',
						developmentOrigin: false
					},
					CancellationToken.None
				);
				assert.equal(windows.current?.kind, 'authenticated');
				const window = BrowserWindow.getAllWindows()[0]!;

				if (window.webContents.isLoading()) {
					await new Promise<void>((resolve) =>
						window.webContents.once('did-finish-load', () => resolve())
					);
				}

				await new Promise<void>((resolve, reject) => {
					const deadline = Date.now() + 10000;

					const check = async (): Promise<void> => {
						const mounted: boolean = await window.webContents.executeJavaScript(
							`document.querySelector('.prctr-expanded-sidebar__account')?.textContent?.includes('Identity Test') === true`
						);

						if (mounted) { resolve(); }
						else if (Date.now() > deadline) { reject(new Error('Authenticated view did not mount')); }
						else {
							setTimeout(() => {
								void check().catch(reject);
							}, 50);
						}
					};

					void check().catch(reject);
				});
				// On the Intel macOS runner the first read can take well over 5 s.
				assert.deepEqual(
					await window.webContents.executeJavaScript(`new Promise((resolve, reject) => {
     const timer = setTimeout(() => reject(new Error('Observation did not publish')), 20000);
     const subscription = globalThis.proctorAuthenticated.examActivity.observe({kind:'activity'}, response => {
      clearTimeout(timer); subscription.dispose(); resolve(response);
     });
    })`),
					{ kind: 'activity', serverTime: '2026-09-11T08:00:00Z', items: [] }
				);
				assert.deepEqual(
					await window.webContents.executeJavaScript(
						"globalThis.proctorAuthenticated.administration.request({kind:'institution'})"
					),
					{
						kind: 'data',
						data: {
							resource: 'institution',
							value: {
								id: 'e'.repeat(26),
								name: 'test',
								displayName: 'Test Institution',
								description: '',
								examCapacity: {
									resourceMaximumBytes: 1,
									resourceMaximumCount: 1,
									workspaceMaximumEntries: 1,
									workspaceMaximumFileBytes: 1,
									workspaceMaximumTotalBytes: 1
								}
							}
						}
					}
				);
				await assert.rejects(
					window.webContents.executeJavaScript(
						"globalThis.proctorAuthenticated.administration.request({kind:'institution', url:'https://attacker.test'})"
					)
				);
				assert.equal(
					await window.webContents.executeJavaScript('typeof process'),
					'undefined'
				);
				assert.deepEqual(
					await window.webContents.executeJavaScript(
						"globalThis.proctorAuthenticated.examActivity.request({kind:'activity'})"
					),
					{ kind: 'activity', serverTime: '2026-09-11T08:00:00Z', items: [] }
				);
				assert.equal(
					(
						await windowServices!.createInstance(ExamActivityService).examActivity(
							{ principalId: 'b'.repeat(26), sessionId },
							{ kind: 'context' }
						)
					).kind,
					'error'
				);
				assert.equal((await credentials.read(scope))?.refreshToken, refreshToken);
				const file = (await readdir(join(stateDirectory, 'credentials')))[0]!;
				assert.equal(
					(await readFile(join(stateDirectory, 'credentials', file))).includes(
						Buffer.from(refreshToken)
					),
					false
				);
				service.dispose();
				windows.shutdown();
				service = createService();
				windows = createWindows();
				windows.openInitial({
					kind: 'launch',
					windowId: 'identity-test-relaunch'
				});
				await service.start(
					{
						origin,
						institutionId,
						institutionName: 'Test Institution',
						installationId: 'test-installation',
						developmentOrigin: false
					},
					CancellationToken.None
				);
				assert.equal(browserOpens, 1);
				await service.refresh();
				await service.signOut();
				assert.deepEqual(
					await windowServices!.createInstance(ExamActivityService).examActivity(
						{ principalId, sessionId },
						{ kind: 'activity' }
					),
					{ kind: 'error', reason: 'sessionEnded' }
				);
				assert.equal(await credentials.read(scope), undefined);
				windows.returnToLaunch('identity-test-signed-out');
				assert.equal(windows.current?.kind, 'launch');
				console.log(
					JSON.stringify({
						exclusiveCustody: true,
						nativeSignature: true,
						persistentKey: true,
						encryptedRefresh: true,
						authenticatedHandoff: true,
						signedOut: true
					})
				);
			} catch (error) {
				console.error(
					'Desktop identity conformance failed.',
					error instanceof Error ? error.stack : String(error)
				);
				process.exitCode = 1;
			} finally {
				service?.dispose();
				windows?.shutdown();
				launch?.dispose();
				await keys.delete(scope);
				// The credentials always go; on Windows Chromium keeps its profile databases
				// in this folder open until the process exits, so the rest may stay in temp.
				await rm(join(stateDirectory, 'credentials'), { recursive: true, force: true });
				await rm(stateDirectory, { recursive: true, force: true }).catch(
					(error: unknown) => {
						if (
							process.platform !== 'win32' ||
							(error as NodeJS.ErrnoException).code !== 'EBUSY'
						) { throw error; }
					}
				);
				instanceLock.dispose();
				app.exit(Number(process.exitCode ?? 0));
			}
		})
		.catch((error: unknown) => {
			console.error(
				'Identity test startup failed.',
				error instanceof Error ? error.stack : String(error)
			);
			app.exit(1);
		});
}
