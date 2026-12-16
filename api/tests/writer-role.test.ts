/**
 * @file writer-role.test.ts
 * @brief Writers author and publish only their own posts, over HTTP and MCP.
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
let writerCookie: string;
let adminCookie: string;
let foreignId: string;

/**
 * @brief Signs in and returns the session cookie.
 * @param email Account email.
 * @return Cookie header value.
 */
async function signIn(email: string): Promise<string> {
	const login = await fetch(`${baseUrl}/api/auth/login`, { method: 'POST',
		headers: { 'content-type': 'application/json', origin: ORIGIN },
		body: JSON.stringify({ email, password: 'secret' }) });
	return login.headers.getSetCookie().map((entry) => entry.split(';')[0]).join('; ');
}

/**
 * @brief Sends an authenticated JSON request.
 * @param cookie Session cookie.
 * @param method HTTP method.
 * @param path API path.
 * @param body Optional JSON body.
 * @return Response.
 */
function send(cookie: string, method: string, path: string, body?: unknown): Promise<Response> {
	return fetch(`${baseUrl}${path}`, { method, headers: { 'content-type': 'application/json', origin: ORIGIN, cookie },
		...(body === undefined ? {} : { body: JSON.stringify(body) }) });
}

beforeAll(async () => {
	repos = createTestRepos();
	const passwordHash = await hashPassword('secret');
	const admin = await repos.users.create({ id: randomUUID(), email: 'admin@example.com', passwordHash, name: 'Admin', role: 'admin' });
	await repos.users.create({ id: randomUUID(), email: 'writer@example.com', passwordHash, name: 'Writer', role: 'writer' });
	foreignId = (await createPost(repos, { title: 'Admin draft', slug: 'admin-draft', status: 'draft',
		contentMarkdown: 'Hidden.' }, admin.id)).id;
	server = startServer(0, createHandler(createTestDeps(repos)));
	await new Promise<void>((resolve) => server.once('listening', resolve));
	baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
	writerCookie = await signIn('writer@example.com');
	adminCookie = await signIn('admin@example.com');
});

afterAll(async () => {
	await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('writer role over HTTP', () => {
	it('creates and publishes its own post but cannot delete it', async () => {
		const created = await send(writerCookie, 'POST', '/api/posts', { title: 'Writer note', slug: 'writer-note',
			status: 'draft', contentMarkdown: 'Body.' });
		expect(created.status).toBe(201);
		const { id } = await created.json() as { id: string };
		expect((await send(writerCookie, 'PUT', `/api/posts/${id}`, { status: 'published' })).status).toBe(200);
		expect((await fetch(`${baseUrl}/api/posts/writer-note`)).status).toBe(200);
		expect((await send(writerCookie, 'DELETE', `/api/posts/${id}`)).status).toBe(403);
	});

	it('lists and reaches only its own posts', async () => {
		const list = await (await send(writerCookie, 'GET', '/api/admin/posts?limit=50&offset=0')).json() as
			{ items: { slug: string }[] };
		expect(list.items.map((item) => item.slug)).toEqual(['writer-note']);
		expect((await send(writerCookie, 'GET', `/api/admin/posts/${foreignId}`)).status).toBe(404);
		expect((await send(writerCookie, 'PUT', `/api/posts/${foreignId}`, { status: 'published' })).status).toBe(404);
		const suggestions = await (await send(writerCookie, 'GET', '/api/admin/posts/suggestions')).json() as
			{ items: { slug: string }[] };
		expect(suggestions.items.map((item) => item.slug)).not.toContain('admin-draft');
	});

	it('stays out of administrator areas', async () => {
		expect((await send(writerCookie, 'GET', '/api/admin/users')).status).toBe(403);
		expect((await send(writerCookie, 'GET', '/api/admin/tags')).status).toBe(403);
	});

	it('sees only its own tokens', async () => {
		await send(adminCookie, 'POST', '/api/admin/tokens', { name: 'admin client', scope: 'admin' });
		await send(writerCookie, 'POST', '/api/admin/tokens', { name: 'writer client', scope: 'admin' });
		const list = await (await send(writerCookie, 'GET', '/api/admin/tokens')).json() as { items: { name: string }[] };
		expect(list.items.map((item) => item.name)).toEqual(['writer client']);
	});
});

describe('writer role over MCP', () => {
	it('limits tools to its own posts', async () => {
		const issued = await (await send(writerCookie, 'POST', '/api/admin/tokens', { name: 'mcp', scope: 'admin' })).json() as
			{ token: string };
		const call = async (name: string, args: Record<string, unknown>) => (await (await fetch(`${baseUrl}/api/mcp`, {
			method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${issued.token}` },
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })
		})).json()) as { result?: { isError?: boolean; structuredContent?: { items?: { slug: string }[] } } };
		const search = await call('search_posts', { limit: 50, offset: 0 });
		expect(search.result?.structuredContent?.items?.map((item) => item.slug)).toEqual(['writer-note']);
		expect((await call('get_post', { slug: 'admin-draft' })).result?.isError).toBe(true);
		expect((await call('publish_post', { id: foreignId })).result?.isError).toBe(true);
		expect((await repos.posts.findById(foreignId))?.status).toBe('draft');
	});
});
