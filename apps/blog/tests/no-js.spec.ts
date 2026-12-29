import { expect, test } from '@playwright/test';
import a11yConfig from '../../../a11y.config.ts';
import { targets } from '../../../a11y/routes.ts';

/** Content must never depend on JS to become visible: the entry animation is CSS only, on every audited route. */

// The root package is CommonJS, so from this ESM app the config's module.exports arrives as `default`.
const config = (a11yConfig as { default?: typeof a11yConfig }).default ?? a11yConfig;
const blog = config.apps.find((app) => app.name === 'blog');
if (!blog) throw new Error('a11y.config.ts has no blog app');

test.describe('JS disabled', () => {
	test.use({ javaScriptEnabled: false });

	for (const { path } of targets(blog)) {
		test(`${path} shows header, main and footer without JS`, async ({ page }) => {
			await page.goto(path);
			for (const landmark of ['header', 'main', 'footer']) {
				await expect(page.locator(landmark).first()).toBeVisible();
			}
			const animated = page.locator('.animate-entry');
			await expect(animated.first()).toBeAttached();
			// toBeVisible ignores opacity, so check every animated element (incl. landmark wrappers) directly.
			for (const element of await animated.all()) {
				await expect(element).toHaveCSS('opacity', '1');
			}
		});
	}
});

test('with JS the animations still play', async ({ page }) => {
	await page.goto('/');
	for (const element of [page.locator('header').first(), page.locator('footer').locator('..')]) {
		await expect(element).toHaveCSS('animation-name', 'fly-in-up');
	}
});
