/**
 * @file post-preview.ts
 * @brief Lightweight linked-post previews with the same publication and audience rules as reading.
 */
import type { PostServiceDeps } from './post-service.js';
import { canReadPost } from './audience.js';
import { isPublic, normalizeSlug } from './publishing.js';
import { localizedText } from './translation.js';

/** @brief Projects only visible metadata, never bodies or protected covers. @param deps Repositories and viewer. @param slug Target. @param now Visibility reference time. @return Preview or a uniform missing result. */
export async function getPublishedPreview(deps: PostServiceDeps, slug: string, now = new Date()) {
	const row = await deps.posts.findBySlug(normalizeSlug(slug));
	if (!row || !isPublic(row.status, row.publishedAt, now) || row.publishAt && row.publishAt > now) return null;
	const locked = !canReadPost(row.audience, deps.viewerRole);
	const text = localizedText(row, deps.locale);
	return {
		slug: row.slug, title: text.title, locked, publishedAt: row.publishedAt?.toISOString() ?? null,
		description: locked ? '' : text.description, coverImage: locked ? null : row.coverImage,
		tags: await deps.tags.getPostTagNames(row.id)
	};
}
