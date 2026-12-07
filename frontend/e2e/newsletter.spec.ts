/**
 * @file newsletter.spec.ts
 * @brief Sensitive-link forms retain trusted Origin without leaking cross-origin referrers.
 */
import { expect, test } from '@playwright/test';

for (const action of ['confirm', 'unsubscribe']) {
	test(`${action} posts from its actual landing page instead of failing Origin checks`, async ({
		page
	}) => {
		const response = await page.goto(`/newsletter/${action}?token=${'a'.repeat(43)}`);
		expect(response?.headers()['referrer-policy']).toBe('same-origin');
		const posted = page.waitForResponse(
			(result) =>
				result.request().method() === 'POST' && result.url().includes(`/newsletter/${action}`)
		);
		await page.locator('main form button[type=submit]').click();
		expect((await posted).status()).toBe(400);
		await expect(page.locator('[role=alert]')).toBeVisible();
	});
}
