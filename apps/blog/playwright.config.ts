import type { PlaywrightTestConfig } from '@playwright/test';

// PORT: run beside another local server already holding 4173
const port = Number(process.env.PORT ?? 4173);

const config: PlaywrightTestConfig = {
	webServer: {
		command: `pnpm run build && pnpm run preview --port ${port} --strictPort`,
		port,
		// The SEO suite covers the blog, its feed and its sitemap entries
		env: { PUBLIC_BLOG_ENABLED: 'true' }
	},
	use: { baseURL: `http://localhost:${port}` },
	testDir: 'tests',
	testMatch: /(.+\.)?(test|spec)\.[jt]s/
};

export default config;
