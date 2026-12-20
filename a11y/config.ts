/**
 * a11y gate kit — shared, copied verbatim into every repo. Do not edit per repo;
 * repo-specific settings live in `/a11y.config.ts` at the repo root.
 */
export const KIT_VERSION = '1.0.0';

/** WCAG 2.2 AA as far as axe can test it. */
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** A time-boxed waiver: route skips and violation exceptions share this shape. */
export interface Waiver {
	reason: string;
	/** Tracking issue URL. */
	issue: string;
	/** YYYY-MM-DD, at most 90 days from today. */
	expires: string;
}

/** Every page route discovered under `src/routes` needs one entry. */
export type RouteEntry =
	| Record<string, never>
	/** One scan per params object, e.g. `[{ slug: 'some-post' }]`. */
	| { params: Record<string, string>[] }
	/** Not scanned until it expires (e.g. logged-in routes, deferred to kit v1.1). */
	| { skip: Waiver };

export interface A11yApp {
	/** Short id used in test titles and project names. */
	name: string;
	/** App directory relative to the repo root ('.' for single-app repos). */
	dir: string;
	/** Production-like server: build + preview. Runs from the repo root. */
	webServer: { command: string; url: string; timeout?: number };
	/** SvelteKit `paths.base`, e.g. '/shop'. */
	base?: string;
	/** Keyed by route id as SvelteKit prints it: '/', '/blog/[slug]', '/(app)/settings'. */
	routes: Record<string, RouteEntry>;
	/** Runs before every navigation, e.g. to set a stored theme: `localStorage.theme = 'dark'`. */
	beforeNavigate?: (ctx: { colorScheme: 'light' | 'dark' }) => string;
}

export interface A11yConfig {
	apps: A11yApp[];
	/** axe `best-practice` rules block too. Default true; opting out needs a reason in the repo. */
	bestPractice?: boolean;
	/**
	 * Env vars the build needs (e.g. API tokens). CI loads them from the `A11Y_ENV` secret;
	 * a missing one fails the gate instead of silently scanning an empty site.
	 */
	requiredEnv?: string[];
}

export const defineA11yConfig = (config: A11yConfig) => config;
