/**
 * @file token-api.test.ts
 * @brief Token administration transport validates responses and never trusts malformed tokens.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createToken, listTokens, revokeToken } from '../src/lib/server/token-api.js';

const item = {
	id: '6f1c1a9e-0c1d-4d8e-9a43-1f2b3c4d5e6f',
	name: 'Claude Desktop',
	scope: 'admin',
	ownerName: 'Admin',
	createdAt: '2026-12-15T10:00:00.000Z',
	lastUsedAt: null
};

/**
 * @brief Stubs the API with one response.
 * @param status HTTP status.
 * @param body JSON body.
 * @return The fetch mock.
 */
function respond(status: number, body: unknown) {
	const mock = vi.fn(() =>
		Promise.resolve(
			status === 204 ? new Response(null, { status }) : Response.json(body, { status })
		)
	);
	vi.stubGlobal('fetch', mock);
	return mock;
}

afterEach(() => vi.unstubAllGlobals());

describe('token api', () => {
	it('lists validated token metadata', async () => {
		respond(200, { items: [item] });
		expect(await listTokens('session=x')).toEqual([item]);
	});

	it('reports an outage instead of an empty list', async () => {
		respond(503, { error: 'internal' });
		expect(await listTokens('session=x')).toBeNull();
	});

	it('returns only well-formed issued tokens', async () => {
		respond(201, { token: 'bc_abc', item });
		expect(await createToken('session=x', { name: 'x', scope: 'read' })).toBe('bc_abc');
		respond(201, { token: 'not-a-token', item });
		expect(await createToken('session=x', { name: 'x', scope: 'read' })).toBeNull();
	});

	it('revokes with the trusted origin and session', async () => {
		const mock = respond(204, null);
		expect(await revokeToken('session=x', item.id)).toBe(true);
		const init = (mock.mock.calls[0] as unknown as [string, RequestInit])[1];
		expect(init.method).toBe('DELETE');
		expect(new Headers(init.headers).get('cookie')).toBe('session=x');
		expect(new Headers(init.headers).get('origin')).toBeTruthy();
	});
});
