// Self-check of the kit's pure logic: `node --test 'a11y/*.test.ts'`
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { coverageProblems, discoverRoutes, targets, toPath } from './routes.ts';
import { exceptionProblems, waiverProblems } from './waivers.ts';

test('discoverRoutes finds pages, ignores endpoints', () => {
	const dir = mkdtempSync(join(tmpdir(), 'a11y-routes-'));
	for (const p of ['', 'blog/[slug]', '(app)/settings', 'api'])
		mkdirSync(join(dir, p), { recursive: true });
	writeFileSync(join(dir, '+page.svelte'), '');
	writeFileSync(join(dir, 'blog/[slug]/+page.svelte'), '');
	writeFileSync(join(dir, '(app)/settings/+page@.svelte'), '');
	writeFileSync(join(dir, 'api/+server.ts'), '');
	assert.deepEqual(discoverRoutes(dir), ['/', '/(app)/settings', '/blog/[slug]']);
});

test('toPath fills params, drops groups and empty optionals', () => {
	assert.equal(toPath('/'), '/');
	assert.equal(toPath('/(app)/settings'), '/settings');
	assert.equal(toPath('/[[lang]]/about', {}), '/about');
	assert.equal(toPath('/[[lang]]/about', { lang: 'de' }), '/de/about');
	assert.equal(toPath('/blog/[slug=slug]', { slug: 'x' }), '/blog/x');
	assert.equal(toPath('/docs/[...rest]', { rest: 'a/b' }), '/docs/a/b');
	assert.throws(() => toPath('/blog/[slug]'), /missing param "slug"/);
});

test('coverage flags missing and stale entries; targets honour skip and base', () => {
	const app = {
		name: 'x',
		dir: '.',
		base: '/shop',
		webServer: { command: '', url: '' },
		routes: {
			'/': {},
			'/p/[id]': { params: [{ id: '1' }, { id: '2' }] },
			'/admin': { skip: { reason: 'auth', issue: 'https://x', expires: '2099-01-01' } },
			'/gone': {}
		}
	};
	assert.deepEqual(coverageProblems(app, ['/', '/p/[id]', '/admin', '/new']), [
		'x: route /new has no entry in a11y.config.ts',
		'x: a11y.config.ts lists /gone, but no such route exists'
	]);
	assert.deepEqual(
		targets(app).map((t) => t.path),
		['/shop', '/shop/p/1', '/shop/p/2', '/shop/gone']
	);
});

test('waivers need reason, issue URL and expiry within 90 days', () => {
	const ok = { reason: 'r', issue: 'https://github.com/o/r/issues/1', expires: '2026-03-01' };
	assert.deepEqual(waiverProblems(ok, '2026-01-01'), []);
	assert.match(waiverProblems(ok, '2026-03-02').join(), /expired/);
	assert.match(
		waiverProblems({ ...ok, expires: '2026-06-01' }, '2026-01-01').join(),
		/more than 90/
	);
	assert.match(waiverProblems({ ...ok, issue: 'TODO' }, '2026-01-01').join(), /URL/);
	const exc = { ...ok, rule: 'color-contrast', selector: '.muted', route: '/' };
	assert.deepEqual(exceptionProblems(exc, '2026-01-01'), []);
	assert.match(exceptionProblems({ ...exc, selector: 'body' }, '2026-01-01').join(), /specific/);
	assert.match(exceptionProblems({ ...exc, rule: '*' }, '2026-01-01').join(), /one rule/);
});
