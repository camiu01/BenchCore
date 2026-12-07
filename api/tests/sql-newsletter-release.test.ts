/**
 * @file sql-newsletter-release.test.ts
 * @brief Durable consent, bounded campaign claims and completion SQL contracts.
 */
import { describe, expect, it } from 'vitest';
import { createDrizzleNewsletter } from '../src/db/drizzle-newsletter.js';
import { sqlFixture } from './sql-fixture.js';

describe('newsletter SQL release boundaries', () => {
	it('keeps confirmation single-use and consent-bound with a resend cooldown', async () => {
		const fixture = sqlFixture([[['subscriber']], [], [['subscriber']], []]);
		const repository = createDrizzleNewsletter(fixture.db);
		const input = { id: 'subscriber', email: 'fixture@example.test', tokenHash: 'digest',
			confirmed: false, consentedAt: new Date(), confirmExpiresAt: new Date(), requestedAt: new Date() };
		expect(await repository.request(input)).toBe(true);
		expect(await repository.request(input)).toBe(false);
		expect(await repository.confirm('digest', new Date())).toBe(true);
		expect(await repository.confirm('digest', new Date())).toBe(false);
		expect(fixture.queries[0]?.sql).toContain('on conflict');
		expect(fixture.queries[0]?.sql).toContain('"confirmed" = false');
		expect(fixture.queries[2]?.sql).toContain('"consented_at" is not null');
		expect(fixture.queries[2]?.sql).toContain('"confirm_expires_at" >');
	});

	it('checks current subscriber consent and removes queued recipient data atomically', async () => {
		const fixture = sqlFixture([[], [], [], [[2]], []]);
		const repository = createDrizzleNewsletter(fixture.db);
		expect(await repository.find('missing')).toBeNull();
		await repository.unsubscribe('subscriber');
		expect(await repository.countConfirmed()).toBe(2);
		expect(await repository.countConfirmed()).toBe(0);
		expect(fixture.queries[1]?.sql).toContain('delete from "subscribers"');
		expect(fixture.queries[2]?.params).toContain('skipped');
	});

	it('starts only a draft and snapshots no more than one thousand explicit opt-ins', async () => {
		const fixture = sqlFixture([[['campaign']], [['recipient']], []]);
		expect(await createDrizzleNewsletter(fixture.db).start('campaign')).toBe(true);
		expect(fixture.queries[0]?.params).toContain('draft');
		expect(fixture.queries[1]?.params).toContain(1001);
		expect(fixture.queries[2]?.sql).toContain('insert into "newsletter_deliveries"');
		expect(await createDrizzleNewsletter(sqlFixture([[], []]).db).start('missing')).toBe(false);
		expect(await createDrizzleNewsletter(sqlFixture([[], [['campaign']]]).db).start('existing')).toBe(true);
		expect(await createDrizzleNewsletter(sqlFixture([[['campaign']], []]).db).start('empty')).toBe(true);
		const overflow = sqlFixture([[['campaign']], Array.from({ length: 1001 }, (_, index) => [String(index)])]);
		await expect(createDrizzleNewsletter(overflow.db).start('overflow')).rejects.toThrow('recipient limit');
	});

	it('uses skip-locked five-recipient claims and never reclaims in-flight deliveries', async () => {
		const fixture = sqlFixture([[['delivery', 'subscriber']], [], []]);
		const repository = createDrizzleNewsletter(fixture.db);
		expect(await repository.claim('campaign')).toEqual([{ id: 'delivery', subscriberId: 'subscriber' }]);
		expect(await repository.claim('campaign')).toEqual([]);
		expect(fixture.queries[0]?.sql).toContain('for update skip locked');
		expect(fixture.queries[0]?.params).toContain(5);
		expect(fixture.queries[0]?.params).toContain('queued');
		expect(fixture.queries[1]?.params).toContain('sending');
	});

	it('persists outcomes and completes only exhausted campaigns', async () => {
		const fixture = sqlFixture([[], [['queued', 1], ['sent', 2]], [['sent', 3]], []]);
		const repository = createDrizzleNewsletter(fixture.db);
		await repository.finish('delivery', 'failed');
		expect(await repository.stats('campaign')).toMatchObject({ queued: 1, sent: 2 });
		expect(await repository.stats('campaign')).toEqual({ queued: 0, sending: 0, sent: 3, failed: 0, skipped: 0 });
		expect(fixture.queries.at(-1)?.params).toContain('complete');
	});

	it('lists bounded drafts and distinguishes missing campaign records', async () => {
		const fixture = sqlFixture([[], [], []]);
		const repository = createDrizzleNewsletter(fixture.db);
		await repository.createCampaign({ id: 'campaign', authorId: 'owner', subject: 'Fixture', body: 'Draft',
			status: 'draft', createdAt: new Date() });
		expect(await repository.listCampaigns()).toEqual([]);
		expect(await repository.findCampaign('missing')).toBeNull();
		expect(fixture.queries[1]?.params).toContain(20);
	});
});
