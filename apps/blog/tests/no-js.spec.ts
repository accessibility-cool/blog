import { expect, test } from '@playwright/test';
import a11yConfig from '../../../a11y.config.ts';
import { targets } from '../../../a11y/routes.ts';

/** Content must never depend on JS to become visible: animated sections start hidden only when scripting runs. */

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
			const animated = page.locator('[class*="animate-initial"]');
			await expect(animated.first()).toBeAttached();
			// toBeVisible ignores opacity, so check every animated element (incl. landmark wrappers) directly.
			const hidden = await animated.evaluateAll((nodes) =>
				nodes
					.filter((el) => {
						const style = getComputedStyle(el);
						return style.opacity !== '1' || style.transform !== 'none';
					})
					.map((el) => el.outerHTML.slice(0, 100))
			);
			expect(hidden).toEqual([]);
		});
	}
});

test('with JS the animations still play', async ({ page }) => {
	await page.goto('/');
	const header = page.locator('header').first();
	await expect(header).toHaveClass(/animate-fly-in-up/);
	await expect(header).not.toHaveClass(/animate-initial/);
	await expect(page.locator('footer').locator('..')).toHaveClass(/animate-fly-in-up/);
	// The hidden starting state still applies when scripting runs.
	const initialOpacity = await page.evaluate(() => {
		const probe = document.body.appendChild(document.createElement('div'));
		probe.className = 'animate-initial';
		return getComputedStyle(probe).opacity;
	});
	expect(initialOpacity).toBe('0');
});
