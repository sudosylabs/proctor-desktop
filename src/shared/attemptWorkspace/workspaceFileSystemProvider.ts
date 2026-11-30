/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Emitter, type Event } from '../../vs/base/common/event.js';
import { Disposable } from '../../vs/base/common/lifecycle.js';
import type {
	AttemptWorkspaceSession,
	ExamResourceCatalog,
	WorkspacePath,
	WorkspaceProjection
} from './attemptWorkspace.js';
import { workspacePath } from './path.js';

export type WorkspaceFileChange = {
	readonly type: 'added' | 'changed' | 'deleted';
	readonly uri: string;
};
export interface WorkspaceFileStat {
	readonly type: 'directory' | 'file';
	readonly size: number;
	readonly contentVersion?: string;
}
export type WorkspaceDirectoryEntry = readonly [name: string, type: 'directory' | 'file'];
export interface WorkspaceWatchOptions {
	readonly recursive: boolean;
	readonly excludes?: readonly string[];
}
export class WorkspaceProviderError extends Error {
	constructor(
		readonly code:
			| 'FileExists'
			| 'FileNotFound'
			| 'FileTooLarge'
			| 'NoPermissions'
			| 'Unavailable'
			| 'Unknown',
		message: string
	) {
		super(message);
		this.name = 'WorkspaceProviderError';
	}
}

export class AttemptWorkspaceFileSystemProvider extends Disposable {
	private readonly changes = this._register(new Emitter<readonly WorkspaceFileChange[]>());
	readonly onDidChangeFile: Event<readonly WorkspaceFileChange[]> = this.changes.event;
	private readonly watchers = new Set<{
		readonly path: string;
		readonly recursive: boolean;
		readonly excludes: readonly string[];
	}>();

	private projection: WorkspaceProjection;
	constructor(
		readonly scope: string,
		readonly session: AttemptWorkspaceSession
	) {
		super();
		validateScope(scope);
		const observation = session.observe();
		this.projection = observation.current;
		this._register(
			observation.onDidChange((next) => {
				const events = diffProjection(scope, this.projection, next);
				this.projection = next;
				const watched = events.filter((event) => this.isWatched(event.uri));
				if (watched.length > 0) { this.changes.fire(Object.freeze(watched)); }
			})
		);
	}

	stat(uri: string): WorkspaceFileStat {
		const path = parseProviderPath(uri, 'prctr-workspace', this.scope);
		if (path === '') { return Object.freeze({ type: 'directory', size: 0 }); }
		const entry = this.projection.entries.find((candidate) => candidate.path === path);

		if (entry !== undefined) {
			return Object.freeze({
				type: entry.kind,
				size: entry.byteSize ?? 0,
				...(entry.contentVersion === undefined
					? {}
					: { contentVersion: entry.contentVersion })
			});
		}

		if (this.projection.entries.some((candidate) => candidate.path.startsWith(`${path}/`))) { return Object.freeze({ type: 'directory', size: 0 }); }

		throw providerError('FileNotFound', 'Workspace entry does not exist');
	}

	readDirectory(uri: string): readonly WorkspaceDirectoryEntry[] {
		const path = parseProviderPath(uri, 'prctr-workspace', this.scope);

		return directoryEntries(
			path,
			this.projection.entries.map((entry) => ({
				path: String(entry.path),
				kind: entry.kind
			}))
		);
	}

	async readFile(uri: string): Promise<Uint8Array> {
		const entry = this.entry(uri);

		if (entry.kind !== 'file') { throw providerError('FileNotFound', 'Workspace URI is not a file'); }

		return (await this.session.read({ reference: entry.reference })).content;
	}

	async writeFile(
		uri: string,
		content: Uint8Array,
		options: {
			readonly create: boolean;
			readonly overwrite: boolean;
			readonly mediaType: string;
		}
	): Promise<void> {
		const path = parseUri(uri, 'prctr-workspace', this.scope);
		const entry = this.projection.entries.find((candidate) => candidate.path === path);
		let result;

		if (entry === undefined) {
			if (!options.create) { throw providerError('FileNotFound', 'Workspace file does not exist'); }

			result = this.session.change({
				kind: 'createFile',
				path,
				content,
				mediaType: options.mediaType
			});
		} else {
			if (entry.kind !== 'file') { throw providerError('FileExists', 'Workspace URI identifies a directory'); }

			if (!options.overwrite) { throw providerError('FileExists', 'Workspace file already exists'); }

			await this.session.read({ reference: entry.reference });
			result = this.session.change({
				kind: 'replaceContent',
				reference: entry.reference,
				content,
				mediaType: options.mediaType
			});
		}

		await this.persist(result);
	}

	async createDirectory(uri: string): Promise<void> {
		const path = parseUri(uri, 'prctr-workspace', this.scope);

		if (this.projection.entries.some((entry) => entry.path === path)) { throw providerError('FileExists', 'Workspace entry already exists'); }

		await this.persist(this.session.change({ kind: 'createDirectory', path }));
	}

	async rename(from: string, to: string, overwrite: boolean): Promise<void> {
		const entry = this.entry(from);
		const destination = parseUri(to, 'prctr-workspace', this.scope);

		if (this.projection.entries.some((candidate) => candidate.path === destination)) {
			if (!overwrite) { throw providerError('FileExists', 'Workspace destination exists'); }
			throw providerError('Unknown', 'Atomic overwrite rename is not part of Workspace v1');
		}

		await this.persist(
			this.session.change({ kind: 'move', reference: entry.reference, destination })
		);
	}

	async delete(uri: string, recursive: boolean): Promise<void> {
		const entry = this.entry(uri);

		if (
			entry.kind === 'directory' &&
			!recursive &&
			this.projection.entries.some((candidate) =>
				candidate.path.startsWith(`${entry.path}/`)
			)
		) { throw providerError('Unknown', 'Directory is not empty'); }

		await this.persist(
			this.session.change({ kind: 'delete', reference: entry.reference, recursive })
		);
	}

	watch(uri: string, options: WorkspaceWatchOptions): { dispose(): void } {
		const path = parseProviderPath(uri, 'prctr-workspace', this.scope);
		const excludes = Object.freeze([...(options.excludes ?? [])]);

		if (excludes.some((value) => value.length === 0 || value.length > 1024)) { throw providerError('Unknown', 'Workspace watch exclusion is invalid'); }

		const watcher = Object.freeze({ path, recursive: options.recursive, excludes });
		this.watchers.add(watcher);

		return Object.freeze({ dispose: () => this.watchers.delete(watcher) });
	}

	private isWatched(uri: string): boolean {
		const path = parseProviderPath(uri, 'prctr-workspace', this.scope);

		return [...this.watchers].some((watcher) => {
			const relative =
				watcher.path === ''
					? path
					: path === watcher.path
						? ''
						: path.startsWith(`${watcher.path}/`)
							? path.slice(watcher.path.length + 1)
							: undefined;

			if (
				relative === undefined ||
				(!watcher.recursive && relative.includes('/')) ||
				watcher.excludes.some((pattern) => matchesGlob(relative, pattern))
			) { return false; }

			return true;
		});
	}

	private entry(uri: string) {
		const path = parseUri(uri, 'prctr-workspace', this.scope);
		const entry = this.projection.entries.find((candidate) => candidate.path === path);

		if (entry === undefined) { throw providerError('FileNotFound', 'Workspace entry does not exist'); }

		return entry;
	}

	private async persist(result: ReturnType<AttemptWorkspaceSession['change']>): Promise<void> {
		if (!result.accepted) { throw translateChangeError(result.code, result.message); }
		const settled = await this.session.settle({
			kind: 'persist',
			throughGeneration: result.generation
		});

		if (!settled.acknowledged) {
			throw providerError(
				settled.blockers.some((value) => value.kind === 'rejected')
					? 'NoPermissions'
					: 'Unavailable',
				'Workspace change is retained locally but is not acknowledged by the server'
			);
		}
	}
}

export class ExamResourceFileSystemProvider extends Disposable {
	private readonly entries;
	constructor(
		readonly scope: string,
		readonly catalog: ExamResourceCatalog
	) {
		super();
		validateScope(scope);
		this.entries = catalog.observe().current.entries;
	}

	stat(uri: string): WorkspaceFileStat {
		this.authorize();
		const path = parseProviderPath(uri, 'prctr-exam-resource', this.scope);
		if (path === '') { return Object.freeze({ type: 'directory', size: 0 }); }
		const entry = this.entries.find((candidate) => candidate.path === path);

		if (entry !== undefined) {
			return Object.freeze({
				type: 'file',
				size: entry.byteSize,
				contentVersion: entry.version
			});
		}

		if (this.entries.some((candidate) => candidate.path.startsWith(`${path}/`))) { return Object.freeze({ type: 'directory', size: 0 }); }

		throw providerError('FileNotFound', 'Exam Resource does not exist');
	}

	readDirectory(uri: string): readonly WorkspaceDirectoryEntry[] {
		this.authorize();
		const path = parseProviderPath(uri, 'prctr-exam-resource', this.scope);

		return directoryEntries(
			path,
			this.entries.map((entry) => ({ path: entry.path, kind: 'file' as const }))
		);
	}

	async readFile(uri: string): Promise<Uint8Array> {
		this.authorize();
		const path = parseUri(uri, 'prctr-exam-resource', this.scope);
		const entry = this.entries.find((candidate) => candidate.path === path);

		if (entry === undefined) { throw providerError('FileNotFound', 'Exam Resource does not exist'); }

		return (await this.catalog.read(entry.reference)).content;
	}

	private authorize(): void {
		if (!this.catalog.observe().current.available) { throw providerError('NoPermissions', 'Exam Resource access is unavailable'); }
	}

	writeFile(): never {
		throw providerError('NoPermissions', 'Exam Resources are read only');
	}

	createDirectory(): never {
		throw providerError('NoPermissions', 'Exam Resources are read only');
	}

	rename(): never {
		throw providerError('NoPermissions', 'Exam Resources are read only');
	}

	delete(): never {
		throw providerError('NoPermissions', 'Exam Resources are read only');
	}
}

export function workspaceUri(scope: string, path: WorkspacePath): string {
	validateScope(scope);

	return `prctr-workspace://${scope}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

export function examResourceUri(scope: string, path: string): string {
	validateScope(scope);

	return `prctr-exam-resource://${scope}/${workspacePath(path).split('/').map(encodeURIComponent).join('/')}`;
}

function parseUri(
	value: string,
	scheme: 'prctr-exam-resource' | 'prctr-workspace',
	scope: string
): WorkspacePath {
	let url: URL;

	try {
		url = new URL(value);
	} catch {
		throw providerError('FileNotFound', 'Resource URI is invalid');
	}

	if (
		url.protocol !== `${scheme}:` ||
		url.hostname !== scope ||
		url.username !== '' ||
		url.password !== '' ||
		url.port !== '' ||
		url.search !== '' ||
		url.hash !== ''
	) { throw providerError('NoPermissions', 'Resource URI is outside its authorized scope'); }

	try {
		return workspacePath(url.pathname.slice(1).split('/').map(decodeURIComponent).join('/'));
	} catch {
		throw providerError('FileNotFound', 'Resource URI path is invalid');
	}
}

function parseProviderPath(
	value: string,
	scheme: 'prctr-exam-resource' | 'prctr-workspace',
	scope: string
): string {
	let url: URL;

	try {
		url = new URL(value);
	} catch {
		throw providerError('FileNotFound', 'Resource URI is invalid');
	}

	if (
		url.protocol !== `${scheme}:` ||
		url.hostname !== scope ||
		url.username !== '' ||
		url.password !== '' ||
		url.port !== '' ||
		url.search !== '' ||
		url.hash !== ''
	) { throw providerError('NoPermissions', 'Resource URI is outside its authorized scope'); }

	const decoded = url.pathname
		.slice(1)
		.split('/')
		.map((segment) => {
			try {
				return decodeURIComponent(segment);
			} catch {
				throw providerError('FileNotFound', 'Resource URI path is invalid');
			}
		})
		.join('/');
	if (decoded === '') { return ''; }

	try {
		return workspacePath(decoded);
	} catch {
		throw providerError('FileNotFound', 'Resource URI path is invalid');
	}
}

function validateScope(scope: string): void {
	if (!/^[a-z0-9][a-z0-9-]{0,63}$/u.test(scope)) { throw new Error('Workspace URI scope is invalid'); }
}

function providerError(
	code: WorkspaceProviderError['code'],
	message: string
): WorkspaceProviderError {
	return new WorkspaceProviderError(code, message);
}

function translateChangeError(code: string, message: string): WorkspaceProviderError {
	return providerError(
		code === 'accessDenied'
			? 'NoPermissions'
			: code === 'sizeLimit'
				? 'FileTooLarge'
				: code === 'invalidReference'
					? 'FileNotFound'
					: code === 'invalidPath'
						? 'FileNotFound'
						: 'Unknown',
		message
	);
}

function diffProjection(
	scope: string,
	prior: WorkspaceProjection,
	next: WorkspaceProjection
): readonly WorkspaceFileChange[] {
	const before = new Map(prior.entries.map((entry) => [entry.reference, entry]));
	const after = new Map(next.entries.map((entry) => [entry.reference, entry]));
	const events: WorkspaceFileChange[] = [];

	for (const [reference, entry] of before) {
		const current = after.get(reference);

		if (current === undefined) { events.push({ type: 'deleted', uri: workspaceUri(scope, entry.path) }); }
		else if (current.path !== entry.path) {
			events.push(
				{ type: 'deleted', uri: workspaceUri(scope, entry.path) },
				{ type: 'added', uri: workspaceUri(scope, current.path) }
			);
		} else if (
			current.contentVersion !== entry.contentVersion ||
			current.facts.remoteMutation !== entry.facts.remoteMutation
		) { events.push({ type: 'changed', uri: workspaceUri(scope, entry.path) }); }
	}

	for (const [reference, entry] of after) {
		if (!before.has(reference)) { events.push({ type: 'added', uri: workspaceUri(scope, entry.path) }); }
	}

	return Object.freeze(events);
}

function directoryEntries(
	path: string,
	entries: readonly { readonly path: string; readonly kind: 'directory' | 'file' }[]
): readonly WorkspaceDirectoryEntry[] {
	const exact = entries.find((entry) => entry.path === path);

	if (exact?.kind === 'file') { throw providerError('FileNotFound', 'Resource URI is not a directory'); }

	const prefix = path === '' ? '' : `${path}/`;
	const children = new Map<string, 'directory' | 'file'>();

	for (const entry of entries) {
		if (!entry.path.startsWith(prefix) || entry.path === path) { continue; }
		const relative = entry.path.slice(prefix.length);
		const slash = relative.indexOf('/');
		const name = slash === -1 ? relative : relative.slice(0, slash);
		const kind = slash === -1 ? entry.kind : 'directory';

		if (name !== '') { children.set(name, children.get(name) === 'directory' ? 'directory' : kind); }
	}

	if (path !== '' && exact === undefined && children.size === 0) { throw providerError('FileNotFound', 'Resource directory does not exist'); }

	return Object.freeze(
		[...children]
			.sort(([left], [right]) => left.localeCompare(right))
			.map(([name, kind]) => Object.freeze([name, kind] as const))
	);
}

function matchesGlob(value: string, pattern: string): boolean {
	const escaped = pattern
		.replace(/[.+^${}()|[\]\\]/gu, '\\$&')
		.replace(/\*\*/gu, '\u0000')
		.replace(/\*/gu, '[^/]*')
		.replace(/\?/gu, '[^/]')
		.replace(/\u0000/gu, '.*');

	return new RegExp(`^${escaped}$`, 'u').test(value);
}
