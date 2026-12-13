/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { DisposableStore } from '../../../src/vs/base/common/lifecycle.ts';
import {
	ButtonControl,
	type ButtonVariant
} from '../../../src/windows/workbench/controls/buttonControl.ts';
import { SegmentedControl } from '../../../src/windows/workbench/controls/segmentedControl.ts';
import { SwitchControl } from '../../../src/windows/workbench/controls/switchControl.ts';
import { StepperControl } from '../../../src/windows/workbench/controls/stepperControl.ts';
import { SelectControl } from '../../../src/windows/workbench/controls/selectControl.ts';
import { BannerControl } from '../../../src/windows/workbench/controls/bannerControl.ts';
import { ToastHost } from '../../../src/windows/workbench/controls/toastHost.ts';
import { proctorIconFactory } from '../../../src/windows/workbench/theme/proctorIcon.ts';
import { SecretFieldControl } from '../../../src/windows/workbench/controls/secretFieldControl.ts';
import type { ControlFixtureResult } from './manifest.ts';

/** Proctor's own controls for LaunchWindow and AuthenticatedWindow, in every kind and state. */
export function proctorControlsFixture(host: HTMLElement): ControlFixtureResult {
	const store = new DisposableStore();
	const document = host.ownerDocument;

	const group = (name: string): HTMLElement => {
		const section = document.createElement('div');
		section.dataset.stateGroup = name;
		section.style.position = 'relative';
		section.style.display = 'flex';
		section.style.flexWrap = 'wrap';
		section.style.gap = '8px';
		host.append(section);

		return section;
	};

	const buttons = group('proctor-buttons');
	const kinds: readonly [ButtonVariant, string][] = [
		['brand', 'New token'],
		['secondary', 'Change photo'],
		['ghost', 'Remove'],
		['danger', 'Revoke token'],
		['dangerGhost', 'End all other sessions']
	];

	for (const [variant, label] of kinds) {
		store.add(
			new ButtonControl(buttons, { variant, label, icon: proctorIconFactory('action.add') })
		);
		store.add(
			new ButtonControl(buttons, {
				variant,
				size: 'small',
				label,
				icon: proctorIconFactory('action.add', 14)
			})
		);
	}

	const busy = store.add(
		new ButtonControl(buttons, {
			variant: 'danger',
			label: 'Ending session…',
			busy: true,
			icon: proctorIconFactory('action.end')
		})
	);
	// An action the account can't take yet keeps its label and adds a decorative lock; its
	// accessible name says why.
	const locked = store.add(
		new ButtonControl(buttons, {
			variant: 'secondary',
			label: 'Reset two-step',
			icon: proctorIconFactory('account.security'),
			trailingIcon: proctorIconFactory('status.locked', 14),
			accessibleLabel: 'Reset two-step, needs two-step verification on your account'
		})
	);
	const choices = group('proctor-choices');
	const segmented = store.add(
		new SegmentedControl(choices, {
			label: 'Window theme',
			value: 'light',
			options: [
				{ value: 'system', label: 'System', icon: proctorIconFactory('theme.system', 14) },
				{ value: 'light', label: 'Light', icon: proctorIconFactory('theme.light', 14) },
				{ value: 'dark', label: 'Dark', icon: proctorIconFactory('theme.dark', 14) }
			]
		})
	);
	const toggle = store.add(new SwitchControl(choices, { label: 'Minimap', on: true }));
	store.add(new SwitchControl(choices, { label: 'High contrast', on: false, disabled: true }));
	const stepper = store.add(
		new StepperControl(choices, {
			label: 'Font size',
			value: 14,
			minimum: 12,
			maximum: 24,
			format: (value) => `${value} px`,
			decreaseLabel: 'Smaller',
			increaseLabel: 'Larger',
			decreaseIcon: proctorIconFactory('action.decrease', 12),
			increaseIcon: proctorIconFactory('action.increase', 12)
		})
	);
	store.add(
		new SelectControl(choices, {
			label: 'Limit to',
			value: 'all',
			choices: [
				{ value: 'all', label: 'Whole institution' },
				{ value: 'cs', label: 'Computer Science' }
			],
			icon: proctorIconFactory('object.institution', 14),
			caret: proctorIconFactory('action.expand', 14)
		})
	);
	const feedback = group('proctor-feedback');
	const banner = store.add(new BannerControl(feedback));
	banner.show({
		tone: 'neutral',
		icon: proctorIconFactory('status.offline', 18),
		text: 'You’re offline. Changes wait until Proctor reconnects.'
	});
	const toasts = store.add(
		new ToastHost(feedback, {
			dismissLabel: 'Dismiss',
			dismissIcon: proctorIconFactory('action.close', 14)
		})
	);
	toasts.show({
		tone: 'failure',
		icon: proctorIconFactory('status.attention', 18),
		title: 'Couldn’t end the session',
		body: 'Northbridge University didn’t answer.',
		action: { label: 'Try again', icon: proctorIconFactory('action.retry', 14), run: () => { } }
	});
	feedback.style.minBlockSize = '120px';
	// Work still going: the bar fills in place, and Stop keeps the toast while it asks.
	const working = group('proctor-progress');
	working.style.minBlockSize = '280px';
	const progress = store.add(
		new ToastHost(working, {
			dismissLabel: 'Dismiss',
			dismissIcon: proctorIconFactory('action.close', 14)
		})
	);
	// Two changes at once: the one that finished stays above the one still running.
	progress.show({
		key: 'algorithms',
		tone: 'attention',
		icon: proctorIconFactory('status.attention', 20),
		title: '249 of 254 people enrolled in Algorithms (CS210)',
		body: '5 weren’t enrolled: their student affiliation ended while this ran.'
	});
	const running = progress.show({
		key: 'databases',
		tone: 'progress',
		icon: proctorIconFactory('status.busy', 20),
		title: 'Enrolling 1,269 people in Databases (CS204)',
		body: '512 of 1,269 · You can keep working.',
		progress: 512 / 1269,
		action: {
			label: 'Stop',
			icon: proctorIconFactory('action.stop', 14),
			keepsToast: true,
			run: () => { }
		}
	});
	const changes: string[] = [];
	store.add(segmented.onDidChange((value) => changes.push(`theme:${value}`)));
	store.add(toggle.onDidChange((on) => changes.push(`minimap:${on}`)));
	store.add(stepper.onDidChange((value) => changes.push(`font:${value}`)));

	const secrets = group('proctor-secrets');
	secrets.style.flexDirection = 'column';
	secrets.style.maxInlineSize = '512px';
	const password = store.add(new SecretFieldControl(secrets, { showLabel: 'Show', hideLabel: 'Hide' }));
	const kept = store.add(
		new SecretFieldControl(secrets, { showLabel: 'Show', hideLabel: 'Hide', placeholder: 'Kept as it is' })
	);
	const key = store.add(new SecretFieldControl(secrets, { pem: true, showLabel: 'Show', hideLabel: 'Hide' }));

	return {
		states: 20,
		disposable: {
			dispose: () => {
				store.dispose();

				for (const section of host.querySelectorAll('[data-state-group^="proctor-"]')) { section.remove(); }
			}
		},
		verify(): number {
			if (!busy.element.disabled || busy.element.getAttribute('aria-busy') !== 'true') { throw new Error('A busy button must be unavailable and say so'); }

			running.update({ body: '600 of 1,269 · You can keep working.', progress: 600 / 1269 });
			if (!running.isShown || !working.textContent?.includes('600 of 1,269')) { throw new Error('Work in progress must update in place'); }
			working.querySelector<HTMLElement>('.prctr-toast[data-tone="progress"]')!.querySelector<HTMLButtonElement>('.prctr-toast__action')!.click();
			if (!running.isShown) { throw new Error('Stop must keep the toast while it asks'); }
			const stacked = [...working.querySelectorAll<HTMLElement>('.prctr-toast')].map((item) => item.dataset.tone);
			if (stacked.join() !== 'attention,progress') { throw new Error(`Toasts for different work must stack, newest lowest: ${stacked.join()}`); }

			segmented.focus();
			segmented.element.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
			);
			toggle.element.click();
			const value = host.querySelector<HTMLElement>('[role="spinbutton"]')!;
			value.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
			value.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));

			if (changes.join() !== 'theme:dark,minimap:false,font:15,font:24') { throw new Error(`Control changes were ${changes.join()}`); }

			if (segmented.element.querySelectorAll('[tabindex="0"]').length !== 1) { throw new Error('Exactly one segment is in the tab order'); }

			if (toggle.element.getAttribute('aria-checked') !== 'false') { throw new Error('The switch reports its state'); }

			if (!host.querySelector('[role="alert"].prctr-toast')) { throw new Error('A failure toast is announced'); }

			if (host.querySelector('.prctr-icon svg path[d]') === null) { throw new Error('Proctor icons render as inline SVG'); }

			const lock = locked.element.querySelector('.prctr-button__trailing');

			if (
				lock?.getAttribute('aria-hidden') !== 'true' ||
				locked.element.getAttribute('aria-label')?.includes('two-step verification') !==
				true
			) { throw new Error('A locked action hides its lock and names why'); }

			const toggles = (field: SecretFieldControl) =>
				field.element.querySelector<HTMLButtonElement>('.prctr-secret-field__toggle')!;

			if (password.input.getAttribute('type') !== 'password') { throw new Error('A secret is typed hidden'); }

			toggles(password).click();

			if (password.input.getAttribute('type') !== 'text' || toggles(password).getAttribute('aria-pressed') !== 'true') { throw new Error('Show sets a secret in sight and says so'); }

			if (!toggles(kept).hidden) { throw new Error('A kept secret has nothing to show until something is typed'); }

			const pem = '-----BEGIN PRIVATE KEY-----\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\n-----END PRIVATE KEY-----';
			const paste = new DataTransfer();
			paste.setData('text/plain', pem);
			key.input.dispatchEvent(
				new InputEvent('beforeinput', { inputType: 'insertFromPaste', dataTransfer: paste, bubbles: true, cancelable: true })
			);

			if (key.value !== pem) { throw new Error('A pasted key is kept whole'); }

			if (key.input.value.split('\n')[1] !== '•'.repeat(32) || !key.input.value.startsWith('-----BEGIN')) { throw new Error('A hidden key keeps BEGIN and END in sight and covers the rest'); }

			return 10;
		}
	};
}
