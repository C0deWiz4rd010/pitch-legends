import { build } from 'esbuild'; import { resolve } from 'node:path'; import { readFile } from 'node:fs/promises';
const [entry, out, root, alt] = process.argv.slice(2);
await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', plugins: [{ name: 'p', setup(b) {
  b.onResolve({ filter: /^@core\// }, (a) => ({ path: resolve(root, 'src/app/core', a.path.slice(6) + '.ts') }));
  if (alt) b.onLoad({ filter: /settled\.ts$/ }, async (a) => { let t = await readFile(a.path, 'utf8');
    // The next look is due since the last one, not at one exact tick.
    const from = 'if (over >= 0 && over % T.settled.rethinkTicks === 0) settled.sent = pickPair(m, owner, over / T.settled.rethinkTicks);';
    if (!t.includes(from)) throw new Error('not found');
    t = t.replace(from, `const s: any = settled; const round = Math.floor(over / T.settled.rethinkTicks); if (over >= 0 && s.round !== round) { s.round = round; settled.sent = pickPair(m, owner, round); }`);
    return { contents: t, loader: 'ts' }; });
} }] });
