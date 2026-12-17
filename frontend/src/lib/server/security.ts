/**
 * @file security.ts
 * @brief Shared security and cache headers for frontend responses.
 */
import type { RequestEvent } from '@sveltejs/kit';
import { splitLocalePath } from '../i18n/paths.js';

/**
 * @brief Applies security headers without replacing SvelteKit's generated CSP.
 * @param response The resolved response.
 * @param event The request URL and method.
 * @return The hardened response.
 */
export function secureResponse(
	response: Response,
	event: Pick<RequestEvent, 'url' | 'request'>
): Response {
	response.headers.set('x-content-type-options', 'nosniff');
	response.headers.set('x-frame-options', 'DENY');
	response.headers.set(
		'referrer-policy',
		event.url.pathname.startsWith('/newsletter/') || event.url.pathname === '/setup'
			? 'same-origin'
			: 'strict-origin-when-cross-origin'
	);
	response.headers.set('permissions-policy', 'camera=(), microphone=(), geolocation=()');
	const path = event.url.pathname;
	if (splitLocalePath(path).locale !== null && !/^\/(?:it\/)?newsletter(?:\/|$)/.test(path)) {
		response.headers.set('cache-control', 'private, no-store');
		const vary = response.headers.get('vary');
		response.headers.set('vary', vary ? `${vary}, Cookie` : 'Cookie');
	}
	if (
		path === '/admin' ||
		path.startsWith('/admin/') ||
		path === '/login' ||
		path === '/logout' ||
		path === '/account' ||
		path.startsWith('/account/') ||
		path === '/register' ||
		path === '/setup' ||
		path === '/forgot-password' ||
		path === '/reset-password' ||
		path === '/newsletter' ||
		path.startsWith('/newsletter/') ||
		path === '/language' ||
		path.startsWith('/api/') ||
		response.status >= 400 ||
		!['GET', 'HEAD'].includes(event.request.method)
	) {
		response.headers.set('cache-control', 'no-store');
		response.headers.set('x-robots-tag', 'noindex, nofollow');
	}
	if (event.url.protocol === 'https:') {
		response.headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains');
	}
	return response;
}
