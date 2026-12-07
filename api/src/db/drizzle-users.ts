/**
 * @file drizzle-users.ts
 * @brief User persistence with serialized admin changes and version-based session revocation.
 */
import { and, count, eq, gt, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { AppDb } from './client.js';
import type { UserCreate, UserPatch, UserRepository } from './repositories.js';
import { installationState, passwordResetTokens, securityEvents, sessions, users } from './schema.js';

/** @brief SQL-backed account operations. */
class DrizzleUsers implements UserRepository {
	/** @brief Retains persistence. @param db Database. */
	constructor(private readonly db: AppDb) {}
	/** @brief Checks both the permanent claim and legacy administrator installations. @return Whether unconfigured. */
	async canBootstrap() {
		const claimed = await this.db.select({ id: installationState.id }).from(installationState).limit(1);
		const admins = await this.db.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).limit(1);
		return claimed.length === 0 && admins.length === 0;
	}
	/** @brief Serializes setup with all account writers and commits its permanent marker atomically. @param input Administrator fields. @return Whether created. */
	async bootstrap(input: UserCreate) {
		if (input.role !== 'admin') { return false; }
		return this.db.transaction(async (tx) => {
			await tx.execute(sql`lock table users in share row exclusive mode`);
			const claimed = await tx.select({ id: installationState.id }).from(installationState).limit(1);
			const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).limit(1);
			if (claimed.length || admins.length) { return false; }
			const created = await tx.insert(users).values({ ...input, username: input.username?.toLowerCase() ?? null })
				.onConflictDoNothing().returning({ id: users.id });
			if (!created[0]) { return false; }
			await tx.insert(installationState).values({ id: 'bootstrap' });
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'user.created', actorId: null, targetId: input.id });
			return true;
		});
	}
	/** @brief Finds a username. @param username Login. @return Owner or null. */
	async findByUsername(username: string) {
		return (await this.db.select().from(users).where(eq(users.username, username.toLowerCase())).limit(1))[0] ?? null;
	}
	/** @brief Finds an email. @param email Email. @return Owner or null. */
	async findByEmail(email: string) {
		return (await this.db.select().from(users).where(sql`lower(${users.email}) = ${email.toLowerCase()}`).limit(1))[0] ?? null;
	}
	/** @brief Finds an id. @param id Owner. @return Row or null. */
	async findById(id: string) {
		return (await this.db.select().from(users).where(eq(users.id, id)).limit(1))[0] ?? null;
	}
	/** @brief Creates an audited account. @param input Fields. @param actorId Initiating admin or operator. @return Row. */
	async create(input: UserCreate, actorId: string | null = null) {
		return this.db.transaction(async (tx) => {
			const row = (await tx.insert(users).values({ ...input, username: input.username?.toLowerCase() ?? null }).returning())[0];
			if (!row) { throw new Error('user insert returned no row'); }
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'user.created', actorId, targetId: row.id });
			return row;
		});
	}
	/** @brief Lists accounts. @param limit Page size. @param offset Offset. @return Page. */
	async listPage(limit: number, offset: number) {
		const items = await this.db.select().from(users).orderBy(users.createdAt, users.id).limit(limit).offset(offset);
		const totals = await this.db.select({ total: count() }).from(users);
		return { items, total: totals[0]?.total ?? 0 };
	}
	/** @brief Changes one hash atomically. @param id Owner. @param currentHash Expected hash. @param newHash Replacement. @return Whether changed. */
	async changePassword(id: string, currentHash: string, newHash: string) {
		return this.db.transaction(async (tx) => {
			const rows = await tx.update(users).set({ passwordHash: newHash, sessionVersion: sql`${users.sessionVersion} + 1` })
				.where(and(eq(users.id, id), eq(users.passwordHash, currentHash), eq(users.isActive, true))).returning({ id: users.id });
			if (!rows[0]) { return false; }
			await tx.delete(sessions).where(eq(sessions.userId, id));
			await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, id));
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'password.changed', actorId: id, targetId: id });
			return true;
		});
	}
	/** @brief Revokes every session with an epoch compare-and-swap. @param id Owner. @param version Epoch. @return Whether revoked. */
	async revokeSessions(id: string, version: number) {
		return this.db.transaction(async (tx) => {
			const rows = await tx.update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` })
				.where(and(eq(users.id, id), eq(users.sessionVersion, version), eq(users.isActive, true))).returning({ id: users.id });
			if (!rows[0]) { return false; }
			await tx.delete(sessions).where(eq(sessions.userId, id));
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'sessions.revoked', actorId: id, targetId: id });
			return true;
		});
	}
	/** @brief Replaces an owner's reset token. @param userId Owner. @param tokenHash Digest. @param expiresAt Expiry. @return Completion. */
	async createPasswordReset(userId: string, tokenHash: string, expiresAt: Date) {
		await this.db.transaction(async (tx) => {
			await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, userId));
			await tx.insert(passwordResetTokens).values({ id: randomUUID(), userId, tokenHash, expiresAt });
		});
	}
	/** @brief Consumes one live token and rotates credentials. @param tokenHash Digest. @param newHash Password hash. @param now Reference time. @return Whether reset. */
	async resetPassword(tokenHash: string, newHash: string, now: Date) {
		return this.db.transaction(async (tx) => {
			const token = (await tx.delete(passwordResetTokens)
				.where(and(eq(passwordResetTokens.tokenHash, tokenHash), gt(passwordResetTokens.expiresAt, now)))
				.returning({ userId: passwordResetTokens.userId }))[0];
			if (!token) { return false; }
			const changed = (await tx.update(users)
				.set({ passwordHash: newHash, sessionVersion: sql`${users.sessionVersion} + 1` })
				.where(and(eq(users.id, token.userId), eq(users.isActive, true)))
				.returning({ id: users.id }))[0];
			if (!changed) { return false; }
			await tx.delete(passwordResetTokens).where(eq(passwordResetTokens.userId, token.userId));
			await tx.delete(sessions).where(eq(sessions.userId, token.userId));
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'password.reset', actorId: null, targetId: token.userId });
			return true;
		});
	}
	/** @brief Serializes admin mutations to preserve an active administrator. @param actorId Admin. @param id Target. @param patch Fields. @return Result. */
	async manage(actorId: string, id: string, patch: UserPatch) {
		return this.db.transaction(async (tx) => {
			await tx.execute(sql`select pg_advisory_xact_lock(1638152401)`);
			const actor = (await tx.select().from(users).where(eq(users.id, actorId)).limit(1))[0];
			if (!actor?.isActive || actor.role !== 'admin') { return 'forbidden' as const; }
			const row = (await tx.select().from(users).where(eq(users.id, id)).limit(1))[0];
			if (!row) { return null; }
			const next = { ...row, ...patch };
			if (row.isActive && row.role === 'admin' && (!next.isActive || next.role !== 'admin')) {
				const totals = await tx.select({ total: count() }).from(users).where(and(eq(users.role, 'admin'), eq(users.isActive, true)));
				if ((totals[0]?.total ?? 0) <= 1) { return 'last_admin' as const; }
			}
			const result = (await tx.update(users).set({ ...patch, sessionVersion: sql`${users.sessionVersion} + 1` })
				.where(eq(users.id, id)).returning())[0] ?? null;
			await tx.delete(sessions).where(eq(sessions.userId, id));
			await tx.insert(securityEvents).values({ id: randomUUID(), action: 'user.changed', actorId, targetId: id });
			return result;
		});
	}
}

/** @brief Creates user persistence. @param db Database. @return Repository. */
export function createDrizzleUsers(db: AppDb): UserRepository { return new DrizzleUsers(db); }
