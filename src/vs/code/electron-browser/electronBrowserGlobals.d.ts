/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * The Electron preload program includes Node's timer overloads while renderer
 * modules use the environment-neutral VS Code timer alias.
 */
type Timeout = NodeJS.Timeout;
