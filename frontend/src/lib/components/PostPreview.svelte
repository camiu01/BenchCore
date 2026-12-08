<!-- @file PostPreview.svelte @brief Focusable sanitized preview with a keyboard return path to the editor. -->
<script lang="ts">
	import { t } from '../i18n/t.svelte.js';

	let { previewHtml }: { previewHtml: string | null } = $props();
</script>

{#if previewHtml !== null}
	<section class="tool-section" aria-labelledby="editor-preview">
		<h2 id="editor-preview" class="section-banner" tabindex="-1">{t('editor.preview.title')}</h2>
		<p class="field-help">{t('editor.preview.note')}</p>
		<a class="btn" href="#content">{t('editor.preview.back')}</a>
		<!-- Preview HTML is sanitized by the API render pipeline. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<div class="record"><div class="record-body">{@html previewHtml}</div></div>
	</section>
{/if}
