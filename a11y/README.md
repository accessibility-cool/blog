# a11y gate kit — v1.0.0

One accessibility quality gate, copied **verbatim** into each SvelteKit repo. `KIT_VERSION`
in [`config.ts`](./config.ts) and the header of `.github/workflows/a11y.yml` must match across
repos; to check for drift, `diff -r` this folder and the workflow against the pilot
(al-portfolio).

## What it enforces (CI job `a11y`, blocking)

| Layer                       | Check                                                                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static                      | `svelte-check` in every package that has it, with every Svelte `a11y_*` compiler warning as an **error** (list read from the installed Svelte, so it can't go stale). ESLint `svelte/valid-compile: error`.                                                                                                                                                                                                |
| axe                         | axe-core **4.14.1, pinned exactly**. Tags `wcag2a wcag2aa wcag21a wcag21aa wcag22aa` **+ `best-practice`** (blocking by default). Zero violations of any impact. Each route in 4 variants: desktop 1280×800 / mobile 390×844 (touch) × light / dark, `reducedMotion: reduce`, after load + network idle + fonts. A finding counts only if a fresh reload reproduces it. A 404 probe covers the error page. |
| Keyboard (desktop variants) | `keyboard-skip-link`: first Tab stop is an in-page link that moves focus into `<main>`. `keyboard-focus-visible`: the first 30 Tab stops look different focused vs. unfocused. `keyboard-trap`: Tab leaves the page without cycling.                                                                                                                                                                       |
| Coverage                    | Every `+page.svelte` route under `<app>/src/routes` needs an entry in `a11y.config.ts`, and every entry needs a route — a new page without a11y coverage fails CI.                                                                                                                                                                                                                                         |
| Waivers                     | `a11y-exceptions.json` entries and route skips need a reason, an issue URL and `expires` (YYYY-MM-DD) at most 90 days out. Expired or malformed entries fail. Blanket selectors (`*`, `html`, `body`, `main`) and `rule: "*"` are rejected.                                                                                                                                                                |

## Files

```
a11y/                       # the kit — identical in every repo, don't edit per repo
  config.ts                 # KIT_VERSION, tags, config types
  routes.ts                 # route discovery + coverage + params → paths
  waivers.ts                # exception/skip schema and expiry rules
  a11y.spec.ts              # axe + keyboard tests (Playwright)
  playwright.config.ts      # 4 variants per app, webServer per app
  static.ts                 # svelte-check with a11y_* as errors
  kit.test.ts               # self-check of the pure logic (node --test)
  tsconfig.json
  README.md
.github/workflows/a11y.yml  # CI job `a11y` — identical in every repo

a11y.config.ts              # REPO-SPECIFIC: apps, routes, params, skips, requiredEnv
a11y-exceptions.json        # REPO-SPECIFIC: time-boxed waivers ([] when none)
```

## Copying into another repo

1. Copy `a11y/` and `.github/workflows/a11y.yml` unchanged.
2. Root `package.json` (root of a single-app repo, too):
    ```jsonc
    "scripts": {
      "check-a11y": "node a11y/static.ts",
      "a11y": "playwright test -c a11y/playwright.config.ts",
      "a11y:kit": "node --test 'a11y/*.test.ts' && tsc -p a11y"
    },
    "devDependencies": {
      "@axe-core/playwright": "4.14.1",  // exact
      "axe-core": "4.14.1",              // exact
      "@playwright/test": "<same range as the app>",
      "typescript": "…", "@types/node": "…"
    }
    ```
    Pin the transitive copy too: `overrides: { axe-core: 4.14.1 }` in `pnpm-workspace.yaml`
    (or `pnpm.overrides` in `package.json`). The lockfile must contain exactly one `axe-core`.
3. Add `.nvmrc` with an exact Node version (≥ 22.18, for native TypeScript in `node a11y/*.ts`).
   The workflow reads it.
4. Add `'svelte/valid-compile': 'error'` to the ESLint config for `*.svelte`.
5. Write `a11y.config.ts` (see al-portfolio's). Per app: `dir`, a `webServer` that **builds and
   serves production output** (`vite build && vite preview` / `wrangler dev`) on a fixed port,
   `base` if the app uses `paths.base`, and one entry per route:
    - `'/about': {}` — static route
    - `'/blog/[slug]': { params: [{ slug: 'real-post' }] }` — sample values for dynamic segments
    - `'/(app)/settings': { skip: { reason: 'logged-in, kit v1.1', issue: 'https://…', expires: 'YYYY-MM-DD' } }`
      — logged-in routes are deferred to v1.1 through expiring skips.
    - `beforeNavigate` if the theme is stored (e.g. `({ colorScheme }) => \`localStorage.theme='${colorScheme}'\``).
6. `echo '[]' > a11y-exceptions.json`. Ignore `test-results/` and `playwright-report/`.
   Add `/a11y/` and `/.github/workflows/a11y.yml` to `.prettierignore` (and any other
   formatter's ignore file) so the kit stays byte-identical across repos.
7. Delete old per-package `check-a11y` scripts / CI jobs; the workflow runs `pnpm check-a11y`.
8. Run `pnpm a11y:kit && pnpm check-a11y && pnpm a11y` locally, fix findings, open a PR.
9. Make `a11y` a required status check on `dev`/`main`.

Opting out of `best-practice` (`bestPractice: false` in `a11y.config.ts`) is possible but should
come with a comment and an issue; the default is on.

## Secrets

The workflow reads **one** repository secret, **`A11Y_ENV`**: `KEY=value` lines (comments and
blank lines allowed) exported to the build and preview server, each value masked in logs.
List the keys in `requiredEnv` in `a11y.config.ts`; a missing key fails the gate instead of
silently scanning an empty site. Secrets aren't available to PRs from forks.

| Repo         | `A11Y_ENV` keys                                                           |
| ------------ | ------------------------------------------------------------------------- |
| al-portfolio | none (public Sanity dataset) — the secret can stay unset                  |
| others       | whatever their production build reads (API URL/token, Sanity read token…) |

## Exceptions

```json
[
	{
		"rule": "color-contrast",
		"selector": ".chart-legend",
		"route": "/stats",
		"reason": "Legend colours come from the vendor widget; fix tracked upstream",
		"issue": "https://github.com/owner/repo/issues/123",
		"expires": "2027-03-01"
	}
]
```

`rule` is an axe rule id or a keyboard check id. `route` is a route id or a concrete path. An
exception covers a finding when the flagged element is inside an element that matches
`selector`.

## Upgrading the kit

Bump `KIT_VERSION` (semver) here and in the workflow header, then copy the folder to every repo.
Bumping axe-core, adding tags or checks is a **minor** release (it can surface new violations,
so each repo's PR must be green first); changing the config or exceptions format is **major**.
