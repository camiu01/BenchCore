/**
 * @file sql-fixture.ts
 * @brief Offline real-Drizzle statement capture; not a substitute for PostgreSQL integration.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/db/schema.js';

/** @brief Queues driver value arrays and captures generated parameterized SQL. @param replies Ordered driver replies. @return Real Drizzle client and captured operations. */
export function sqlFixture(replies: unknown[][][] = []) {
	const queries: { sql: string; params: unknown[] }[] = [];
	const db = drizzle.mock({ schema });
	const client = db.$client;
	Object.assign(client, {
		/** @brief Captures one driver operation. @param statement SQL. @param params Bound values. @return Driver-compatible values. */
		unsafe(statement: string, params: unknown[]) {
			queries.push({ sql: statement, params });
			const rows = replies.shift() ?? [];
			return Object.assign(Promise.resolve(rows), { values: async () => rows });
		},
		/** @brief Executes against the same capture without claiming rollback semantics. @param callback Transaction. @return Callback value. */
		begin: async (callback: (connection: typeof client) => Promise<unknown>) => callback(client)
	});
	return { db, queries, replies };
}
