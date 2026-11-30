/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { PageEmpty, PageSection } from '../../browser/authenticated/pages/pageSection.js';
import type { ExamList } from './examList.js';

/**
 * Shows a list's loading or failed state in its section and returns the items once ready; an
 * empty list shows `empty`. A denied or ended session offers no Try again.
 */
export function showExamListState<T>(
	section: PageSection,
	list: ExamList<T>,
	empty: string | PageEmpty
): readonly T[] | undefined {
	const state = list.state;
	if (state.kind === 'loading') {
		section.setState({ kind: 'loading' }, false);
		return undefined;
	}
	if (state.kind === 'failed') {
		section.setState(
			{ kind: 'failed', reason: state.reason },
			false,
			state.reason === 'restricted' || state.reason === 'sessionEnded'
				? undefined
				: () => list.retry()
		);
		return undefined;
	}
	section.setState({ kind: 'ready' }, state.items.length === 0 ? empty : false);
	return state.items;
}
