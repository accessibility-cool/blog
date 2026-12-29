// Repo-specific settings for the a11y gate kit in ./a11y (see a11y/README.md).
// The Sanity Studio (apps/cms) is a separate logged-in app, not a SvelteKit route, so it has
// no entry here; it is deferred to kit v1.1 with the other admin surfaces.
import { defineA11yConfig } from './a11y/config.ts';

export default defineA11yConfig({
	apps: [
		{
			name: 'blog',
			dir: 'apps/blog',
			webServer: {
				command:
					'pnpm --filter a11y.cool-website run build && pnpm --filter a11y.cool-website run preview --port 4183 --strictPort',
				url: 'http://localhost:4183'
			},
			routes: {
				'/': {},
				'/about': {},
				'/blog': {},
				'/blog/[slug]': { params: [{ slug: 'never-remove-the-focus-outline' }] },
				'/imprint': {},
				'/privacy-policy': {}
			}
		}
	],
	// Content comes from the public Sanity dataset (no token); the flag makes /blog render
	// instead of 404ing, so the blog routes are actually scanned.
	requiredEnv: ['PUBLIC_BLOG_ENABLED']
});
