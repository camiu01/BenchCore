<!--
	@file TranslationFields.svelte
	@brief Optional English translation fields for the post editor.
-->
<script lang="ts">
	import { t } from '../i18n/t.svelte.js';
	interface Props {
		titleEn: string;
		descriptionEn: string;
		contentEn: string;
	}
	let {
		titleEn = $bindable(),
		descriptionEn = $bindable(),
		contentEn = $bindable()
	}: Props = $props();
</script>

<details class="translation-fields" open={Boolean(titleEn || descriptionEn || contentEn)}>
	<summary class="field-label">{t('editor.translation.summary')}</summary>
	<p class="field-help">{t('editor.translation.help')}</p>
	<div>
		<label class="field-label" for="titleEn">{t('editor.field.title')}</label>
		<input class="field-input" id="titleEn" name="titleEn" lang="en" bind:value={titleEn} />
	</div>
	<div>
		<label class="field-label" for="descriptionEn">{t('editor.field.description')}</label>
		<input
			class="field-input"
			id="descriptionEn"
			name="descriptionEn"
			lang="en"
			bind:value={descriptionEn}
		/>
	</div>
	<div>
		<label class="field-label" for="contentEn">{t('editor.field.content')}</label>
		<textarea class="field-input" id="contentEn" name="contentEn" lang="en" bind:value={contentEn}
		></textarea>
	</div>
</details>

<style>
	.translation-fields {
		display: grid;
		gap: 1rem;
	}
	.translation-fields summary {
		cursor: pointer;
	}
</style>
