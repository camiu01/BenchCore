<!-- @file +page.svelte @brief Terms of use for accounts, comments and published content. -->
<script lang="ts">
	import type { PageData } from './$types';
	import InformationPage from '../../lib/components/InformationPage.svelte';
	import { INFO_PAGES } from '../../lib/info-pages.js';
	let { data }: { data: PageData } = $props();
</script>

<InformationPage
	content={INFO_PAGES.terms}
	siteBase={data.siteBase}
	sessionRole={data.sessionRole}
/>
