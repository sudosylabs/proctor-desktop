/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { IDisposable } from '../../../../base/common/lifecycle.js';
import {
	validateExamActivityResponse,
	type ExamActivityClient,
	type ExamActivityResponse
} from '../../../../platform/examActivity/common/examActivityProtocol.js';
import {
	EXAM_FIND_MAX,
	EXAM_TITLE_MAX,
	examTabs,
	type ExamChangeIntent,
	type ManagedExam
} from '../../../../platform/examActivity/common/examManagementProtocol.js';
import type { IInstantiationService } from '../../../../platform/instantiation/common/instantiation.js';
import {
	PageFormDialog,
	type PageFormChoice
} from '../../../browser/authenticated/pages/pageFormDialog.js';
import type { IPagePaneContext } from '../../../browser/authenticated/pages/pagePaneContext.js';
import type { IAuthenticatedNavigationService } from '../../../services/authenticatedNavigation/common/authenticatedNavigation.js';
import type { ActivityFormat } from '../activityFormat.js';
import { ExamChanges } from '../examChanges.js';

/** The most exams the copy list shows for one search. */
const COPY_CHOICES = 20;

async function request(
	client: ExamActivityClient,
	intent: Parameters<ExamActivityClient['request']>[0]
): Promise<ExamActivityResponse> {
	try {
		return validateExamActivityResponse(await client.request(intent));
	} catch {
		return { kind: 'error', reason: 'unavailable' };
	}
}

/**
 * The units a new exam can belong to: those the person manages, or every top-level unit when
 * they manage the whole Institution. The server still decides whether they may create one.
 */
async function units(
	client: ExamActivityClient
): Promise<readonly { readonly id: string; readonly name: string }[] | undefined> {
	const context = await request(client, { kind: 'context' });
	if (context.kind !== 'context') return undefined;
	const own = context.context.scopes
		.filter((scope) => scope.kind === 'academic_unit')
		.map((scope) => ({ id: scope.id, name: scope.name }));
	if (!context.context.scopes.some((scope) => scope.kind === 'institution')) return own;
	const all = await request(client, { kind: 'units' });
	if (all.kind !== 'units') return own.length > 0 ? own : undefined;
	return [...new Map([...own, ...all.items].map((unit) => [unit.id, unit])).values()].sort(
		(a, b) => a.name.localeCompare(b.name)
	);
}

/** Exams the person manages whose title holds the text, archived ones included. */
async function copyChoices(
	client: ExamActivityClient,
	format: ActivityFormat,
	text: string
): Promise<readonly PageFormChoice[] | undefined> {
	const find = text.slice(0, EXAM_FIND_MAX);
	const pages = await Promise.all(
		examTabs.map((tab) =>
			request(client, { kind: 'exams', tab, ...(find === '' ? {} : { find }) })
		)
	);
	if (pages.some((page) => page.kind !== 'exams')) return undefined;
	const exams = pages.flatMap((page, index) =>
		page.kind === 'exams'
			? page.items.map((exam) => ({ exam, archived: examTabs[index] === 'archived' }))
			: []
	);
	return exams.slice(0, COPY_CHOICES).map(({ exam, archived }) => ({
		value: exam.id,
		label: exam.title,
		detail: detail(format, exam, archived)
	}));
}

function detail(format: ActivityFormat, exam: ManagedExam, archived: boolean): string {
	return [
		exam.unit,
		archived
			? format.m('copyArchived')
			: exam.sittingCount === 1
				? format.m('copySittingsOne')
				: format.m('copySittings', { count: format.page.count(exam.sittingCount) })
	].join(' · ');
}

/**
 * New exam, as the board draws it: a title, the unit that owns it, and whether it starts blank
 * or as a copy of another exam. Once made, the exam's page opens.
 */
export async function openNewExam(
	client: ExamActivityClient,
	format: ActivityFormat,
	instantiationService: IInstantiationService,
	pane: IPagePaneContext,
	navigation: IAuthenticatedNavigationService
): Promise<IDisposable | undefined> {
	const f = format;
	const choices = await units(client);
	if (choices === undefined) {
		pane.toast(f.m('newExamUnitsFailed'), {});
		return undefined;
	}
	if (choices.length === 0) {
		pane.toast(f.m('newExamNoUnits'), {});
		return undefined;
	}
	const changes = instantiationService.createInstance(ExamChanges, client);
	return instantiationService.createInstance(
		PageFormDialog<ExamChangeIntent, ExamActivityResponse>,
		{
			title: f.m('newExam'),
			description: f.m('newExamDescription'),
			confirmLabel: f.m('newExamConfirm'),
			confirmIcon: 'action.continue',
			size: 'compact',
			fields: [
				{ kind: 'text', id: 'title', label: f.m('newExamTitle'), required: true },
				{
					kind: 'select',
					id: 'unit',
					label: f.m('newExamUnit'),
					hint: f.m('newExamUnitHint'),
					icon: 'object.institution',
					value: choices[0]!.id,
					choices: choices.map((unit) => ({ value: unit.id, label: unit.name }))
				},
				{
					kind: 'segmented',
					id: 'start',
					label: f.m('newExamStart'),
					value: 'blank',
					choices: [
						{ value: 'blank', label: f.m('newExamBlank') },
						{ value: 'copy', label: f.m('newExamCopy') }
					]
				},
				{
					kind: 'choices',
					id: 'copyFrom',
					label: f.m('newExamCopyFrom'),
					findLabel: f.m('findExam'),
					hint: f.m('newExamCopyFromHint'),
					required: true,
					empty: f.m('newExamCopyNone'),
					failed: f.m('newExamCopyFailed'),
					find: (text) => copyChoices(client, f, text),
					visibleWhen: { field: 'start', value: 'copy' }
				},
				{
					kind: 'note',
					id: 'copyNote',
					icon: 'action.copy',
					text: f.m('newExamCopyNote'),
					visibleWhen: { field: 'start', value: 'copy' }
				}
			],
			submit: (values) => {
				const title = values.title as string | undefined;
				if (title === undefined)
					return { field: 'title', error: f.m('newExamTitleNeeded') };
				if (title.length > EXAM_TITLE_MAX)
					return {
						field: 'title',
						error: f.m('newExamTitleLong', { count: f.page.count(EXAM_TITLE_MAX) })
					};
				const copyFrom = values.copyFrom as string | undefined;
				return {
					kind: 'createExam',
					title,
					unitId: values.unit as string,
					...(copyFrom === undefined ? {} : { copyFrom })
				};
			},
			summary: () => [f.m('newExam')],
			onDidComplete: (result) => {
				if (result.kind !== 'created') return;
				pane.toast(f.m('newExamCreated'));
				navigation.selectManagementView('exam', result.id);
			}
		},
		changes
	);
}
