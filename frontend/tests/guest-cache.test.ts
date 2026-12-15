/**
 * @file guest-cache.test.ts
 * @brief Guest reads are shared briefly; failures and viewer sessions are never cached.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearGuestCache, guestCacheTtl, guestCached } from '../src/lib/guest-cache.js';
import { getTags } from '../src/lib/api.js';
import { runWithLocale } from '../src/lib/server/request-locale.js';

describe('guest cache', () => {
	beforeEach(() => clearGuestCache());

	it('reuses a fresh result and reloads after expiry', async () => {
		const load = vi.fn().mockResolvedValueOnce({ n: 1 }).mockResolvedValueOnce({ n: 2 });
		expect(await guestCached('/a', load, 1000, 0)).toEqual({ n: 1 });
		expect(await guestCached('/a', load, 1000, 500)).toEqual({ n: 1 });
		expect(await guestCached('/a', load, 1000, 1001)).toEqual({ n: 2 });
		expect(load).toHaveBeenCalledTimes(2);
	});

	it('never stores failures', async () => {
		const load = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ ok: true });
		expect(await guestCached('/b', load, 1000, 0)).toBeNull();
		expect(await guestCached('/b', load, 1000, 1)).toEqual({ ok: true });
	});

	it('shares one in-flight request between concurrent visitors', async () => {
		const load = vi.fn(() => Promise.resolve({ shared: true }));
		await Promise.all([guestCached('/c', load, 1000, 0), guestCached('/c', load, 1000, 0)]);
		expect(load).toHaveBeenCalledTimes(1);
	});

	it('is disabled under test unless configured', () => {
		expect(guestCacheTtl()).toBe(0);
	});
});

describe('guest cache languages', () => {
	beforeEach(() => clearGuestCache());

	it('keeps English and Italian guest reads apart', async () => {
		vi.stubEnv('API_GUEST_CACHE_MS', '10000');
		const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
			const lang = new Headers(init?.headers).get('accept-language') ?? 'none';
			return Promise.resolve(
				Response.json({ items: [{ name: lang, slug: lang, color: '#000000', count: 1 }] })
			);
		});
		vi.stubGlobal('fetch', fetchMock);
		try {
			const en = await runWithLocale('en', () => getTags());
			const it = await runWithLocale('it', () => getTags());
			expect(en?.items[0]?.name).toBe('en');
			expect(it?.items[0]?.name).toBe('it');
			expect(fetchMock).toHaveBeenCalledTimes(2);
		} finally {
			vi.unstubAllGlobals();
			vi.unstubAllEnvs();
		}
	});
});
