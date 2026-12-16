/**
 * @file roles.test.ts
 * @brief Admin area access per role.
 */
import { describe, expect, it } from 'vitest';
import { canAuthor, canOpenAdmin } from '../src/lib/roles.js';
import { authenticationLink } from '../src/lib/navigation.js';

describe('role access', () => {
	it('lets writers reach only the deck, the editor and their tokens', () => {
		for (const path of ['/admin', '/admin/posts/new', '/admin/posts/abc', '/admin/tokens']) {
			expect(canOpenAdmin('writer', path)).toBe(true);
		}
		for (const path of [
			'/admin/users',
			'/admin/tags',
			'/admin/audit',
			'/admin/postsx',
			'/admin/import'
		]) {
			expect(canOpenAdmin('writer', path)).toBe(false);
		}
	});

	it('keeps readers out and administrators everywhere', () => {
		expect(canOpenAdmin('reader', '/admin')).toBe(false);
		expect(canOpenAdmin(undefined, '/admin/posts/new')).toBe(false);
		expect(canOpenAdmin('admin', '/admin/users')).toBe(true);
		expect(canAuthor('writer')).toBe(true);
		expect(canAuthor('reader')).toBe(false);
	});

	it('sends writers to the admin deck from the navigation', () => {
		expect(authenticationLink('writer', '05').href).toBe('/admin');
	});
});
