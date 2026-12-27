import { build } from 'esbuild'; import { resolve } from 'node:path'; await build({ entryPoints: ['tmp/t1-repair/cards.ts'], outfile: 'tmp/t1-repair/cards-last.mjs', bundle: true, platform: 'node', format: 'esm', logLevel: 'error', plugins: [{ name: 'a', setup(b) { b.onResolve({ filter: /^@engine\// }, (a) => ({ path: resolve('src', a.path.slice(8) + '.ts') })); } }] });

