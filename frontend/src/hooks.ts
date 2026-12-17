/**
 * @file hooks.ts
 * @brief Serves English public pages under /en without duplicating routes.
 */
import type { Reroute } from '@sveltejs/kit/hooks';
import { splitLocalePath } from './lib/i18n/paths.js';

/** @brief Maps /en/… public URLs onto their shared route. @param input URL. @return Route path. */
export const reroute: Reroute = ({ url }) => {
	const { locale, path } = splitLocalePath(url.pathname);
	return locale === 'en' ? path : undefined;
};
