import { afterEach, describe, expect, it } from 'vitest';
import { atan2, cos, exp, sin } from './core/schoolworld/exact';
import { districtSheet } from './core/schoolworld/map/district';
import { wideSheet } from './core/schoolworld/map/wide';
import { wordFor } from './core/schoolworld/seed-word';
import { schoolWorld } from './core/schoolworld/world';
import { quickScore } from './core/story/year';
import { Rng } from './core/util';

const real = { sin: Math.sin, cos: Math.cos, atan2: Math.atan2, exp: Math.exp, log: Math.log, pow: Math.pow, hypot: Math.hypot };
/** Another browser: now and then the last digit is a different one. */
function otherBrowser(): void {
  let calls = 0;
  for (const name of Object.keys(real) as (keyof typeof real)[]) (Math as unknown as Record<string, unknown>)[name] = (...args: number[]) => { const value = (real[name] as (...a: number[]) => number)(...args); return calls++ % 5 === 2 ? value * (1 + 2.3e-16) : value; };
}
const words = (text: string) => ({ de: text, en: text });
const district = (seed: number) => districtSheet({ seed, number: 1, name: words('Probe'), schools: ([['own', 'rows'], ['a', 'villas'], ['b', 'works'], ['c', 'old'], ['d', 'gardens']] as const).map(([id, grain], i) => ({ id, own: !i, name: words(`Kolleg ${id}`), ground: 'grass' as const, grain })) });
const plain = (sheet: ReturnType<typeof district>): string => JSON.stringify([sheet.things, sheet.letters, sheet.places]);

describe('the same word in every browser', () => {
  afterEach(() => { Object.assign(Math, real); });

  it('has sine, cosine, arctangent and exponential of its own, as good as the built-in ones', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 20000; i++) {
      const x = rng.float(-20, 20), a = rng.float(-900, 900), b = rng.float(-900, 900);
      expect(Math.abs(sin(x) - Math.sin(x))).toBeLessThan(1e-14);
      expect(Math.abs(cos(x) - Math.cos(x))).toBeLessThan(1e-14);
      expect(Math.abs(atan2(a, b) - Math.atan2(a, b))).toBeLessThan(1e-14);
      expect(Math.abs(exp(x / 4) / Math.exp(x / 4) - 1)).toBeLessThan(1e-13);
    }
    for (const [y, x] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1]]) expect(Math.abs(atan2(y, x) - Math.atan2(y, x)), `${y} ${x}`).toBeLessThan(1e-15);
  });

  it('lays out the same districts, cities, regions and countries to the last digit, although the browser counts differently', () => {
    for (let i = 1; i <= 12; i++) {
      const world = schoolWorld(wordFor(i * 7919)), here = plain(district(i * 77)), wide = (['city', 'region', 'country'] as const).map((scale) => plain(wideSheet(world, scale)));
      otherBrowser();
      expect(Math.sin(1) === real.sin(1) && Math.sin(2) === real.sin(2) && Math.sin(3) === real.sin(3) && Math.sin(4) === real.sin(4) && Math.sin(5) === real.sin(5)).toBe(false);
      expect(plain(district(i * 77)) === here, `district ${i}`).toBe(true);
      expect((['city', 'region', 'country'] as const).map((scale) => plain(wideSheet(world, scale))), `maps ${i}`).toEqual(wide);
      expect(JSON.stringify(schoolWorld(world.word))).toBe(JSON.stringify(world));
      const scores = Array.from({ length: 50 }, (_, k) => quickScore(new Rng(k), 50 + k, 60, false));
      Object.assign(Math, real);
      expect(scores).toEqual(Array.from({ length: 50 }, (_, k) => quickScore(new Rng(k), 50 + k, 60, false)));
    }
  }, 120000);
});
