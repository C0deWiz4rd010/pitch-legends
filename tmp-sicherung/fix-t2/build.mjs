import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, relative } from 'node:path';
// node build.mjs entry out [state] [file::from::to ...]   state: now | before (as reviewed) | develop
const [entry, outfile, state = 'now', ...patches] = process.argv.slice(2), git = 'C:/Program Files/Git/cmd/git.exe';
const changed = new Set(execFileSync(git, ['diff', 'develop', '--name-only'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((f) => /^src\/app\/(core|models|data)\//.test(f)));
let hits = 0;
await build({ entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', plugins: [{ name: 'v', setup(b) {
  b.onResolve({ filter: /^@engine\// }, (a) => ({ path: resolve('src', a.path.slice(8) + '.ts') }));
  b.onLoad({ filter: /src[\\/]app[\\/].*\.ts$/ }, (a) => {
    const f = relative('.', a.path).replace(/\\/g, '/');
    let s = state === 'develop' && changed.has(f) ? execFileSync(git, ['show', 'develop:' + f], { encoding: 'utf8' }) : readFileSync(state === 'before' && existsSync('tmp/fix-t2/before/' + f) ? 'tmp/fix-t2/before/' + f : a.path, 'utf8');
    for (const p of patches) { const [file, from, to] = p.split('::'); if (f.endsWith(file)) { if (!s.includes(from)) throw new Error('not found ' + from); s = s.replace(from, to); hits++; } }
    return { contents: s, loader: 'ts' };
  });
} }] });
if (hits !== patches.length) throw new Error('patches missed');
