/**
 * @file protocol.ts
 * @brief Stateless MCP JSON-RPC dispatch for the Streamable HTTP transport (no sessions, no SSE).
 */
import { z } from 'zod';
import type { TokenScope, UserRow } from '../db/schema.js';
import type { ApiDeps } from '../http/types.js';
import { PostError } from '../posts/post-service.js';
import { toolsFor } from './tools.js';

/** @brief Protocol revisions this server understands, newest first. */
export const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const requestSchema = z.object({
	jsonrpc: z.literal('2.0'),
	id: z.union([z.string(), z.number()]).optional(),
	method: z.string().min(1).max(100),
	params: z.record(z.string(), z.unknown()).optional()
});

export interface CallerIdentity {
	user: UserRow;
	scope: TokenScope;
}

type JsonRpcResponse = { jsonrpc: '2.0'; id: string | number | null } & ({ result: unknown } | { error: { code: number; message: string } });

/**
 * @brief Builds a JSON-RPC error response.
 * @param id Request id.
 * @param code JSON-RPC error code.
 * @param message Short English message.
 * @return Error response.
 */
function rpcError(id: string | number | null, code: number, message: string): JsonRpcResponse {
	return { jsonrpc: '2.0', id, error: { code, message } };
}

/**
 * @brief Runs one tool and reports domain failures as tool errors the model can read.
 * @param deps Repositories.
 * @param caller Token owner and scope.
 * @param params `tools/call` parameters.
 * @return MCP tool result.
 */
async function callTool(deps: ApiDeps, caller: CallerIdentity, params: Record<string, unknown>) {
	const tool = toolsFor(caller.scope).find((item) => item.name === params['name']);
	if (!tool) { return null; }
	const args = z.record(z.string(), z.unknown()).catch({}).parse(params['arguments'] ?? {});
	try {
		const result = await tool.run({ deps, user: caller.user }, args);
		return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }], structuredContent: result };
	} catch (error) {
		if (!(error instanceof PostError) && !(error instanceof z.ZodError)) { throw error; }
		const text = error instanceof z.ZodError ? error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n') : error.message;
		return { content: [{ type: 'text', text }], isError: true };
	}
}

/**
 * @brief Answers one MCP method.
 * @param deps Repositories.
 * @param caller Token owner and scope.
 * @param method Method name.
 * @param params Method parameters.
 * @return Result, or undefined for an unknown method.
 */
async function dispatch(deps: ApiDeps, caller: CallerIdentity, method: string, params: Record<string, unknown>): Promise<unknown> {
	if (method === 'initialize') {
		const requested = typeof params['protocolVersion'] === 'string' ? params['protocolVersion'] : '';
		return { protocolVersion: PROTOCOL_VERSIONS.includes(requested) ? requested : PROTOCOL_VERSIONS[0],
			capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'benchcore', version: '1.1.0' },
			instructions: 'BenchCore blog. Drafts stay private until publish_post; ask the user before publishing.' };
	}
	if (method === 'ping') { return {}; }
	if (method === 'tools/list') {
		return { tools: toolsFor(caller.scope).map((tool) => ({ name: tool.name, description: tool.description,
			inputSchema: z.toJSONSchema(tool.input, { io: 'input', unrepresentable: 'any' }) })) };
	}
	if (method === 'tools/call') { return (await callTool(deps, caller, params)) ?? undefined; }
	return undefined;
}

/**
 * @brief Handles one JSON-RPC message.
 * @param deps Repositories.
 * @param caller Token owner and scope.
 * @param message Parsed request body.
 * @return Response, or null for notifications.
 */
export async function handleMessage(deps: ApiDeps, caller: CallerIdentity, message: unknown): Promise<JsonRpcResponse | null> {
	const parsed = requestSchema.safeParse(message);
	if (!parsed.success) { return rpcError(null, -32600, 'Invalid request'); }
	const { id, method, params } = parsed.data;
	if (id === undefined) { return null; }
	const result = await dispatch(deps, caller, method, params ?? {});
	if (result === undefined) {
		return method === 'tools/call' ? rpcError(id, -32602, 'Unknown tool') : rpcError(id, -32601, 'Method not found');
	}
	return { jsonrpc: '2.0', id, result };
}
