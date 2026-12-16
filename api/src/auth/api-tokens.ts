/**
 * @file api-tokens.ts
 * @brief Personal API tokens: issuance, bearer resolution and revocation rules.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { z } from 'zod';
import type { TokenRepository } from '../db/repositories.js';
import type { ApiTokenRow, TokenScope, UserRow } from '../db/schema.js';
import type { SecurityRepository } from '../db/security-repository.js';
import { hashToken } from './session.js';
import { canAuthor } from './roles.js';

/** @brief Visible prefix that makes leaked tokens easy to recognise and scan for. */
export const TOKEN_PREFIX = 'bc_';

/** @brief Validated input for issuing a token. */
export const createTokenSchema = z.object({
	name: z.string().trim().min(1).max(80),
	scope: z.enum(['read', 'admin']).default('read')
});

export interface TokenDeps {
	tokens: TokenRepository;
	security: SecurityRepository;
}

export interface BearerIdentity {
	user: UserRow;
	scope: TokenScope;
	tokenId: string;
}

/**
 * @brief Maps a token to public fields, never exposing its digest.
 * @param row Token with owner.
 * @return Public token metadata.
 */
export function tokenDto(row: ApiTokenRow & { user: UserRow }) {
	return { id: row.id, name: row.name, scope: row.scope, ownerName: row.user.name,
		createdAt: row.createdAt.toISOString(), lastUsedAt: row.lastUsedAt?.toISOString() ?? null };
}

/**
 * @brief Issues a token for an administrator; the plain value is returned exactly once.
 * @param deps Token and audit repositories.
 * @param owner Administrator issuing the token.
 * @param input Unvalidated name and scope.
 * @return The plain token plus stored metadata, or validation issues.
 */
export async function issueToken(deps: TokenDeps, owner: UserRow, input: unknown) {
	const parsed = createTokenSchema.safeParse(input);
	if (!parsed.success) { return { ok: false as const, error: parsed.error }; }
	const token = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
	const row = await deps.tokens.create({ id: randomUUID(), userId: owner.id, name: parsed.data.name,
		tokenHash: hashToken(token), scope: parsed.data.scope });
	await deps.security.record({ action: 'token.created', actorId: owner.id, targetId: row.id });
	return { ok: true as const, token, item: tokenDto({ ...row, user: owner }) };
}

/**
 * @brief Revokes a token and audits the change.
 * @param deps Token and audit repositories.
 * @param actor Administrator revoking it.
 * @param id Token id.
 * @return Whether a token was removed.
 */
export async function revokeToken(deps: TokenDeps, actor: UserRow, id: string): Promise<boolean> {
	if (!z.uuid().safeParse(id).success || !await deps.tokens.revoke(id)) { return false; }
	await deps.security.record({ action: 'token.revoked', actorId: actor.id, targetId: id });
	return true;
}

/**
 * @brief Resolves an `Authorization: Bearer` token to its active owner.
 * @param req Incoming request.
 * @param tokens Token repository, absent when tokens are not configured.
 * @return Identity, or null for missing, unknown or inactive credentials.
 */
export async function bearerIdentity(req: IncomingMessage, tokens: TokenRepository | undefined): Promise<BearerIdentity | null> {
	const match = /^Bearer ([A-Za-z0-9_-]{20,200})$/.exec(req.headers.authorization ?? '');
	if (!tokens || !match?.[1]?.startsWith(TOKEN_PREFIX)) { return null; }
	const row = await tokens.findByTokenHash(hashToken(match[1]));
	if (!row || !row.user.isActive || !canAuthor(row.user.role)) { return null; }
	await tokens.touch(row.id);
	return { user: row.user, scope: row.scope, tokenId: row.id };
}
