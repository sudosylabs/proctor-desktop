/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import type { PagerLabels } from '../../workbench/controls/pagerControl.js';
import type { LocalizationValue } from '../../../shared/localization.js';
import { createDecorator } from '../../../vs/platform/instantiation/common/instantiation.js';
import { IPageFormatService, type PageFormat } from '../pages/pageFormat.js';
import { pageMessages } from '../pages/pageMessages.js';
import { ILocalizationService } from '../../../shared/localization/localization.js';
import { administrationMessages } from './administrationMessages.js';
import { jobStages, jobTypes, mailTemplates, problemCodes } from './codes/codeMessages.js';
import { readableCode } from '../../../shared/administration/administrationPresentation.js';

/** Administration text by key, including the page text the window's frame registers. */
export const administrationText = Object.freeze({ ...pageMessages, ...administrationMessages });
export type AdministrationText = keyof typeof administrationText;

export const IAdministrationFormatService = createDecorator<IAdministrationFormatService>(
	'administrationFormatService'
);

/** Administration text in the window's locale: its messages and failures, plus the page format. */
export interface IAdministrationFormatService extends PageFormat {
	readonly _serviceBrand: undefined;
	text(key: AdministrationText, values?: Readonly<Record<string, LocalizationValue>>): string;
	/**
	 * `key` for a count, or its one-form `<key>One` where the locale's plural rules call the
	 * count "one". The count is passed as `{count}` to whichever form shows it.
	 */
	counted(
		key: AdministrationText,
		count: number,
		values?: Readonly<Record<string, LocalizationValue>>
	): string;
	/** Uses the institution-named message when the institution is known, else its generic form. */
	institutionText(named: AdministrationText, generic: AdministrationText): string;
	/** The sentence for an Administration failure reason. */
	failure(reason: string): string;
	/** Words for one of the server's codes; an unknown code reads as its own words. */
	code(catalogue: AdministrationCatalogue, code: string): string;
}

/** The server catalogues the desktop words itself. */
export type AdministrationCatalogue = 'problem' | 'jobType' | 'jobStage' | 'mailKind';
const catalogues = {
	problem: problemCodes,
	jobType: jobTypes,
	jobStage: jobStages,
	mailKind: mailTemplates
} as const;

const failureMessages: Readonly<Record<string, AdministrationText>> = Object.freeze({
	unavailable: 'failureUnavailable',
	sessionEnded: 'failureSessionEnded',
	noAccess: 'failureNoAccess',
	denied: 'failureNoAccess',
	notFound: 'failureNotFound',
	accessChanged: 'failureAccessChanged',
	reauthenticationRequired: 'failureReauthentication',
	strongRequired: 'failureStrong',
	strongAuthenticationRequired: 'failureStrong',
	unconfirmed: 'failureUnconfirmed',
	conflict: 'failureConflict',
	invalid: 'failureInvalid',
	cancelled: 'failureCancelled',
	expired: 'failureExpired',
	busy: 'busy',
	notUnitMember: 'failureNotUnitMember',
	tooMany: 'failureTooMany',
	notConfigured: 'failureNotConfigured',
	storageInUse: 'failureStorageInUse',
	nodeOnline: 'serverStatusOnlineAgainText'
});

export class AdministrationFormatService implements IAdministrationFormatService {
	declare readonly _serviceBrand: undefined;

	constructor(
		@ILocalizationService private readonly localization: ILocalizationService,
		@IPageFormatService private readonly page: IPageFormatService
	) { }

	get institution(): string | undefined {
		return this.page.institution;
	}

	now(): number {
		return this.page.now();
	}

	text(key: AdministrationText, values?: Readonly<Record<string, LocalizationValue>>): string {
		return this.localization.format(administrationText[key], values);
	}

	counted(
		key: AdministrationText,
		count: number,
		values: Readonly<Record<string, LocalizationValue>> = {}
	): string {
		const one = `${key}One`;
		const chosen =
			this.page.plural(count) === 'one' && Object.hasOwn(administrationText, one)
				? (one as AdministrationText)
				: key;
		const descriptor = administrationText[chosen];

		return this.localization.format(
			descriptor,
			descriptor.placeholders.includes('count')
				? { ...values, count: this.count(count) }
				: values
		);
	}

	institutionText(named: AdministrationText, generic: AdministrationText): string {
		const institution = this.institution;

		return institution === undefined ? this.text(generic) : this.text(named, { institution });
	}

	failure(reason: string): string {
		return this.text(
			Object.hasOwn(failureMessages, reason) ? failureMessages[reason] : 'failureUnavailable'
		);
	}

	code(catalogue: AdministrationCatalogue, code: string): string {
		const table: Readonly<Record<string, string>> = catalogues[catalogue];
		const key = Object.hasOwn(table, code) ? table[code] : undefined;

		return key === undefined ? readableCode(code) : this.text(key as AdministrationText);
	}

	join(first: string, second: string): string {
		return this.page.join(first, second);
	}

	list(items: readonly string[]): string {
		return this.page.list(items);
	}

	listPlain(items: readonly string[]): string {
		return this.page.listPlain(items);
	}

	listOr(items: readonly string[]): string {
		return this.page.listOr(items);
	}

	count(value: number): string {
		return this.page.count(value);
	}

	plural(count: number): Intl.LDMLPluralRule {
		return this.page.plural(count);
	}

	date(time: number): string {
		return this.page.date(time);
	}

	shortDate(time: number): string {
		return this.page.shortDate(time);
	}

	longDate(time: number): string {
		return this.page.longDate(time);
	}

	dateRange(start: number, end: number): string {
		return this.page.dateRange(start, end);
	}

	shortDateRange(start: number, end: number): string {
		return this.page.shortDateRange(start, end);
	}

	time(time: number): string {
		return this.page.time(time);
	}

	longDay(time: number): string {
		return this.page.longDay(time);
	}

	dateTime(time: number): string {
		return this.page.dateTime(time);
	}

	relative(time: number): string {
		return this.page.relative(time);
	}

	relativeStandalone(time: number): string {
		return this.page.relativeStandalone(time);
	}

	momentStandalone(time: number): string {
		return this.page.momentStandalone(time);
	}

	languageName(locale: string): string {
		return this.page.languageName(locale);
	}

	pagerLabels(list: string): PagerLabels {
		return this.page.pagerLabels(list);
	}
}
