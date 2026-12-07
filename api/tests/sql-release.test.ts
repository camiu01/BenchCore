/**
 * @file sql-release.test.ts
 * @brief Recovery, account and engagement SQL boundary regressions for the release candidate.
 */
import { describe, expect, it } from 'vitest';
import { sqlFixture } from './sql-fixture.js';
import { createDrizzleUsers, createDrizzleSessions, createDrizzleTags } from '../src/db/drizzle.js';
import { createDrizzleComments, createDrizzleLikes } from '../src/db/drizzle-engagement.js';
import { createDrizzleMedia } from '../src/db/drizzle-media.js';
import { probeDatabase } from '../src/db/diagnostics.js';

const user = ['owner', 'owner@example.test', 'owner', 'hash', 'Owner', 'admin', true, 0, '2026-01-01T00:00:00Z'];
const fields = { id: 'owner', email: 'owner@example.test', username: 'OWNER', name: 'Owner', role: 'admin', passwordHash: 'hash' };

describe('release SQL contracts', () => {
	it('checks setup marker and every legacy administrator before allowing a claim', async () => {
		for (const [marker, admins, expected] of [[[], [], true], [[['bootstrap']], [], false], [[], [['owner']], false]] as const) {
			const fixture = sqlFixture([marker.map((row) => [...row]), admins.map((row) => [...row])]);
			expect(await createDrizzleUsers(fixture.db).canBootstrap()).toBe(expected);
			expect(fixture.queries[0]?.sql).toContain('"installation_state"');
			expect(fixture.queries[1]?.params).toContain('admin');
			expect(fixture.queries.every((query) => query.sql.includes('limit'))).toBe(true);
		}
	});

	it('serializes bootstrap with account writers, then creates marker and audit in the transaction', async () => {
		const fixture = sqlFixture([[], [], [], [['owner']], [], []]);
		expect(await createDrizzleUsers(fixture.db).bootstrap(fields)).toBe(true);
		expect(fixture.queries[0]?.sql).toBe('lock table users in share row exclusive mode');
		expect(fixture.queries[3]?.params).toContain('owner');
		expect(fixture.queries[4]?.sql).toContain('insert into "installation_state"');
		expect(fixture.queries[5]?.sql).toContain('insert into "security_events"');
		expect(fixture.queries[5]?.params).not.toContain('hash');
		for (const replies of [[[], [['bootstrap']], []], [[], [], [['owner']]], [[], [], [], []]]) {
			expect(await createDrizzleUsers(sqlFixture(replies).db).bootstrap(fields)).toBe(false);
		}
		expect(await createDrizzleUsers(sqlFixture().db).bootstrap({ ...fields, role: 'reader' })).toBe(false);
	});

	it('normalizes account identity and returns only explicit page projections', async () => {
		const fixture = sqlFixture([[user], [user], [user], [user], [], [user], [[1]]]);
		const users = createDrizzleUsers(fixture.db);
		expect((await users.findByUsername('OWNER'))?.username).toBe('owner');
		expect((await users.findByEmail('OWNER@EXAMPLE.TEST'))?.id).toBe('owner');
		expect((await users.findById('owner'))?.id).toBe('owner');
		expect((await users.create(fields)).id).toBe('owner');
		const page = await users.listPage(25, 0);
		expect(page.total).toBe(1);
		expect(page.items).toHaveLength(1);
		expect(fixture.queries[0]?.params).toContain('owner');
		expect(fixture.queries[1]?.params).toContain('owner@example.test');
	});

	it('handles missing identities, failed inserts and empty pages without inventing users', async () => {
		const users = createDrizzleUsers(sqlFixture().db);
		expect(await users.findById('missing')).toBeNull();
		expect(await users.findByUsername('missing')).toBeNull();
		expect(await users.findByEmail('missing@example.test')).toBeNull();
		await expect(users.create(fields)).rejects.toThrow('no row');
		expect(await users.listPage(25, 0)).toEqual({ items: [], total: 0 });
	});

	it('revokes sessions with epoch compare-and-swap and consumes recovery tokens once', async () => {
		const fixture = sqlFixture([[['owner']], [], [], [], [], [['owner']], [['owner']], [], [], []]);
		const users = createDrizzleUsers(fixture.db);
		expect(await users.revokeSessions('owner', 0)).toBe(true);
		await users.createPasswordReset('owner', 'token-digest', new Date());
		expect(await users.resetPassword('token-digest', 'new-hash', new Date())).toBe(true);
		expect(fixture.queries.some((query) => query.sql.includes('delete from "sessions"'))).toBe(true);
		expect(await createDrizzleUsers(sqlFixture().db).revokeSessions('owner', 0)).toBe(false);
		expect(await createDrizzleUsers(sqlFixture().db).resetPassword('missing', 'hash', new Date())).toBe(false);
		expect(await createDrizzleUsers(sqlFixture([[['owner']], []]).db).resetPassword('inactive', 'hash', new Date())).toBe(false);
	});

	it('enforces administrator identity on managed account changes and records success', async () => {
		const denied = createDrizzleUsers(sqlFixture([[], []]).db);
		expect(await denied.manage('missing', 'owner', { role: 'reader' })).toBe('forbidden');
		expect(await createDrizzleUsers(sqlFixture([[], [user], []]).db).manage('owner', 'missing', { isActive: false })).toBeNull();
		const fixture = sqlFixture([[], [user], [user], [user], [], []]);
		expect(await createDrizzleUsers(fixture.db).manage('owner', 'owner', { isActive: true })).toMatchObject({ id: 'owner' });
		expect(fixture.queries.some((query) => query.sql.includes('delete from "sessions"'))).toBe(true);
	});

	it('persists and resolves sessions while preserving their epoch and expiry', async () => {
		const row = ['session', 'token-digest', 0, 'owner', '2099-01-01T00:00:00Z', '2026-01-01T00:00:00Z'];
		const fixture = sqlFixture([[row], [[...row, ...user]], [], [row]]);
		const sessions = createDrizzleSessions(fixture.db);
		expect((await sessions.create({ id: 'session', userId: 'owner', tokenHash: 'token-digest', expiresAt: new Date('2099-01-01') })).id).toBe('session');
		expect((await sessions.findByTokenHash('token-digest'))?.user.id).toBe('owner');
		await sessions.deleteByTokenHash('token-digest');
		expect(await sessions.deleteExpired(new Date())).toBe(1);
		expect(await createDrizzleSessions(sqlFixture().db).findByTokenHash('missing')).toBeNull();
		await expect(createDrizzleSessions(sqlFixture().db).create({ id: 'session', userId: 'owner',
			tokenHash: 'digest', expiresAt: new Date() })).rejects.toThrow('no row');
	});

	it('keeps comments pending by default and bounds moderation lookahead', async () => {
		const comment = ['comment', 'post', 'Reader', 'Message', 'pending', '2026-01-01T00:00:00Z'];
		const fixture = sqlFixture([[comment], [comment], [comment], [comment], [comment], [['comment']], [[2]]]);
		const comments = createDrizzleComments(fixture.db);
		expect((await comments.create({ id: 'comment', postId: 'post', authorName: 'Reader', content: 'Message' })).status).toBe('pending');
		await comments.listApproved('post');
		await comments.listByStatus('pending', 101);
		await comments.listByStatus(undefined);
		expect((await comments.setStatus('comment', 'approved'))?.id).toBe('comment');
		expect(await comments.remove('comment')).toBe(true);
		expect(await comments.countPending()).toBe(2);
		expect(fixture.queries[1]?.params).toContain(101);
		const empty = createDrizzleComments(sqlFixture().db);
		expect(await empty.setStatus('missing', 'rejected')).toBeNull();
		expect(await empty.remove('missing')).toBe(false);
		expect(await empty.countPending()).toBe(0);
		await expect(empty.create({ id: 'missing', postId: 'post', authorName: 'Reader', content: 'Body' })).rejects.toThrow('no row');
	});

	it('serializes per-voter toggles and counts without exposing the voter digest', async () => {
		const fixture = sqlFixture([[], [], [], [], [['post']], [['post']], [[2]]]);
		const likes = createDrizzleLikes(fixture.db);
		expect(await likes.toggle('post', 'voter-digest')).toBe(true);
		expect(await likes.toggle('post', 'voter-digest')).toBe(false);
		expect(await likes.has('post', 'voter-digest')).toBe(true);
		expect(await likes.count('post')).toBe(2);
		expect(fixture.queries[0]?.sql).toContain('pg_advisory_xact_lock');
		expect(await createDrizzleLikes(sqlFixture().db).has('post', 'missing')).toBe(false);
		expect(await createDrizzleLikes(sqlFixture().db).count('post')).toBe(0);
	});

	it('probes media without blob bytes and keeps tag mutations parameterized', async () => {
		const fixture = sqlFixture([[], [], [], [['tag']], [['tag']], [['Circuit']], []]);
		await createDrizzleMedia(fixture.db).probe!();
		expect(fixture.queries[0]?.sql).not.toContain('"data"');
		const tags = createDrizzleTags(fixture.db);
		await tags.list();
		expect(await tags.updateColor('tag', '#000000')).toBeNull();
		expect(await tags.remove('tag')).toBe(true);
		await tags.setPostTags('post', []);
		expect(await tags.getPostTagNames('post')).toEqual(['Circuit']);
		await probeDatabase(fixture.db);
		expect(fixture.queries.at(-1)?.sql).toBe('select 1');
	});
});
