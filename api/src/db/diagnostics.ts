/**
 * @file diagnostics.ts
 * @brief Constant-cost connectivity probe owned by the SQL layer.
 */
import { sql } from 'drizzle-orm';
import type { AppDb } from './client.js';

/** @brief Probes connectivity without reading records or inspecting infrastructure. @param db Runtime database. @return Completion. */
export async function probeDatabase(db: AppDb): Promise<void> {
	await db.execute(sql`select 1`);
}
