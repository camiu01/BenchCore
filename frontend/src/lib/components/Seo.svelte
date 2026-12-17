<!-- @file Seo.svelte @brief Engineering-log page and presentation component. -->
<script lang="ts">
	import { page } from '$app/state';
	import { PROJECT_NAME } from '../branding.js';
	import { localizeHref } from '../i18n/paths.js';
	import { currentLocale } from '../i18n/t.svelte.js';
	/**
	 * Reusable SEO head block: title, description, canonical,
	 * Open Graph and Twitter/X card metadata.
	 */
	interface Props {
		title: string;
		description: string;
		canonical?: string;
		image?: string | null;
		noindex?: boolean;
		type?: 'article' | 'website';
		publishedTime?: string | null;
		modifiedTime?: string | null;
		/** Article headline and author for BlogPosting structured data. */
		headline?: string;
		author?: string | null;
	}

	let {
		title,
		description,
		canonical,
		image = null,
		noindex = false,
		type = 'article',
		publishedTime = null,
		modifiedTime = null,
		headline = title,
		author = null
	}: Props = $props();

	/** Same page in each language; the canonical follows the language being shown. */
	const alternates = $derived.by(() => {
		if (!canonical) return null;
		const url = new URL(canonical);
		const it = localizeHref(url.pathname + url.search, 'it');
		const en = localizeHref(it, 'en');
		if (en === it) return null;
		return { it: url.origin + (it === '/' ? '' : it), en: url.origin + en };
	});
	const canonicalHref = $derived(alternates ? alternates[currentLocale()] : canonical);

	/** Post cover when present, else the site-wide card served from static/. */
	const ogImage = $derived(image ?? new URL('/og-default.png', canonical ?? page.url.origin).href);

	/** schema.org BlogPosting for articles; "<" is escaped so text cannot close the script. */
	const jsonLd = $derived(
		type === 'article' && publishedTime
			? `<script type="application/ld+json">${JSON.stringify({
					'@context': 'https://schema.org',
					'@type': 'BlogPosting',
					headline,
					description,
					image: ogImage,
					datePublished: publishedTime,
					dateModified: modifiedTime ?? publishedTime,
					inLanguage: currentLocale(),
					...(canonicalHref ? { url: canonicalHref, mainEntityOfPage: canonicalHref } : {}),
					...(author ? { author: { '@type': 'Person', name: author } } : {}),
					publisher: { '@type': 'Organization', name: PROJECT_NAME }
				}).replace(/</g, '\\u003c')}<` + `/script>`
			: null
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<meta name="robots" content="noindex, nofollow" />
	{/if}
	{#if canonicalHref}
		<link rel="canonical" href={canonicalHref} />
		<meta property="og:url" content={canonicalHref} />
	{/if}
	{#if alternates}
		<link rel="alternate" hreflang="it" href={alternates.it} />
		<link rel="alternate" hreflang="en" href={alternates.en} />
		<link rel="alternate" hreflang="x-default" href={alternates.it} />
	{/if}
	<meta property="og:type" content={type} />
	<meta property="og:site_name" content={PROJECT_NAME} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	{#if type === 'article' && publishedTime}
		<meta property="article:published_time" content={publishedTime} />
	{/if}
	{#if type === 'article' && modifiedTime}
		<meta property="article:modified_time" content={modifiedTime} />
	{/if}
	<meta property="og:image" content={ogImage} />
	{#if image === null}
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
	{/if}
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:title" content={title} />
	<meta name="twitter:description" content={description} />
	<meta name="twitter:image" content={ogImage} />
	{#if jsonLd}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html jsonLd}
	{/if}
</svelte:head>
