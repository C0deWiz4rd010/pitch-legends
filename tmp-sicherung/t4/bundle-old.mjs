// Bundles a lab against the unchanged engine: files changed since develop are read from git, everything else from the project.
import { build } from 'esbuild'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
const [entry, out] = process.argv.slice(2), root = process.cwd();
const git = (...a) => execFileSync('C:/Program Files/Git/cmd/git.exe', a, { encoding: 'utf8', maxBuffer: 1e8 });
const changed = new Set(git('diff', '--name-only', 'develop', '--', 'src').split('\n').filter(Boolean));
await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', plugins: [{ name: 'old', setup(b) { b.onLoad({ filter: /src[\\/].*\.ts$/ }, (a) => { const rel = path.relative(root, a.path).replaceAll('\\', '/'); return changed.has(rel) ? { contents: git('show', 'develop:' + rel), loader: 'ts' } : undefined; }); } }] });
