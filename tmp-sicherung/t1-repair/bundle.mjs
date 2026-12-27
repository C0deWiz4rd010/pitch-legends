import { build } from 'esbuild'; import { resolve } from 'node:path';
// node bundle.mjs name: stage and the reviewer's spells against the working tree.
const name = process.argv[2];
for (const [entry, out] of [['tmp/t1-repair/stage.ts', 'stage'], ['tmp/review-play/spells-new.ts', 'spells'], ['tmp/t1-repair/way.ts', 'way'], ['tools/solo-check.ts', 'solo'], ['tools/balance-check.ts', 'bal']])
  await build({ entryPoints: [entry], outfile: `tmp/t1-repair/${out}-${name}.mjs`, bundle: true, platform: 'node', format: 'esm', logLevel: 'error', plugins: [{ name: 'a', setup(b) { b.onResolve({ filter: /^@engine\// }, (a) => ({ path: resolve('src', a.path.slice(8) + '.ts') })); } }] });
