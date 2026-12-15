/**
 * @file drizzle-tokens.ts
 * @brief SQL persistence for personal API tokens; only SHA-256 digests are stored.
 */
import { desc, eq } from 'drizzle-orm';
import type { AppDb } from './client.js';
import type { TokenRepository } from './repositories.js';
import { apiTokens, users, type ApiTokenRow, type UserRow } from './schema.js';

/**
 * @brief Joins a token row with its owner.
 * @param row Joined select row.
 * @return Token plus owner.
 */
function withUser(row: { token: ApiTokenRow; user: UserRow }): ApiTokenRow & { user: UserRow } {
	return { ...row.token, user: row.user };
}

/**
 * @brief Creates the Drizzle token repository.
 * @param db The database handle.
 * @return The repository.
 */
export function createDrizzleTokens(db: AppDb): TokenRepository {
	const joined = () => db.select({ token: apiTokens, user: users }).from(apiTokens)
		.innerJoin(users, eq(apiTokens.userId, users.id));
	return {
		/** @brief Inserts a token digest. @param input Token fields. @return Stored row. */
		async create(input) {
			const [row] = await db.insert(apiTokens).values(input).returning();
			return row!;
		},
		/** @brief Finds a digest with its owner. @param tokenHash Digest. @return Token or null. */
		async findByTokenHash(tokenHash) {
			const [row] = await joined().where(eq(apiTokens.tokenHash, tokenHash)).limit(1);
			return row ? withUser(row) : null;
		},
		/** @brief Records the latest use. @param id Token id. @return Completion. */
		async touch(id) {
			await db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, id));
		},
		/** @brief Lists tokens newest first. @return Rows with owners. */
		async list() {
			return (await joined().orderBy(desc(apiTokens.createdAt)).limit(200)).map(withUser);
		},
		/** @brief Deletes a token. @param id Token id. @return Whether removed. */
		async revoke(id) {
			return (await db.delete(apiTokens).where(eq(apiTokens.id, id)).returning({ id: apiTokens.id })).length > 0;
		}
	};
}
