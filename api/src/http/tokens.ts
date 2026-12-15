/**
 * @file tokens.ts
 * @brief Administrator endpoints that issue, list and revoke personal API tokens.
 */
import { issueToken, revokeToken, tokenDto } from '../auth/api-tokens.js';
import { flattenIssues } from '../markdown/schema.js';
import { requireUser } from './auth.js';
import { readBody, sendJson } from './response.js';
import type { ApiHandler } from './types.js';

const NO_STORE = { 'cache-control': 'no-store' };

/**
 * @brief Lists (GET), issues (POST) or revokes (DELETE) tokens for a signed-in administrator.
 * @param req Incoming request.
 * @param res Response stream.
 * @param deps Repositories.
 * @param _url Parsed URL.
 * @param id Token id for revocation.
 * @return Nothing.
 */
export const handleAdminTokens: ApiHandler = async (req, res, deps, _url, id) => {
	const user = await requireUser(req, res, deps);
	if (!user) { return; }
	if (!deps.tokens) { sendJson(res, 404, { error: 'not_found' }); return; }
	const tokenDeps = { tokens: deps.tokens, security: deps.security };
	if (req.method === 'DELETE') {
		if (!await revokeToken(tokenDeps, user, id)) { sendJson(res, 404, { error: 'not_found' }); return; }
		res.writeHead(204); res.end(); return;
	}
	if (req.method === 'GET') {
		sendJson(res, 200, { items: (await deps.tokens.list()).map(tokenDto) }, NO_STORE); return;
	}
	const body = await readBody(req, res);
	if (!body) { return; }
	const issued = await issueToken(tokenDeps, user, body.data);
	if (!issued.ok) { sendJson(res, 400, { error: 'validation', issues: flattenIssues(issued.error) }); return; }
	sendJson(res, 201, { token: issued.token, item: issued.item }, NO_STORE);
};
