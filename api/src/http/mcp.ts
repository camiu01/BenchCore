/**
 * @file mcp.ts
 * @brief Streamable HTTP endpoint for MCP clients authenticated with personal API tokens.
 */
import { bearerIdentity } from '../auth/api-tokens.js';
import { handleMessage } from '../mcp/protocol.js';
import { MEDIA_BODY_LIMIT, readBody, sendJson } from './response.js';
import type { ApiHandler } from './types.js';

const NO_STORE = { 'cache-control': 'no-store' };

/**
 * @brief Authenticates the bearer token and answers one JSON-RPC message per POST.
 * @param req Incoming request.
 * @param res Response stream.
 * @param deps Repositories.
 * @return Nothing.
 */
export const handleMcp: ApiHandler = async (req, res, deps) => {
	const identity = await bearerIdentity(req, deps.tokens);
	if (!identity) {
		sendJson(res, 401, { error: 'unauthorized' }, { 'www-authenticate': 'Bearer realm="benchcore"', ...NO_STORE });
		return;
	}
	const body = await readBody(req, res, MEDIA_BODY_LIMIT);
	if (!body) { return; }
	const response = await handleMessage(deps, identity, body.data);
	if (!response) { res.writeHead(202, NO_STORE); res.end(); return; }
	sendJson(res, 200, response, NO_STORE);
};
