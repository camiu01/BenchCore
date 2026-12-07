/**
 * @file editor-actions-release.test.ts
 * @brief Editor server actions preserve unsaved fields through preview, upload and failure.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { actions as create, load as loadNew } from '../src/routes/admin/posts/new/+page.server.js';
import { actions as edit, load as loadEdit } from '../src/routes/admin/posts/[id]/+page.server.js';

const id = '00000000-0000-4000-8000-000000000001';
const fields = {
	title: 'Unsaved title',
	slug: 'fixture-record',
	description: 'Unsaved description',
	status: 'draft',
	audience: 'readers',
	tags: 'Circuit, Network',
	category: 'Research',
	content: 'Unsaved body',
	published_at: '',
	publish_at: '',
	cover_image: ''
};
afterEach(() => {
	vi.unstubAllGlobals();
});

/** @brief Creates a real multipart event for the actual editor action. @param callback Load or action. @param patch Changed fields. @param image Optional upload. @return Result. */
async function call(
	callback: ((event: never) => unknown) | undefined,
	patch: Record<string, string> = {},
	image?: File
) {
	if (!callback) {
		throw new Error('Missing fixture action');
	}
	const data = new FormData();
	for (const [key, value] of Object.entries({ ...fields, ...patch })) {
		data.set(key, value);
	}
	if (image) {
		data.set('image', image);
	}
	return callback({
		params: { id },
		request: new Request('http://localhost:5173/admin/posts/new', {
			method: 'POST',
			headers: { cookie: 'fixture=session' },
			body: data
		})
	} as never);
}

/** @brief Installs a synthetic API response only at the network boundary. @param data Wire DTO. @param status Status. @return Request capture. */
function reply(data: unknown = {}, status = 200) {
	const fetcher = vi.fn<typeof fetch>(async () =>
		status === 204 ? new Response(null, { status }) : Response.json(data, { status })
	);
	vi.stubGlobal('fetch', fetcher);
	return fetcher;
}

describe('editor action release regressions', () => {
	it('loads safe defaults on suggestion outages and excludes the current post from suggestions', async () => {
		reply({}, 503);
		expect(await call(loadNew)).toMatchObject({
			wikilinkSuggestions: [],
			values: { status: 'draft' }
		});
		const post = {
			id,
			title: 'Saved',
			slug: 'saved',
			description: '',
			status: 'draft',
			audience: 'readers',
			category: 'Research',
			tags: ['Network'],
			publishedAt: null,
			publishAt: null,
			coverImage: null,
			contentMarkdown: 'Body'
		};
		vi.stubGlobal(
			'fetch',
			vi.fn(async (input: string) =>
				Response.json(
					input.endsWith('/suggestions')
						? {
								items: [
									{ id, slug: 'saved', title: 'Saved', tags: [] },
									{
										id: '00000000-0000-4000-8000-000000000002',
										slug: 'other',
										title: 'Other',
										tags: ['Network']
									}
								]
							}
						: post
				)
			)
		);
		expect(await call(loadEdit)).toMatchObject({
			values: { content: 'Body', category: 'Research', tags: 'Network' },
			wikilinkSuggestions: [{ slug: 'other', title: 'Other', tags: ['Network'] }]
		});
		reply({}, 404);
		await expect(call(loadEdit)).rejects.toMatchObject({ status: 404 });
	});

	it('validates writes locally, sends POST or PUT and preserves fields on failure', async () => {
		const fetcher = reply({}, 201);
		expect(await call(create.save, { title: '' })).toMatchObject({ status: 400 });
		expect(fetcher).not.toHaveBeenCalled();
		await expect(call(create.save)).rejects.toMatchObject({ status: 303, location: '/admin' });
		expect(fetcher.mock.calls[0]?.[1]?.method).toBe('POST');
		const updated = reply();
		await expect(call(edit.save)).rejects.toMatchObject({ status: 303, location: '/admin' });
		expect(updated.mock.calls[0]?.[1]?.method).toBe('PUT');
		reply({ message: 'Fixture conflict' }, 409);
		for (const action of [create.save, edit.save]) {
			expect(await call(action)).toMatchObject({
				status: 400,
				data: { values: { title: fields.title, content: fields.content } }
			});
		}
	});

	it('keeps unsaved metadata during both preview modes, including API outages', async () => {
		reply({ html: '<p>Sanitized fixture</p>' });
		for (const action of [create.preview, edit.preview]) {
			expect(await call(action)).toMatchObject({
				previewHtml: '<p>Sanitized fixture</p>',
				values: {
					title: fields.title,
					content: fields.content,
					category: 'Research',
					audience: 'readers'
				}
			});
		}
		reply({}, 503);
		expect(await call(edit.preview)).toMatchObject({
			previewHtml: expect.any(String),
			values: { title: fields.title }
		});
	});

	it('returns recoverable missing-file, MIME, upstream and invalid-URL upload failures', async () => {
		for (const action of [create.upload, edit.upload]) {
			const fetcher = reply({}, 201);
			expect(await call(action)).toMatchObject({ status: 400 });
			expect(
				await call(action, {}, new File(['body'], 'bad.txt', { type: 'text/plain' }))
			).toMatchObject({ status: 400 });
			expect(fetcher).not.toHaveBeenCalled();
			expect(
				await call(action, {}, new File(['image'], 'fixture.png', { type: 'image/png' }))
			).toMatchObject({ status: 400 });
			reply({ url: 'https://untrusted.example/image.png' }, 201);
			expect(
				await call(action, {}, new File(['image'], 'fixture.png', { type: 'image/png' }))
			).toMatchObject({ status: 400 });
		}
	});

	it('inserts only a validated managed image URL and retains the unsaved body', async () => {
		const url = `/api/media/${'a'.repeat(32)}.png`;
		for (const action of [create.upload, edit.upload]) {
			reply({ url }, 201);
			expect(
				await call(action, {}, new File(['image'], 'fixture.png', { type: 'image/png' }))
			).toMatchObject({
				uploadedUrl: url,
				values: { content: `${fields.content}\n\n![](${url})\n`, title: fields.title }
			});
		}
	});

	it('redirects only after confirmed API deletion and retains values on a failed delete', async () => {
		reply({}, 204);
		await expect(call(edit.delete)).rejects.toMatchObject({ status: 303 });
		reply({}, 409);
		expect(await call(edit.delete)).toMatchObject({
			status: 400,
			data: { values: { title: fields.title } }
		});
	});
});
