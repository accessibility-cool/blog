import { prerender } from '$app/server';
import * as v from 'valibot';
import { postQuery, postsQuery, SLUG_MAX_LENGTH } from '@a11y.cool/data/sanity/queries';
import type { PostQueryResult, PostsQueryResult } from '@a11y.cool/data/sanity/sanity.types';
import { isBlogEnabled } from '#lib/features.ts';
import { fetchOr } from '#lib/sanity.server.ts';

/*
 * Remote functions are served from /_app/remote/…, not /blog, so the /blog
 * route gate does not cover them — each one checks the flag itself.
 * `prerender` + `dynamic: true`: see ../data.remote.ts.
 */

/** Every live post, newest first — listing fields only, no bodies. `[]` while the blog is off. */
export const getPosts = prerender(
	async () => (isBlogEnabled() ? fetchOr<PostsQueryResult>('posts', [], postsQuery) : []),
	{ dynamic: true }
);

/** One live post by slug, or `null` (the route turns that into a 404). `null` while the blog is off. */
export const getPost = prerender(
	v.pipe(v.string(), v.maxLength(SLUG_MAX_LENGTH)),
	async (slug) =>
		isBlogEnabled()
			? fetchOr<PostQueryResult>(`post ${JSON.stringify(slug)}`, null, postQuery, { slug })
			: null,
	{ dynamic: true }
);
