/**
 * @file admin-actions-release.test.ts
 * @brief Real admin actions validate input, preserve filters and handle upstream failures.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	actions as comments,
	load as loadComments
} from '../src/routes/admin/comments/+page.server.js';
import { actions as tags, load as loadTags } from '../src/routes/admin/tags/+page.server.js';
import { actions as users, load as loadUsers } from '../src/routes/admin/users/+page.server.js';
import {
	actions as categories,
	load as loadCategories
} from '../src/routes/admin/categories/+page.server.js';
import {
	actions as newsletter,
	load as loadNewsletter
} from '../src/routes/admin/newsletter/+page.server.js';
import { actions as imports } from '../src/routes/admin/import/+page.server.js';

const id = '00000000-0000-4000-8000-000000000001';
afterEach(() => {
	vi.unstubAllGlobals();
	vi.unstubAllEnvs();
});

/** @brief Invokes a real route using a minimal owned HTTP event. @param callback Route load or action. @param values Form fields. @param query Query suffix. @param role Fixture role. @return Route result. */
async function call(
	callback: ((event: never) => unknown) | undefined,
	values: Record<string, string> = {},
	query = '',
	role = 'admin'
) {
	if (!callback) {
		throw new Error('Missing fixture action');
	}
	const data = new FormData();
	for (const [key, value] of Object.entries(values)) {
		data.set(key, value);
	}
	const url = new URL(`http://localhost:5173/admin${query}`);
	return callback({
		url,
		locals: { user: { id, role } },
		request: new Request(url, {
			method: 'POST',
			headers: { cookie: 'fixture=session' },
			body: data
		})
	} as never);
}

/** @brief Stubs only the HTTP boundary, keeping route and client validation real. @param data Synthetic wire payload. @param status HTTP status. @return Capture. */
function reply(data: unknown = {}, status = 200) {
	const fetcher = vi.fn<typeof fetch>(async () =>
		status === 204 ? new Response(null, { status }) : Response.json(data, { status })
	);
	vi.stubGlobal('fetch', fetcher);
	return fetcher;
}

describe('admin moderation and tags', () => {
	it('loads validated comments, falls back on outages and refuses malformed offsets', async () => {
		reply({ items: [], hasMore: true });
		expect(await call(loadComments, {}, '?status=approved&offset=101&updated=1')).toMatchObject({
			online: true,
			offset: 101,
			hasMore: true,
			status: 'approved',
			notice: expect.any(String)
		});
		reply({}, 503);
		expect(await call(loadComments, {}, '?status=invalid')).toMatchObject({
			online: false,
			items: [],
			status: 'pending'
		});
		await expect(call(loadComments, {}, '?offset=-1')).rejects.toMatchObject({ status: 400 });
	});

	it('requires validated moderation fields and preserves the queue position after success', async () => {
		const fetcher = reply();
		expect(await call(comments.moderate, { id: 'bad', status: 'approved' })).toMatchObject({
			status: 400
		});
		expect(fetcher).not.toHaveBeenCalled();
		await expect(
			call(comments.moderate, { id, status: 'approved' }, '?status=pending&offset=101')
		).rejects.toMatchObject({
			status: 303,
			location: '/admin/comments?status=pending&offset=101&updated=1'
		});
		reply({ message: 'Fixture rejection' }, 409);
		expect(await call(comments.moderate, { id, status: 'rejected' })).toMatchObject({
			status: 400,
			data: { error: 'Fixture rejection' }
		});
	});

	it('deletes only a validated comment and reports failures without redirecting', async () => {
		reply({}, 204);
		expect(await call(comments.delete, { id: 'bad' })).toMatchObject({ status: 400 });
		await expect(call(comments.delete, { id })).rejects.toMatchObject({ status: 303 });
		reply({}, 500);
		expect(await call(comments.delete, { id })).toMatchObject({ status: 400 });
	});

	it('loads tag notices and treats invalid DTOs as offline', async () => {
		reply({ items: [] });
		expect(await call(loadTags, {}, '?updated=1')).toMatchObject({
			online: true,
			notice: expect.any(String)
		});
		expect(await call(loadTags, {}, '?deleted=1')).toMatchObject({
			online: true,
			notice: expect.any(String)
		});
		expect(await call(loadTags)).toMatchObject({ online: true, notice: null });
		reply({ items: 'bad' });
		expect(await call(loadTags)).toMatchObject({ online: false, items: [] });
	});

	it('normalizes colors, rejects invalid tag input and preserves upstream errors', async () => {
		const fetcher = reply();
		expect(await call(tags.color, { id, color: 'javascript:bad' })).toMatchObject({ status: 400 });
		await expect(call(tags.color, { id, color: '#aabbcc' })).rejects.toMatchObject({ status: 303 });
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({ color: '#AABBCC' });
		reply({}, 500);
		expect(await call(tags.color, { id, color: '#000000' })).toMatchObject({ status: 400 });
		reply({}, 204);
		expect(await call(tags.delete, { id: 'invalid' })).toMatchObject({ status: 400 });
		await expect(call(tags.delete, { id })).rejects.toMatchObject({
			location: '/admin/tags?deleted=1'
		});
		reply({}, 500);
		expect(await call(tags.delete, { id })).toMatchObject({ status: 400 });
	});
});

describe('managed users and publishing support', () => {
	it('guards user loads and actions before accessing account data', async () => {
		const fetcher = reply({ items: [], total: 0 });
		for (const callback of [loadUsers, users.create, users.update]) {
			await expect(call(callback, {}, '', 'reader')).rejects.toMatchObject({ status: 403 });
		}
		expect(fetcher).not.toHaveBeenCalled();
		await expect(call(loadUsers, {}, '?offset=-1')).rejects.toMatchObject({ status: 400 });
		expect(await call(loadUsers, {}, '?offset=25')).toMatchObject({ online: true, offset: 25 });
		reply({}, 503);
		expect(await call(loadUsers)).toMatchObject({ online: false, total: 0 });
	});

	it('validates explicit managed roles, keeps failed passwords private and converts active flags', async () => {
		const fields = {
			username: 'operator',
			email: 'operator@example.test',
			name: 'Operator',
			password: 'fixture-password',
			role: 'reader'
		};
		reply({}, 201);
		expect(await call(users.create, { ...fields, role: 'owner' })).toMatchObject({ status: 400 });
		await expect(call(users.create, fields)).rejects.toMatchObject({
			status: 303,
			location: '/admin/users'
		});
		reply({}, 409);
		const failure = await call(users.create, fields);
		expect(failure).toMatchObject({ status: 409 });
		expect(JSON.stringify(failure)).not.toContain('fixture-password');
		const fetcher = reply();
		expect(await call(users.update, { id, role: 'reader', isActive: 'invalid' })).toMatchObject({
			status: 400
		});
		await expect(
			call(users.update, { id, role: 'reader', isActive: 'false' })
		).rejects.toMatchObject({ status: 303 });
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({
			role: 'reader',
			isActive: false
		});
		reply({}, 409);
		expect(await call(users.update, { id, role: 'reader', isActive: 'false' })).toMatchObject({
			status: 409
		});
	});

	it('requires category confirmation and clears assignments with null, never an empty replacement', async () => {
		reply({ items: [{ name: 'Research', count: 2 }] });
		expect(await call(loadCategories)).toMatchObject({
			online: true,
			items: [{ name: 'Research', count: 2 }]
		});
		const fetcher = reply();
		expect(await call(categories.default, { name: 'Research', replacement: '' })).toMatchObject({
			status: 400
		});
		expect(fetcher).not.toHaveBeenCalled();
		await expect(
			call(categories.default, { name: 'Research', replacement: '', confirm: 'yes' })
		).rejects.toMatchObject({ status: 303 });
		expect(JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body))).toEqual({
			name: 'Research',
			replacement: null
		});
		reply({}, 503);
		expect(await call(loadCategories)).toMatchObject({ online: false, items: [] });
		expect(
			await call(categories.default, { name: 'Research', replacement: 'New', confirm: 'yes' })
		).toMatchObject({ status: 502 });
	});

	it('does not send newsletter drafts, and requires explicit approval for every batch', async () => {
		reply({ enabled: false, confirmed: 0, items: [] });
		expect(await call(loadNewsletter)).toEqual({
			dashboard: { enabled: false, confirmed: 0, items: [] }
		});
		const fetcher = reply();
		expect(await call(newsletter.draft, { subject: '', body: '' })).toMatchObject({ status: 400 });
		expect(await call(newsletter.send, { id, confirmation: 'SEND' })).toMatchObject({
			status: 400
		});
		expect(fetcher).not.toHaveBeenCalled();
		expect(await call(newsletter.draft, { subject: 'Fixture', body: 'Private draft' })).toEqual({
			ok: true,
			values: null
		});
		expect(String(fetcher.mock.calls[0]?.[0])).toContain('/api/admin/newsletter');
		expect(await call(newsletter.send, { id, confirmation: 'SEND', approved: 'yes' })).toEqual({
			ok: true,
			values: null
		});
		reply({}, 503);
		expect(
			await call(newsletter.draft, { subject: 'Fixture', body: 'Private draft' })
		).toMatchObject({ status: 502 });
		expect(
			await call(newsletter.send, { id, confirmation: 'SEND', approved: 'yes' })
		).toMatchObject({ status: 502 });
	});

	it('rejects unauthorized and unconfirmed imports before forwarding vault content', async () => {
		const fetcher = reply();
		expect(await call(imports.default, {}, '', 'reader')).toMatchObject({ status: 403 });
		expect(await call(imports.default, { visibility: 'public' })).toMatchObject({ status: 400 });
		expect(await call(imports.default, { visibility: 'public', confirm: 'yes' })).toMatchObject({
			status: 400
		});
		expect(fetcher).not.toHaveBeenCalled();
	});
});
