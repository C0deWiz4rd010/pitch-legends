import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { resolve, relative } from 'node:path';
// node buildold.mjs entry out : bundles with the engine files as they are on develop (read through git show); src stays as it is.
const git = 'C:/Program Files/Git/cmd/git.exe', [entry, outfile] = process.argv.slice(2);
const changed = new Set(execFileSync(git, ['diff', 'develop', '--name-only'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((f) => /^src\/app\/(core|models|data)\/.*\.ts$/.test(f)));
await build({ entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', plugins: [{ name: 'old', setup(b) {
  b.onResolve({ filter: /^@engine\// }, (a) => ({ path: resolve('src', a.path.slice(8) + '.ts') }));
  b.onLoad({ filter: /src[\\/]app[\\/].*\.ts$/ }, (a) => { const f = relative('.', a.path).replace(/\\/g, '/'); if (!changed.has(f)) return; console.log('old', f); return { contents: execFileSync(git, ['show', 'develop:' + f], { encoding: 'utf8' }), loader: 'ts' }; });
} }] });
