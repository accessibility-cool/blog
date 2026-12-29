import { defineConfig, type Project } from '@playwright/test';
import config from '../a11y.config.ts';

/** Every route is scanned in each of these; keyboard checks run on the desktop ones. */
export const VARIANTS = {
	'desktop-light': { viewport: { width: 1280, height: 800 }, colorScheme: 'light' },
	'desktop-dark': { viewport: { width: 1280, height: 800 }, colorScheme: 'dark' },
	'mobile-light': {
		viewport: { width: 390, height: 844 },
		colorScheme: 'light',
		isMobile: true,
		hasTouch: true
	},
	'mobile-dark': {
		viewport: { width: 390, height: 844 },
		colorScheme: 'dark',
		isMobile: true,
		hasTouch: true
	}
} as const;

const ROOT = process.cwd();

export default defineConfig({
	testDir: '.',
	testMatch: 'a11y.spec.ts',
	outputDir: '../test-results/a11y',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	// Flaky scans are retried inside the test (a violation must show up twice), never blindly here.
	retries: 0,
	reporter: process.env.CI
		? [
				['github'],
				['list'],
				['html', { outputFolder: '../playwright-report/a11y', open: 'never' }]
			]
		: [['list'], ['html', { outputFolder: '../playwright-report/a11y', open: 'never' }]],
	webServer: config.apps.map((app) => ({
		command: app.webServer.command,
		url: app.webServer.url,
		cwd: ROOT,
		timeout: app.webServer.timeout ?? 240_000,
		reuseExistingServer: !process.env.CI,
		stdout: 'ignore',
		stderr: 'pipe'
	})),
	projects: config.apps.flatMap((app) =>
		Object.entries(VARIANTS).map(([variant, use]): Project => ({
			name: `${app.name}:${variant}`,
			grep: new RegExp(`@app-${app.name}(\\s|$)`),
			metadata: { app: app.name, variant },
			use: {
				browserName: 'chromium',
				baseURL: app.webServer.url,
				reducedMotion: 'reduce',
				...use
			}
		}))
	)
});
