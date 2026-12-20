// Static a11y layer: svelte-check with every Svelte `a11y_*` compiler warning as an error,
// in every workspace package that has svelte-check. Run from the repo root: `node a11y/static.ts`.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const dirs = [
	'.',
	...['apps', 'packages'].flatMap((d) =>
		existsSync(d) ? readdirSync(d).map((n) => join(d, n)) : []
	)
]
	.filter((dir) => existsSync(join(dir, 'package.json')))
	.filter((dir) => {
		const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
		return 'svelte-check' in { ...pkg.dependencies, ...pkg.devDependencies };
	});
if (!dirs.length) throw new Error('No package with svelte-check found');

let failed = false;
for (const dir of dirs) {
	const svelte = createRequire(join(process.cwd(), dir, 'package.json')).resolve(
		'svelte/package.json'
	);
	const warnings = readFileSync(join(svelte, '../src/compiler/warnings.js'), 'utf8');
	const codes = [...new Set(warnings.match(/'a11y_\w+'/g)?.map((c) => c.slice(1, -1)))];
	if (codes.length < 20) throw new Error(`Found only ${codes.length} a11y codes in ${svelte}`);

	console.log(`\n▶ ${dir}: svelte-check with ${codes.length} a11y_* warnings as errors`);
	const run = (args: string[]) =>
		execFileSync('pnpm', ['exec', ...args], { cwd: dir, stdio: 'inherit' });
	try {
		if (existsSync(join(dir, 'src/routes'))) run(['svelte-kit', 'sync']);
		run([
			'svelte-check',
			...(existsSync(join(dir, 'tsconfig.json')) ? ['--tsconfig', './tsconfig.json'] : []),
			'--diagnostic-sources',
			'svelte',
			'--compiler-warnings',
			codes.map((c) => `${c}:error`).join(',')
		]);
	} catch {
		failed = true;
	}
}
process.exit(failed ? 1 : 0);
