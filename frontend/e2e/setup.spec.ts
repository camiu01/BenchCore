/**
 * @file setup.spec.ts
 * @brief Real first-run forms, privacy, accessibility and permanent closure.
 */
import { expect, test, type Page } from '@playwright/test';
import axe from 'axe-core';

const setupMode = process.env['E2E_SETUP'] === '1';

/** @brief Fills only disposable first-administrator fixture credentials. @param page Setup page. @param token Synthetic token. @return Completion. */
async function fillSetup(page: Page, token = 'a'.repeat(64)) {
	await page.locator('#token').fill(token);
	await page.locator('#name').fill('Browser operator');
	await page.locator('#username').fill('browser-operator');
	await page.locator('#email').fill('browser-operator@example.invalid');
	await page.locator('#password').fill('fixture-setup-password');
	await page.locator('#confirmation').fill('fixture-setup-password');
	expect(
		await page.locator('input:invalid').evaluateAll((fields) => fields.map((field) => field.id))
	).toEqual([]);
}

test('existing installations hide setup and never cache the response', async ({ page }) => {
	test.skip(setupMode);
	const response = await page.goto('/setup');
	expect(response?.status()).toBe(404);
	expect(response?.headers()['cache-control']).toBe('no-store');
});

test.describe('unconfigured installation', () => {
	test.skip(!setupMode);
	test.describe.configure({ mode: 'serial' });

	test('supports narrow keyboard navigation and selected accessibility rules in every theme', async ({
		page
	}) => {
		await page.setViewportSize({ width: 320, height: 844 });
		for (const theme of ['light', 'dark', 'oled']) {
			await page.addInitScript((value) => localStorage.setItem('site-theme', value), theme);
			const response = await page.goto('/setup');
			expect(response?.status()).toBe(200);
			expect(response?.headers()['cache-control']).toBe('no-store');
			expect(response?.headers()['referrer-policy']).toBe('same-origin');
			await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true
			);
			await page.evaluate(axe.source);
			const result = await page.evaluate(() =>
				window.axe.run(document, {
					runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
				})
			);
			expect(result.violations).toEqual([]);
			await page.keyboard.press('Tab');
			await expect(page.locator('.skip-link')).toBeFocused();
		}
	});

	test('rejects a wrong private credential without returning it into the form or URL', async ({
		page
	}) => {
		await page.goto('/setup');
		await fillSetup(page, 'b'.repeat(64));
		await page.getByRole('button', { name: 'CREATE ADMINISTRATOR', exact: true }).click();
		await expect(page.locator('[role=alert]')).toBeVisible();
		await expect(page.locator('#token')).toHaveValue('');
		await expect(page.locator('#password')).toHaveValue('');
		expect(page.url()).not.toContain('token');
		expect(await page.content()).not.toContain('b'.repeat(64));
	});

	test('creates the first administrator through the form, then closes setup permanently', async ({
		page
	}) => {
		await page.goto('/setup');
		await fillSetup(page);
		await page.getByRole('button', { name: 'CREATE ADMINISTRATOR', exact: true }).click();
		await expect(page).toHaveURL(/\/login\?registered=1$/);
		expect((await page.request.get('/setup')).status()).toBe(404);
		expect((await page.request.get('/api/setup')).status()).toBe(404);
		await page.locator('#email').fill('browser-operator');
		await page.locator('#password').fill('fixture-setup-password');
		await page.locator('form[action="?/login"] button[type=submit]').click();
		await expect(page).toHaveURL(/\/admin$/);
	});
});
