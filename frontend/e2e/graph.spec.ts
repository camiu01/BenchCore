/**
 * @file graph.spec.ts
 * @brief Browser coverage for graph controls and delayed linked-post previews.
 */
import { expect, test } from '@playwright/test';

test('graph supports keyboard selection, private previews, search and zoom', async ({ page }) => {
	await page.goto('/graph');
	const nodes = page.locator('.graph-nodes circle');
	await expect(nodes).toHaveCount(2);
	const privateNode = page.getByRole('button', { name: /^Private engineering,/ });
	await privateNode.focus();
	const preview = page.getByRole('dialog');
	await expect(preview).toContainText('Private engineering');
	await expect(preview).not.toContainText('Protected fixture description.');
	await expect(preview).not.toContainText('Protected fixture body.');
	await page.keyboard.press('Escape');
	await expect(preview).toHaveCount(0);
	await expect(privateNode).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/focus=private-engineering/);
	await expect(page.locator('.graph-detail h2')).toHaveText('Private engineering');
	await expect(privateNode).toHaveClass(/selected/);
	await page.getByRole('button', { name: 'Focus connections', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Show full map' })).toBeVisible();
	await page.reload();
	await expect(page.locator('.graph-detail h2')).toHaveText('Private engineering');
	await page.getByRole('button', { name: 'Show full map' }).click();
	const scene = page.locator('.graph-scene');
	const before = await scene.getAttribute('transform');
	await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
	await expect(scene).not.toHaveAttribute('transform', before ?? '');
	await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
	await page.getByRole('button', { name: 'Fit view', exact: true }).click();
	await page.locator('#graph-search').fill('Accessible');
	await expect(page.locator('.graph-post-list > li')).toHaveCount(1);
	await expect(
		nodes.filter({ has: page.locator('title', { hasText: 'Private engineering' }) })
	).toHaveClass(/search-muted/);
});

test('wikilink previews open by focus and dismiss without consuming navigation', async ({
	page
}) => {
	await page.goto('/posts/accessible-engineering');
	const link = page.locator('a.wikilink').first();
	await link.focus();
	const preview = page.getByRole('dialog');
	await expect(preview).toContainText('Accessible engineering');
	await page.keyboard.press('Escape');
	await expect(preview).toHaveCount(0);
	await expect(link).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/posts\/accessible-engineering$/);
});
