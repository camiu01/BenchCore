/**
 * @file memory-users.ts
 * @brief In-memory accounts with case-folded identities and versioned session revocation.
 */
import type { UserCreate, UserPatch, UserRepository } from './repositories.js';
import type { UserRow } from './schema.js';
import { randomUUID } from 'node:crypto';
import type { SecurityAction, SecurityEvent } from './security-repository.js';

/** @brief Synchronous account mutations emulate atomic database operations. */
class MemoryUsers implements UserRepository {
	private readonly rows = new Map<string, UserRow>();
	private readonly resetTokens = new Map<string, { userId: string; expiresAt: Date }>();
	private bootstrapped = false;
	/** @brief Shares safe history with the memory security repository. @param events Event store. @return Instance. */
	constructor(private readonly events: SecurityEvent[]) {}
	/** @brief Mirrors permanent setup and legacy-admin detection. @return Whether setup remains open. */
	async canBootstrap() {
		return !this.bootstrapped && ![...this.rows.values()].some((row) => row.role === 'admin');
	}
	/** @brief Claims before yielding so concurrent memory calls cannot both provision. @param input Administrator fields. @return Whether created. */
	async bootstrap(input: UserCreate) {
		if (input.role !== 'admin' || this.bootstrapped || [...this.rows.values()].some((row) => row.role === 'admin')) { return false; }
		if ([...this.rows.values()].some((row) => row.email.toLowerCase() === input.email.toLowerCase()
			|| input.username && row.username === input.username.toLowerCase())) { return false; }
		this.bootstrapped = true;
		try { await this.create(input); return true; }
		catch (error) { this.bootstrapped = false; throw error; }
	}
	/** @brief Appends an allowlisted account event. @param action Event. @param targetId Owner. @param actorId Actor. @return Nothing. */
	private audit(action: SecurityAction, targetId: string, actorId: string | null) {
		this.events.unshift({ id: randomUUID(), action, targetId, actorId, count: 1, createdAt: new Date() });
	}
	/** @brief Finds a username. @param username Login. @return Owner or null. */
	async findByUsername(username: string) {
		return [...this.rows.values()].find((row) => row.username === username.toLowerCase()) ?? null;
	}
	/** @brief Finds an email. @param email Email. @return Owner or null. */
	async findByEmail(email: string) {
		return [...this.rows.values()].find((row) => row.email.toLowerCase() === email.toLowerCase()) ?? null;
	}
	/** @brief Finds an owner. @param id Owner. @return Row or null. */
	async findById(id: string) { return this.rows.get(id) ?? null; }
	/** @brief Creates a unique owner. @param input Fields. @param actorId Initiating administrator. @return Created owner. */
	async create(input: UserCreate, actorId: string | null = null): Promise<UserRow> {
		const username = input.username?.toLowerCase() ?? null;
		if ([...this.rows.values()].some((row) => row.email.toLowerCase() === input.email.toLowerCase()
			|| username !== null && row.username === username)) { throw new Error('user already exists'); }
		const row: UserRow = { ...input, username, isActive: input.isActive ?? true,
			sessionVersion: input.sessionVersion ?? 0, createdAt: new Date() };
		this.rows.set(row.id, row);
		this.audit('user.created', row.id, actorId);
		return row;
	}
	/** @brief Lists owners. @param limit Size. @param offset Offset. @return Page. */
	async listPage(limit: number, offset: number) {
		const all = [...this.rows.values()].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id));
		return { items: all.slice(offset, offset + limit), total: all.length };
	}
	/** @brief Performs hash compare-and-swap. @param id Owner. @param currentHash Expected hash. @param newHash Replacement. @return Whether changed. */
	async changePassword(id: string, currentHash: string, newHash: string) {
		const row = this.rows.get(id);
		if (!row || !row.isActive || row.passwordHash !== currentHash) { return false; }
		this.rows.set(id, { ...row, passwordHash: newHash, sessionVersion: row.sessionVersion + 1 });
		this.audit('password.changed', id, id);
		for (const [hash, token] of this.resetTokens) {
			if (token.userId === id) { this.resetTokens.delete(hash); }
		}
		return true;
	}
	/** @brief Invalidates all sessions by advancing the epoch. @param id Owner. @param version Expected epoch. @return Whether revoked. */
	async revokeSessions(id: string, version: number) {
		const row = this.rows.get(id);
		if (!row?.isActive || row.sessionVersion !== version) { return false; }
		this.rows.set(id, { ...row, sessionVersion: row.sessionVersion + 1 });
		this.audit('sessions.revoked', id, id);
		return true;
	}
	/** @brief Replaces an owner's reset token. @param userId Owner. @param tokenHash Digest. @param expiresAt Expiry. @return Completion. */
	async createPasswordReset(userId: string, tokenHash: string, expiresAt: Date) {
		for (const [hash, token] of this.resetTokens) {
			if (token.userId === userId) { this.resetTokens.delete(hash); }
		}
		this.resetTokens.set(tokenHash, { userId, expiresAt });
	}
	/** @brief Consumes one live token and rotates credentials. @param tokenHash Digest. @param newHash Password hash. @param now Reference time. @return Whether reset. */
	async resetPassword(tokenHash: string, newHash: string, now: Date) {
		const token = this.resetTokens.get(tokenHash);
		this.resetTokens.delete(tokenHash);
		if (!token || token.expiresAt <= now) { return false; }
		const row = this.rows.get(token.userId);
		if (!row?.isActive) { return false; }
		for (const [hash, candidate] of this.resetTokens) {
			if (candidate.userId === row.id) { this.resetTokens.delete(hash); }
		}
		this.rows.set(row.id, { ...row, passwordHash: newHash, sessionVersion: row.sessionVersion + 1 });
		this.audit('password.reset', row.id, null);
		return true;
	}
	/** @brief Applies protected admin changes. @param actorId Admin. @param id Target. @param patch Fields. @return Result. */
	async manage(actorId: string, id: string, patch: UserPatch) {
		const actor = this.rows.get(actorId);
		if (!actor?.isActive || actor.role !== 'admin') { return 'forbidden' as const; }
		const row = this.rows.get(id);
		if (!row) { return null; }
		const next = { ...row, ...patch, sessionVersion: row.sessionVersion + 1 };
		if (row.isActive && row.role === 'admin' && (!next.isActive || next.role !== 'admin')
			&& [...this.rows.values()].filter((user) => user.isActive && user.role === 'admin').length === 1) {
			return 'last_admin' as const;
		}
		this.rows.set(id, next);
		this.audit('user.changed', id, actorId);
		return next;
	}
}

/** @brief Creates account persistence. @param events Optional shared history. @return Repository. */
export function createMemoryUsers(events: SecurityEvent[] = []): UserRepository { return new MemoryUsers(events); }
