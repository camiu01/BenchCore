/**
 * @file setup.ts
 * @brief Optional operator-credential setup contract.
 */
import { bootstrapSchema } from '../../src/auth/bootstrap.js';
import { input, operation, type Paths } from './helpers.js';

export const setupPaths: Paths = {
	'/api/setup': {
		get: operation({
			id: 'getSetup', summary: 'Check optional first-run setup', tag: 'Authentication',
			result: 'SetupStatus', errors: [404],
			description: 'Returns available only when an operator configured BOOTSTRAP_TOKEN_HASH and no setup claim or existing administrator exists. Otherwise masked 404. Does not expose account counts or storage credentials.'
		}),
		post: operation({
			id: 'completeSetup', summary: 'Claim the first administrator', tag: 'Authentication',
			body: 'SetupInput', result: 'Ok', status: 201, mutates: true, errors: [404],
			description: 'Requires the private 32-byte hexadecimal operator token in the JSON body, not the URL. Exact trusted Origin and credential quotas apply. Atomically creates one administrator, an audit event and a permanent installation marker. Invalid credential, disabled/consumed setup or identity collision returns masked 404. No automatic login. Storage settings remain operator-owned environment configuration.'
		})
	}
};

export const setupSchemas = {
	SetupInput: input(bootstrapSchema),
	SetupStatus: {
		type: 'object', required: ['available'], additionalProperties: false,
		properties: { available: { type: 'boolean', const: true } }
	}
};
