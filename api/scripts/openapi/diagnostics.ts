/**
 * @file diagnostics.ts
 * @brief Private constant-cost operational diagnostics contract.
 */
import { operation, type Paths } from './helpers.js';

const dependency = {
	type: 'object', additionalProperties: false, required: ['status', 'latencyMs'],
	properties: { status: { type: 'string', enum: ['ok', 'unavailable', 'unsupported'] }, latencyMs: { type: 'integer', minimum: 0 } }
};
export const diagnosticPaths: Paths = {
	'/api/admin/diagnostics': {
		get: operation({
			id: 'getDiagnostics', summary: 'Read private operator diagnostics', tag: 'Administration',
			access: 'admin', result: 'Diagnostics', errors: [503],
			description: 'Administrator-only, private/no-store snapshot: database connectivity latency, storage read availability and process memory. Two-second cache/deadline, at most one outstanding probe per dependency per app instance. No inventory scans, image bytes, writes, credentials, exception text or external telemetry. Availability does not prove upload/write permissions, object integrity, SMTP or hosted multi-instance health.'
		})
	}
};
export const diagnosticSchemas = {
	Diagnostics: {
		type: 'object', additionalProperties: false, required: ['database', 'storage', 'memory'],
		properties: {
			database: dependency, storage: dependency,
			memory: {
				type: 'object', additionalProperties: false, required: ['rssBytes', 'heapUsedBytes', 'heapTotalBytes'],
				properties: Object.fromEntries(['rssBytes', 'heapUsedBytes', 'heapTotalBytes']
					.map((name) => [name, { type: 'integer', minimum: 0 }]))
			}
		}
	}
};
