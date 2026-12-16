/**
 * @file media.ts
 * @brief Authenticated media mutations and audience-revalidated browser reads.
 */
import { z } from 'zod';
import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { ServerResponse } from 'node:http';
import { flattenIssues } from '../markdown/schema.js';
import { PUBLIC_MEDIA_CACHE, sanitizeKey } from '../media/storage.js';
import { imageUsage } from '../media/deletion-service.js';
import { apiMessage } from '../i18n/index.js';
import type { ApiDeps, ApiHandler } from './types.js';
import { getSessionUser, requireAuthor, requireUser } from './auth.js';
import { canReadPost, READER_CACHE_HEADERS } from '../posts/audience.js';
import { isReaderMedia } from '../media/read-access.js';
import { MEDIA_BODY_LIMIT, MEDIA_PREFIX, readBody, sendJson } from './response.js';

export const uploadSchema = z.object({
	filename: z.string().min(1).max(200),
	mime: z.string().min(1).max(100),
	contentBase64: z.string().min(1).max(7_500_000)
		.regex(/^[A-Za-z0-9+/]*={0,2}$/)
		.refine((value) => value.length % 4 === 0, 'invalid base64 length')
}).strict();

/**
 * @brief Validates and saves an administrator upload.
 * @param req Incoming request.
 * @param res Response stream.
 * @param deps Storage and repositories.
 * @return Nothing.
 */
export const handleUploadMedia: ApiHandler = async (req, res, deps) => {
	if (!await requireAuthor(req, res, deps)) { return; }
	const body = await readBody(req, res, MEDIA_BODY_LIMIT);
	if (!body) { return; }
	const parsed = uploadSchema.safeParse(body.data);
	if (!parsed.success) { sendJson(res, 400, { error: 'validation', issues: flattenIssues(parsed.error) }); return; }
	try {
		const record = await deps.media.save(Buffer.from(parsed.data.contentBase64, 'base64'), parsed.data.filename, parsed.data.mime);
		sendJson(res, 201, { ...record, url: `${MEDIA_PREFIX}/${record.key}` });
	} catch {
		sendJson(res, 400, { error: 'validation', message: apiMessage(req, 'media.unsupported') });
	}
};

/**
 * @brief Loads safe media keys or deletes them after administrator authorization.
 * @param req Incoming request.
 * @param res Response stream.
 * @param deps Storage and repositories.
 * @param url Parsed URL.
 * @param key Requested storage key.
 * @return Nothing.
 */
export const handleMedia: ApiHandler = async (req, res, deps, _url, key) => {
	for (const name of ['cdn-cache-control', 'vercel-cdn-cache-control', 'cloudflare-cdn-cache-control']) res.setHeader(name, 'no-store');
	if (req.method === 'DELETE' && !await requireUser(req, res, deps)) { return; }
	if (!sanitizeKey(key)) { sendJson(res, 404, { error: 'not_found' }); return; }
	if (req.method === 'DELETE') {
		if ((await imageUsage(deps.posts, key)).rows.length > 0) {
			sendJson(res, 409, { error: 'image_in_use', message: apiMessage(req, 'media.in_use') });
			return;
		}
		if (!await deps.media.remove(key)) { sendJson(res, 404, { error: 'not_found' }); return; }
		res.writeHead(204); res.end(); return;
	}
	const restricted = await isReaderMedia(deps.posts, key);
	if (restricted && !canReadPost('readers', (await getSessionUser(req, deps))?.role ?? null)) {
		sendJson(res, 404, { error: 'not_found' }, READER_CACHE_HEADERS); return;
	}
	res.setHeader('vary', 'Cookie');
	await sendMedia(req, res, deps, key, restricted);
};

/**
 * @brief Streams authorized bytes or returns a short-lived storage read redirect.
 * @param res Response stream.
 * @param req Request including conditional cache headers.
 * @param deps Configured storage.
 * @param key Authorized managed key.
 * @param restricted Whether only authenticated readers may access this image.
 * @return Completion.
 */
async function sendMedia(req: IncomingMessage, res: ServerResponse, deps: ApiDeps, key: string, restricted: boolean): Promise<void> {
	if (deps.media.readUrl) {
		const location = await deps.media.readUrl(key, !restricted);
		if (!location) { sendJson(res, 404, { error: 'not_found' }); return; }
		res.writeHead(307, { location, 'cache-control': restricted ? 'private, no-store' : PUBLIC_MEDIA_CACHE }); res.end(); return;
	}
	const file = await deps.media.load(key);
	if (!file) { sendJson(res, 404, { error: 'not_found' }); return; }
	if (!restricted) {
		const etag = `"sha256-${createHash('sha256').update(file.data).digest('hex')}"`;
		res.setHeader('etag', etag);
		res.setHeader('cache-control', 'private, no-cache, must-revalidate');
		if (req.headers['if-none-match']?.split(',').some((value) => value.trim().replace(/^W\//, '') === etag || value.trim() === '*')) {
			res.writeHead(304); res.end(); return;
		}
	}
	res.writeHead(200, {
		'content-type': file.mime, 'content-length': file.data.length,
		'cache-control': restricted ? 'private, no-store' : 'private, no-cache, must-revalidate'
	});
	res.end(file.data);
}
