/**
 * @file diagnostics.ts
 * @brief Administrator-only operational snapshots; public probes remain generic.
 */
import { requireUser } from './auth.js';
import { sendJson } from './response.js';
import type { ApiHandler } from './types.js';

/** @brief Authorizes before starting any dependency probe. @param req Request. @param res Response. @param deps Services. @return Completion. */
export const handleDiagnostics: ApiHandler = async (req, res, deps) => {
	if (!await requireUser(req, res, deps)) { return; }
	if (!deps.diagnostics) { sendJson(res, 503, { error: 'unavailable' }); return; }
	sendJson(res, 200, await deps.diagnostics());
};
