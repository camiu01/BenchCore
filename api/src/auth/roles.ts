/**
 * @file roles.ts
 * @brief Account roles and the post ownership rule shared by HTTP and MCP.
 */
import type { PostRow, UserRow } from '../db/schema.js';

/** @brief Assignable account roles; writers manage and publish only their own posts. */
export const ROLES = ['admin', 'writer', 'reader'] as const;
export type Role = typeof ROLES[number];

/**
 * @brief Tells whether a role may author posts.
 * @param role Session or token owner role.
 * @return True for administrators and writers.
 */
export function canAuthor(role: string): boolean {
	return role === 'admin' || role === 'writer';
}

/**
 * @brief Tells whether a user may see or change a post outside the public archive.
 * @param user Authenticated author.
 * @param row Post row.
 * @return True for administrators and for the post's own writer.
 */
export function canManagePost(user: UserRow, row: Pick<PostRow, 'authorId'>): boolean {
	return user.role === 'admin' || (user.role === 'writer' && row.authorId === user.id);
}

/**
 * @brief Restricts protected listings to the writer's own posts.
 * @param user Authenticated author.
 * @return The author filter, or undefined for administrators.
 */
export function ownPostsFilter(user: UserRow): string | undefined {
	return user.role === 'admin' ? undefined : user.id;
}
