/**
 * @file bootstrap.test.ts
 * @brief First-run authorization, concurrent claims, legacy closure and safe retries.
 */
import { createHash, randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configuredBootstrap } from '../src/auth/bootstrap.js';
import { hashPassword } from '../src/auth/password.js';
import { createHandler } from '../src/server.js';
import { nodeHandlerFetch } from '../src/http/web.js';
import { createTestDeps, createTestRepos } from './helpers.js';

const origin = 'http://localhost:5173';
const token = 'a'.repeat(64);
const tokenHash = createHash('sha256').update(token).digest('hex');
const input = { token, username: 'first-admin', email: 'setup@example.test', name: 'Operator', password: 'fixture-password-only' };
let repos: ReturnType<typeof createTestRepos>;
beforeEach(() => { repos = createTestRepos(); });

/** @brief Calls the real secured setup handler. @param data Optional private fields. @param configured Enable setup. @param trusted Supply trusted Origin. @return Response. */
function request(data?: unknown, configured = true, trusted = true) {
	const handler = createHandler({ ...createTestDeps(repos), ...(configured ? { bootstrap: { tokenHash } } : {}) });
	return nodeHandlerFetch(handler, new Request(origin + '/api/setup', {
		method: data === undefined ? 'GET' : 'POST',
		headers: { ...(trusted ? { origin } : {}), 'content-type': 'application/json' },
		...(data === undefined ? {} : { body: JSON.stringify(data) })
	}), 'setup-fixture');
}

describe('operator-owned setup', () => {
	it('is opt-in and rejects malformed digest settings without echoing them', () => {
		expect(configuredBootstrap({})).toBeUndefined();
		expect(configuredBootstrap({ BOOTSTRAP_TOKEN_HASH: tokenHash })).toEqual({ tokenHash });
		for (const value of ['', 'bad', 'A'.repeat(64)]) {
			expect(() => configuredBootstrap({ BOOTSTRAP_TOKEN_HASH: value })).toThrow('SHA-256');
		}
	});

	it('masks disabled setup and rejects untrusted Origin before reading secrets', async () => {
		expect((await request(undefined, false)).status).toBe(404);
		expect((await request(input, false)).status).toBe(404);
		expect((await request(input, true, false)).status).toBe(403);
		expect((await repos.users.listPage(10, 0)).total).toBe(0);
	});

	it('does not hash passwords or write accounts for a wrong operator credential', async () => {
		const claim = vi.spyOn(repos.users, 'bootstrap');
		const response = await request({ ...input, token: 'b'.repeat(64) });
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({ error: 'not_found' });
		expect(claim).not.toHaveBeenCalled();
		expect((await repos.users.listPage(10, 0)).total).toBe(0);
	});

	it('validates input without reflecting a password or token', async () => {
		for (const body of [{ ...input, role: 'admin' }, { ...input, password: 'short' }, { ...input, token: 'x' }]) {
			const response = await request(body);
			expect(response.status).toBe(400);
			expect(await response.json()).toEqual({ error: 'validation' });
		}
	});

	it('creates one administrator without a session and permanently closes setup', async () => {
		expect(await (await request()).json()).toEqual({ available: true });
		const response = await request(input);
		expect(response.status).toBe(201);
		expect(await response.json()).toEqual({ ok: true });
		expect(response.headers.get('set-cookie')).toBeNull();
		expect(response.headers.get('cache-control')).toBe('no-store');
		const user = await repos.users.findByUsername(input.username);
		expect(user?.role).toBe('admin');
		expect(user?.passwordHash).not.toBe(input.password);
		expect((await request()).status).toBe(404);
		expect((await request(input)).status).toBe(404);
		const events = await repos.security.listEvents(0);
		expect(events).toHaveLength(1);
		expect(JSON.stringify(events)).not.toContain(input.email);
		expect(JSON.stringify(events)).not.toContain(token);
	});

	it('permits only one of simultaneous claims from independent handler instances', async () => {
		const responses = await Promise.all([request(input), request({ ...input, username: 'other-admin', email: 'other@example.test' })]);
		expect(responses.map((response) => response.status).sort()).toEqual([201, 404]);
		expect((await repos.users.listPage(10, 0)).total).toBe(1);
	});

	it('never reopens a legacy installation with an inactive administrator', async () => {
		await repos.users.create({ id: randomUUID(), username: 'legacy', email: 'legacy@example.test',
			name: 'Legacy', passwordHash: 'fixture', role: 'admin', isActive: false });
		expect((await request(input)).status).toBe(404);
	});

	it('allows retry after an identity collision without consuming the setup claim', async () => {
		await repos.users.create({ id: randomUUID(), username: 'reader', email: input.email,
			name: 'Reader', passwordHash: 'fixture', role: 'reader' });
		expect((await request(input)).status).toBe(404);
		expect((await request({ ...input, email: 'new@example.test' })).status).toBe(201);
	});

	it('keeps the permanent marker even if the first administrator is later demoted', async () => {
		await request(input);
		const first = await repos.users.findByUsername(input.username);
		if (!first) { throw new Error('Missing fixture administrator'); }
		await repos.users.create({ id: randomUUID(), name: 'Second', email: 'second@example.test', role: 'admin',
			passwordHash: await hashPassword('fixture-password') });
		await repos.users.manage(first.id, first.id, { role: 'reader' });
		expect(await repos.users.canBootstrap()).toBe(false);
	});

	it('applies the credential quota to repeated setup attempts', async () => {
		const handler = createHandler({ ...createTestDeps(repos), bootstrap: { tokenHash },
			rateLimit: { requests: 100, loginRequests: 1, windowMs: 60_000 } });
		const call = () => nodeHandlerFetch(handler, new Request(origin + '/api/setup', {
			method: 'POST', headers: { origin, 'content-type': 'application/json' },
			body: JSON.stringify({ ...input, token: 'b'.repeat(64) })
		}), 'same-peer');
		expect((await call()).status).toBe(404);
		const response = await call();
		expect(response.status).toBe(429);
		expect(response.headers.get('retry-after')).toBeTruthy();
	});
});
