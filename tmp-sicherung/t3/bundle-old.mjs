// Bundles an entry against the sources of develop without a second copy: node bundle-old.mjs entry out
import { build } from 'esbuild'; import { execFileSync } from 'node:child_process'; import { relative } from 'node:path';
const [entry, out] = process.argv.slice(2);
await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', plugins: [{ name: 'old', setup(b) { b.onLoad({ filter: /[\\/](src|tools)[\\/].*\.ts$/ }, (a) => ({ contents: execFileSync('C:/Program Files/Git/cmd/git.exe', ['show', 'develop:' + relative(process.cwd(), a.path).replaceAll('\\', '/')], { maxBuffer: 1e8 }).toString(), loader: 'ts' })); } }] });
