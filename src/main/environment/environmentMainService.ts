/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createDecorator } from '../../vs/platform/instantiation/common/instantiation.js';
import type { ProductWindowKind } from '../../shared/windows/windowProtocol.js';
import type { DesktopReleaseTarget } from '../identity/serverReadiness.js';

export const IEnvironmentMainService =
	createDecorator<IEnvironmentMainService>('environmentMainService');

/** What this run of Proctor is and where its files are, fixed before any window opens. */
export interface IEnvironmentMainService {
	readonly _serviceBrand: undefined;

	readonly target: DesktopReleaseTarget;
	/** The running application's identity: the product's, or its `.dev` form from a checkout. */
	readonly applicationId: string;
	readonly production: boolean;
	/** Plain HTTP to a loopback server, for a checkout talking to a local server only. */
	readonly allowDevelopmentLoopback: boolean;
	readonly locale: string;
	/** The folder the application's code and assets load from. */
	readonly appRoot: string;
	/** Where Proctor keeps its state on this computer. */
	readonly stateDirectory: string;
	readonly logsDirectory: string;
	readonly rendererByKind: Readonly<Record<ProductWindowKind, string>>;
	readonly preloadByKind: Readonly<Record<ProductWindowKind, string>>;
}

export type EnvironmentMainValues = Omit<IEnvironmentMainService, '_serviceBrand'>;

export class EnvironmentMainService implements IEnvironmentMainService {
	declare readonly _serviceBrand: undefined;

	readonly target: DesktopReleaseTarget;
	readonly applicationId: string;
	readonly production: boolean;
	readonly allowDevelopmentLoopback: boolean;
	readonly locale: string;
	readonly appRoot: string;
	readonly stateDirectory: string;
	readonly logsDirectory: string;
	readonly rendererByKind: Readonly<Record<ProductWindowKind, string>>;
	readonly preloadByKind: Readonly<Record<ProductWindowKind, string>>;

	constructor(values: EnvironmentMainValues) {
		if (values.production && values.allowDevelopmentLoopback) {
			throw new Error('Development HTTP is unavailable in production');
		}

		this.target = values.target;
		this.applicationId = values.applicationId;
		this.production = values.production;
		this.allowDevelopmentLoopback = values.allowDevelopmentLoopback;
		this.locale = values.locale;
		this.appRoot = values.appRoot;
		this.stateDirectory = values.stateDirectory;
		this.logsDirectory = values.logsDirectory;
		this.rendererByKind = values.rendererByKind;
		this.preloadByKind = values.preloadByKind;
	}
}
