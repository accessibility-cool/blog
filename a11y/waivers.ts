import type { Waiver } from './config.ts';

const DAY = 86_400_000;
export const MAX_WAIVER_DAYS = 90;

/** An axe or keyboard-check finding the repo accepts for now. */
export interface Exception extends Waiver {
	/** axe rule id, or keyboard-skip-link | keyboard-focus-visible | keyboard-trap. */
	rule: string;
	/** CSS selector of the affected element (no blanket html/body/*). */
	selector: string;
	/** Route id ('/blog/[slug]') or concrete path ('/blog/hello'). */
	route: string;
}

const BLANKET = new Set(['', '*', 'html', 'body', ':root', 'main']);

/** Returns problems with a waiver; empty when valid. `today` is YYYY-MM-DD. */
export function waiverProblems(w: Partial<Waiver>, today: string): string[] {
	const problems: string[] = [];
	if (!w.reason?.trim()) problems.push('missing reason');
	if (!/^https?:\/\/\S+$/.test(w.issue ?? '')) problems.push('issue must be a URL');
	if (!/^\d{4}-\d{2}-\d{2}$/.test(w.expires ?? '') || Number.isNaN(Date.parse(w.expires!))) {
		problems.push('expires must be YYYY-MM-DD');
	} else {
		const days = (Date.parse(w.expires!) - Date.parse(today)) / DAY;
		if (days < 0) problems.push(`expired on ${w.expires}`);
		if (days > MAX_WAIVER_DAYS) problems.push(`expires more than ${MAX_WAIVER_DAYS} days out`);
	}
	return problems;
}

export function exceptionProblems(e: Partial<Exception>, today: string): string[] {
	const problems = waiverProblems(e, today);
	if (!e.rule?.trim() || e.rule.trim() === '*') problems.push('rule must name one rule');
	if (BLANKET.has(e.selector?.trim() ?? ''))
		problems.push('selector must target specific elements');
	if (!e.route?.startsWith('/')) problems.push('route must start with /');
	const extra = Object.keys(e).filter(
		(k) => !['rule', 'selector', 'route', 'reason', 'issue', 'expires'].includes(k)
	);
	if (extra.length) problems.push(`unknown keys: ${extra.join(', ')}`);
	return problems;
}

export const todayUtc = () => new Date().toISOString().slice(0, 10);
