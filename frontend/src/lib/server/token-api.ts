/**
 * @file token-api.ts
 * @brief Validated transport for personal API token administration.
 */
import { z } from 'zod';
import { accountRequest } from './account-api.js';

export const tokenSchema = z.object({
	id: z.uuid(),
	name: z.string(),
	scope: z.enum(['read', 'admin']),
	ownerName: z.string(),
	createdAt: z.iso.datetime({ offset: true }),
	lastUsedAt: z.iso.datetime({ offset: true }).nullable()
});
const issuedSchema = z.object({ token: z.string().startsWith('bc_'), item: tokenSchema });

/**
 * @brief Lists token metadata.
 * @param cookie Administrator session.
 * @return Tokens, or null during an outage.
 */
export async function listTokens(cookie: string | null) {
	const result = await accountRequest(cookie, '/api/admin/tokens', 'GET');
	const parsed = z.object({ items: z.array(tokenSchema) }).safeParse(result.data);
	return result.status === 200 && parsed.success ? parsed.data.items : null;
}

/**
 * @brief Issues a token and returns its plain value once.
 * @param cookie Administrator session.
 * @param input Name and scope.
 * @return Plain token, or null on failure.
 */
export async function createToken(
	cookie: string | null,
	input: { name: string; scope: 'read' | 'admin' }
): Promise<string | null> {
	const result = await accountRequest(cookie, '/api/admin/tokens', 'POST', input);
	const parsed = issuedSchema.safeParse(result.data);
	return result.status === 201 && parsed.success ? parsed.data.token : null;
}

/**
 * @brief Revokes a token.
 * @param cookie Administrator session.
 * @param id Token id.
 * @return Whether it was revoked.
 */
export async function revokeToken(cookie: string | null, id: string): Promise<boolean> {
	const result = await accountRequest(
		cookie,
		`/api/admin/tokens/${encodeURIComponent(id)}`,
		'DELETE'
	);
	return result.status === 204;
}
