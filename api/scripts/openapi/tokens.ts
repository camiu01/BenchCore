/**
 * @file tokens.ts
 * @brief Personal API token administration and the bearer-authenticated MCP endpoint.
 */
import { z } from 'zod';
import { createTokenSchema } from '../../src/auth/api-tokens.js';
import { input, operation, path, type Operation, type Paths } from './helpers.js';

const tokenId = path('id', input(z.uuid()), 'Token UUID.');

const mcp: Operation = {
	...operation({ id: 'callMcp', summary: 'Send one MCP JSON-RPC message', tag: 'Administration',
		access: 'admin', mutates: true, body: 'McpMessage', result: 'McpResponse', errors: [403],
		responses: { '202': { description: 'Notification accepted; no response body.' } },
		description: 'Model Context Protocol Streamable HTTP endpoint, stateless: one JSON-RPC message per POST, no sessions and no server-sent events. Requires `Authorization: Bearer bc_…` from a personal token; cookies are refused. Non-browser clients omit Origin; when present it must be trusted. Read tokens list and read posts, drafts included; admin tokens also create drafts, patch posts and their English translation, upload images, and publish or unpublish. Body limit 8 MiB.' }),
	security: [{ token: [] }]
};
mcp.parameters = mcp.parameters.map((parameter) => parameter.name === 'Origin' ? { ...parameter, required: false } : parameter);

export const tokenPaths: Paths = {
	'/api/admin/tokens': {
		get: operation({ id: 'listTokens', summary: 'List personal API tokens', tag: 'Administration',
			access: 'admin', result: 'TokenList', description: 'Metadata only; plain tokens and digests are never returned.' }),
		post: operation({ id: 'createToken', summary: 'Issue a personal API token', tag: 'Administration',
			access: 'admin', mutates: true, body: 'CreateToken', result: 'IssuedToken', status: 201,
			description: 'Returns the plain `bc_` token exactly once; only its SHA-256 digest is stored. Audited.' })
	},
	'/api/admin/tokens/{id}': {
		delete: operation({ id: 'revokeToken', summary: 'Revoke a personal API token', tag: 'Administration',
			access: 'admin', mutates: true, parameters: [tokenId], status: 204, errors: [404],
			description: 'Takes effect on the next request. Audited.' })
	},
	'/api/mcp': { post: mcp }
};

const token = {
	type: 'object', additionalProperties: false,
	required: ['id', 'name', 'scope', 'ownerName', 'createdAt', 'lastUsedAt'],
	properties: {
		id: { type: 'string', format: 'uuid' }, name: { type: 'string' },
		scope: { type: 'string', enum: ['read', 'admin'] }, ownerName: { type: 'string' },
		createdAt: { type: 'string', format: 'date-time' },
		lastUsedAt: { anyOf: [{ type: 'string', format: 'date-time' }, { type: 'null' }] }
	}
};

export const tokenSchemas = {
	CreateToken: input(createTokenSchema),
	Token: token,
	TokenList: { type: 'object', additionalProperties: false, required: ['items'],
		properties: { items: { type: 'array', items: { $ref: '#/components/schemas/Token' } } } },
	IssuedToken: { type: 'object', additionalProperties: false, required: ['token', 'item'],
		properties: { token: { type: 'string', pattern: '^bc_' }, item: { $ref: '#/components/schemas/Token' } } },
	McpMessage: { type: 'object', required: ['jsonrpc', 'method'],
		properties: { jsonrpc: { const: '2.0' }, id: { type: ['string', 'integer'] }, method: { type: 'string' },
			params: { type: 'object' } } },
	McpResponse: { type: 'object', required: ['jsonrpc', 'id'],
		properties: { jsonrpc: { const: '2.0' }, id: { type: ['string', 'integer', 'null'] }, result: {},
			error: { type: 'object', required: ['code', 'message'],
				properties: { code: { type: 'integer' }, message: { type: 'string' } } } } }
};
