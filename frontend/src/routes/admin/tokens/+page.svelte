<!-- @file +page.svelte @brief Personal API token ledger with one-time token display. -->
<script lang="ts">
	import DocShell from '../../../lib/components/DocShell.svelte';
	import Seo from '../../../lib/components/Seo.svelte';
	import { t } from '../../../lib/i18n/t.svelte.js';
	import type { ActionData, PageData } from './$types';
	let { data, form }: { data: PageData; form: ActionData } = $props();
	const nav = $derived([
		{ href: '/admin', label: `[01] ${t('admin.nav.admin')}` },
		...(data.user?.role === 'admin'
			? [{ href: '/admin/audit', label: `[02] ${t('security.audit')}` }]
			: [])
	]);
</script>

<Seo
	title={t('security.tokens.title')}
	description={t('security.tokens.description')}
	canonical="{data.siteBase}/admin/tokens"
/>
<DocShell
	docId="FORM: BENCHCORE-2026 // REF: TOKENS"
	title={t('security.tokens.heading')}
	sub={t('security.tokens.sub')}
	{nav}
	footerLeft={t('security.tokens.count', { count: data.items.length })}
	footerRight={data.online ? t('admin.api.linked') : t('admin.api.offline')}
>
	<main>
		{#if form && 'error' in form}<p class="error-stamp" role="alert">{form.error}</p>{/if}
		{#if !data.online}<p class="error-stamp" role="alert">{t('security.tokens.offline')}</p>{/if}
		{#if form && 'token' in form}
			<article class="record" role="status">
				<p class="summary">{t('security.tokens.copyOnce')}</p>
				<input
					class="field-input"
					readonly
					value={form.token}
					aria-label={t('security.tokens.heading')}
				/>
			</article>
		{/if}
		<p class="summary">{t('security.tokens.endpoint')}: <code>{data.endpoint}</code></p>
		{#each data.items as token (token.id)}
			<article class="record">
				<div class="record-header">
					<span class="record-title">{token.name}</span><span class="stamp">
						{token.scope === 'admin'
							? t('security.tokens.scopeAdmin')
							: t('security.tokens.scopeRead')}
					</span>
				</div>
				<p class="summary">
					{token.ownerName} · {t('security.tokens.created', { date: token.createdAt.slice(0, 10) })} ·
					{token.lastUsedAt
						? t('security.tokens.lastUsed', { date: token.lastUsedAt.slice(0, 10) })
						: t('security.tokens.neverUsed')}
				</p>
				<form method="POST" action="?/revoke" class="btn-row">
					<input type="hidden" name="id" value={token.id} />
					<button class="btn" type="submit">{t('security.tokens.revoke')}</button>
				</form>
			</article>
		{:else}
			{#if data.online}<p class="summary">{t('security.tokens.empty')}</p>{/if}
		{/each}
		<article class="record">
			<h2 class="record-title">{t('security.tokens.createTitle')}</h2>
			<form method="POST" action="?/create" class="form-grid">
				<label class="field-label" for="tokenName">{t('security.tokens.name')}</label>
				<input
					class="field-input"
					id="tokenName"
					name="name"
					required
					maxlength="80"
					autocomplete="off"
				/>
				<label class="field-label" for="tokenScope">{t('security.tokens.scope')}</label>
				<select class="field-input" id="tokenScope" name="scope">
					<option value="read">{t('security.tokens.scopeRead')}</option>
					<option value="admin">{t('security.tokens.scopeAdmin')}</option>
				</select>
				<div class="btn-row">
					<button class="btn btn-accent" type="submit">{t('security.tokens.create')}</button>
				</div>
			</form>
		</article>
	</main>
</DocShell>
