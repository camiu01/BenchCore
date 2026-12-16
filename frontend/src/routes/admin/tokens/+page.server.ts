/**
 * @file +page.server.ts
 * @brief Administrator page that issues and revokes personal API tokens for MCP clients.
 */
import { error, fail } from '@sveltejs/kit';
import { z } from 'zod';
import { siteBase } from '../../../lib/site.js';
import { serverT } from '../../../lib/server/server-t.js';
import { createToken, listTokens, revokeToken } from '../../../lib/server/token-api.js';
import type { Actions, PageServerLoad } from './$types';
import { canAuthor } from '../../../lib/roles.js';

/**
 * @brief Rejects accounts that cannot author posts.
 * @param role Current role.
 * @return Nothing; throws for other roles.
 */
function requireAuthor(role: string | undefined): void {
	if (!canAuthor(role)) {
		throw error(403, serverT('admin.error.adminRequired'));
	}
}

/** @brief Loads token metadata. @param event Session. @return Tokens and the MCP endpoint. */
export const load: PageServerLoad = async ({ request, locals }) => {
	requireAuthor(locals.user?.role);
	const items = await listTokens(request.headers.get('cookie'));
	return { items: items ?? [], online: items !== null, endpoint: `${siteBase()}/api/mcp` };
};

export const actions: Actions = {
	/** @brief Issues a token and shows it once. @param event Form and session. @return Token or feedback. */
	create: async ({ request, locals }) => {
		requireAuthor(locals.user?.role);
		const form = await request.formData();
		const parsed = z
			.object({ name: z.string().trim().min(1).max(80), scope: z.enum(['read', 'admin']) })
			.safeParse({ name: form.get('name'), scope: form.get('scope') });
		if (!parsed.success) {
			return fail(400, { error: serverT('security.tokens.invalid') });
		}
		const token = await createToken(request.headers.get('cookie'), parsed.data);
		return token ? { token } : fail(502, { error: serverT('security.tokens.failed') });
	},
	/** @brief Revokes a token. @param event Form and session. @return Feedback on failure. */
	revoke: async ({ request, locals }) => {
		requireAuthor(locals.user?.role);
		const id = z.uuid().safeParse((await request.formData()).get('id'));
		if (!id.success || !(await revokeToken(request.headers.get('cookie'), id.data))) {
			return fail(400, { error: serverT('security.tokens.failed') });
		}
		return { revoked: true };
	}
};
