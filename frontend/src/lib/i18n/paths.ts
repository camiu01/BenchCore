/**
 * @file paths.ts
 * @brief Language in the URL for public pages: `/…` is Italian, `/en/…` is English.
 */
import type { Locale } from './locale.js';

/** Language served by unprefixed public URLs. */
export const URL_DEFAULT_LOCALE: Locale = 'it';

const PUBLIC = /^\/(?:posts|tags|graph|about|help|privacy|terms|cookies|newsletter)?(?:[/?#]|$)/;

/**
 * @brief Tells whether a site path belongs to the public, language-addressed pages.
 * @param path Unprefixed site path, optionally with query or hash.
 * @return True for public reading pages.
 */
export function isLocalizedPath(path: string): boolean {
	return PUBLIC.test(path) && !path.startsWith('/newsletter/');
}

/**
 * @brief Splits an incoming pathname into its URL language and the unprefixed route path.
 * @param pathname Request pathname.
 * @return The URL language (null outside public pages) and the route path.
 */
export function splitLocalePath(pathname: string): { locale: Locale | null; path: string } {
	const english = pathname === '/en' || pathname.startsWith('/en/');
	const path = english ? pathname.slice(3) || '/' : pathname;
	if (!isLocalizedPath(path)) return { locale: null, path: pathname };
	return { locale: english ? 'en' : URL_DEFAULT_LOCALE, path };
}

/**
 * @brief Points a site link at the given language's version of a public page.
 * @param href Unprefixed site link; external, private and API links pass through.
 * @param locale Target language.
 * @return The language-addressed link.
 */
export function localizeHref(href: string, locale: Locale): string {
	if (locale === URL_DEFAULT_LOCALE || !href.startsWith('/') || href.startsWith('//')) return href;
	if (!isLocalizedPath(href)) return href;
	return href === '/' ? '/en' : /^\/[?#]/.test(href) ? `/en${href.slice(1)}` : `/en${href}`;
}
