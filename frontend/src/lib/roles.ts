/**
 * @file roles.ts
 * @brief Which admin areas each role may open; the API enforces post ownership.
 */

/** @brief Admin areas open to writers: the post deck, the editor and their own tokens. */
const WRITER_AREAS = ['/admin/posts', '/admin/tokens'];

/**
 * @brief Tells whether a role may author posts.
 * @param role Session role.
 * @return True for administrators and writers.
 */
export function canAuthor(role: string | null | undefined): boolean {
	return role === 'admin' || role === 'writer';
}

/**
 * @brief Tells whether a role may open an admin path.
 * @param role Session role.
 * @param pathname Requested path under /admin.
 * @return True when the area is allowed for the role.
 */
export function canOpenAdmin(role: string | null | undefined, pathname: string): boolean {
	if (role === 'admin') {
		return true;
	}
	return (
		role === 'writer' &&
		(pathname === '/admin' ||
			WRITER_AREAS.some((area) => pathname === area || pathname.startsWith(`${area}/`)))
	);
}
