/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { createElementFactory } from '../workbench/documentElements.js';
import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable, MutableDisposable } from '../../vs/base/common/lifecycle.js';
import { autorun } from '../../vs/base/common/observable.js';
import { isMacintosh } from '../../vs/base/common/platform.js';
import type { LocalizationContext } from '../../shared/localization.js';
import { IServerDataService } from '../../shared/serverData/serverData.js';
import type { ProctorIconId } from '../../shared/theme/proctorIcons.js';
import type { AccountPage } from '../../shared/authenticatedNavigation/authenticatedNavigationModel.js';
import type { MenuControl, MenuEntry } from '../workbench/controls/menuControl.js';
import { proctorIconFactory } from '../workbench/theme/proctorIcon.js';
import { authenticatedMessages as m, type AuthenticatedMessage } from './authenticatedMessages.js';
import { AccountPhoto } from './accountPhoto.js';
import './media/accountMenu.css';

const pages: readonly { readonly page: AccountPage; readonly label: AuthenticatedMessage; readonly icon: ProctorIconId }[] = [
	{ page: 'profile', label: 'profile', icon: 'account.profile' },
	{ page: 'security', label: 'security', icon: 'account.security' },
	{ page: 'sessions', label: 'sessions', icon: 'account.sessions' },
	{ page: 'tokens', label: 'tokens', icon: 'account.tokens' },
	{ page: 'history', label: 'history', icon: 'account.history' }
];

/**
 * The menu the person's name opens: who is signed in, the Account pages, Settings and Sign out.
 * The page shown is checked.
 */
export class AccountMenu extends Disposable {
	private readonly pageEmitter = this._register(new Emitter<AccountPage>());
	readonly onDidSelectPage: Event<AccountPage> = this.pageEmitter.event;
	private readonly signOutEmitter = this._register(new Emitter<void>());
	readonly onDidRequestSignOut: Event<void> = this.signOutEmitter.event;
	private readonly visibilityEmitter = this._register(new Emitter<HTMLElement | undefined>());
	/** The button the menu opened from while it is open; nothing once it closes. */
	readonly onDidChangeVisibility: Event<HTMLElement | undefined> = this.visibilityEmitter.event;

	private readonly header: HTMLElement;
	private readonly email: HTMLElement;
	private readonly photo: AccountPhoto;
	private readonly profile = this._register(new MutableDisposable());
	private readonly closing = this._register(new MutableDisposable());
	private readonly counts = new Map<AccountPage, string>();
	private opener: HTMLElement | undefined;

	constructor(
		document: Document,
		private readonly localization: LocalizationContext,
		accountName: string,
		private readonly menu: MenuControl,
		@IServerDataService private readonly serverData: IServerDataService
	) {
		super();
		const $ = createElementFactory(document);
		this.photo = new AccountPhoto(document, accountName, 36);
		this.email = $('span.prctr-account-menu__email', { hidden: true });
		this.header = $(
			'div.prctr-account-menu',
			{ attrs: { 'aria-hidden': 'true' } },
			this.photo.element,
			$(
				'span.prctr-account-menu__who',
				{},
				$('span.prctr-account-menu__name', { textContent: accountName }),
				this.email
			)
		);
	}

	private text(key: AuthenticatedMessage, values?: Readonly<Record<string, string>>): string {
		return this.localization.format(m[key], values);
	}

	get visible(): boolean {
		return this.opener !== undefined;
	}

	setPhoto(dataUrl: string | undefined): void {
		this.photo.setPhoto(dataUrl);
	}

	/** A count after an Account page, such as unread security notices. */
	setCount(page: AccountPage, text: string | undefined): void {
		if (text === undefined) { this.counts.delete(page); }
		else { this.counts.set(page, text); }
	}

	/**
	 * Opens above `anchor`, or beside `beside` when the sidebar is collapsed. `current` is the
	 * Account page or Settings shown, if any.
	 */
	toggle(anchor: HTMLElement, beside: HTMLElement | undefined, current: AccountPage | undefined): void {
		if (this.opener === anchor && this.menu.visible) {
			this.menu.hide();

			return;
		}

		this.followEmail();
		const entries: MenuEntry[] = pages.map(({ page, label, icon }) => {
			const name = this.text(label);
			const count = this.counts.get(page);

			return {
				label: name,
				icon: proctorIconFactory(icon, 16),
				...(count === undefined ? {} : { hint: count }),
				...(current === page ? this.current(name) : {}),
				run: () => this.pageEmitter.fire(page)
			};
		});
		const settings = this.text('settings');
		entries.push({
			label: settings,
			separatorBefore: true,
			icon: proctorIconFactory('account.settings', 16),
			hint: isMacintosh ? '⌘,' : 'Ctrl+,',
			...(current === 'settings' ? this.current(settings) : {}),
			run: () => this.pageEmitter.fire('settings')
		});
		entries.push({
			label: this.text('signOutMenu'),
			separatorBefore: true,
			icon: proctorIconFactory('action.signOut', 16),
			run: () => this.signOutEmitter.fire()
		});
		this.menu.show(anchor, entries, this.text('accountMenu'), {
			minWidth: 268,
			header: this.header,
			...(beside === undefined ? {} : { beside })
		});
		if (!this.menu.visible) { return; }
		this.opener = anchor;
		this.visibilityEmitter.fire(anchor);
		this.closing.value = this.menu.onDidChangeVisibility((visible) => {
			if (visible) { return; }
			this.closing.clear();
			this.opener = undefined;
			this.visibilityEmitter.fire(undefined);
		});
	}

	/** The page shown is marked with a check after its name, and says so when read aloud. */
	private current(label: string): Pick<MenuEntry, 'trailingIcon' | 'accessibleLabel'> {
		return {
			trailingIcon: proctorIconFactory('action.confirm', 16),
			accessibleLabel: this.text('currentPage', { label })
		};
	}

	/** The email under the name, read when the menu first opens and kept current after. */
	private followEmail(): void {
		if (this.profile.value !== undefined) { return; }
		const profile = this.serverData.observe('account', { kind: 'read', section: 'profile' });
		const follow = autorun((reader) => {
			const answer = profile.data.read(reader);
			const email =
				answer?.kind === 'data' && answer.data.section === 'profile'
					? answer.data.profile.email
					: undefined;
			this.email.textContent = email ?? '';
			this.email.hidden = email === undefined || email === null || email === '';
		});
		this.profile.value = { dispose: () => { follow.dispose(); profile.dispose(); } };
	}
}
