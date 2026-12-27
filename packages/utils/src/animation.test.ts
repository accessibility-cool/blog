import { afterEach, expect, it, vi } from 'vitest';
import { animate } from './animation.ts';

afterEach(() => vi.unstubAllGlobals());

const setup = (reducedMotion = false) => {
	vi.stubGlobal('window', { matchMedia: () => ({ matches: reducedMotion }) });
	vi.stubGlobal('requestAnimationFrame', (run: () => void) => run());
	const classes = new Set(['animate-initial']);
	const classList = {
		add: (name: string) => classes.add(name),
		remove: (name: string) => classes.delete(name),
		contains: (name: string) => classes.has(name)
	};
	return { classes, node: { classList } as unknown as HTMLElement };
};

it('reveals the element, and does not hide it again when the attachment re-runs', () => {
	const { classes, node } = setup();
	animate({ triggerOnMount: true })(node);
	expect([...classes]).toEqual(['animate-fly-in-up']);
	animate({ triggerOnMount: true, delay: 1000 })(node);
	expect([...classes]).toEqual(['animate-fly-in-up']);
});

it('runs no animation under prefers-reduced-motion', () => {
	const { classes, node } = setup(true);
	animate({ triggerOnMount: true })(node);
	expect([...classes]).toEqual(['animate-initial']);
});
