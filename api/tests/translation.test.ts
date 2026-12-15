/**
 * @file translation.test.ts
 * @brief Locale-aware post text: English translation served when present, original otherwise.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { PostServiceDeps } from '../src/posts/post-service.js';
import { createPost, getPublishedPost, listPublishedPosts, updatePost } from '../src/posts/post-service.js';
import { imageUsage } from '../src/media/deletion-service.js';
import { createTestRepos, type TestRepos } from './helpers.js';

let repos: TestRepos;
let deps: PostServiceDeps;

beforeEach(() => {
	repos = createTestRepos();
	deps = { posts: repos.posts, tags: repos.tags, users: repos.users };
});

/**
 * @brief Seeds one published Italian post with an English translation.
 * @return The created post id.
 */
async function seedTranslated(): Promise<string> {
	const post = await createPost(deps, {
		title: 'Ciao', slug: 'ciao', description: 'Descrizione', status: 'published',
		publishedAt: '2020-01-01T00:00:00Z', contentMarkdown: 'Testo italiano',
		titleEn: 'Hello', descriptionEn: 'Description', contentMarkdownEn: 'English text'
	});
	return post.id;
}

describe('post translations', () => {
	it('serves the English text to English readers', async () => {
		await seedTranslated();
		const post = await getPublishedPost({ ...deps, locale: 'en' }, 'ciao');
		expect(post?.title).toBe('Hello');
		expect(post?.description).toBe('Description');
		expect(post?.contentHtml).toContain('English text');
		const list = await listPublishedPosts({ ...deps, locale: 'en' });
		expect(list.items[0]?.title).toBe('Hello');
	});

	it('serves the original text to Italian readers and when no locale is known', async () => {
		await seedTranslated();
		expect((await getPublishedPost({ ...deps, locale: 'it' }, 'ciao'))?.contentHtml).toContain('Testo italiano');
		expect((await getPublishedPost(deps, 'ciao'))?.title).toBe('Ciao');
	});

	it('falls back to the original text field by field', async () => {
		await createPost(deps, {
			title: 'Solo titolo', slug: 'parziale', status: 'published', publishedAt: '2020-01-01T00:00:00Z',
			contentMarkdown: 'Corpo italiano', titleEn: 'Title only'
		});
		const post = await getPublishedPost({ ...deps, locale: 'en' }, 'parziale');
		expect(post?.title).toBe('Title only');
		expect(post?.contentHtml).toContain('Corpo italiano');
	});

	it('keeps the translation on unrelated updates and clears it with blank text', async () => {
		const id = await seedTranslated();
		await updatePost(deps, id, { title: 'Ciao di nuovo' });
		expect((await repos.posts.findById(id))?.contentMarkdownEn).toBe('English text');
		await updatePost(deps, id, { titleEn: '', descriptionEn: ' ', contentMarkdownEn: null });
		const row = await repos.posts.findById(id);
		expect([row?.titleEn, row?.descriptionEn, row?.contentMarkdownEn]).toEqual([null, null, null]);
	});

	it('counts images used only by the translation as references', async () => {
		const key = 'a'.repeat(32) + '.png';
		await createPost(deps, {
			title: 'Immagine', slug: 'immagine', contentMarkdown: 'Nessuna immagine',
			contentMarkdownEn: `![shot](/api/media/${key})`
		});
		expect((await imageUsage(repos.posts, key)).rows).toHaveLength(1);
	});
});
