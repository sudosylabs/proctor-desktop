/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { acquireDesktopInstanceLock } from './identity/desktopInstanceLock.js';
import { app, BrowserWindow } from 'electron';
import { join } from 'node:path';
import { ProctorMain } from './proctorMain.js';
import { developmentApplicationId } from '../shared/product/productMetadata.generated.js';
import {
	REFUSED_SWITCH_EXIT_CODE,
	isDebuggingArgument,
	refusedDebuggingSwitch
} from './environment/debuggingSwitches.js';

// Every Proctor entry checks this first: an installed build accepts no debugging switch.
const refused = refusedDebuggingSwitch({
	built: !process.defaultApp,
	argv: process.argv,
	hasSwitch: (name) => app.commandLine.hasSwitch(name)
});

if (refused !== undefined) {
	process.stderr.write(`Proctor does not accept ${refused}.\n`);
	// Synchronously, so nothing below runs and Electron never becomes ready.
	process.exit(REFUSED_SWITCH_EXIT_CODE);
}

// Closed development entrypoint. Build selectors are main-process arguments, never renderer data.
const { release, buildId, allowHttp } = parseArguments(process.argv.slice(2));

app.setName('Proctor Development');
// Windows groups taskbar buttons and notifications by this id, apart from an installed release.
if (process.platform === 'win32') { app.setAppUserModelId(developmentApplicationId); }
// The coordinator owns closure; a secure replacement briefly has no window.
app.on('window-all-closed', () => { });
app.setPath('userData', join(app.getPath('appData'), 'Proctor Development'));
// One process owns this userData directory and its rotating refresh credentials.
const instanceLock = acquireDesktopInstanceLock(() => {
	const window = BrowserWindow.getAllWindows()[0];

	if (window) {
		if (window.isMinimized()) { window.restore(); }
		window.show();
		window.focus();
	}
});

if (!instanceLock) { app.exit(0); }
else {
	app.once('will-quit', () => instanceLock.dispose());
	void app
		.whenReady()
		.then(() => {
			const root = app.getAppPath();

			return new ProctorMain().startup(
				{
					applicationId: developmentApplicationId,
					target: {
						release,
						buildId,
						platform: process.platform,
						architecture: process.arch,
						realtimeProtocol: 1,
						authorizationProtocol: 1
					},
					production: false,
					allowDevelopmentLoopback: allowHttp,
					locale: app.getLocale(),
					appRoot: root,
					stateDirectory: app.getPath('userData'),
					logsDirectory: app.getPath('logs'),
					rendererByKind: {
						launch: join(root, 'launch.html'),
						authenticated: join(root, 'authenticated.html'),
						candidate: join(root, 'candidate-unavailable.html')
					},
					preloadByKind: {
						launch: join(root, 'launchPreload.cjs'),
						authenticated: join(root, 'authenticatedPreload.cjs'),
						candidate: join(root, 'candidatePreload.cjs')
					}
				},
				() => app.quit()
			);
		})
		.then((application) => {
			let drained = false;
			app.on('before-quit', (event) => {
				if (drained) { return; }

				event.preventDefault();
				void application.shutdown().then(() => {
					drained = true;
					app.quit();
				});
			});
		})
		.catch(() => {
			process.stderr.write('Desktop startup failed.\n');
			app.exit(1);
		});
}

function parseArguments(args: readonly string[]): {
	readonly release: string;
	readonly buildId: string;
	readonly allowHttp: boolean;
} {
	let release = '0.0.0-private';
	let buildId = 'development';
	let allowHttp = false;

	for (let i = 0; i < args.length; i++) {
		if (args[i] === '--release' && args[i + 1]) { release = args[++i]!; }
		else if (args[i] === '--build-id' && args[i + 1]) { buildId = args[++i]!; }
		else if (args[i] === '--allow-http-loopback') { allowHttp = true; }
		// A checkout keeps its debugging switches (see above); Chromium and Node read them, not us.
		else if (isDebuggingArgument(args[i]!)) { continue; }
		else { throw new Error('Unknown Desktop development argument'); }
	}

	return { release, buildId, allowHttp };
}
