import { error } from '@sveltejs/kit';
import { isBlogEnabled } from '#lib/features.ts';
import type { LayoutLoad } from './$types';

// Prerendered (with every post the listing links to) only while the blog is on;
// off, there is nothing to build and the 404 below is rendered per request.
export const prerender = isBlogEnabled();

/**
 * The whole /blog subtree is a 404 while the flag is off. Gated in a load, not
 * in hooks.server.ts: an error thrown in `handle` skips the security headers the
 * hook sets, while a load error still renders through `resolve()` and gets them.
 */
export const load: LayoutLoad = () => {
	if (!isBlogEnabled()) error(404, 'Not found');
};
