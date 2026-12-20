---
name: ui-quality
description: Use when creating or changing any UI — components, views, pages, routes, layouts, forms, styles, images, fonts or animations. Enforces semantic HTML, accessibility (WCAG 2.2 AA), performance and purposeful motion, plus the definition of done for UI work.
version: 1.0.0
---

# UI quality

Shared across repos, copied byte-identical; do not edit per repo. If the repo has a more specific
skill (accessibility, animation, components), follow it too: it wins on repo details, this wins on
the baseline.

The rule behind every rule: **plain, semantic HTML first; the simplest thing that works.**

## 1. Semantic HTML (must have)

- Native element over ARIA, always. ARIA only when no native element exists (e.g. tabs, combobox).
- Action → `<button type="button">`. Navigation → `<a href>`. Never a clickable `div`/`span`.
- One `<main>` per page; `<header>`, `<nav>` (with `aria-label` if more than one), `<footer>`.
- One `<h1>` per page; headings go in order (no skipping h2 → h4). Pick the level by structure,
  style it with CSS.
- `<section>` only with a heading; otherwise it's a `<div>`.
- Lists are `<ul>`/`<ol>`; key/value pairs `<dl>`; data `<table>` with `<th scope>`.
- Modal → `<dialog>` with `showModal()`. Disclosure → `<details>`/`<summary>`.
- Forms: every input has a `<label>`; groups use `<fieldset>` + `<legend>`; submit via `<form>`.
- No wrapper-of-wrapper components, no abstraction for one use, no `div` soup. If a native element
  does the job, don't build a component.

```svelte
<!-- bad -->
<div class="btn" onclick={save}>Save</div>
<div class="title-lg">Projects</div>

<!-- good -->
<button type="button" onclick={save}>Save</button>
<h2>Projects</h2>
```

## 2. Accessibility (WCAG 2.2 AA)

- **Keyboard**: everything works with Tab / Shift+Tab / Enter / Space / Esc; logical order, no
  positive `tabindex`, no trap. Modals return focus to their trigger on close.
- **Focus**: always visible. Never `outline: none` without an equal-or-better replacement
  (`:focus-visible` ring with ≥ 3:1 contrast).
- **Contrast**: text ≥ 4.5:1, large text (≥ 24px, or ≥ 18.66px bold) and UI/icons/borders ≥ 3:1.
  Check light **and** dark theme.
- **Names**: every control has an accessible name. Icon-only buttons get `aria-label`; the icon
  gets `aria-hidden="true"`. Link text makes sense alone (no "click here").
- **Images**: informative → `alt` describes the content/purpose; decorative → `alt=""`; text in
  images is avoided. No "image of …".
- **Forms**: errors in text (not colour alone), linked with `aria-describedby`, field marked
  `aria-invalid="true"`; required fields marked visibly and with `required`.
- **Targets**: pointer targets ≥ 24×24px (aim for 44px on touch).
- **Pages**: `<html lang>` set; every page has a unique, descriptive `<title>`; a skip link to
  `<main>` exists in the layout.
- **State**: use native state (`disabled`, `checked`, `open`) or `aria-expanded`/`aria-current`/
  `aria-pressed`; announce async results with a polite live region only when nothing else does.
- Never silence a framework a11y warning (`svelte-ignore a11y_*`) without a written reason.

```svelte
<!-- bad -->
<button onclick={close}><X /></button>
<input placeholder="Email" />

<!-- good -->
<button type="button" onclick={close} aria-label="Close"><X aria-hidden="true" /></button>

<label for="email">Email</label>
<input id="email" type="email" required aria-invalid={!!error} aria-describedby="email-error" />
{#if error}<p id="email-error">{error}</p>{/if}
```

## 3. Performance

- **Ship less JS**: render on the server / prerender when content is static. No client-only
  library for something that is static or can be CSS. No new dependency for what a few lines do.
- **Images**: always `width` + `height` (or `aspect-ratio`) so nothing shifts (CLS); responsive
  `srcset`/`sizes`; modern formats; `loading="lazy"` + `decoding="async"` below the fold; the
  LCP image is **not** lazy (`fetchpriority="high"`).
- **Fonts**: `font-display: swap` (or `optional`); preload only the 1–2 fonts above the fold;
  subset; prefer `woff2`.
- **Layout**: don't read layout (`offsetHeight`, `getBoundingClientRect`) and write styles in the
  same loop; prefer CSS (grid, `clamp()`, container queries) over JS measuring.
- **Load lazily what is heavy and below the fold or behind an interaction** (dynamic `import()`).
- Third-party embeds (video, maps) load on interaction or with a lightweight facade.

```svelte
<!-- bad -->
<img src={photo.url} />

<!-- good -->
<img src={photo.url} srcset={photo.srcset} sizes="(min-width: 64rem) 50vw, 100vw"
	width={photo.width} height={photo.height} alt={photo.alt} loading="lazy" decoding="async" />
```

## 4. Animations (only when you add one)

- Purposeful: it explains a change (enter, exit, state, spatial relation). No decorative noise.
- Animate `transform` and `opacity` only. Never `width`/`height`/`top`/`left`/`margin`.
- UI durations 150–300ms; ease-out for enter, ease-in for exit; nothing over ~500ms.
- Interruptible: CSS transitions or the framework's built-ins (Svelte `transition:`/`animate:`)
  over JS timelines; no heavy animation library.
- **Never block or hide content on load**: content is visible in the server HTML and without JS.
- **`prefers-reduced-motion: reduce`**: remove movement (keep at most a short opacity fade).
  JS-driven motion needs its own `matchMedia` check; CSS can't stop it.
- No auto-playing motion longer than 5s without a pause control.

```css
.panel { transition: transform 200ms ease-out, opacity 200ms ease-out; }
@media (prefers-reduced-motion: reduce) {
	.panel { transition: opacity 150ms linear; transform: none; }
}
```

```svelte
<script lang="ts">
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
</script>

{#if open}
	<div transition:fly={{ y: prefersReducedMotion.current ? 0 : 8, duration: 200 }}>…</div>
{/if}
```

## 5. Definition of done (every UI change)

- [ ] Semantic HTML; no div-buttons; heading order and landmarks correct.
- [ ] Keyboard only: reach, operate and leave everything; focus always visible.
- [ ] Checked in light **and** dark theme, at mobile width (~390px) and desktop.
- [ ] Reduced motion checked if anything animates.
- [ ] No layout shift; images sized; no new dependency without a reason.
- [ ] Repo checks green (types, lint, build).
- [ ] **If the repo has the a11y kit** (`a11y/` folder + `a11y.config.ts`):
  - every new route is listed in `a11y.config.ts` (dynamic segments with real sample params);
  - `pnpm check-a11y` and `pnpm a11y` are green locally;
  - no new entry in `a11y-exceptions.json` unless the issue is genuinely third-party, with
    reason, issue link and expiry. Fix the code instead of waiving it.
