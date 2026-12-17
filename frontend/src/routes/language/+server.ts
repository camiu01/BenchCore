/**
 * @file +server.ts
 * @brief Stores the visitor's language choice in a first-party cookie and returns to the page.
 */
import { redirect } from '@sveltejs/kit';
import {
	DEFAULT_LOCALE,
	LOCALE_COOKIE,
	LOCALE_COOKIE_MAX_AGE,
	isLocale
} from '../../lib/i18n/locale.js';
import { safeLocalPath } from '../../lib/server/local-path.js';
import { localizeHref, splitLocalePath } from '../../lib/i18n/paths.js';
import type { RequestHandler } from './$types';

/**
 * @brief Saves the chosen language for one year, then redirects to a local path.
 * @param event Same-origin form post carrying `lang` and `return`.
 * @return A 303 redirect.
 */
export const POST: RequestHandler = async ({ request, cookies, url }) => {
	const form = await request.formData();
	const lang = form.get('lang');
	const chosen = isLocale(lang) ? lang : DEFAULT_LOCALE;
	cookies.set(LOCALE_COOKIE, chosen, {
		path: '/',
		maxAge: LOCALE_COOKIE_MAX_AGE,
		sameSite: 'lax',
		httpOnly: true,
		secure: url.protocol === 'https:'
	});
	const target = safeLocalPath(form.get('return'));
	const { locale, path } = splitLocalePath(target.split('?')[0] ?? '/');
	const query = target.includes('?') ? target.slice(target.indexOf('?')) : '';
	redirect(303, locale === null ? target : localizeHref(path + query, chosen));
};
