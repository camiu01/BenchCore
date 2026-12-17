/**
 * @file seo.test.ts
 * @brief Server-rendered Open Graph and Twitter cards, escaped text and article dates.
 */
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Seo from '../src/lib/components/Seo.svelte';

describe('SSR social metadata', () => {
	it('includes canonical cards, cover and article timestamps before hydration', () => {
		const { head } = render(Seo, {
			props: {
				title: 'Circuits < signals',
				description: 'Research & measurements',
				canonical: 'https://canonical.example/posts/circuits',
				image: 'https://canonical.example/api/media/cover.png',
				publishedTime: '2026-01-01T00:00:00Z',
				modifiedTime: '2026-10-19T00:00:00Z'
			}
		});
		expect(head).toContain('property="og:type" content="article"');
		expect(head).toContain('property="og:title" content="Circuits &lt; signals"');
		expect(head).toContain('name="twitter:card" content="summary_large_image"');
		expect(head).toContain(
			'property="og:image" content="https://canonical.example/api/media/cover.png"'
		);
		expect(head).toContain(
			'name="twitter:image" content="https://canonical.example/api/media/cover.png"'
		);
		expect(head).toContain('property="article:published_time" content="2026-01-01T00:00:00Z"');
		expect(head).toContain('property="article:modified_time" content="2026-10-19T00:00:00Z"');
	});
	it('emits escaped BlogPosting structured data for articles only', () => {
		const { head } = render(Seo, {
			props: {
				title: 'Circuits | BenchCore',
				headline: 'Circuits </script><script>alert(1)</script>',
				description: 'Research',
				canonical: 'https://canonical.example/posts/circuits',
				publishedTime: '2026-01-01T00:00:00Z',
				author: 'Ada'
			}
		});
		const json = head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
		expect(json).toBeDefined();
		expect(json).not.toContain('<');
		const data = JSON.parse(json!);
		expect(data['@type']).toBe('BlogPosting');
		expect(data.headline).toBe('Circuits </script><script>alert(1)</script>');
		expect(data.author).toEqual({ '@type': 'Person', name: 'Ada' });
		expect(data.dateModified).toBe('2026-01-01T00:00:00Z');
		const site = render(Seo, { props: { title: 'Tags', description: 'x', type: 'website' } });
		expect(site.head).not.toContain('application/ld+json');
	});
	it('falls back to the site card without article dates for tag archives', () => {
		const { head } = render(Seo, {
			props: {
				title: 'Engineering',
				description: 'Engineering posts',
				type: 'website',
				canonical: 'https://canonical.example/tags/engineering?page=2',
				publishedTime: '2026-01-01T00:00:00Z'
			}
		});
		expect(head).toContain('property="og:type" content="website"');
		expect(head).toContain('name="twitter:card" content="summary_large_image"');
		expect(head).toContain(
			'rel="canonical" href="https://canonical.example/tags/engineering?page=2"'
		);
		expect(head).toContain(
			'property="og:image" content="https://canonical.example/og-default.png"'
		);
		expect(head).toContain('property="og:image:width" content="1200"');
		expect(head).not.toContain('article:published_time');
	});
});
