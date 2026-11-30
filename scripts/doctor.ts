/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { inspectEnvironment } from '../build/lib/environment.ts';

if (process.argv.length > 2) { throw new Error('Usage: npm run doctor'); }
const facts = inspectEnvironment();
for (const fact of facts) { console.log(`${fact.ok ? 'OK' : 'MISSING'} ${fact.name}: ${fact.detail}`); }
if (facts.some((fact) => !fact.ok)) { process.exitCode = 1; }
