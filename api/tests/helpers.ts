/**
 * @file helpers.ts
 * @brief Shared test wiring: in-memory repositories plus a temp-dir media store.
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	createMemoryComments,
	createMemoryLikes,
	createMemoryPosts,
	createMemorySessions,
	createMemoryTags,
	createMemoryUsers
} from '../src/db/memory.js';
import type {
	CommentRepository,
	LikeRepository,
	PostRepository,
	SessionRepository,
	TagRepository,
	TokenRepository,
	UserRepository
} from '../src/db/repositories.js';
import { createLocalStorage, type StorageProvider } from '../src/media/storage.js';
import type { ApiDeps } from '../src/server.js';
import { createMemorySecurity } from '../src/db/memory-security.js';
import { createMemoryTokens } from '../src/db/memory-tokens.js';
import type { SecurityEvent, SecurityRepository } from '../src/db/security-repository.js';

/**
 * @brief In-memory repository bundle for tests.
 */
export interface TestRepos {
	users: UserRepository;
	sessions: SessionRepository;
	posts: PostRepository;
	tags: TagRepository;
	comments: CommentRepository;
	likes: LikeRepository;
	media: StorageProvider;
	security: SecurityRepository;
	tokens: TokenRepository;
}

/**
 * @brief Builds an isolated repository bundle per test file.
 * @return The repositories plus a temp media directory.
 */
export function createTestRepos(): TestRepos {
	const links = new Map<string, Set<string>>();
	const events: SecurityEvent[] = [];
	const users = createMemoryUsers(events);
	const tags = createMemoryTags(links);
	const likes = createMemoryLikes();
	const posts = createMemoryPosts(tags, links, likes);
	return {
		users,
		sessions: createMemorySessions(users),
		posts,
		security: createMemorySecurity(users, posts, events),
		tags,
		comments: createMemoryComments(),
		likes,
		tokens: createMemoryTokens(users),
		media: createLocalStorage(mkdtempSync(join(tmpdir(), 'blog-media-')))
	};
}

/**
 * @brief Builds API handler dependencies from test repositories.
 * @param repos The test repositories.
 * @return The handler dependencies.
 */
export function createTestDeps(repos: TestRepos): ApiDeps {
	return { ...repos, cookieSecure: false, allowedOrigins: ['http://localhost:5173'],
		passwordReset: { siteUrl: 'http://localhost:5173', delivery: { send: async () => undefined } },
		rateLimit: { windowMs: 60_000, requests: 1000, loginRequests: 1000 } };
}
