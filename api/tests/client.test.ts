/**
 * @file client.test.ts
 * @brief Lazy pool ownership and schema readiness without a configured live database.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ connect: vi.fn(), query: vi.fn(), end: vi.fn(), factory: vi.fn() }));
vi.mock('postgres', async (original) => {
	const { default: postgres } = await original<typeof import('postgres')>();
	const lazy = postgres('postgresql://fixture:fixture@127.0.0.1:1/not_connected_test');
	const driver = Object.assign(state.connect, { options: lazy.options, unsafe: state.query, end: state.end });
	state.factory.mockImplementation(() => driver);
	return { default: state.factory };
});

beforeEach(() => {
	vi.resetModules();
	vi.stubEnv('DATABASE_URL', 'postgresql://fixture:fixture@127.0.0.1:1/not_connected_test');
	state.factory.mockClear();
	state.connect.mockReset().mockResolvedValue([]);
	state.end.mockReset().mockResolvedValue(undefined);
	state.query.mockReset().mockImplementation(() => Object.assign(Promise.resolve([]), { values: async () => [] }));
});
afterEach(() => { vi.unstubAllEnvs(); });

describe('lazy database ownership', () => {
	it('fails closed without configuration and does not construct a pool', async () => {
		vi.stubEnv('DATABASE_URL', '');
		const { getDb, closeDb } = await import('../src/db/client.js');
		expect(() => getDb()).toThrow('DATABASE_URL');
		expect(state.factory).not.toHaveBeenCalled();
		await closeDb();
	});

	it('shares one pool, checks migrated schema with zero-row queries and closes once', async () => {
		const { getDb, checkDb, closeDb } = await import('../src/db/client.js');
		expect(getDb()).toBe(getDb());
		expect(state.connect).not.toHaveBeenCalled();
		await checkDb();
		expect(state.factory).toHaveBeenCalledTimes(1);
		expect(state.query.mock.calls).toHaveLength(15);
		for (const [statement, params] of state.query.mock.calls) {
			expect(statement).toContain('limit');
			expect(params).toContain(0);
		}
		expect(state.query.mock.calls.some(([statement]) => String(statement).includes('installation_state'))).toBe(true);
		await closeDb();
		await closeDb();
		expect(state.end).toHaveBeenCalledTimes(1);
		getDb();
		expect(state.factory).toHaveBeenCalledTimes(2);
	});

	it('propagates readiness failure without reading tables and can retry', async () => {
		const { checkDb, closeDb } = await import('../src/db/client.js');
		state.connect.mockRejectedValueOnce(new Error('fixture unavailable'));
		await expect(checkDb()).rejects.toThrow('fixture unavailable');
		expect(state.query).not.toHaveBeenCalled();
		await checkDb();
		await closeDb();
	});
});
