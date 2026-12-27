import { build } from 'esbuild'; import { resolve } from 'node:path'; import { readFile } from 'node:fs/promises';
const [entry, out, variant] = process.argv.slice(2); let hits = 0;
await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', plugins: [{ name: 'p', setup(b) {
  b.onResolve({ filter: /^@core\// }, (a) => ({ path: resolve('.', 'src/app/core', a.path.slice(6) + '.ts') }));
  b.onLoad({ filter: /(settled|actions[\\/]tackle)\.ts$/ }, async (a) => { let t = await readFile(a.path, 'utf8'); const rep = (x, y) => { if (!t.includes(x)) throw new Error('missing ' + x); t = t.replace(x, y); hits++; };
    if (/settled/.test(a.path)) rep('clamp(x, 0.3, FIELD_LENGTH - 0.3), y: clamp(y, 0.3, FIELD_WIDTH - 0.3)', 'clamp(x, 0.8, FIELD_LENGTH - 0.8), y: clamp(y, 0.8, FIELD_WIDTH - 0.8)');
    else if (variant === '2') rep('pace < T.settled.pace ?', 'pace < T.settled.pace && Math.min(m.ball.x, 105 - m.ball.x, m.ball.y, 68 - m.ball.y) > 0.8 ?');
    return { contents: t, loader: 'ts' }; });
} }] }); console.log('patched', hits);
