import { build } from 'esbuild'; import { resolve } from 'node:path'; import { readFile } from 'node:fs/promises';
const variant = process.argv[4]; const [entry, out] = process.argv.slice(2); let hits = 0;
await build({ entryPoints: [entry], outfile: out, bundle: true, platform: 'node', format: 'esm', logLevel: 'warning', plugins: [{ name: 'p', setup(b) {
  b.onResolve({ filter: /^@core\// }, (a) => ({ path: resolve('.', 'src/app/core', a.path.slice(6) + '.ts') }));
  b.onLoad({ filter: /(settled|actions[\\/]tackle)\.ts$/ }, async (a) => { let t = await readFile(a.path, 'utf8'); const rep = (x, y) => { if (!t.includes(x)) throw new Error('missing ' + x); t = t.replace(x, y); hits++; };
    if (/settled/.test(a.path)) rep("  // A step of 70 degrees", "  { const sx = carrier.x + toBall.x * T.settled.stand, sy = carrier.y + toBall.y * T.settled.stand; if (sx < 0.8 || sy < 0.8 || sx > FIELD_LENGTH - 0.8 || sy > FIELD_WIDTH - 0.8) { const nx = clamp(sx, 0.8, FIELD_LENGTH - 0.8), ny = clamp(sy, 0.8, FIELD_WIDTH - 0.8), side = Math.abs(sx - nx) > Math.abs(sy - ny) ? { x: 0, y: Math.sign(actor.y - carrier.y) || 1 } : { x: Math.sign(actor.x - carrier.x) || 1, y: 0 }; return { x: carrier.x + side.x * T.settled.stand, y: carrier.y + side.y * T.settled.stand }; } }\n  // A step of 70 degrees"); else if (0) rep('clamp(x, 0.3, FIELD_LENGTH - 0.3), y: clamp(y, 0.3, FIELD_WIDTH - 0.3)', 'clamp(x, 0.8, FIELD_LENGTH - 0.8), y: clamp(y, 0.8, FIELD_WIDTH - 0.8)');
    else if (variant === '4') rep('pace < T.settled.pace ?', 'pace < T.settled.pace && Math.min(m.ball.x, 105 - m.ball.x, m.ball.y, 68 - m.ball.y) > 0.8 ?');
    return { contents: t, loader: 'ts' }; });
} }] }); console.log('patched', hits);
