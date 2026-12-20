import { prerender } from '$app/server';
import * as v from 'valibot';
import {
	aboutQuery,
	homeQuery,
	pageQuery,
	settingsQuery,
	SLUG_MAX_LENGTH
} from '@a11y.cool/data/sanity/queries';
import type {
	AboutQueryResult,
	HomeQueryResult,
	PageQueryResult,
	SettingsQueryResult
} from '@a11y.cool/data/sanity/sanity.types';
import { fetchOr } from '#lib/sanity.server.ts';

/*
 * `prerender`, not `query`: results are baked into static files at build time and served
 * by the CDN (a Sanity webhook triggers a Netlify build to refresh them). `dynamic: true`
 * keeps the old runtime path as a fallback for inputs the build never saw, such as an
 * unknown slug or a server-rendered 404 page.
 */

/** Site-wide identity: title, entity sentence, official profiles (`sameAs`). */
export const getSettings = prerender(
	async () => fetchOr<SettingsQueryResult>('site settings', null, settingsQuery),
	{ dynamic: true }
);

/** The `home` singleton. */
export const getHome = prerender(async () => fetchOr<HomeQueryResult>('home', null, homeQuery), {
	dynamic: true
});

/** The `about` singleton, with its members dereferenced. */
export const getAbout = prerender(
	async () => fetchOr<AboutQueryResult>('about', null, aboutQuery),
	{ dynamic: true }
);

/**
 * A `page` by slug (`imprint`, `privacy-policy`). Length-capped: this is an
 * unauthenticated endpoint whose argument becomes a GROQ parameter.
 */
export const getPage = prerender(
	v.pipe(v.string(), v.maxLength(SLUG_MAX_LENGTH)),
	async (slug) =>
		fetchOr<PageQueryResult>(`page ${JSON.stringify(slug)}`, null, pageQuery, { slug }),
	{ dynamic: true }
);
