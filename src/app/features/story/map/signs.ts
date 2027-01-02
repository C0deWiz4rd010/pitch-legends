import { OCHRE, OCHRE2, SHADES } from './ink';
import { P, chance, cone, drum, face, line, mix, pick, prism, rect, ring, smoke, up } from './pen';
import { Draw, LAND_SIGNS, frameOf } from './signs-land';
import { MARK_SIGNS } from './signs-marks';
import { PLACE_SIGNS, SCHOOL_SIGNS } from './signs-places';
import { WATER_SIGNS } from './signs-water';

const WORK_SIGNS: Record<string, Draw> = {
  tank: (s) => { const r = 24 * s.size; drum(s.x, s.y - r * 0.5, r, 24 * s.size, pick(['white', 'ochre', 'slate'])); for (let i = 0; i < 6; i++) line([[s.x - r * 0.7 + i * 3, s.y - 4 - i * 4], [s.x - r * 0.7 + 5 + i * 3, s.y - 4 - i * 4]], 1); },
  coal: (s) => { const q = (u: number, v: number): P => [s.x + u, s.y - v]; for (const [u, k] of [[-20, 0.8], [18, 0.7], [0, 1]] as const) { face([q(u - 24 * k, 0), q(u - 8 * k, 17 * k), q(u + 2 * k, 20 * k), q(u + 24 * k, 0)], SHADES.coal[0], { w: 1.1, h: 0.8, gap: 3.4 }); } },
  pipes: (s) => { for (const o of [0, 7, 14]) { const a: P[] = [[s.x - 36, s.y - o], [s.x + 10, s.y - o], [s.x + 10, s.y - 24 - o * 0.5], [s.x + 34, s.y - 24 - o * 0.5]]; line(a, 5); line(a, 2.8, o === 7 ? OCHRE : '#dfe0d0', undefined); } },
  chimney: (s) => { const h = 72 * s.size; drum(s.x, s.y, 5.5, h, 'brick', { r2: 3.6 }); for (const t of [0.86, 0.94]) line([[s.x - 4, s.y - h * t], [s.x + 4, s.y - h * t]], 1.6); if (s.more) smoke(s.x, s.y - h, 0.8, -1); },
  tower: (s) => { const f = rect(s.x, s.y - 12, s.more ?? 46, 24), h = 92 * s.size; prism(f, h, s.paint ?? 'white', { every: 6.5, floor: 9, light: 0.12 }); if (chance(0.6)) line([up(f[0], h), up(f[0], h + 13)], 1); },
  tram: (s) => { const a = s.turn ?? 0, c = Math.cos(a), d = Math.sin(a), at = (u: number): P => [s.x + u * c, s.y + u * d]; for (const k of c < 0 ? [1, -1] : [-1, 1]) prism(rect(...at(k * 22), 40, 11, a), 12, 'ochre', { every: 6, w: 1.2, floor: 20, h: 5, roof: 'cream' }); line([up(at(-6), 12), up(at(-2), 20), up(at(3), 24)], 0.9); line([up(at(-10), 24), up(at(14), 24)], 0.8); },
  engine: (s) => { const a = s.turn ?? 0, e: P = [s.x + Math.cos(a) * 11 * (s.flip ? -1 : 1), s.y + Math.sin(a) * 11 * (s.flip ? -1 : 1)]; prism(rect(s.x, s.y, 38, 10, a), 11, 'slate', { every: 7 }); drum(e[0], e[1] - 11, 3.4, 8, 'slate'); smoke(e[0], e[1] - 20, 0.6, s.flip ? 1 : -1); },
  wagon: (s) => { prism(rect(s.x, s.y, 38, 10, s.turn ?? 0), s.more ?? 9, s.paint ?? 'red', { windows: (s.more ?? 9) > 8, every: 7, h: 4 }); },
  rampart: (s) => { const f = rect(s.x, s.y, 29, 7, s.turn ?? 0); prism(f, 17, 'stone', { windows: false, w: 1.1 }); for (let i = 0; i < 4; i++) { const m = up(mix(mix(f[0], f[1], (i + 0.5) / 4), mix(f[3], f[2], (i + 0.5) / 4), 0.5), 17); face([[m[0] - 2.2, m[1]], [m[0] + 2.2, m[1]], [m[0] + 2.2, m[1] - 5], [m[0] - 2.2, m[1] - 5]], 'stone' in SHADES ? SHADES.stone[0] : OCHRE, { w: 0.8 }); } },
  turret: (s) => { drum(s.x, s.y, 11, 28, 'stone'); cone(s.x, s.y, 14, 19, 'red', { z: 28 }); },
  sign: (s) => { const p = frameOf(s); line([p(0, 0), p(0, 16)], 1.6); for (const [v, f] of [[14, 1], [9, -1]] as const) face([p(-f, v), p(f * 11, v), p(f * 14, v - 2), p(f * 11, v - 4), p(-f, v - 4)], OCHRE, { w: 0.9 }); line(ring(s.x, s.y, 2, 0.5, 6), 0.7, OCHRE2); },
};

/** Every drawing of the wall map by its name. */
export const SIGNS: Readonly<Record<string, Draw>> = { ...LAND_SIGNS, ...WATER_SIGNS, ...WORK_SIGNS, ...MARK_SIGNS, ...PLACE_SIGNS, ...Object.fromEntries(Object.entries(SCHOOL_SIGNS).map(([id, draw]) => [`school-${id}`, draw])) };
