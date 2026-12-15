/**
 * @file sql-posts-release.test.ts
 * @brief SQL post projections, lookups, optimistic media writes and generated-field protection.
 */
import { describe, expect, it } from 'vitest';
import { createDrizzlePosts, createDrizzleTags } from '../src/db/drizzle.js';
import { sqlFixture } from './sql-fixture.js';

const now = new Date('2026-01-01T00:00:00Z');
const row = ['post', 'fixture', 'Fixture', '', 'Markdown', '<p>Markdown</p>', null, null, 'public', 'published',
	null, now.toISOString(), null, 'fixture', now.toISOString(), now.toISOString()];
const fields = { id: 'post', slug: 'fixture', title: 'Fixture', description: '', contentMarkdown: 'Markdown',
	contentHtml: '<p>Markdown</p>', coverImage: null, status: 'published' as const, authorId: null, publishedAt: now };

/** @brief Wires real Drizzle post persistence to the capturing driver. @param replies Driver values. @return Repositories and SQL capture. */
function fixture(replies: unknown[][][] = []) {
	const captured = sqlFixture(replies);
	return { ...captured, posts: createDrizzlePosts(captured.db, createDrizzleTags(captured.db)) };
}

describe('post SQL release contracts', () => {
	it('never writes generated vectors or replaces identity and creation time during updates', async () => {
		const capture = fixture([[row], [row], []]);
		expect((await capture.posts.create({ ...fields, searchVector: 'must-not-write' })).id).toBe('post');
		expect((await capture.posts.update('post', { id: 'changed-id', createdAt: new Date('2000-01-01'),
			searchVector: 'must-not-write', title: 'Changed' }))?.id).toBe('post');
		expect(await capture.posts.update('missing', { title: 'Missing' })).toBeNull();
		expect(capture.queries[0]?.params).not.toContain('must-not-write');
		expect(capture.queries[1]?.params).not.toContain('changed-id');
		expect(capture.queries[1]?.params).not.toContain('must-not-write');
		await expect(fixture().posts.create(fields)).rejects.toThrow('no row');
	});

	it('distinguishes UUID and slug queries and handles delete success and absence', async () => {
		const capture = fixture([[row], [row], [['post']], []]);
		expect((await capture.posts.findById('post'))?.slug).toBe('fixture');
		expect((await capture.posts.findBySlug('fixture'))?.id).toBe('post');
		expect(capture.queries[0]?.sql).toContain('"posts"."id" =');
		expect(capture.queries[1]?.sql).toContain('"posts"."slug" =');
		expect(await capture.posts.remove('post')).toBe(true);
		expect(await capture.posts.remove('post')).toBe(false);
		expect(await fixture().posts.findById('missing')).toBeNull();
		expect(await fixture().posts.findBySlug('missing')).toBeNull();
	});

	it('batches tag attachment for graph/all views and does not lose untagged rows', async () => {
		const capture = fixture([[row], [['post', 'Network'], ['post', 'Circuit']], [row], []]);
		expect((await capture.posts.listGraph(now))[0]?.tags).toEqual(['Circuit', 'Network']);
		expect((await capture.posts.listAll())[0]?.tags).toEqual([]);
		expect(capture.queries[0]?.params).toContain('published');
		expect(capture.queries[1]?.sql).toContain('inner join "tags"');
	});

	it('bounds suggestions and keeps their projections free of bodies', async () => {
		const capture = fixture([[['post', 'fixture', 'Fixture'], ['other', 'other', 'Other']],
			[['post', 'Network'], ['post', 'Circuit']], []]);
		expect(await capture.posts.listSuggestions(200)).toEqual([
			{ id: 'post', slug: 'fixture', title: 'Fixture', tags: ['Circuit', 'Network'] },
			{ id: 'other', slug: 'other', title: 'Other', tags: [] }
		]);
		expect(await capture.posts.listSuggestions(200)).toEqual([]);
		expect(capture.queries[0]?.sql).not.toContain('content_markdown');
		expect(capture.queries[0]?.params).toContain(200);
	});

	it('keeps media and backlink scans parameterized without replacing wildcard semantics', async () => {
		const capture = fixture();
		await capture.posts.listMediaCandidates('opaque-key.png');
		await capture.posts.listBacklinkCandidates('under_score');
		expect(capture.queries[0]?.sql).toContain('position(');
		expect(capture.queries[0]?.params).toContain('opaque-key.png');
		expect(capture.queries[1]?.params).toContain('%under\\_score%');
	});

	it('uses publication privacy for categories but permits protected draft counts', async () => {
		const capture = fixture([[['Research', 2], [null, 1]], [], [['post']]]);
		expect(await capture.posts.listCategories()).toEqual([{ name: 'Research', count: 2 }]);
		expect(await capture.posts.listCategories(true)).toEqual([]);
		expect(await capture.posts.replaceCategory('Research', null)).toBe(1);
		expect(capture.queries[0]?.params).toContain('published');
		expect(capture.queries[1]?.params).not.toContain('published');
	});

	it('compares media-reference versions and signals conflicts without claiming a partial success', async () => {
		const patch = { id: 'post', expectedUpdatedAt: now, contentMarkdown: 'New', contentHtml: '<p>New</p>', contentMarkdownEn: null, coverImage: null };
		const capture = fixture([[['post']]]);
		expect(await capture.posts.updateMediaReferences([patch])).toBe(true);
		expect(capture.queries[0]?.sql).toContain('"posts"."updated_at" =');
		expect(await fixture().posts.updateMediaReferences([patch])).toBe(false);
		expect(await fixture().posts.updateMediaReferences([])).toBe(true);
	});
});
