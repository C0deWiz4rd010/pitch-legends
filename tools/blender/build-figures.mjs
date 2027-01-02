// Builds all figure files with one command: nine runs of Blender one after another, then tools/pack-figures.mjs.
//
//   node tools/blender/build-figures.mjs <folder> [--style none] [level ...]      levels: near, game, far (default: all)
//
// <folder>/raw gets the files as Blender writes them, <folder> the packed ones the game loads. The style is figure_style.py with
// figure_hair.py and figure_faces.json; `--style none` builds the plain figures that build_footballer.py makes on its own.
// Blender is looked for in BLENDER, then in the usual folder of version 5.2. About a quarter of an hour on eight threads.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MOST_BYTES = 6_000_000;
const here = dirname(fileURLToPath(import.meta.url)), blender = process.env.BLENDER ?? 'C:/Program Files/Blender Foundation/Blender 5.2/blender.exe';
const args = process.argv.slice(2), at = args.indexOf('--style'), style = at < 0 ? join(here, 'figure_style.py') : args.splice(at, 2)[1];
const [out, ...wanted] = args, levels = wanted.length ? wanted : ['far', 'game', 'near'];
if (!out || levels.some((level) => !['near', 'game', 'far'].includes(level))) { console.error('node tools/blender/build-figures.mjs <folder> [--style none] [near|game|far ...]'); process.exit(2); }

const raw = join(out, 'raw');
mkdirSync(raw, { recursive: true });
for (const level of levels) for (const kind of ['footballer', 'heads', 'gear']) {
  const file = join(raw, `${kind}-${level}.glb`), begun = Date.now();
  const run = spawnSync(blender, ['--background', '--factory-startup', '--python-exit-code', '1', '--threads', '8', '--python', join(here, 'build_footballer.py'), '--', file, level,
    ...(kind === 'footballer' ? [] : [kind]), ...(style === 'none' ? [] : [`style=${style}`])], { encoding: 'utf8', maxBuffer: 2 ** 28, windowsHide: true });
  if (run.status !== 0) { console.error(`${kind}-${level} failed\n${(run.stdout ?? '').slice(-3000)}${(run.stderr ?? '').slice(-3000)}${run.error ?? ''}`); process.exit(1); }
  const folded = run.stdout.match(/^FOLDED.*$/gm)?.length ?? 0;
  console.log(`${kind}-${level}: ${Math.round((Date.now() - begun) / 1000)} s, ${statSync(file).size} bytes${folded ? `, ${folded} parts with a triangle turned over` : ''}`);
}
const packed = spawnSync(process.execPath, [join(here, '..', 'pack-figures.mjs'), raw, out], { stdio: 'inherit' });
if (packed.status !== 0) process.exit(1);
const bytes = readdirSync(out).filter((name) => name.endsWith('.glb')).reduce((sum, name) => sum + statSync(join(out, name)).size, 0);
console.log(`${(bytes / 1e6).toFixed(2)} MB in all, limit ${MOST_BYTES / 1e6}`);
if (bytes > MOST_BYTES) process.exit(1);
