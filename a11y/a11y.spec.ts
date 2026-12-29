import { appendFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import config from '../a11y.config.ts';
import { KIT_VERSION, WCAG_TAGS } from './config.ts';
import { coverageProblems, discoverRoutes, targets, type Target } from './routes.ts';
import { exceptionProblems, todayUtc, waiverProblems, type Exception } from './waivers.ts';

const EXCEPTIONS_FILE = 'a11y-exceptions.json';
const exceptions: Exception[] = existsSync(EXCEPTIONS_FILE)
	? JSON.parse(readFileSync(EXCEPTIONS_FILE, 'utf8'))
	: [];
const tags = config.bestPractice === false ? WCAG_TAGS : [...WCAG_TAGS, 'best-practice'];

interface Finding {
	rule: string;
	impact?: string | null;
	help: string;
	selector: string;
}

test.describe('kit', { tag: config.apps.map((app) => `@app-${app.name}`) }, () => {
	test(`config is valid (kit ${KIT_VERSION})`, () => {
		const today = todayUtc();
		const problems = [
			...(config.requiredEnv ?? [])
				.filter((k) => !process.env[k])
				.map((k) => `env ${k} is not set (A11Y_ENV secret)`),
			...(Array.isArray(exceptions) ? exceptions : [{}]).flatMap((e, i) =>
				exceptionProblems(e, today).map((p) => `${EXCEPTIONS_FILE}[${i}]: ${p}`)
			),
			...config.apps.flatMap((app) => [
				...coverageProblems(app, discoverRoutes(join(app.dir, 'src/routes'))),
				...Object.entries(app.routes).flatMap(([id, entry]) =>
					'skip' in entry
						? waiverProblems(entry.skip, today).map(
								(p) => `${app.name} skip ${id}: ${p}`
							)
						: []
				)
			])
		];
		expect(problems, problems.join('\n')).toEqual([]);
	});
});

/** Drops findings covered by an exception (same rule + route, element matches the selector). */
async function unexcepted(page: Page, target: Target, findings: Finding[]) {
	const relevant = exceptions.filter(
		(e) => e.route === target.routeId || e.route === target.path
	);
	const left: Finding[] = [];
	for (const f of findings) {
		const selectors = relevant.filter((e) => e.rule === f.rule).map((e) => e.selector);
		const covered =
			selectors.length > 0 &&
			(await page.evaluate(
				([el, sels]) => {
					const node = document.querySelector(el);
					return !!node && sels.some((s) => node.closest(s));
				},
				[f.selector, selectors] as const
			));
		if (!covered) left.push(f);
	}
	return left;
}

async function open(
	page: Page,
	path: string,
	colorScheme: 'light' | 'dark',
	app: (typeof config.apps)[number]
) {
	if (app.beforeNavigate) await page.addInitScript(app.beforeNavigate({ colorScheme }));
	const response = await page.goto(path, { waitUntil: 'load' });
	await page.waitForLoadState('networkidle', { timeout: 5_000 }).catch(() => {});
	await page.evaluate(() => document.fonts.ready);
	return response;
}

async function axe(page: Page): Promise<Finding[]> {
	const { violations } = await new AxeBuilder({ page }).withTags(tags).analyze();
	return violations.flatMap((v) =>
		v.nodes.map((n) => ({
			rule: v.id,
			impact: v.impact,
			help: `${v.help} (${v.helpUrl})`,
			selector: n.target.join(' ')
		}))
	);
}

/** Tabs through the page: skip link first, visible focus on the first 30 stops, no trap. */
async function keyboard(page: Page): Promise<Finding[]> {
	const findings: Finding[] = [];
	const focused = () =>
		page.evaluate(() => {
			const el = document.activeElement;
			if (!el || el === document.body) return null;
			if (!el.hasAttribute('data-a11y-stop')) {
				el.setAttribute(
					'data-a11y-stop',
					String(document.querySelectorAll('[data-a11y-stop]').length)
				);
			}
			const id = Number(el.getAttribute('data-a11y-stop'));
			const path: string[] = [];
			for (
				let n: Element | null = el;
				n && n !== document.documentElement;
				n = n.parentElement
			) {
				path.unshift(
					n.id
						? `#${CSS.escape(n.id)}`
						: `${n.localName}:nth-child(${[...(n.parentElement?.children ?? [])].indexOf(n) + 1})`
				);
				if (n.id) break;
			}
			return {
				id,
				selector: path.join(' > '),
				tag: el.localName,
				href: el.getAttribute('href')
			};
		});

	// Skip link: first tab stop, an in-page link whose activation lands in <main>.
	await page.keyboard.press('Tab');
	const first = await focused();
	if (!first || first.tag !== 'a' || !first.href?.startsWith('#')) {
		findings.push({
			rule: 'keyboard-skip-link',
			help: 'First tab stop must be a skip link (<a href="#main">)',
			selector: first?.selector ?? 'body'
		});
	} else {
		await page.keyboard.press('Enter');
		const inMain = () => page.evaluate(() => !!document.activeElement?.closest('main'));
		if (!(await inMain())) await page.keyboard.press('Tab');
		if (!(await inMain())) {
			findings.push({
				rule: 'keyboard-skip-link',
				help: 'Skip link must move focus into <main>',
				selector: first.selector
			});
		}
	}

	// Visible focus + trap: walk the tab order from the top.
	await page.evaluate(() => {
		(document.activeElement as HTMLElement | null)?.blur();
		window.scrollTo(0, 0);
	});
	const STYLE = [
		'outline-style',
		'outline-width',
		'outline-color',
		'box-shadow',
		'border-color',
		'background-color',
		'color',
		'text-decoration-line',
		'opacity',
		'clip-path',
		'width',
		'height',
		'transform'
	];
	const seen: number[] = [];
	for (let i = 0; i < 300; i++) {
		await page.keyboard.press('Tab');
		const stop = await focused();
		if (!stop) return findings; // focus left the document: reached the end, no trap
		const prev = seen.at(-1);
		if (stop.id !== prev && seen.includes(stop.id)) {
			findings.push({
				rule: 'keyboard-trap',
				help: 'Tab cycles back without leaving the page',
				selector: stop.selector
			});
			return findings;
		}
		if (stop.id !== prev) {
			seen.push(stop.id);
			if (seen.length <= 30 && stop.tag !== 'iframe') {
				const visible = await page.evaluate((props) => {
					const el = document.activeElement as HTMLElement;
					const snap = () =>
						[el, el.parentElement]
							.flatMap((n) =>
								n
									? [null, '::before', '::after'].flatMap((p) =>
											props.map((k) =>
												getComputedStyle(n, p).getPropertyValue(k)
											)
										)
									: []
							)
							.join('|');
					const on = snap();
					el.blur();
					const off = snap();
					el.focus();
					return on !== off;
				}, STYLE);
				if (!visible)
					findings.push({
						rule: 'keyboard-focus-visible',
						help: 'Focused element looks the same as unfocused',
						selector: stop.selector
					});
			}
		}
	}
	findings.push({
		rule: 'keyboard-trap',
		help: 'Still inside the page after 300 Tab presses',
		selector: 'body'
	});
	return findings;
}

function fail(label: string, findings: Finding[]) {
	if (!findings.length) return;
	const rows = findings.map(
		(f) => `| ${f.rule} | ${f.impact ?? ''} | \`${f.selector}\` | ${f.help} |`
	);
	if (process.env.GITHUB_STEP_SUMMARY) {
		appendFileSync(
			process.env.GITHUB_STEP_SUMMARY,
			`\n**${label}**\n\n| rule | impact | element | help |\n|---|---|---|---|\n${rows.join('\n')}\n`
		);
	}
	throw new Error(`${findings.length} a11y finding(s) on ${label}:\n${rows.join('\n')}`);
}

const key = (f: Finding) => `${f.rule} ${f.selector}`;

for (const app of config.apps) {
	test.describe(app.name, { tag: `@app-${app.name}` }, () => {
		const all = [
			...targets(app),
			{ routeId: '(404)', path: `${app.base ?? ''}/a11y-gate-not-found` }
		];
		for (const target of all) {
			test(`axe ${target.path}`, async ({ page }, info) => {
				const scheme = (info.project.use.colorScheme ?? 'light') as 'light' | 'dark';
				const response = await open(page, target.path, scheme, app);
				expect(response?.status(), 'HTTP status').toBe(
					target.routeId === '(404)' ? 404 : 200
				);
				let findings = await unexcepted(page, target, await axe(page));
				if (findings.length) {
					// A finding only counts when a fresh load reproduces it (animations, lazy content).
					await open(page, target.path, scheme, app);
					const again = new Set((await axe(page)).map(key));
					findings = findings.filter((f) => again.has(key(f)));
				}
				fail(`${info.project.name} ${target.path}`, findings);
			});

			test(`keyboard ${target.path}`, async ({ page }, info) => {
				test.skip(
					info.project.use.isMobile === true,
					'keyboard checks run on desktop variants'
				);
				await open(
					page,
					target.path,
					(info.project.use.colorScheme ?? 'light') as 'light' | 'dark',
					app
				);
				fail(
					`${info.project.name} ${target.path} (keyboard)`,
					await unexcepted(page, target, await keyboard(page))
				);
			});
		}
	});
}
