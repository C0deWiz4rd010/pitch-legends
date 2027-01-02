/// <reference lib="webworker" />
import { remarksFor, wallMap } from '../../../core/schoolworld/map/wall-maps';
import { schoolWorld } from '../../../core/schoolworld/world';
import type { Plate } from './pen';
import { printWall } from './print';
import { pinsOf } from './slips';
import type { PrintAnswer, PrintAsk } from './wall-prints';

const drawn = new Map<string, ReturnType<typeof wallMap>>();
let letters: Promise<boolean> | null = null;
/** A worker knows none of the fonts of the page. */
const fonts = (list: PrintAsk['fonts']): Promise<boolean> => (letters ??= Promise.all(list.map(async ({ family, url, weight }) => { const face = await new FontFace(family, `url("${url}")`, { weight }).load(); self.fonts.add(face); })).then(() => list.length > 0, () => false));

addEventListener('message', async ({ data }: MessageEvent<PrintAsk>) => {
  const t0 = performance.now(), key = `${data.word}|${data.sheet}`, map = drawn.get(key) ?? wallMap(schoolWorld(data.word), data.sheet), t1 = performance.now();
  drawn.delete(key); drawn.set(key, map); if (drawn.size > 4) drawn.delete(drawn.keys().next().value!);
  const answer = (rest: Partial<PrintAnswer>, move: Transferable[] = []): void => postMessage({ id: data.id, pins: pinsOf(map), laid: t1 - t0, ...rest } satisfies PrintAnswer, move);
  try {
    if (typeof OffscreenCanvas === 'undefined' || !(await fonts(data.fonts))) return answer({ map });
    const t2 = performance.now(), make = (w: number, h: number): Plate => { const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); if (!c) throw new Error('no canvas'); return c; };
    const run = printWall({ map, season: data.season, mode: data.mode, scale: data.scale, lang: data.lang, remarks: remarksFor(map, data.term).map((r) => r && r[data.lang]) }, make);
    let step = run.next(); while (!step.done) step = run.next();
    const image = (step.value as OffscreenCanvas).transferToImageBitmap();
    answer({ image, printed: performance.now() - t2 }, [image]);
  } catch { answer({ map }); }
});
