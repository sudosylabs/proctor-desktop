/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type {
	ExamRecordsReadIntent,
	ExamRecordsResponse
} from '../../../src/prctr/platform/examActivity/common/examRecordsProtocol.ts';
import { BOARD_NOW } from './boardData.ts';

/* What the Additions boards draw beside Daniel Mensah's review and Aisha Bello's attempt. */
const ALPHABET = 'ybndrfg8ejkmcpqxot1uwisza345h769';
const boardId = (seed: number): string =>
	`${'r'.repeat(22)}${[...String(seed).padStart(4, '1')].map((digit) => ALPHABET[Number(digit) + 1]).join('')}`;
const HOUR = 3_600_000;
const TODAY = BOARD_NOW - (BOARD_NOW % (24 * HOUR));
const at = (hour: number, minute: number, second = 0): string =>
	new Date(TODAY + hour * HOUR + minute * 60_000 + second * 1000).toISOString();

export function boardRecords(intent: ExamRecordsReadIntent): ExamRecordsResponse {
	switch (intent.kind) {
		case 'reviewUse':
			return {
				kind: 'reviewUse',
				assistant: {
					messages: 14,
					replies: 14,
					commands: 3,
					approved: 3,
					declined: 0,
					editsProposed: 0,
					editsApplied: 0,
					gaps: 1,
					tokens: 48_200
				},
				previews: [
					{
						port: 3000,
						connections: 6,
						bytes: 1_400_000,
						firstUsedAt: at(10, 12),
						lastUsedAt: at(10, 41)
					},
					{
						port: 5432,
						connections: 2,
						bytes: 18_000,
						firstUsedAt: at(10, 20),
						lastUsedAt: at(10, 22)
					}
				],
				lateRecords: [
					{
						id: boardId(1),
						kind: 'late_focus_loss',
						receivedAt: at(11, 2),
						durationMs: 8000,
						missing: 1
					},
					{
						id: boardId(2),
						kind: 'browser_activity_gap',
						receivedAt: at(11, 3),
						durationMs: null,
						missing: 3
					}
				],
				waiver: { current: null }
			};
		case 'transcript':
			return {
				kind: 'transcript',
				records: 46,
				gaps: 1,
				digest: 'sha256:9f2c41d0b07a',
				items: [
					{
						kind: 'turn',
						sequence: 1,
						at: at(9, 14),
						gap: false,
						role: 'candidate',
						text: 'Why does my GROUP BY return the same student twice?',
						outputTokens: null
					},
					{
						kind: 'turn',
						sequence: 2,
						at: at(9, 14),
						gap: false,
						role: 'assistant',
						text: 'Look at which columns you select but don’t group by. Each distinct value makes its own row.',
						outputTokens: 820
					},
					{
						kind: 'call',
						sequence: 3,
						at: at(9, 16),
						gap: false,
						tool: 'run_command',
						phase: 'completed',
						approval: 'accept',
						outcome: 'exited',
						subject: 'psql -f src/queries.sql',
						processTag: 'assistant:1',
						exitCode: 0,
						durationMs: 1200
					},
					{
						kind: 'turn',
						sequence: 7,
						at: at(9, 44),
						gap: true,
						role: 'assistant',
						text: '',
						outputTokens: null
					}
				]
			};
		case 'timeline':
			return {
				kind: 'timeline',
				complete: false,
				items: [
					{
						kind: 'condition',
						at: at(9, 0, 31),
						capability: 'processes',
						reason: 'blocked_app',
						status: 'met'
					},
					{
						kind: 'flag',
						at: at(9, 22, 14),
						summary: 'Left the exam window',
						open: true
					},
					{ kind: 'evidence', at: at(9, 28, 2), policy: 'focus_loss', durationMs: 8000 },
					{
						kind: 'condition',
						at: at(9, 40, 10),
						capability: 'processes',
						reason: 'blocked_app',
						status: 'not_met'
					},
					{
						kind: 'flag',
						at: at(9, 40, 11),
						summary: 'A blocked app was running',
						open: true
					},
					{
						kind: 'condition',
						at: at(9, 44, 2),
						capability: 'processes',
						reason: 'blocked_app',
						status: 'met'
					}
				]
			};
		case 'submissionExport':
			return {
				kind: 'submissionExport',
				id: intent.exportId,
				state: 'ready',
				sizeBytes: 2_400_000,
				expiresAt: new Date(BOARD_NOW + 7 * 24 * HOUR).toISOString()
			};
	}
}
