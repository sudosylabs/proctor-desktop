/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import assert from 'node:assert';
import { test } from '../../vs/base/common/upstream/testAdapter.ts';
import {
	decideBrowserNavigation,
	redactedBrowserLocation,
	validateBrowserPolicy,
	type BrowserPolicyInput
} from '../../../src/shared/integratedBrowser/browserPolicy.ts';
import { validateIntegratedBrowserProjection } from '../../../src/shared/integratedBrowser/browserProtocol.ts';

const input: BrowserPolicyInput = {
	attemptId: 'attempt:one',
	participationGeneration: 7,
	revision: 'browser:1',
	ordinal: 1,
	digest: 'sha256:abcdefgh',
	rules: [
		{
			id: 'docs',
			origin: 'https://docs.example.test',
			pathPrefix: '/reference',
			includeSubdomains: true,
			allowRedirects: true,
			blockedConsequence: 'activity'
		},
		{
			id: 'institution-http',
			origin: 'http://legacy.institution.test:8080',
			allowRedirects: false,
			blockedConsequence: 'integrityEvidence',
			institutionHttpException: true
		}
	]
};
const validation = Object.freeze({ institutionOrigin: 'https://legacy.institution.test:8080' });

test('browser policy canonicalization matches exact origins, path boundaries and explicit subdomains', () => {
	const policy = validateBrowserPolicy(input, validation);
	const exact = decideBrowserNavigation(
		policy,
		'https://docs.example.test/reference/api?q=secret#fragment'
	);
	assert.strictEqual(exact.allowed, true);

	if (exact.allowed) {
		assert.deepStrictEqual(exact.location, {
			scheme: 'https',
			host: 'docs.example.test',
			port: '',
			path: '/reference/api'
		});
		assert.strictEqual(exact.navigationUrl.includes('q=secret'), true);
		assert.strictEqual(exact.navigationUrl.includes('#'), false);
	}

	assert.strictEqual(
		decideBrowserNavigation(policy, 'https://a.docs.example.test/reference').allowed,
		true
	);
	assert.strictEqual(
		decideBrowserNavigation(policy, 'https://evildocs.example.test/reference').allowed,
		false
	);
	assert.strictEqual(
		decideBrowserNavigation(policy, 'https://docs.example.test/references').allowed,
		false
	);
	assert.strictEqual(
		decideBrowserNavigation(policy, 'http://legacy.institution.test:8080/').allowed,
		true
	);
});

test('browser policy rejects ambiguous authoring and prohibited navigation forms', () => {
	assert.throws(
		() =>
			validateBrowserPolicy(
				{
					...input,
					rules: [{ ...input.rules[0]!, origin: 'https://user:pass@docs.example.test' }]
				},
				validation
			),
		/credentials/u
	);
	assert.throws(
		() =>
			validateBrowserPolicy(
				{
					...input,
					rules: [{ ...input.rules[0]!, origin: 'https://xn--bcher-kva.example' }]
				},
				validation
			),
		/IDN/u
	);
	assert.throws(
		() =>
			validateBrowserPolicy(
				{ ...input, rules: [{ ...input.rules[0]!, pathPrefix: '/a/../b' }] },
				validation
			),
		/normalized/u
	);
	assert.throws(
		() =>
			validateBrowserPolicy(
				{ ...input, rules: [input.rules[0]!, { ...input.rules[0]!, id: 'again' }] },
				validation
			),
		/ambiguous/u
	);
	assert.throws(
		() => validateBrowserPolicy({ ...input, unexpected: true }, validation),
		/exact supported schema/u
	);
	assert.throws(
		() =>
			validateBrowserPolicy(
				{ ...input, rules: [{ ...input.rules[0]!, includeSubdomains: 'yes' }] },
				validation
			),
		/optional rule fields/u
	);
	assert.throws(() => validateBrowserPolicy(input), /Institution origin binding/u);
	assert.throws(
		() =>
			validateBrowserPolicy(input, { institutionOrigin: 'https://other.example.test:8080' }),
		/outside the bound Institution/u
	);
	const policy = validateBrowserPolicy(input, validation);
	const javascript = decideBrowserNavigation(policy, 'javascript:alert(document.cookie)');
	assert.strictEqual(javascript.allowed, false);
	assert.deepStrictEqual(javascript.location, {
		scheme: 'javascript',
		host: '',
		port: '',
		path: '/'
	});
	assert.strictEqual(
		decideBrowserNavigation(policy, 'https://name:secret@docs.example.test/reference').allowed,
		false
	);
	assert.strictEqual(decideBrowserNavigation(policy, 'file:/portable/path').allowed, false);
});

test('redirect permission is checked against the source rule and activity locations strip sensitive URL parts', () => {
	const policy = validateBrowserPolicy(input, validation);
	assert.strictEqual(
		decideBrowserNavigation(policy, 'https://docs.example.test/reference', {
			redirectFromRuleId: 'institution-http'
		}).allowed,
		false
	);
	assert.strictEqual(
		decideBrowserNavigation(policy, 'http://legacy.institution.test:8080/', {
			redirectFromRuleId: 'docs'
		}).allowed,
		true
	);
	assert.deepStrictEqual(
		redactedBrowserLocation('https://docs.example.test/reference?q=token#secret'),
		{ scheme: 'https', host: 'docs.example.test', port: '', path: '/reference' }
	);
});

const openProjection = {
	state: 'open',
	policyRevision: 'browser:1',
	location: { scheme: 'https', host: 'docs.example.test', port: '', path: '/reference' },
	matchedRuleId: 'docs',
	canOpen: false,
	canClose: true,
	canGoBack: true,
	canGoForward: false,
	canReload: true
};
const closedProjection = {
	state: 'closed',
	policyRevision: 'browser:1',
	canOpen: false,
	canClose: false,
	canGoBack: false,
	canGoForward: false,
	canReload: false
};
const pausedProjection = {
	state: 'blocked',
	policyRevision: 'browser:1',
	canOpen: false,
	canClose: true,
	canGoBack: false,
	canGoForward: false,
	canReload: false,
	blockedReason: 'paused'
};

test('an open, closed or blocked browser projection reaches the renderer as sent', () => {
	for (const projection of [openProjection, closedProjection, pausedProjection]) { assert.deepStrictEqual(validateIntegratedBrowserProjection(projection), projection, projection.state); }
});

test('an open projection with an unsafe location, extra field or another state’s shape is refused', () => {
	const location = openProjection.location;

	for (const [what, invalid] of [
		['an extra field', { ...openProjection, unexpected: 'leak' }],
		['an oversized path', { ...openProjection, location: { ...location, path: `/${'x'.repeat(2048)}` } }],
		['an empty host label', { ...openProjection, location: { ...location, host: 'bad..example.test' } }],
		['an uppercase host', { ...openProjection, location: { ...location, host: 'Docs.example.test' } }],
		['the default port spelled out', { ...openProjection, location: { ...location, port: '443' } }],
		['a dot segment', { ...openProjection, location: { ...location, path: '/reference/../admin' } }],
		['a backslash', { ...openProjection, location: { ...location, path: '/reference\\admin' } }],
		['a closed state with a location', { ...openProjection, state: 'closed' }],
		['a blocked state with a location', { ...openProjection, state: 'blocked' }],
		['no matched rule', { ...openProjection, matchedRuleId: undefined }],
		['an open page that cannot reload', { ...openProjection, canReload: false }]
	] as const) {
		assert.throws(
			() => validateIntegratedBrowserProjection(invalid),
			/projection|location|host|state/u,
			what
		);
	}
});

test('a projection whose fields are boxed strings is refused', () => {
	assert.throws(
		() => validateIntegratedBrowserProjection({ ...openProjection, state: new String('open') }),
		/projection/u,
		'state'
	);
	assert.throws(
		() => validateIntegratedBrowserProjection({ ...pausedProjection, blockedReason: new String('paused') }),
		/reason/u,
		'blocked reason'
	);
});

test('a blocked browser that offers to open is refused as inconsistent', () => {
	assert.throws(
		() => validateIntegratedBrowserProjection({ ...pausedProjection, canOpen: true }),
		/inconsistent/u
	);
});
