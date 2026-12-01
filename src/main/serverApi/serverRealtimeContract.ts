/*---------------------------------------------------------------------------------------------
 *  Copyright (c) 2026 Sudosy Labs. All rights reserved.
 *  Licensed under the GNU Affero General Public License, version 3 only.
 *  See LICENSE in the project root for license information.
 *  SPDX-License-Identifier: AGPL-3.0-only
 *--------------------------------------------------------------------------------------------*/

import { Ajv2020, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { serverRealtimeSchemas } from './serverRealtimeContract.generated.js';
import { Lazy } from '../../vs/base/common/lazy.js';

const schemaBase = 'urn:proctor:realtime';

/**
 * Whether an event payload matches its schema in the packaged realtime contract; `null` means
 * the copy carries no data. Like a response, a payload tolerates additive fields, so a newer
 * server can add one without this build treating the event as unreadable.
 */
export function isValidServerEventPayload(schema: string | null, data: unknown): boolean {
	if (schema === null) { return data === undefined || data === null; }
	let validate = compiled.get(schema);

	if (!validate) {
		if (!Object.hasOwn(serverRealtimeSchemas, schema)) { return false; }
		validate = ajv().compile({ $ref: `${schemaBase}#/components/schemas/${schema}` });
		compiled.set(schema, validate);
	}

	return validate(data);
}

const compiled = new Map<string, ValidateFunction>();
const validator = new Lazy(() => {
	const instance = new Ajv2020({ strict: false, allErrors: false, validateFormats: true });
	addFormats.default(instance);
	instance.addSchema({
		$id: schemaBase,
		components: { schemas: openSchema(serverRealtimeSchemas) }
	});

	return instance;
});

function ajv(): Ajv2020 {
	return validator.value;
}

function openSchema(schema: unknown): unknown {
	if (Array.isArray(schema)) { return schema.map(openSchema); }
	if (typeof schema !== 'object' || schema === null) { return schema; }

	return Object.fromEntries(
		Object.entries(schema)
			.filter(([key, value]) => !(key === 'additionalProperties' && value === false))
			.map(([key, value]) => [key, openSchema(value)])
	);
}
