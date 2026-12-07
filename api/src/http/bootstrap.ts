/**
 * @file bootstrap.ts
 * @brief Optional setup transport with exact Origin, bounded credential quotas and masked closure.
 */
import { bootstrapAdministrator, bootstrapSchema } from '../auth/bootstrap.js';
import type { ApiHandler } from './types.js';
import { readBody, sendJson } from './response.js';

/** @brief Exposes only configured, unclaimed setup and never echoes private fields. @param req Request. @param res Response. @param deps Services. @return Completion. */
export const handleBootstrap: ApiHandler = async (req, res, deps) => {
	if (!deps.bootstrap || !await deps.users.canBootstrap()) {
		sendJson(res, 404, { error: 'not_found' }); return;
	}
	if (req.method === 'GET') { sendJson(res, 200, { available: true }); return; }
	const body = await readBody(req, res);
	if (!body) { return; }
	const parsed = bootstrapSchema.safeParse(body.data);
	if (!parsed.success) { sendJson(res, 400, { error: 'validation' }); return; }
	const completed = await bootstrapAdministrator(deps.users, deps.bootstrap.tokenHash, parsed.data);
	sendJson(res, completed ? 201 : 404, completed ? { ok: true } : { error: 'not_found' });
};
