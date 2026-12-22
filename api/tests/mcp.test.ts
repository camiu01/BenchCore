/**
 * @file mcp.test.ts
 * @brief Personal API tokens and the MCP endpoint: issuance, bearer auth, scopes and tools.
 */
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hashPassword } from '../src/auth/password.js';
import { createHandler, startServer } from '../src/server.js';
import { createPost } from '../src/posts/post-service.js';
import { createTestDeps, createTestRepos, type TestRepos } from './helpers.js';

const ORIGIN = 'http://localhost:5173';
let server: Server;
let baseUrl: string;
let repos: TestRepos;
let cookie: string;

beforeAll(async () => {
	repos = createTestRepos();
	await repos.users.create({ id: randomUUID(), email: 'admin@example.com', passwordHash: await hashPassword('secret'),
		name: 'Admin', role: 'admin' });
	await createPost(repos, { title: 'Secret draft', slug: 'secret-draft', status: 'draft', contentMarkdown: 'Hidden.' });
	server = startServer(0, createHandler(createTestDeps(repos)));
	await new Promise<void>((resolve) => server.once('listening', resolve));
	baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST',
		headers: { 'content-type': 'application/json', origin: ORIGIN },
		body: JSON.stringify({ email: 'admin@example.com', password: 'secret' }) });
	cookie = login.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; ');
});

afterAll(async () => {
	await new Promise<void>((resolve) => server.close(() => resolve()));
});

/**
 * @brief Issues a token through the admin endpoint.
 * @param scope Token scope.
 * @return Plain token and id.
 */
async function issue(scope: 'read' | 'admin'): Promise<{ token: string; id: string }> {
	const response = await fetch(`${baseUrl}/api/admin/tokens`, { method: 'POST',
		headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
		body: JSON.stringify({ name: `${scope} client`, scope }) });
	expect(response.status).toBe(201);
	const body = await response.json() as { token: string; item: { id: string } };
	return { token: body.token, id: body.item.id };
}

/**
 * @brief Sends one JSON-RPC message the way a desktop MCP client does (no Origin, no cookie).
 * @param token Bearer token.
 * @param method Method.
 * @param params Parameters.
 * @return Response.
 */
function rpc(token: string, method: string, params: Record<string, unknown> = {}): Promise<Response> {
	return fetch(`${baseUrl}/api/mcp`, { method: 'POST',
		headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
}

/**
 * @brief Calls a tool and returns its result.
 * @param token Bearer token.
 * @param name Tool name.
 * @param args Tool arguments.
 * @return Tool result.
 */
async function call(token: string, name: string, args: Record<string, unknown> = {}) {
	const body = await (await rpc(token, 'tools/call', { name, arguments: args })).json() as
		{ result?: { isError?: boolean; structuredContent?: Record<string, unknown> }; error?: { code: number } };
	return body;
}

describe('personal API tokens', () => {
	it('returns the plain token once and never lists its digest', async () => {
		const { token } = await issue('read');
		expect(token).toMatch(/^bc_[A-Za-z0-9_-]{40,}$/);
		const list = await (await fetch(`${baseUrl}/api/admin/tokens`, { headers: { cookie } })).text();
		expect(list).toContain('read client');
		expect(list).not.toContain(token);
		expect(list).not.toContain('tokenHash');
	});

	it('requires an administrator session to issue tokens', async () => {
		const response = await fetch(`${baseUrl}/api/admin/tokens`, { method: 'POST',
			headers: { 'content-type': 'application/json', origin: ORIGIN }, body: JSON.stringify({ name: 'x' }) });
		expect(response.status).toBe(401);
	});

	it('stops working as soon as it is revoked', async () => {
		const { token, id } = await issue('read');
		expect((await rpc(token, 'ping')).status).toBe(200);
		const revoked = await fetch(`${baseUrl}/api/admin/tokens/${id}`, { method: 'DELETE', headers: { origin: ORIGIN, cookie } });
		expect(revoked.status).toBe(204);
		expect((await rpc(token, 'ping')).status).toBe(401);
	});
});

describe('MCP endpoint', () => {
	it('rejects missing, unknown and session-cookie credentials', async () => {
		expect((await rpc('bc_' + 'x'.repeat(43), 'ping')).status).toBe(401);
		const withCookie = await fetch(`${baseUrl}/api/mcp`, { method: 'POST',
			headers: { 'content-type': 'application/json', cookie }, body: '{"jsonrpc":"2.0","id":1,"method":"ping"}' });
		expect(withCookie.status).toBe(403);
	});

	it('rejects browser calls from untrusted origins', async () => {
		const { token } = await issue('admin');
		const response = await fetch(`${baseUrl}/api/mcp`, { method: 'POST',
			headers: { 'content-type': 'application/json', origin: 'https://evil.example', authorization: `Bearer ${token}` },
			body: '{"jsonrpc":"2.0","id":1,"method":"ping"}' });
		expect(response.status).toBe(403);
	});

	it('negotiates the protocol and acknowledges notifications', async () => {
		const { token } = await issue('read');
		const init = await (await rpc(token, 'initialize', { protocolVersion: '2025-03-26', capabilities: {},
			clientInfo: { name: 'test', version: '1' } })).json() as { result: { protocolVersion: string; capabilities: object } };
		expect(init.result.protocolVersion).toBe('2025-03-26');
		expect(init.result.capabilities).toHaveProperty('tools');
		const note = await fetch(`${baseUrl}/api/mcp`, { method: 'POST',
			headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
			body: '{"jsonrpc":"2.0","method":"notifications/initialized"}' });
		expect(note.status).toBe(202);
	});

	it('lets read tokens see drafts but not change anything', async () => {
		const { token } = await issue('read');
		const list = await (await rpc(token, 'tools/list')).json() as { result: { tools: { name: string; inputSchema: object }[] } };
		const names = list.result.tools.map((tool) => tool.name);
		expect(names).toContain('get_post');
		expect(names).not.toContain('create_draft');
		expect(list.result.tools.every((tool) => typeof tool.inputSchema === 'object')).toBe(true);
		const post = await call(token, 'get_post', { slug: 'secret-draft' });
		expect(post.result?.structuredContent?.['contentMarkdown']).toBe('Hidden.');
		expect((await call(token, 'create_draft', { title: 'x', slug: 'x', contentMarkdown: 'x' })).error?.code).toBe(-32602);
	});

	it('uploads images for admin tokens only', async () => {
		const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
		const args = { filename: 'pixel.png', mime: 'image/png', contentBase64: png.toString('base64') };
		const { token: reader } = await issue('read');
		expect((await call(reader, 'upload_image', args)).error?.code).toBe(-32602);
		const { token } = await issue('admin');
		const uploaded = await call(token, 'upload_image', args);
		expect(uploaded.result?.structuredContent?.['url']).toMatch(/^\/api\/media\/[a-f0-9]{32}\.png$/);
		const bad = await call(token, 'upload_image', { ...args, mime: 'text/html' });
		expect(bad.result?.isError).toBe(true);
	});

	it('creates drafts, translates and publishes only through the explicit tool', async () => {
		const { token } = await issue('admin');
		const created = await call(token, 'create_draft', { title: 'Da MCP', slug: 'da-mcp', contentMarkdown: 'Ciao.',
			status: 'published' });
		const id = created.result?.structuredContent?.['id'] as string;
		expect(created.result?.structuredContent?.['status']).toBe('draft');
		const updated = await call(token, 'update_post', { id, titleEn: 'From MCP', contentMarkdownEn: 'Hello.' });
		expect(updated.result?.structuredContent?.['titleEn']).toBe('From MCP');
		expect((await repos.posts.findById(id))?.status).toBe('draft');
		await call(token, 'publish_post', { id });
		expect((await repos.posts.findById(id))?.status).toBe('published');
		const backdated = await call(token, 'update_post', { id, publishedAt: '2026-01-15T10:00:00+01:00' });
		expect(backdated.result?.structuredContent?.['publishedAt']).toBe('2026-01-15T09:00:00.000Z');
		expect((await repos.posts.findById(id))?.status).toBe('published');
		const future = await call(token, 'update_post', { id, publishedAt: '2999-01-01T00:00:00Z' });
		expect(future.result?.isError).toBe(true);
	});

	it('reports validation and missing posts as readable tool errors', async () => {
		const { token } = await issue('admin');
		expect((await call(token, 'get_post', { slug: 'missing' })).result?.isError).toBe(true);
		expect((await call(token, 'create_draft', { title: '' })).result?.isError).toBe(true);
	});

	it('audits token issuance and revocation', async () => {
		const { id } = await issue('read');
		await fetch(`${baseUrl}/api/admin/tokens/${id}`, { method: 'DELETE', headers: { origin: ORIGIN, cookie } });
		const actions = (await repos.security.listEvents(0)).map((event) => event.action);
		expect(actions).toContain('token.created');
		expect(actions).toContain('token.revoked');
	});
});
