/**
 * @file +page.server.ts
 * @brief * Login page: redirects authenticated users, forwards credentials to the API.
 */
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { applySessionCookie } from '../../lib/server/auth-cookie.js';
import type { Actions, PageServerLoad } from './$types';
import { mutationOrigin } from '../../lib/site.js';
import { apiBase } from '../../lib/api.js';
import { apiFetch } from '../../lib/server/transport.js';
import { sessionSchema } from '../../lib/server/session.js';
import { postReturnPath } from '../../lib/server/return-path.js';
import { serverT } from '../../lib/server/server-t.js';
import { canAuthor } from '../../lib/roles.js';

/**
 * @brief Redirects authenticated visitors to the dashboard.
 * @param event The current request event.
 * @return The result, or a redirect for completed mutations.
 */
export const load: PageServerLoad = ({ locals, url }) => {
	const next = postReturnPath(url.searchParams.get('next'));
	if (locals.user !== null) {
		throw redirect(303, next ?? (canAuthor(locals.user.role) ? '/admin' : '/account'));
	}
	const notice = url.searchParams.has('passwordReset')
		? serverT('auth.login.notice.passwordReset')
		: url.searchParams.has('passwordChanged')
			? serverT('auth.login.notice.passwordChanged')
			: url.searchParams.has('registered')
				? serverT('auth.login.notice.registered')
				: null;
	return { notice, next };
};

export const actions: Actions = {
	/**
	 * @brief Authenticates against the API and stores the session cookie.
	 * @param event The current request event.
	 * @return The result, or a redirect for completed mutations.
	 */
	login: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const password = form.get('password');
		const input = z
			.object({
				email: z.union([z.email().max(254), z.string().regex(/^[a-z][a-z0-9_-]{2,31}$/i)]),
				password: z.string().min(1).max(200),
				code: z
					.string()
					.regex(/^\d{6}$/)
					.optional()
			})
			.safeParse({ email, password, code: form.get('code') || undefined });
		if (!input.success) {
			return fail(400, { error: serverT('auth.login.error.invalidInput'), email });
		}
		let response: Response;
		try {
			response = await apiFetch(`${apiBase()}/api/auth/login`, {
				method: 'POST',
				headers: { 'content-type': 'application/json', origin: mutationOrigin() },
				signal: AbortSignal.timeout(10000),
				body: JSON.stringify(input.data)
			});
		} catch {
			return fail(503, {
				error: serverT('auth.login.error.signInUnavailable'),
				email
			});
		}
		if (!response.ok) {
			const status = response.status === 429 ? 429 : response.status >= 500 ? 503 : 401;
			const error =
				status === 429
					? serverT('auth.error.rateLimited')
					: status === 503
						? serverT('auth.login.error.apiUnavailable')
						: serverT('auth.login.error.invalidCredentials');
			return fail(status, { error, email });
		}
		const result = sessionSchema.safeParse(await response.json().catch(() => null));
		if (
			!result.success ||
			!result.data.user ||
			!applySessionCookie(cookies, response.headers.getSetCookie())
		) {
			return fail(502, { error: serverT('auth.login.error.invalidSession'), email });
		}
		throw redirect(
			303,
			postReturnPath(form.get('next')) ?? (canAuthor(result.data.user.role) ? '/admin' : '/account')
		);
	}
};
