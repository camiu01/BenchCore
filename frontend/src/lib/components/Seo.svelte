<!-- @file Seo.svelte @brief Engineering-log page and presentation component. -->
<script lang="ts">
	import { page } from '$app/state';
	import { PROJECT_NAME } from '../branding.js';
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
	}

	let {
		title,
		description,
		canonical,
		image = null,
		noindex = false,
		type = 'article',
		publishedTime = null,
		modifiedTime = null
	}: Props = $props();

	/** Post cover when present, else the site-wide card served from static/. */
	const ogImage = $derived(image ?? new URL('/og-default.png', canonical ?? page.url.origin).href);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	{#if noindex}
		<meta name="robots" content="noindex, nofollow" />
	{/if}
	{#if canonical}
		<link rel="canonical" href={canonical} />
		<meta property="og:url" content={canonical} />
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
</svelte:head>
