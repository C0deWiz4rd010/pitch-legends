import type { Paint, WallSign } from '../../../core/schoolworld/map/wall';
import { BLOSSOM, CREAM, GREEN, GREEN2, INK, OCHRE, OCHRE2, RED, RED2, SHADES, SLATE, SLATE2, seasonNow } from './ink';
import { C, K, P, R, TAU, black, box, chance, cone, crown, curve, dot, drum, face, fir, gable, hatch, line, man, mix, path, pick, poplar, prism, range, rect, ring, ripple, smoke, tint, tree } from './pen';

export type Draw = (s: WallSign) => void;
/** Coordinates of a sign: right and up from its foot, mirrored when it looks the other way. */
export const frameOf = (s: WallSign, by = 1) => { const f = s.flip ? -1 : 1, k = s.size * by; return (u: number, v: number): P => [s.x + u * k * f, s.y - v * k]; };
const paintOf = (s: WallSign, other: Paint): Paint => s.paint ?? other;

const woolly = (x: number, y: number, f: number, cow: boolean): void => {
  const r = cow ? 5.6 : 4.4;
  face(ring(x, y - r, r, 0.68, 10), cow ? pick([CREAM, '#c87450', CREAM]) : CREAM, { w: 1 });
  if (cow) { tint(ring(x - 1.5, y - r - 0.5, 2, 0.8, 7), INK); line([[x + f * 5, y - r - 4], [x + f * 7.5, y - r - 5.5]], 0.8); }
  dot([x + f * (r + 0.4), y - r - 1], cow ? 2.2 : 1.7);
  for (const u of cow ? [-3.4, 3] : [-2, 2]) line([[x + u, y - 1.6], [x + u, y + 1.6]], 1);
};

/** A mountain with a lit and a shaded side; snow from the shoulder up. */
function peak(s: WallSign): void {
  const p = frameOf(s), w = 92, h = 150, top = p(R(-8, 8), h), jag = (a: P, b: P, n: number, by: number): P[] => range(n + 1, (i) => { const q = mix(a, b, i / n); return i && i < n ? [q[0] + R(-by, by), q[1] + R(-by, by) * 0.6] : q; });
  const left = jag(p(-w, 0), top, 7, 7), right = jag(top, p(w, 0), 7, 7), ridge = jag(top, p(R(-6, 20), 0), 6, 9), light = [...left, ...ridge.slice(1)], dark = [...right, ...ridge.slice(1).reverse()];
  face([...left, ...right.slice(1)], SHADES.rock[0], { w: 1.8 });
  tint(dark, SHADES.rock[1]); hatch(dark, s.flip ? 2.2 : 0.95, 5.2, 0.9);
  for (const t of [0.34, 0.58, 0.8]) { const a = ridge[Math.round(t * 6)], b = mix(a, left[6 - Math.round(t * 5)], 0.5); line([a, [(a[0] + b[0]) / 2, a[1] + 9], b], 0.9); }
  const cap = (t: number): P[] => { const a = mix(top, left[0], t), b = mix(top, right[7], t), n = 7; return [top, ...range(n + 1, (i): P => { const q = mix(b, a, i / n); return [q[0], q[1] + (i % 2 ? 12 : -4) + R(-3, 3)]; })]; }, snow = cap(seasonNow() === 'winter' ? 0.66 : seasonNow() === 'summer' ? 0.2 : 0.34);
  face(snow, '#fbfaf3', { w: 1.1 });
  const shade = snow.filter((q) => (s.flip ? q[0] <= top[0] : q[0] >= top[0]));
  if (shade.length > 2) { tint(shade, '#c9d8d6'); }
  line(ridge.slice(0, 3), 1.1);
  void light; void GREEN;
}

/** A green hump of an old atlas, with strokes that run down it. */
function hill(s: WallSign): void {
  const p = frameOf(s), w = 200, h = 54, top = curve([p(-w / 2, 0), p(-w * 0.32, h * 0.55), p(-w * 0.08, h), p(w * 0.16, h * 0.82), p(w * 0.36, h * 0.38), p(w / 2, 0)], 7);
  face(top, '#bccb85', { w: 1.5 });
  C.save(); path(C, top); C.clip(); C.globalAlpha = 0.55; tint(curve([p(w * 0.02, h), p(w * 0.1, h * 0.5), p(0, 0), p(w * 0.6, 0), p(w * 0.5, h)], 5), GREEN2); C.restore();
  K.beginPath();
  for (let i = 0; i < w / 5; i++) { const t = R(0.42, 0.97), q = top[Math.floor(t * (top.length - 1))], l = R(0.15, 0.6) * h; K.moveTo(q[0] - 3, q[1] + 3); K.quadraticCurveTo(q[0] + 2, q[1] + l * 0.5, q[0] + l * 0.22, Math.min(s.y, q[1] + l)); }
  K.lineWidth = 0.8; K.strokeStyle = INK; K.stroke();
}

/** Small things that stand about in the country. */
export const LAND_SIGNS: Record<string, Draw> = {
  tree: (s) => tree(s.x, s.y, s.size),
  poplar: (s) => poplar(s.x, s.y, s.size),
  fir: (s) => fir(s.x, s.y, s.size),
  blossom: (s) => { const now = seasonNow(); if (now === 'winter') return tree(s.x, s.y, s.size); line([[s.x, s.y], [s.x, s.y - s.size]], 2.2); crown(s.x, s.y - s.size * 1.5, s.size * 1.08, now === 'spring' ? BLOSSOM : now === 'summer' ? GREEN : '#cf7a3e', now === 'spring' ? '#d98f80' : now === 'summer' ? '#668a53' : '#a04d2c'); if (now === 'summer' || now === 'autumn') for (let i = 0; i < 4; i++) dot([s.x + R(-0.7, 0.7) * s.size, s.y - s.size * R(1, 2)], 1.5, RED); },
  grass: (s) => { for (let i = 0; i < 3; i++) { const x = s.x + R(-9, 9), y = s.y + R(-5, 5); line([[x - 2.4, y - 3.4], [x - 0.6, y], [x, y - 5], [x + 0.7, y], [x + 2.6, y - 3]], 0.7, GREEN2, C); } },
  reeds: (s) => { const n = 7; for (let i = 0; i < n; i++) { const x = s.x + (i - n / 2) * 3.4 + R(-1, 1), h = R(10, 17); line(curve([[x, s.y + R(-2, 2)], [x + 1, s.y - h * 0.6], [x + R(-2, 4), s.y - h]], 3), 1, INK); if (i % 2) line([[x + 1, s.y - h], [x + 1, s.y - h - 4.5]], 2.4, RED2, C); } },
  peak, hill,
  hay: (s) => { for (const [u, k] of [[-13, 0.85], [4, 1.1], [20, 0.75]] as const) { const x = s.x + u, h = 15 * k, w = 9 * k, q = curve([[x - w, s.y], [x - w * 0.8, s.y - h * 0.6], [x, s.y - h], [x + w * 0.8, s.y - h * 0.6], [x + w, s.y]], 4); face(q, OCHRE, { w: 1.1 }); hatch(q.slice(7), 1.2, 2.6, 0.6); line([[x, s.y - h], [x, s.y - h - 4]], 1); } },
  scarecrow: (s) => { const p = frameOf(s, 1.25); line([p(0, 0), p(0, 24)], 1.6); line([p(-10, 17), p(10, 17)], 1.4); face([p(-5, 8), p(5, 8), p(7, 19), p(-7, 19)], RED, { w: 1 }); face(ring(...p(0, 24), 4, 1, 10), OCHRE, { w: 1 }); face([p(-7, 27), p(7, 27), p(3, 28), p(2, 33), p(-3, 33), p(-4, 28)], SLATE2, { w: 1 }); },
  tractor: (s) => { const p = frameOf(s, 1.1); face([p(-10, 5), p(8, 5), p(8, 11), p(-1, 11), p(-1, 19), p(-10, 19)], RED, { w: 1.1 }); face([p(-8, 12), p(-3, 12), p(-3, 17), p(-8, 17)], CREAM, { w: 0.8 }); line([p(5, 11), p(5, 18)], 1.4); for (const [u, r] of [[-6, 5.4], [7, 3.6]] as const) { face(ring(...p(u, r), r, 1, 14), INK, { w: 0.8 }); face(ring(...p(u, r), r * 0.45, 1, 9), OCHRE, { w: 0.6 }); } },
  sheep: (s) => { const n = 7; range(n, (): P => [s.x + R(-32, 32), s.y + R(-13, 13)]).sort((a, b) => a[1] - b[1]).forEach((q) => woolly(q[0], q[1], chance(0.5) ? 1 : -1, false)); },
  cows: (s) => { range(5, (): P => [s.x + R(-34, 34), s.y + R(-13, 13)]).sort((a, b) => a[1] - b[1]).forEach((q) => woolly(q[0], q[1], chance(0.5) ? 1 : -1, true)); },
  goats: (s) => { range(4, (): P => [s.x + R(-24, 24), s.y + R(-10, 10)]).sort((a, b) => a[1] - b[1]).forEach((q) => { const f = chance(0.5) ? 1 : -1; woolly(q[0], q[1], f, false); line([[q[0] + f * 4, q[1] - 6], [q[0] + f * 3, q[1] - 10]], 0.9); }); },
  kite: (s) => { const p = frameOf(s); man(s.x, s.y, RED); line(curve([p(1, 6), p(12, 22), p(30, 38)], 5), 0.6); face([p(30, 38), p(37, 45), p(36, 56), p(26, 46)], pick([RED, OCHRE]), { w: 1 }); line([p(30, 38), p(36, 56)], 0.7); line(curve([p(30, 38), p(26, 33), p(29, 28), p(25, 24)], 4), 0.8); },
  washing: (s) => { for (const u of [-13, 13]) line([[s.x + u, s.y], [s.x + u, s.y - 11]], 1.1); line(curve([[s.x - 13, s.y - 10.5], [s.x, s.y - 8.5], [s.x + 13, s.y - 10.5]], 4), 0.6); for (let i = 0; i < 4; i++) face(box(s.x - 11 + i * 6, s.y - 9, s.x - 7 + i * 6, s.y - R(3, 4.5)), pick([CREAM, RED, SLATE, OCHRE, CREAM]), { w: 0.7 }); },
  allotment: (s) => {
    const x = s.x, y = s.y - 12;
    face(rect(x, y, 40, 26), pick(['#c3cf8a', '#b5c77a', '#d5cf92']), { w: 0.9 });
    for (let i = 0; i < 4; i++) line([[x - 2, y - 9 + i * 5.5], [x + 17, y - 9 + i * 5.5]], 1, pick([GREEN2, OCHRE2, RED]), C);
    gable(rect(x - 11, y - 3, 13, 11), 8, 6, 'cream', pick(['red', 'green', 'slate']));
    if (chance(0.5)) tree(x + 14, y + 10, 5.5); else face([[x + 9, y + 11], [x + 12, y + 11], [x + 10.5, y + 2]], RED, { w: 0.9 });
  },
  car: (s) => prism(rect(s.x, s.y, s.more ?? 11, 5.4, s.turn ?? 0), 5, paintOf(s, pick(['red', 'slate', 'cream', 'ochre'])), { windows: false, w: 0.9 }),
  parasol: (s) => { const { x, y } = s; line([[x, y], [x, y - 15]], 1.3); face([...range<P>(9, (i) => [x + 11 * Math.cos(Math.PI + (i / 8) * Math.PI), y - 13 - 8 * Math.sin((i / 8) * Math.PI)])], pick([RED, OCHRE, SLATE]), { w: 1.2 }); line([[x, y - 21], [x, y - 13]], 0.8); if (chance(0.5)) line([[x + 6, y + 2], [x + 15, y + 2]], 2.4, pick([RED, CREAM, SLATE2]), C); },
  basket: (s) => { const p = frameOf(s); face([p(-8, 0), p(8, 0), p(8, 9), p(4, 16), p(-8, 16)], CREAM, { w: 1.1 }); for (let i = 0; i < 4; i++) line([p(-5 + i * 3.6, 7), p(-5 + i * 3.4, 15.4)], 1.6, RED, C); line([p(-8, 7), p(8, 7)], 0.9); },
  nets: (s) => { for (const u of [-18, 0, 18]) line([[s.x + u, s.y], [s.x + u, s.y - 16]], 1.3); for (const u of [-18, 0]) { const q = curve([[s.x + u, s.y - 15], [s.x + u + 9, s.y - 10], [s.x + u + 18, s.y - 15], [s.x + u + 15, s.y - 3], [s.x + u + 3, s.y - 3], [s.x + u, s.y - 15]], 3); tint(q, '#d8c499'); hatch(q, 0.8, 2.8, 0.5); hatch(q, 2.3, 2.8, 0.5); } },
  crates: (s) => { for (const [u, v, z] of [[-11, 0, 0], [2, 0, 0], [-5, -1, 9]] as const) face(box(s.x + u, s.y + v - z - 9, s.x + u + 11, s.y + v - z), pick(['#c79a68', OCHRE, '#b08352']), { w: 1, h: 1.57, gap: 3.4, hw: 0.5 }); for (let i = 0; i < 3; i++) face(rect(s.x - 8 + i * 6, s.y - 20, 5, 2, 0.3), SLATE, { w: 0.6 }); },
  rowboat: (s) => { const q = rect(s.x, s.y, 18, 6, s.turn ?? R(-0.3, 0.3)); face([mix(q[0], q[3], 0.5), q[0], mix(q[0], q[1], 0.8), mix(q[1], q[2], 0.5), mix(q[3], q[2], 0.8), q[3]], pick([OCHRE2, RED, SLATE, CREAM]), { w: 1.2 }); for (const t of [0.35, 0.6]) line([mix(q[0], q[1], t), mix(q[3], q[2], t)], 0.9); },
  bollard: (s) => { face(box(s.x - 2, s.y - 6, s.x + 2, s.y), INK, { w: 0.6 }); line([[s.x - 3.4, s.y - 6.4], [s.x + 3.4, s.y - 6.4]], 1.8); },
  men: (s) => { for (let i = 0; i < (s.more ?? 3); i++) man(s.x + R(-14, 14) * s.size, s.y + R(-6, 6) * s.size, s.color ?? pick([RED, SLATE2, OCHRE, CREAM]), chance(0.4) ? 1 : 0); },
  barrier: (s) => { const p = frameOf(s, 1.3); for (const u of [-20, 20]) line([p(u, 0), p(u, 11)], 2); for (let i = 0; i < 8; i++) face([p(-20 + i * 5, 8), p(-15 + i * 5, 8), p(-15 + i * 5, 11), p(-20 + i * 5, 11)], i % 2 ? CREAM : RED, { w: 0.7 }); prism(rect(...p(30, 2), 11, 8), 13 * s.size, 'cream', { windows: false }); cone(...p(30, 16), 8 * s.size, 7 * s.size, 'red'); man(...p(-28, 0), '#6c9390'); },
  stone: (s) => { const p = frameOf(s, 1.1); face([p(-4, 0), p(4, 0), p(3.4, 11), p(0, 13), p(-3.4, 11)], SHADES.stone[0], { w: 1 }); line([p(-2, 7), p(2, 7)], 0.8); },
  campfire: (s) => { const p = frameOf(s); gable(rect(s.x - 14, s.y - 4, 16, 12), 1, 13, 'ochre', 'ochre', { windows: false }); face([p(4, 0), p(12, 0), p(8, 9)], RED, { w: 0.9 }); smoke(...p(8, 9), 0.32); },
  cabin: (s) => { gable(rect(s.x, s.y - 8, 26 * s.size, 15 * s.size), 9 * s.size, 11 * s.size, 'wood', paintOf(s, 'brick'), { every: 8 }); if (chance(0.5)) smoke(s.x + 6, s.y - 32 * s.size, 0.35, 1); },
  logs: (s) => { for (const [u, v] of [[0, 0], [8, 0], [16, 0], [4, 7], [12, 7], [8, 14]]) { face(ring(s.x + u - 8, s.y - 4 - v, 4, 1, 10), '#c79a68', { w: 1 }); dot([s.x + u - 8, s.y - 4 - v], 1); } },
  cable: (s) => { const p = frameOf(s, 0.9); face([p(-9, -22), p(9, -22), p(10, -9), p(-10, -9)], RED, { w: 1.2 }); face([p(-7, -18), p(7, -18), p(7, -12), p(-7, -12)], CREAM, { w: 0.8 }); line([p(0, -9), p(0, 1)], 1.4); line([p(-4, 1), p(4, 1)], 2); },
  pylon: (s) => { const h = s.more ?? 34; line([[s.x - 6, s.y], [s.x - 1, s.y - h], [s.x + 1, s.y - h], [s.x + 6, s.y]], 1.3); for (let i = 1; i < 4; i++) { const w = 6 - i * 1.3; line([[s.x - w, s.y - (i * h) / 4], [s.x + w - 1.3, s.y - ((i + 1) * h) / 4 + 4]], 0.7); } line([[s.x - 9, s.y - h], [s.x + 9, s.y - h]], 2); },
  windmill: (s) => windmill(s),
  pond: (s) => { const q = curve(range<P>(9, (i) => [s.x + 24 * s.size * Math.cos((i / 8) * TAU) * R(0.9, 1.05), s.y - 8 + 11 * s.size * Math.sin((i / 8) * TAU)]), 4); face(q, '#9cc4bd', { w: 1.2 }); ripple(s.x, s.y - 9, 24 * s.size); },
  slag: (s) => { const p = frameOf(s), q = [p(-54, 0), p(-20, 34), p(2, 46), p(20, 40), p(58, 0)]; face(q, SHADES.coal[0], { w: 1.5 }); tint([p(2, 46), p(20, 40), p(58, 0), p(6, 0)], SHADES.coal[1]); hatch([p(2, 46), p(20, 40), p(58, 0), p(6, 0)], 0.8, 3.4, 0.7); for (let i = 0; i < 16; i++) dot(p(R(-34, 34), R(2, 22)), 0.9); line([p(-60, 4), p(0, 50)], 1.4); face([p(-34, 24), p(-24, 30), p(-27, 36), p(-37, 30)], RED, { w: 0.9 }); },
};

export function windmill(s: WallSign, tall = 1): void {
  const p = frameOf(s), h = 36 * tall;
  face([p(-13, 0), p(13, 0), p(8, h), p(-8, h)], CREAM, { w: 1.4 });
  const d = [p(3, 0), p(13, 0), p(8, h), p(2, h)]; tint(d, SHADES.cream[2]); hatch(d, 1.5, 2.6, 0.7);
  for (const v of [0.3, 0.62]) black([p(-2, h * v), p(2, h * v), p(2, h * v + 5), p(-2, h * v + 5)], 0.8);
  face([p(-10, h), p(10, h), p(4, h + 12), p(-4, h + 12)], paintOf(s, 'red') === 'red' ? RED : SLATE, { w: 1.3 });
  const turn = R(0.2, 1.2), long = 33 * (0.6 + tall * 0.4);
  for (let i = 0; i < 4; i++) {
    const a = turn + (i * Math.PI) / 2, u = [Math.cos(a), Math.sin(a)], q = (l: number, w: number): P => p(u[0] * l - u[1] * w, h + 4 + u[1] * l + u[0] * w);
    face([q(6, 0), q(long, 0), q(long, 7), q(6, 7)], CREAM, { w: 1.1 });
    for (let j = 1; j < 5; j++) line([q(6 + (j * (long - 6)) / 5, 0), q(6 + (j * (long - 6)) / 5, 7)], 0.7);
    line([q(0, 0), q(long + 1, 0)], 1.6);
  }
}
export const silo = (x: number, y: number, r: number, h: number, shade: Paint, roof: Paint): void => { drum(x, y, r, h, shade); cone(x, y, r, r * 0.9, roof, { z: h }); };
