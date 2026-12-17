/**
 * @file hooks.server.ts
 * @brief Resolves validated sessions, guards admin access and hardens frontend responses.
 */
import type { Handle } from '@sveltejs/kit/hooks';
import { isRedirect, redirect } from '@sveltejs/kit';
import { resolveSessionUser } from './lib/server/session.js';
import { secureResponse } from './lib/server/security.js';
import { LOCALE_COOKIE, parseAcceptLanguage, resolveLocale } from './lib/i18n/locale.js';
import { localizeHref, splitLocalePath } from './lib/i18n/paths.js';
import { runWithLocale } from './lib/server/request-locale.js';
import { canOpenAdmin } from './lib/roles.js';

/**
 * @brief Guards private routes and same-origin mutations before resolving a request.
 * @param input The SvelteKit event and response resolver.
 * @return A secured page, redirect, or rejected mutation response.
 */
export const handle: Handle = async ({ event, resolve }) => {
	const cookie = event.cookies.get(LOCALE_COOKIE);
	const accept = event.request.headers.get('accept-language');
	const addressed = splitLocalePath(event.url.pathname);
	if (
		addressed.locale === 'it' &&
		event.request.method === 'GET' &&
		!event.isDataRequest &&
		(cookie ?? parseAcceptLanguage(accept)) === 'en'
	) {
		// Readers who chose or prefer English land on /en; crawlers send neither signal.
		return secureResponse(
			new Response(null, {
				status: 307,
				headers: { location: localizeHref(event.url.pathname + event.url.search, 'en') }
			}),
			event
		);
	}
	event.locals.locale = addressed.locale ?? resolveLocale(cookie, accept);
	return runWithLocale(event.locals.locale, () => handlePage({ event, resolve }));
};

/**
 * @brief Resolves a page and stamps the negotiated language on the document element.
 * @param event Request event carrying the locale.
 * @param resolve SvelteKit resolver.
 * @return The rendered response.
 */
function resolveWithLanguage(
	event: Parameters<Handle>[0]['event'],
	resolve: Parameters<Handle>[0]['resolve']
): Promise<Response> {
	return resolve(event, {
		transformPageChunk: ({ html }) =>
			html
				.replace('<html lang="en"', `<html lang="${event.locals.locale}"`)
				.replace('</head>', `${siteVerificationTag()}</head>`)
	});
}

/**
 * @brief Builds the optional Google Search Console tag from GOOGLE_SITE_VERIFICATION.
 * @return Meta tag, or an empty string when unset or malformed.
 */
function siteVerificationTag(): string {
	const token = process.env['GOOGLE_SITE_VERIFICATION']?.trim() ?? '';
	return /^[A-Za-z0-9_-]{10,100}$/.test(token)
		? `<meta name="google-site-verification" content="${token}" />`
		: '';
}
/**
 * @brief Applies existing page authentication and nonce-backed response security.
 * @param input Request event and resolver.
 * @return Guarded page response.
 */
const handlePage: Handle = async ({ event, resolve }) => {
	const method = event.request.method;
	if (
		!['GET', 'HEAD', 'OPTIONS'].includes(method) &&
		event.request.headers.get('origin') !== event.url.origin
	) {
		return secureResponse(new Response('Forbidden origin', { status: 403 }), event);
	}
	event.locals.user = await resolveSessionUser(event.request.headers.get('cookie'));
	if (
		(event.url.pathname === '/account' ||
			event.url.pathname.startsWith('/account/') ||
			event.url.pathname === '/admin' ||
			event.url.pathname.startsWith('/admin/')) &&
		event.locals.user === null
	) {
		if (event.isDataRequest) {
			throw redirect(303, '/login');
		}
		return secureResponse(
			new Response(null, {
				status: 303,
				headers: { location: '/login' }
			}),
			event
		);
	}
	if (
		(event.url.pathname === '/admin' || event.url.pathname.startsWith('/admin/')) &&
		!canOpenAdmin(event.locals.user?.role, event.url.pathname)
	) {
		return secureResponse(new Response('Administrator access required', { status: 403 }), event);
	}
	try {
		return secureResponse(await resolveWithLanguage(event, resolve), event);
	} catch (cause) {
		if (!isRedirect(cause)) {
			throw cause;
		}
		if (event.isDataRequest) {
			throw cause;
		}
		return secureResponse(
			new Response(null, {
				status: cause.status,
				headers: { location: cause.location }
			}),
			event
		);
	}
};
