import { describe, expect, it } from 'vitest';
import { safeHref } from './global-utils';

describe('safeHref', () => {
	it('keeps site paths, fragments and http(s)/mailto/tel links', () => {
		for (const href of [
			'/about',
			'/',
			'#faq',
			'https://example.com/a',
			'http://example.com',
			'mailto:hi@example.com',
			'tel:+491234'
		]) {
			expect(safeHref(href)).toBe(href);
		}
	});

	it('rejects script and other non-web schemes', () => {
		for (const href of [
			'javascript:alert(1)',
			' JaVaScRiPt:alert(1)',
			'data:text/html,x',
			'vbscript:x'
		]) {
			expect(safeHref(href)).toBeNull();
		}
	});

	// Each of these looks like a site path but a browser resolves it to another host.
	it('rejects paths a browser reads as protocol-relative', () => {
		for (const href of [
			'//evil.example',
			'/\\evil.example',
			'/\t/evil.example',
			'/\n/evil.example',
			'/\r\\evil.example'
		]) {
			expect(safeHref(href)).toBeNull();
		}
	});

	it('rejects empty and non-string values', () => {
		for (const href of ['', '   ', null, undefined, 42, {}]) {
			expect(safeHref(href)).toBeNull();
		}
	});
});
