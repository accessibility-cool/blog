import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Security headers and the CSP, asserted against a production build: every
 * prerendered page must hydrate under its hash-based policy, server-rendered
 * pages under the nonce-based one, without a single violation; non-page
 * responses carry the deny-all policy from hooks.server.ts.
 */

const PAGES = ['/', '/about', '/blog', '/imprint', '/privacy-policy'];
const CRAWL_FILES = ['/sitemap.xml', '/rss.xml', '/llms.txt'];

const SHARED_HEADERS = {
	'x-frame-options': 'DENY',
	'x-content-type-options': 'nosniff',
	'referrer-policy': 'strict-origin-when-cross-origin',
	'strict-transport-security': 'max-age=31536000; includeSubDomains; preload',
	'cross-origin-opener-policy': 'same-origin'
};

/** Collect every CSP violation the page reports, from first byte on. */
async function watchViolations(page: Page): Promise<string[]> {
	const violations: string[] = [];
	await page.exposeFunction('__reportCspViolation', (message: string) => violations.push(message));
	await page.addInitScript(() => {
		document.addEventListener('securitypolicyviolation', (event) => {
			const report = (window as unknown as { __reportCspViolation: (m: string) => void })
				.__reportCspViolation;
			report(`${event.violatedDirective} blocked ${event.blockedURI || 'inline'}`);
		});
	});
	page.on('console', (message) => {
		if (message.text().includes('Content Security Policy')) violations.push(message.text());
	});
	return violations;
}

test.describe('prerendered pages', () => {
	for (const path of PAGES) {
		test(`${path} is prerendered with a hash-based CSP and no violations`, async ({ page }) => {
			const violations = await watchViolations(page);
			const response = await page.goto(path);
			expect(response!.ok()).toBe(true);

			// Static HTML carries its policy in a <meta> tag: hashes, never a nonce
			const csp = await page
				.locator('meta[http-equiv="content-security-policy"]')
				.getAttribute('content');
			const scriptSrc = csp!.split(';').find((part) => part.trim().startsWith('script-src'));
			expect(scriptSrc, 'script-src').toMatch(/'sha256-[^']+'/);
			expect(scriptSrc, 'script-src').not.toContain("'unsafe-inline'");
			expect(scriptSrc, 'script-src').not.toContain("'nonce-");
			expect(csp).toContain("object-src 'none'");
			expect(csp).toContain("base-uri 'none'");

			await page.waitForLoadState('networkidle');
			expect(violations, 'CSP violations').toEqual([]);
		});
	}

	// Prerendered pages are static files: Netlify sends them the headers in _headers,
	// which `vite preview` does not apply — so assert the file itself.
	test('_headers gives static pages every header the hook sets', () => {
		const file = readFileSync(new URL('../_headers', import.meta.url), 'utf8');
		const headers = Object.fromEntries(
			file
				.split('\n')
				.filter((line) => /^\s+[\w-]+:/.test(line))
				.map((line) => {
					const [name, ...value] = line.trim().split(':');
					return [name.toLowerCase(), value.join(':').trim()];
				})
		);
		for (const [name, value] of Object.entries(SHARED_HEADERS)) {
			expect(headers[name], name).toBe(value);
		}
		expect(headers['permissions-policy']).toContain('camera=()');
		// The one directive a <meta> CSP cannot carry — and nothing that could block scripts
		expect(headers['content-security-policy']).toBe("frame-ancestors 'none'");
	});
});

test.describe('server-rendered pages', () => {
	test('a 404 page sends the security headers and a nonce CSP', async ({ page }) => {
		const violations = await watchViolations(page);
		const response = await page.goto('/this-page-does-not-exist');
		expect(response!.status()).toBe(404);
		const headers = response!.headers();

		for (const [name, value] of Object.entries(SHARED_HEADERS)) {
			expect(headers[name], name).toBe(value);
		}
		expect(headers['permissions-policy']).toContain('camera=()');

		const csp = headers['content-security-policy'];
		const scriptSrc = csp.split(';').find((part) => part.trim().startsWith('script-src'));
		expect(scriptSrc, 'script-src').toMatch(/'nonce-[^']+'/);
		expect(scriptSrc, 'script-src').not.toContain("'unsafe-inline'");
		expect(csp).toContain("frame-ancestors 'none'");
		expect(csp).toContain("object-src 'none'");

		// Kit's inline bootstrap must carry the nonce, or the page never hydrates
		const nonce = scriptSrc!.match(/'nonce-([^']+)'/)![1];
		const inline = page.locator('script:not([src]):not([type="application/ld+json"])');
		expect(await inline.count(), 'inline bootstrap script').toBeGreaterThan(0);
		for (const script of await inline.all()) {
			// Browsers hide the nonce attribute from getAttribute; the property keeps it
			expect(await script.evaluate((el) => (el as HTMLScriptElement).nonce)).toBe(nonce);
		}

		await page.waitForLoadState('networkidle');
		expect(violations, 'CSP violations').toEqual([]);
	});

	// A 404 raised in a load (unknown post) must still pass through the hook's header loop
	test('a 404 from a load is covered too', async ({ page }) => {
		const response = await page.goto('/blog/this-post-does-not-exist');
		expect(response!.status()).toBe(404);
		for (const [name, value] of Object.entries(SHARED_HEADERS)) {
			expect(response!.headers()[name], name).toBe(value);
		}
	});
});

test.describe('non-page responses', () => {
	for (const path of CRAWL_FILES) {
		test(`${path} gets the deny-all CSP and the shared headers`, async ({ request }) => {
			const response = await request.get(path);
			expect(response.ok()).toBe(true);
			const headers = response.headers();
			expect(headers['content-security-policy']).toBe(
				"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
			);
			for (const [name, value] of Object.entries(SHARED_HEADERS)) {
				expect(headers[name], name).toBe(value);
			}
		});
	}
});
