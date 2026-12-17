/**
 * @file usability.spec.ts
 * @brief Real archive recovery, repeated editor feedback and account error journeys.
 */
import { expect, test, type Page } from '@playwright/test';

/** @brief Signs into the disposable fixture without changing persistent data. @param page Browser page. @return Completion. */
async function login(page: Page): Promise<void> {
	const response = await page.request.post('/api/auth/login', {
		headers: { origin: 'http://127.0.0.1:5198' },
		data: { username: 'fixture-admin', password: 'fixture-browser-password' }
	});
	expect(response.status()).toBe(200);
}

for (const width of [390, 1280]) {
	test.describe(`${width}px usability`, () => {
		test.use({ viewport: { width, height: 844 } });

		for (const locale of ['en', 'it']) {
			test(`${locale}: archive filters have a working recovery path`, async ({ page }) => {
				await page.goto('/posts');
				await page.locator(`button[name="lang"][value="${locale}"]`).click();
				await expect(page.locator('html')).toHaveAttribute('lang', locale);
				const clear = locale === 'it' ? 'Azzera i filtri' : 'Clear filters';
				const showAll = locale === 'it' ? 'Mostra tutti gli articoli' : 'Show all posts';
				const noMatches = locale === 'it' ? 'Nessun articolo trovato' : 'No matching posts';
				for (const query of [
					'category=Missing',
					'tag=Missing',
					'search=Missing',
					'tag=Missing&sort=popular'
				]) {
					await page.goto(`/posts?${query}`);
					await expect(page.locator('.record-title')).toContainText(noMatches);
					await expect(page.getByRole('link', { name: clear, exact: true })).toBeVisible();
					await page.getByRole('link', { name: showAll, exact: true }).click();
					await expect(page).toHaveURL(locale === 'it' ? /:\d+\/posts$/ : /\/en\/posts$/);
					await expect(
						page.getByRole('link', { name: 'Accessible engineering', exact: true })
					).toBeVisible();
					await expect(page.locator('.doc-nav a[aria-current="page"]')).toHaveAttribute(
						'href',
						locale === 'it' ? '/posts' : '/en/posts'
					);
				}
				await page.goto('/posts?tagMode=or&sort=updated');
				await expect(page.locator('details.filter-panel')).toHaveAttribute('open', '');
				await page.getByRole('link', { name: clear, exact: true }).click();
				await expect(page.locator('#tag-mode')).toHaveValue('and');
				await expect(page.locator('#sort')).toHaveValue('published');
				expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
					true
				);
			});
		}

		test('editor focuses repeated previews and failures without losing unsaved fields', async ({
			page
		}) => {
			await login(page);
			await page.goto('/admin/posts/new');
			await page.waitForLoadState('networkidle');
			await page.locator('#title').fill('Unsaved usability fixture');
			await page.locator('#slug').fill('unsaved-usability-fixture');
			await page.locator('#content').fill('## Preview heading\n\nUnsaved preview body.');
			for (let attempt = 0; attempt < 2; attempt++) {
				await page.locator('button[formaction="?/preview"]').click();
				await expect(page.locator('#editor-preview')).toBeFocused();
				await expect(page.locator('#editor-preview')).toBeInViewport();
				await expect(page.locator('.tool-section .record-body')).toContainText(
					'Unsaved preview body.'
				);
				await page.getByRole('link', { name: 'Back to editing', exact: true }).click();
				await expect(page.locator('#content')).toBeFocused();
				await expect(page.locator('#title')).toHaveValue('Unsaved usability fixture');
			}
			for (let attempt = 0; attempt < 2; attempt++) {
				await page.locator('button[formaction="?/upload"]').click();
				await expect(page.locator('#editor-error')).toBeFocused();
				await expect(page.locator('#editor-error')).toBeInViewport();
				await expect(page.locator('#content')).toHaveValue(
					'## Preview heading\n\nUnsaved preview body.'
				);
				await expect(page.locator('#slug')).toHaveValue('unsaved-usability-fixture');
			}
			page.once('dialog', (dialog) => dialog.dismiss());
			await page.locator('.doc-nav a[href="/admin"]').click();
			await expect(page).toHaveURL(/\/admin\/posts\/new/);
			await expect(page.locator('#title')).toHaveValue('Unsaved usability fixture');
		});

		test('registration focuses server errors and preserves safe input', async ({ page }) => {
			await page.goto('/register');
			await page.locator('#name').fill('Fixture reader');
			await page.locator('#username').fill('fixture-reader');
			await page.locator('#email').fill('reader@fixture.invalid');
			await expect(page.locator('#username')).toHaveAttribute('autocapitalize', 'none');
			await expect(page.locator('#username')).toHaveAttribute('spellcheck', 'false');
			await page.locator('#password').fill('fixture-first-password');
			await page.locator('#confirmation').fill('fixture-other-password');
			await page.locator('form[action="?/register"] button[type="submit"]').click();
			await expect(page.locator('#register-error')).toBeFocused();
			await expect(page.locator('#email')).toHaveValue('reader@fixture.invalid');
			await expect(page.locator('#name')).toHaveValue('Fixture reader');
			await expect(page.locator('#password')).toHaveValue('');
			await expect(page.locator('#confirmation')).toHaveValue('');
		});

		test('account focuses mismatched-password feedback without changing credentials', async ({
			page
		}) => {
			await login(page);
			await page.goto('/account');
			await page.locator('#currentPassword').fill('fixture-browser-password');
			await page.locator('#newPassword').fill('fixture-first-password');
			await page.locator('#confirmation').fill('fixture-other-password');
			await page.locator('form[action="?/password"] button[type="submit"]').click();
			await expect(page.locator('#account-error')).toBeFocused();
			await expect(page.locator('#currentPassword')).toHaveValue('');
			await expect(page.locator('#newPassword')).toHaveValue('');
			await expect(page.locator('#confirmation')).toHaveValue('');
			await login(page);
		});
	});
}
