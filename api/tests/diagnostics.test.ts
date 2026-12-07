/**
 * @file diagnostics.test.ts
 * @brief Private diagnostic authorization, constant-cost sampling, timeout and coalescing.
 */
import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDiagnostics } from '../src/diagnostics.js';
import { createHandler } from '../src/server.js';
import { nodeHandlerFetch } from '../src/http/web.js';
import { createSessionToken, buildSessionExpiry, SESSION_COOKIE } from '../src/auth/session.js';
import { createTestDeps, createTestRepos } from './helpers.js';

afterEach(() => { vi.useRealTimers(); });

describe('bounded operator diagnostics', () => {
	it('coalesces requests and returns only allowlisted status and memory fields', async () => {
		const repos = createTestRepos();
		const database = vi.fn(async () => undefined);
		const probe = vi.fn(async () => undefined);
		const diagnostics = createDiagnostics(database, { ...repos.media, probe });
		const [first, second] = await Promise.all([diagnostics(), diagnostics()]);
		expect(first).toEqual(second);
		expect(first.database.status).toBe('ok');
		expect(first.storage.status).toBe('ok');
		expect(first.memory.rssBytes).toBeGreaterThan(0);
		expect(database).toHaveBeenCalledTimes(1);
		expect(probe).toHaveBeenCalledTimes(1);
	});

	it('masks dependency failures and reports an unsupported provider honestly', async () => {
		const repos = createTestRepos();
		const snapshot = await createDiagnostics(async () => { throw new Error('private://credential'); }, { ...repos.media })();
		expect(snapshot.database.status).toBe('unavailable');
		expect(snapshot.storage.status).toBe('unsupported');
		expect(JSON.stringify(snapshot)).not.toContain('credential');
	});

	it('times out without accumulating new work while a dependency remains pending', async () => {
		vi.useFakeTimers();
		const repos = createTestRepos();
		const database = vi.fn(() => new Promise<void>(() => {}));
		const diagnostics = createDiagnostics(database, { ...repos.media }, 20);
		const first = diagnostics();
		await vi.advanceTimersByTimeAsync(20);
		expect((await first).database).toEqual({ status: 'unavailable', latencyMs: 20 });
		await vi.advanceTimersByTimeAsync(2001);
		const second = diagnostics();
		await vi.advanceTimersByTimeAsync(20);
		expect((await second).database.status).toBe('unavailable');
		expect(database).toHaveBeenCalledTimes(1);
	});

	it('refreshes after expiry and recovers from an unavailable dependency', async () => {
		vi.useFakeTimers();
		const repos = createTestRepos();
		const database = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
		const diagnostics = createDiagnostics(database, { ...repos.media });
		expect((await diagnostics()).database.status).toBe('unavailable');
		await vi.advanceTimersByTimeAsync(2001);
		expect((await diagnostics()).database.status).toBe('ok');
		expect(database).toHaveBeenCalledTimes(2);
	});

	it('checks administrator authorization before probing and never exposes diagnostics publicly', async () => {
		const repos = createTestRepos();
		const diagnostics = vi.fn(createDiagnostics(async () => undefined, repos.media));
		const handler = createHandler({ ...createTestDeps(repos), diagnostics });
		const call = (path: string, cookie?: string) => nodeHandlerFetch(handler,
			new Request(`http://localhost:5173${path}`, { headers: cookie ? { cookie } : {} }), 'operator-test');
		expect((await call('/api/admin/diagnostics')).status).toBe(401);
		const user = await repos.users.create({ id: randomUUID(), email: 'reader@example.test',
			name: 'Reader', role: 'reader', passwordHash: 'fixture' });
		const token = createSessionToken();
		await repos.sessions.create({ id: randomUUID(), userId: user.id, tokenHash: token.tokenHash, expiresAt: buildSessionExpiry() });
		const cookie = `${SESSION_COOKIE}=${token.token}`;
		expect((await call('/api/admin/diagnostics', cookie)).status).toBe(403);
		expect(diagnostics).not.toHaveBeenCalled();
		const admin = await repos.users.create({ id: randomUUID(), email: 'admin@example.test',
			name: 'Admin', role: 'admin', passwordHash: 'fixture' });
		const adminToken = createSessionToken();
		await repos.sessions.create({ id: randomUUID(), userId: admin.id, tokenHash: adminToken.tokenHash, expiresAt: buildSessionExpiry() });
		const response = await call('/api/admin/diagnostics', `${SESSION_COOKIE}=${adminToken.token}`);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(await response.json()).toMatchObject({ memory: { rssBytes: expect.any(Number) } });
		expect(await (await call('/health')).text()).not.toContain('memory');
	});
});
