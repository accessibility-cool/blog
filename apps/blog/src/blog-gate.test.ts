import { describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({ PUBLIC_BLOG_ENABLED: undefined as string | undefined }));
vi.mock('$app/env/public', () => env);

const { load } = await import('./routes/blog/+layout.ts');
const runLoad = () => load({} as Parameters<typeof load>[0]);

describe('/blog route gate', () => {
	it('404s the subtree while the flag is off', () => {
		env.PUBLIC_BLOG_ENABLED = 'false';
		expect(runLoad).toThrow(expect.objectContaining({ status: 404 }));
	});

	it('lets the subtree through while the flag is on', () => {
		env.PUBLIC_BLOG_ENABLED = 'true';
		expect(runLoad).not.toThrow();
	});
});
