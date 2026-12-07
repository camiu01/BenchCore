/**
 * @file setup.ts
 * @brief Server-only setup orchestration with validated DTOs and no reflected secrets.
 */
import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { accountRequest } from './account-api.js';
import { serverT } from './server-t.js';

const setupInput = z
	.object({
		username: z
			.string()
			.trim()
			.regex(/^[a-z][a-z0-9_-]{2,31}$/i),
		email: z.email().max(254),
		name: z.string().trim().min(1).max(200),
		password: z.string().min(8).max(200),
		token: z.string().regex(/^[a-f0-9]{64}$/),
		confirmation: z.string()
	})
	.refine((value) => value.password === value.confirmation);

/** @brief Masks disabled/completed setup and validates the optional availability DTO. @return Empty page data. */
export async function loadSetup() {
	const result = await accountRequest(null, '/api/setup', 'GET');
	if (result.status === 404) {
		throw error(404, serverT('setup.unavailable'));
	}
	if (
		result.status !== 200 ||
		!z.object({ available: z.literal(true) }).safeParse(result.data).success
	) {
		throw error(503, serverT('auth.error.unavailable'));
	}
	return {};
}

/** @brief Creates the first administrator without returning submitted private fields. @param request Private form request. @return Safe failure or login redirect. */
export async function submitSetup(request: Request) {
	const form = await request.formData();
	const parsed = setupInput.safeParse(Object.fromEntries(form));
	if (!parsed.success) {
		return fail(400, { error: serverT('auth.register.error.invalid') });
	}
	const { username, email, name, password, token } = parsed.data;
	const body = { username, email, name, password, token };
	const result = await accountRequest(null, '/api/setup', 'POST', body);
	if (result.status !== 201 || !z.object({ ok: z.literal(true) }).safeParse(result.data).success) {
		return fail(result.status === 429 ? 429 : result.status === 404 ? 404 : 503, {
			error: serverT(result.status === 429 ? 'auth.error.rateLimited' : 'setup.unavailable')
		});
	}
	throw redirect(303, '/login?registered=1');
}
