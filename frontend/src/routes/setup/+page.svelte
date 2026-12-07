<!-- @file +page.svelte @brief Operator-authorized one-time administrator setup form. -->
<script lang="ts">
	import DocShell from '../../lib/components/DocShell.svelte';
	import Seo from '../../lib/components/Seo.svelte';
	import { t } from '../../lib/i18n/t.svelte.js';
	import type { ActionData, PageData } from './$types';
	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<Seo
	title={t('setup.title')}
	description={t('setup.description')}
	canonical="{data.siteBase}/setup"
/>
<DocShell
	docId="FORM: BENCHCORE // REF: SETUP"
	title={t('setup.title')}
	sub={t('setup.description')}
	nav={[
		{ href: '/', label: '[01] index' },
		{ href: '/login', label: '[02] login' }
	]}
	footerLeft="SETUP: ONE-TIME"
	footerRight="OPERATOR AUTHORIZATION"
>
	<main>
		<article class="record">
			<p>{t('setup.instructions')}</p>
			<p class="field-help">{t('setup.storage')}</p>
			{#if form?.error}<p class="error-stamp" role="alert">{form.error}</p>{/if}
			<form method="POST" class="form-grid">
				<label class="field-label" for="token">{t('setup.token')}</label>
				<input
					class="field-input"
					id="token"
					name="token"
					type="password"
					required
					minlength="64"
					maxlength="64"
					pattern={'[a-f0-9]{64}'}
					autocomplete="off"
					spellcheck="false"
				/>
				<label class="field-label" for="name">{t('auth.register.name')}</label>
				<input
					class="field-input"
					id="name"
					name="name"
					required
					maxlength="200"
					autocomplete="name"
				/>
				<label class="field-label" for="username">{t('auth.register.username')}</label>
				<input
					class="field-input"
					id="username"
					name="username"
					required
					minlength="3"
					maxlength="32"
					pattern={'[a-zA-Z][a-zA-Z0-9_\\-]{2,31}'}
					autocomplete="username"
				/>
				<label class="field-label" for="email">{t('auth.register.email')}</label>
				<input
					class="field-input"
					id="email"
					name="email"
					type="email"
					required
					maxlength="254"
					autocomplete="email"
				/>
				<label class="field-label" for="password">{t('auth.register.password')}</label>
				<input
					class="field-input"
					id="password"
					name="password"
					type="password"
					required
					minlength="8"
					maxlength="200"
					autocomplete="new-password"
				/>
				<label class="field-label" for="confirmation">{t('auth.register.confirmation')}</label>
				<input
					class="field-input"
					id="confirmation"
					name="confirmation"
					type="password"
					required
					minlength="8"
					maxlength="200"
					autocomplete="new-password"
				/>
				<button class="btn btn-accent" type="submit">{t('setup.submit')}</button>
			</form>
		</article>
	</main>
</DocShell>
