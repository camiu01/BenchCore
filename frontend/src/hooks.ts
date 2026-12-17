/**
 * @file hooks.ts
 * @brief Serves Italian public pages under /it without duplicating routes.
 */
import type { Reroute } from '@sveltejs/kit/hooks';
import { PREFIXED_LOCALE, splitLocalePath } from './lib/i18n/paths.js';

/** @brief Maps /it/… public URLs onto their shared route. @param input URL. @return Route path. */
export const reroute: Reroute = ({ url }) => {
	const { locale, path } = splitLocalePath(url.pathname);
	return locale === PREFIXED_LOCALE && path !== url.pathname ? path : undefined;
};
