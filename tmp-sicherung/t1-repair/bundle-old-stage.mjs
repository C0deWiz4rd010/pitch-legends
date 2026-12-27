import { build } from 'esbuild'; import { existsSync } from 'node:fs'; import { resolve } from 'node:path';
const old = resolve('tmp/t1-repair/old'); if (!existsSync(old + '/src/app/core/services/arcade-match.ts') || existsSync(old + '/src/app/core/football/ai/settled.ts')) throw new Error('not the old engine');
await build({ entryPoints: ['tmp/t1-repair/stage.ts'], outfile: 'tmp/t1-repair/stage-old.mjs', bundle: true, platform: 'node', format: 'esm', logLevel: 'error', plugins: [{ name: 'a', setup(b) { b.onResolve({ filter: /^\.\.\/\.\.\/src\// }, (a) => ({ path: resolve(old, a.path.slice(6) + '.ts') })); } }] });

