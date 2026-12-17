/**
 * @file paths.ts
 * @brief Language in the URL for public pages: `/…` is English, `/it/…` is Italian.
 */
import { DEFAULT_LOCALE } from './locale.js';
import type { Locale } from './locale.js';

/** Language served under its own URL prefix; the default language stays unprefixed. */
export const PREFIXED_LOCALE: Locale = 'it';
const PREFIX = `/${PREFIXED_LOCALE}`;

const PUBLIC = /^\/(?:posts|tags|graph|about|help|privacy|terms|cookies|newsletter)?(?:[/?#]|$)/;

/**
 * @brief Tells whether a site path belongs to the public, language-addressed pages.
 * @param path Unprefixed site path, optionally with query or hash.
 * @return True for public reading pages; newsletter token pages stay language-neutral.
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
	const prefixed = pathname === PREFIX || pathname.startsWith(`${PREFIX}/`);
	const path = prefixed ? pathname.slice(PREFIX.length) || '/' : pathname;
	if (!isLocalizedPath(path)) return { locale: null, path: pathname };
	return { locale: prefixed ? PREFIXED_LOCALE : DEFAULT_LOCALE, path };
}

/**
 * @brief Points a site link at the given language's version of a public page.
 * @param href Unprefixed site link; external, private and API links pass through.
 * @param locale Target language.
 * @return The language-addressed link.
 */
export function localizeHref(href: string, locale: Locale): string {
	if (locale !== PREFIXED_LOCALE || !href.startsWith('/') || href.startsWith('//')) return href;
	if (!isLocalizedPath(href)) return href;
	if (href === '/') return PREFIX;
	return /^\/[?#]/.test(href) ? `${PREFIX}${href.slice(1)}` : `${PREFIX}${href}`;
}
