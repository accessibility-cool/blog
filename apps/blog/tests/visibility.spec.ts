import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Content must never depend on JavaScript or on motion: the entry animation is
 * pure CSS (`.animate-entry`), so every section is visible with JS disabled and
 * appears without any animation under reduced motion. Plus an axe scan of every page.
 */

const PAGES = ['/', '/about', '/blog', '/imprint', '/privacy-policy'];

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function expectMainContent(page: Page) {
	await expect(page.locator('h1')).toBeVisible();
	await expect(page.locator('header').first()).toBeVisible();
	await expect(page.locator('footer')).toBeVisible();
}

test.describe('with JavaScript disabled', () => {
	test.use({ javaScriptEnabled: false });

	for (const path of PAGES) {
		test(`${path} shows all of its content`, async ({ page }) => {
			await page.goto(path);
			await expectMainContent(page);
			// The CSS entry animation still runs; every section ends fully opaque.
			for (const section of await page.locator('.animate-entry').all()) {
				await expect(section).toHaveCSS('opacity', '1');
			}
		});
	}
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	for (const path of PAGES) {
		test(`${path} shows all of its content without animating`, async ({ page }) => {
			await page.goto(path);
			await expectMainContent(page);
			const animated = await page
				.locator('.animate-entry')
				.evaluateAll((sections) =>
					sections.filter(
						(el) =>
							getComputedStyle(el).animationName !== 'none' || getComputedStyle(el).opacity !== '1'
					)
				);
			expect(animated, 'sections still animating or hidden').toHaveLength(0);
		});

		// Reduced motion so axe never samples a half-faded section's contrast.
		test(`${path} has no axe violations`, async ({ page }) => {
			await page.goto(path);
			await page.waitForLoadState('networkidle');
			const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
			expect(
				violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target).join(', ')}`)
			).toEqual([]);
		});
	}
});
