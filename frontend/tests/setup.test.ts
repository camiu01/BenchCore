/**
 * @file setup.test.ts
 * @brief Setup transport rejects malformed DTOs and never reflects private form fields.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadSetup, submitSetup } from '../src/lib/server/setup.js';
import { secureResponse } from '../src/lib/server/security.js';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

/** @brief Builds a disposable setup form with synthetic credentials. @param patch Overridden fields. @return Form request. */
function formRequest(patch: Record<string, string> = {}) {
	const form = new FormData();
	for (const [key, value] of Object.entries({
		token: 'a'.repeat(64),
		username: 'operator',
		email: 'operator@example.test',
		name: 'Operator',
		password: 'fixture-password',
		confirmation: 'fixture-password',
		...patch
	})) {
		form.set(key, value);
	}
	return new Request('https://site.example/setup', { method: 'POST', body: form });
}

describe('first-run page', () => {
	it('validates availability instead of accepting arbitrary successful upstream JSON', async () => {
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ available: true })));
		expect(await loadSetup()).toEqual({});
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ available: false })));
		await expect(loadSetup()).rejects.toMatchObject({ status: 503 });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status: 404 })));
		await expect(loadSetup()).rejects.toMatchObject({ status: 404 });
	});

	it('rejects invalid confirmation and token locally without reflecting either secret', async () => {
		const fetcher = vi.fn();
		vi.stubGlobal('fetch', fetcher);
		for (const patch of [{ confirmation: 'different' }, { token: 'bad' }, { email: 'bad' }]) {
			const result = await submitSetup(formRequest(patch));
			expect(result?.status).toBe(400);
			expect(Object.keys(result?.data ?? {})).toEqual(['error']);
		}
		expect(fetcher).not.toHaveBeenCalled();
	});

	it('uses the trusted origin, strips confirmation and redirects only on a validated success', async () => {
		vi.stubEnv('SITE_URL', 'https://trusted.example');
		const fetcher = vi.fn().mockResolvedValue(Response.json({ ok: true }, { status: 201 }));
		vi.stubGlobal('fetch', fetcher);
		await expect(submitSetup(formRequest())).rejects.toMatchObject({
			status: 303,
			location: '/login?registered=1'
		});
		const init = fetcher.mock.calls[0]?.[1];
		expect(init.headers.origin).toBe('https://trusted.example');
		expect(JSON.parse(init.body)).not.toHaveProperty('confirmation');
		expect(fetcher.mock.calls[0]?.[0]).not.toContain('token=');
	});

	it.each([404, 429, 500, 201])(
		'handles rejected or malformed upstream responses (%s) without secrets',
		async (status) => {
			vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({}, { status })));
			const result = await submitSetup(formRequest());
			expect(result?.status).toBe(status === 404 || status === 429 ? status : 503);
			expect(Object.keys(result?.data ?? {})).toEqual(['error']);
		}
	);

	it('prevents caching, indexing and cross-origin referrers while retaining form Origin', () => {
		const response = secureResponse(new Response('setup'), {
			url: new URL('https://site.example/setup'),
			request: new Request('https://site.example/setup')
		});
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
		expect(response.headers.get('referrer-policy')).toBe('same-origin');
	});
});
