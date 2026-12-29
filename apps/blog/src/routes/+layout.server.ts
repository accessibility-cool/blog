import type { LayoutServerLoad } from './$types';
import { getNavItems, isBlogEnabled } from '#lib/features.ts';
import { getSettings } from './data.remote';

/**
 * Site-wide data only. Never read `event.url` here: a server load that depends
 * on the URL re-runs (a server round trip) on every client navigation. URL-based
 * meta is built from `page.url` in +layout.svelte instead.
 */
export const load: LayoutServerLoad = async () => {
	// Security headers are set for every response in hooks.server.ts, the CSP in kit.config.ts.
	// Only site-wide identity here — home and about load in their own routes.
	const settings = await getSettings();

	return {
		settings,
		blogEnabled: isBlogEnabled(),
		navItems: getNavItems()
	};
};
