import { build } from 'esbuild';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
// node build2.mjs entry out [variant]; the variant patches settled.ts while bundling, src stays as it is.
const [entry, outfile, variant] = process.argv.slice(2);
const swap = (s, a, b) => { if (!s.includes(a)) throw new Error('not found ' + a); return s.replace(a, b); };
const plugins = [{ name: 'v', setup(b) {
  b.onResolve({ filter: /^@engine\// }, (a) => ({ path: resolve('src', a.path.slice(8) + '.ts') }));
  if (variant) b.onLoad({ filter: /ai[\\/]settled\.ts$/ }, (a) => {
    let s = readFileSync(a.path, 'utf8').replace(/\r\n/g, '\n');
    if (variant.includes('way')) s = swap(s, `  return onPitch(carrier.x + (own.x * along - own.y * across) * T.settled.circle, carrier.y + (own.x * across + own.y * along) * T.settled.circle);`,
`  const step = (turn: number) => ({ x: carrier.x + (own.x * along - own.y * turn) * T.settled.circle, y: carrier.y + (own.x * turn + own.y * along) * T.settled.circle });
  const near = step(across), far = step(-across), free = (p: { x: number; y: number }) => p.x >= 0.8 && p.y >= 0.8 && p.x <= FIELD_LENGTH - 0.8 && p.y <= FIELD_WIDTH - 0.8;
  const spot = !free(near) && free(far) ? far : near;
  return onPitch(spot.x, spot.y);`);
    if (variant.includes('arc')) s = swap(s, `  return onPitch(carrier.x + (own.x * along - own.y * across) * T.settled.circle, carrier.y + (own.x * across + own.y * along) * T.settled.circle);`,
`  const free = (sign: number) => { let x = own.x, y = own.y; for (let i = 0; i < 18; i++) { const nx = x * 0.9397 - y * 0.342 * sign, ny = x * 0.342 * sign + y * 0.9397; x = nx; y = ny; const px = carrier.x + x * 0.9, py = carrier.y + y * 0.9; if (px < 0.8 || py < 0.8 || px > FIELD_LENGTH - 0.8 || py > FIELD_WIDTH - 0.8) return false; if (x * toBall.x + y * toBall.y > T.settled.ballSide) return true; } return false; };
  const s0 = Math.sign(across), turn = !free(s0) && free(-s0) ? -across : across;
  return onPitch(carrier.x + (own.x * along - own.y * turn) * T.settled.circle, carrier.y + (own.x * turn + own.y * along) * T.settled.circle);`);
    return { contents: s, loader: 'ts' };
  });
} }];
await build({ entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', plugins, logLevel: 'error' });
