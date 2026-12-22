/**
 * @file tools.ts
 * @brief MCP tools exposed to personal-token clients; every call goes through the post services.
 */
import { z } from 'zod';
import type { TokenScope, UserRow } from '../db/schema.js';
import type { ApiDeps } from '../http/types.js';
import { adminPageSchema } from '../posts/admin-query.js';
import { createPost, createPostSchema, PostError, updatePost, updatePostSchema } from '../posts/post-service.js';
import type { PostRow } from '../db/schema.js';
import { uploadSchema } from '../http/media.js';
import { MEDIA_PREFIX } from '../http/response.js';
import { canManagePost, ownPostsFilter } from '../auth/roles.js';

export interface ToolContext {
	deps: ApiDeps;
	user: UserRow;
}

export interface Tool {
	name: string;
	description: string;
	scope: TokenScope;
	input: z.ZodObject;
	run(context: ToolContext, args: Record<string, unknown>): Promise<unknown>;
}

const postRef = z.object({
	id: z.uuid().optional().describe('Post id.'),
	slug: z.string().min(1).max(200).optional().describe('Post slug, used when no id is given.')
});
const draftInput = createPostSchema.omit({ status: true, publishAt: true, publishedAt: true });
const patchInput = updatePostSchema.omit({ status: true, publishAt: true, publishedAt: true }).extend({
	id: z.uuid(),
	publishedAt: z.iso.datetime({ offset: true })
		.refine((value) => new Date(value) <= new Date(), 'publishedAt cannot be in the future')
		.optional().describe('Backdate the publication time (ISO 8601 with offset). Past dates only.')
});

/**
 * @brief Finds a post by id or slug, including drafts.
 * @param context Repositories and the token owner; writers reach only their own posts.
 * @param ref Validated reference.
 * @return The post row.
 */
async function findPost({ deps, user }: ToolContext, ref: z.infer<typeof postRef>): Promise<PostRow> {
	const row = ref.id ? await deps.posts.findById(ref.id) : ref.slug ? await deps.posts.findBySlug(ref.slug) : null;
	if (!row || !canManagePost(user, row)) { throw new PostError('not_found', 'Post not found'); }
	return row;
}

/**
 * @brief Builds the full editable representation of a post.
 * @param deps Repositories.
 * @param row Post row.
 * @return Post fields, Markdown included.
 */
async function postDetail(deps: ApiDeps, row: PostRow) {
	return { id: row.id, slug: row.slug, title: row.title, description: row.description, status: row.status,
		audience: row.audience, category: row.category, tags: await deps.tags.getPostTagNames(row.id),
		coverImage: row.coverImage, publishedAt: row.publishedAt?.toISOString() ?? null,
		updatedAt: row.updatedAt.toISOString(), contentMarkdown: row.contentMarkdown,
		titleEn: row.titleEn, descriptionEn: row.descriptionEn, contentMarkdownEn: row.contentMarkdownEn };
}

/**
 * @brief Changes only the publication status through the normal publishing rules.
 * @param context Caller.
 * @param id Post id.
 * @param status Target status.
 * @return Updated post.
 */
async function setStatus(context: ToolContext, id: string, status: 'draft' | 'published' | 'archived') {
	await findPost(context, { id });
	const updated = await updatePost({ ...context.deps, viewerRole: context.user.role }, id, { status });
	return { id: updated.id, slug: updated.slug, status };
}

export const TOOLS: Tool[] = [
	{
		name: 'search_posts', scope: 'read', input: adminPageSchema,
		description: 'List posts of any status, newest first. Optional text search and status filter.',
		async run({ deps, user }, args) {
			const page = await deps.posts.listAdmin({ ...adminPageSchema.parse(args), authorId: ownPostsFilter(user) });
			return { total: page.total, counts: page.counts, items: page.items.map((row) => ({ id: row.id, slug: row.slug,
				title: row.title, status: row.status, category: row.category, tags: row.tags,
				updatedAt: row.updatedAt.toISOString() })) };
		}
	},
	{
		name: 'get_post', scope: 'read', input: postRef,
		description: 'Read one post by id or slug, drafts included, with Markdown and English translation.',
		async run(context, args) { return postDetail(context.deps, await findPost(context, postRef.parse(args))); }
	},
	{
		name: 'list_tags_and_categories', scope: 'read', input: z.object({}),
		description: 'List every tag and category, drafts included, with post counts for categories.',
		async run({ deps }) {
			return { tags: (await deps.tags.list()).map((tag) => tag.name), categories: await deps.posts.listCategories(true) };
		}
	},
	{
		name: 'create_draft', scope: 'admin', input: draftInput,
		description: 'Create a new post as a draft. Publishing is a separate tool.',
		async run(context, args) {
			const created = await createPost({ ...context.deps, viewerRole: context.user.role },
				{ ...draftInput.parse(args), status: 'draft' }, context.user.id);
			return postDetail(context.deps, await findPost(context, { id: created.id }));
		}
	},
	{
		name: 'update_post', scope: 'admin', input: patchInput,
		description: 'Patch post fields (text, tags, category, cover, English translation, publication date). Status is unchanged.',
		async run(context, args) {
			const { id, ...patch } = patchInput.parse(args);
			await findPost(context, { id });
			await updatePost({ ...context.deps, viewerRole: context.user.role }, id, patch);
			return postDetail(context.deps, await findPost(context, { id }));
		}
	},
	{
		name: 'upload_image', scope: 'admin', input: uploadSchema,
		description: 'Upload one PNG, JPEG, WebP or GIF (max 5 MiB; about 3 MiB on Vercel because of its request limit) as base64. Returns a /api/media URL to use in Markdown or as coverImage.',
		async run(context, args) {
			const file = uploadSchema.parse(args);
			const record = await context.deps.media.save(Buffer.from(file.contentBase64, 'base64'), file.filename, file.mime)
				.catch(() => { throw new PostError('validation', 'Unsupported or oversized image.'); });
			return { ...record, url: `${MEDIA_PREFIX}/${record.key}`, markdown: `![${file.filename}](${MEDIA_PREFIX}/${record.key})` };
		}
	},
	{
		name: 'publish_post', scope: 'admin', input: z.object({ id: z.uuid() }),
		description: 'Publish a post now, making it public. Ask the user before calling this.',
		async run(context, args) { return setStatus(context, z.uuid().parse(args['id']), 'published'); }
	},
	{
		name: 'unpublish_post', scope: 'admin', input: z.object({ id: z.uuid() }),
		description: 'Move a published post back to draft so it is no longer public.',
		async run(context, args) { return setStatus(context, z.uuid().parse(args['id']), 'draft'); }
	}
];

/**
 * @brief Lists the tools a token scope may call.
 * @param scope Token scope.
 * @return Allowed tools.
 */
export function toolsFor(scope: TokenScope): Tool[] {
	return TOOLS.filter((tool) => scope === 'admin' || tool.scope === 'read');
}
