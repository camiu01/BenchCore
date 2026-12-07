/**
 * @file bootstrap-postgres.test.ts
 * @brief Opt-in atomic setup and rollback regression on an empty isolated PostgreSQL target.
 */
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { assertEmptyDatabase } from '../src/db/backup.js';
import { createDrizzleUsers } from '../src/db/drizzle-users.js';
import * as schema from '../src/db/schema.js';

const connection = process.env['BOOTSTRAP_TEST_DATABASE_URL'];

/** @brief Refuses production, non-loopback, nonempty or option-bearing test targets. @return Explicit guarded test URL. */
async function target() {
	const url = new URL(connection ?? '');
	if (!['postgres:', 'postgresql:'].includes(url.protocol)
		|| !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)
		|| !/^\/[a-z0-9_]+_test$/.test(url.pathname) || url.search || url.hash) {
		throw new Error('Setup integration requires an empty explicit loopback *_test database');
	}
	await assertEmptyDatabase(url.href);
	return url.href;
}

describe.skipIf(!connection)('real PostgreSQL one-time setup (opt-in)', () => {
	it('rolls back failed claims, preserves retry and admits one concurrent administrator permanently', async () => {
		const client = postgres(await target(), { max: 3, onnotice: () => undefined });
		const db = drizzle(client, { schema });
		try {
			await migrate(db, { migrationsFolder: fileURLToPath(new URL('../drizzle', import.meta.url)) });
			const users = createDrizzleUsers(db);
			const input = { id: randomUUID(), username: 'operator', email: 'operator@example.test',
				name: 'Operator', role: 'admin', passwordHash: 'isolated-fixture-hash' };
			await db.execute(sql`create function fixture_reject_audit() returns trigger language plpgsql
				as 'begin raise exception ''fixture rollback''; end'`);
			await db.execute(sql`create trigger fixture_audit before insert on security_events
				for each row execute function fixture_reject_audit()`);
			await expect(users.bootstrap(input)).rejects.toThrow();
			expect(await users.findById(input.id)).toBeNull();
			expect(await users.canBootstrap()).toBe(true);
			await db.execute(sql`drop trigger fixture_audit on security_events`);
			await db.execute(sql`drop function fixture_reject_audit()`);
			await users.create({ ...input, id: randomUUID(), username: 'reader', role: 'reader' });
			expect(await users.bootstrap(input)).toBe(false);
			expect(await users.canBootstrap()).toBe(true);
			const claims = await Promise.all([
				users.bootstrap({ ...input, email: 'first@example.test' }),
				createDrizzleUsers(db).bootstrap({ ...input, id: randomUUID(), username: 'second', email: 'second@example.test' })
			]);
			expect(claims.filter(Boolean)).toHaveLength(1);
			const admins = await db.select().from(schema.users).where(eq(schema.users.role, 'admin'));
			expect(admins).toHaveLength(1);
			expect(await db.select().from(schema.installationState)).toHaveLength(1);
			await db.delete(schema.users).where(eq(schema.users.role, 'admin'));
			expect(await users.canBootstrap()).toBe(false);
			expect(await users.bootstrap({ ...input, id: randomUUID(), email: 'retry@example.test' })).toBe(false);
		} finally { await client.end({ timeout: 5 }); }
	}, 30_000);
});
