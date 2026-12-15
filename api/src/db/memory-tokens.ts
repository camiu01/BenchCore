/**
 * @file memory-tokens.ts
 * @brief In-memory personal API token repository for tests and the local demo.
 */
import type { TokenRepository, UserRepository } from './repositories.js';
import type { ApiTokenRow, UserRow } from './schema.js';

/**
 * @brief Creates an in-memory token repository.
 * @param users Accounts used to join token owners.
 * @return The repository.
 */
export function createMemoryTokens(users: UserRepository): TokenRepository {
	const rows = new Map<string, ApiTokenRow>();
	/**
	 * @brief Attaches the current owner, dropping tokens whose owner is gone.
	 * @param row Token row.
	 * @return Token plus owner, or null.
	 */
	const join = async (row: ApiTokenRow): Promise<(ApiTokenRow & { user: UserRow }) | null> => {
		const user = await users.findById(row.userId);
		return user ? { ...row, user } : null;
	};
	return {
		/** @brief Stores a token digest. @param input Token fields. @return Stored row. */
		async create(input) {
			const row: ApiTokenRow = { ...input, createdAt: new Date(), lastUsedAt: null };
			rows.set(row.id, row);
			return row;
		},
		/** @brief Finds a digest. @param tokenHash Digest. @return Token or null. */
		async findByTokenHash(tokenHash) {
			const row = [...rows.values()].find((item) => item.tokenHash === tokenHash);
			return row ? join(row) : null;
		},
		/** @brief Records use. @param id Token id. @return Completion. */
		async touch(id) {
			const row = rows.get(id);
			if (row) { row.lastUsedAt = new Date(); }
		},
		/** @brief Lists tokens newest first. @return Rows with owners. */
		async list() {
			const sorted = [...rows.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
			return (await Promise.all(sorted.map(join))).filter((row) => row !== null);
		},
		/** @brief Deletes a token. @param id Token id. @return Whether removed. */
		async revoke(id) {
			return rows.delete(id);
		}
	};
}
