/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

/**
 * A service is read through its contract. Every Proctor class that declares the service brand
 * implements an `I…` interface, itself or through the Proctor class it extends, and no
 * contract is just an alias of a class, which would make the whole implementation the contract.
 */

import ts from 'typescript';
import { transferredFiles } from '../lib/formatOwnership.ts';
import type { Check, Diagnostic } from './types.ts';
import { diagnostic } from './types.ts';

const proctorSource = /^src\/(?:main|preload|windows|shared)\/.+(?<!\.generated)(?<!\.d)\.ts$/u;
const contractName = /^I[A-Z]/u;

interface ClassFacts {
	readonly path: string;
	readonly line: number;
	readonly name: string;
	readonly extendsName: string | undefined;
	readonly implementsContract: boolean;
	readonly isService: boolean;
}

export const serviceContractCheck: Check = {
	id: 'source.service-contract',
	category: 'source',
	contractRequired: true,
	run({ repository }) {
		const copied = transferredFiles(repository);
		const classes = new Map<string, ClassFacts>();
		const aliases: { path: string; line: number; name: string; target: string }[] = [];

		for (const path of repository.files()) {
			if (!proctorSource.test(path) || copied.has(path)) {
				continue;
			}

			const source = ts.createSourceFile(path, repository.read(path), ts.ScriptTarget.Latest, true);

			for (const statement of source.statements) {
				if (ts.isClassDeclaration(statement) && statement.name) {
					const facts = classFacts(path, source, statement);
					classes.set(facts.name, facts);
				} else if (
					ts.isTypeAliasDeclaration(statement) &&
					contractName.test(statement.name.text) &&
					ts.isTypeReferenceNode(statement.type) &&
					ts.isIdentifier(statement.type.typeName)
				) {
					aliases.push({
						path,
						line: line(source, statement),
						name: statement.name.text,
						target: statement.type.typeName.text
					});
				}
			}
		}

		const diagnostics: Diagnostic[] = [];

		for (const facts of classes.values()) {
			if (facts.isService && !hasContract(facts, classes)) {
				diagnostics.push(
					diagnostic(
						'source.service-contract',
						facts.path,
						`Service ${facts.name} implements no I… contract.`,
						'Declare the service interface beside its decorator and implement it.',
						facts.line
					)
				);
			}
		}

		for (const alias of aliases) {
			if (classes.has(alias.target)) {
				diagnostics.push(
					diagnostic(
						'source.service-contract',
						alias.path,
						`Contract ${alias.name} is an alias of the class ${alias.target}.`,
						'Write the contract as an interface of the members callers use.',
						alias.line
					)
				);
			}
		}

		return diagnostics;
	}
};

function classFacts(
	path: string,
	source: ts.SourceFile,
	declaration: ts.ClassDeclaration
): ClassFacts {
	const heritage = (kind: ts.SyntaxKind): readonly string[] =>
		declaration.heritageClauses
			?.filter((clause) => clause.token === kind)
			.flatMap((clause) => clause.types.map((type) => type.expression.getText(source))) ?? [];

	return {
		path,
		line: line(source, declaration),
		name: declaration.name!.text,
		extendsName: heritage(ts.SyntaxKind.ExtendsKeyword)[0]?.replace(/<.*$/su, ''),
		implementsContract: heritage(ts.SyntaxKind.ImplementsKeyword).some((name) =>
			contractName.test(name.replace(/^.*\./u, ''))
		),
		isService: declaration.members.some(
			(member) =>
				ts.isPropertyDeclaration(member) &&
				member.name.getText(source) === '_serviceBrand'
		)
	};
}

/** A base class outside Proctor's folders (VS Code's) is trusted to implement its contract. */
function hasContract(facts: ClassFacts, classes: ReadonlyMap<string, ClassFacts>): boolean {
	const seen = new Set<string>();
	let current: ClassFacts | undefined = facts;

	while (current !== undefined && !seen.has(current.name)) {
		if (current.implementsContract) {
			return true;
		}

		seen.add(current.name);

		if (current.extendsName === undefined) {
			return false;
		}

		const base = classes.get(current.extendsName);

		if (base === undefined) {
			return current.extendsName !== 'Disposable';
		}

		current = base;
	}

	return false;
}

function line(source: ts.SourceFile, node: ts.Node): number {
	return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
}
