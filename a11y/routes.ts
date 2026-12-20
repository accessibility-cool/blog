import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { A11yApp } from './config.ts';

/** Route ids ('/', '/blog/[slug]', '/(app)/settings') of every `+page.svelte` under `routesDir`. */
export function discoverRoutes(routesDir: string): string[] {
	return readdirSync(routesDir, { recursive: true, encoding: 'utf8' })
		.filter((file) => /^\+page(@[^.]*)?\.svelte$/.test(file.split(sep).at(-1) ?? ''))
		.map(
			(file) =>
				'/' +
				relative(routesDir, join(routesDir, file, '..'))
					.split(sep)
					.join('/')
		)
		.map((id) => (id === '/.' || id === '/' ? '/' : id))
		.sort();
}

/** Fills a route id with params; drops (groups); empty [[optional]] segments vanish. */
export function toPath(routeId: string, params: Record<string, string> = {}): string {
	const segments = routeId.split('/').flatMap((segment) => {
		if (/^\(.+\)$/.test(segment)) return [];
		return [
			segment.replace(
				/\[{1,2}(?:\.\.\.)?([^\]=]+)(?:=[^\]]+)?\]{1,2}/g,
				(match, name: string) => {
					const value = params[name];
					if (
						value === undefined &&
						!match.startsWith('[[') &&
						!match.startsWith('[...')
					) {
						throw new Error(`${routeId}: missing param "${name}"`);
					}
					return value ?? '';
				}
			)
		];
	});
	return '/' + segments.filter(Boolean).join('/');
}

export interface Target {
	routeId: string;
	path: string;
}

/** Problems: discovered routes without a config entry, and stale entries without a route. */
export function coverageProblems(app: A11yApp, discovered: string[]): string[] {
	const configured = Object.keys(app.routes);
	return [
		...discovered
			.filter((id) => !configured.includes(id))
			.map((id) => `${app.name}: route ${id} has no entry in a11y.config.ts`),
		...configured
			.filter((id) => !discovered.includes(id))
			.map((id) => `${app.name}: a11y.config.ts lists ${id}, but no such route exists`)
	];
}

/** Concrete paths to scan (skipped routes excluded), prefixed with `base`. */
export function targets(app: A11yApp): Target[] {
	return Object.entries(app.routes).flatMap(([routeId, entry]) => {
		if ('skip' in entry) return [];
		const paramSets = 'params' in entry ? entry.params : [{}];
		return paramSets.map((params) => {
			const path = toPath(routeId, params);
			return { routeId, path: app.base ? app.base + (path === '/' ? '' : path) : path };
		});
	});
}
