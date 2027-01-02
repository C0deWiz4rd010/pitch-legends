import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import { Grid, rough } from './field';
import { Pt, mix } from './shapes';
import { LAND_KINDS, LandKind, WALL_H, WALL_W } from './wall';

export type Side = 'n' | 'e' | 's' | 'w';
export interface Stream { line: Pt[]; wide: number[] }

/** The lie of the land before anybody built on it. */
export interface Land {
  kind: LandKind;
  side: Side;
  /** Units to the nearest shore: above zero on land, below zero in the water. */
  ground: Grid;
  /** Ground that is too steep for streets, from 0 to 1. */
  steep: (x: number, y: number) => number;
  streams: Stream[];
  /** Middle of every built-up waterfront. */
  docks: Pt[];
  /** Where the oldest houses stand. */
  hub: Pt;
  /** Land that sticks out into the water on purpose: a pier with room for a light. */
  pier: { from: Pt; to: Pt } | null;
  /** A walled island of warehouses. */
  depot: { c: Pt; long: number; wide: number } | null;
  /** The mouths of small harbour basins, for boats. */
  basins: Pt[];
}

/** What country a word lies in, and where the water is. District, city, region and country ask the same question and get the same answer. */
export const landOf = (seed: number): LandKind => LAND_KINDS[hash32(`${seed}|land`) % LAND_KINDS.length];
export function sideOf(seed: number, kind = landOf(seed)): Side {
  const pick = hash32(`${seed}|side`) % 8;
  if (kind === 'mountain' || kind === 'hilltown') return (['s', 'e', 'w', 'e', 's', 'w', 'e', 'w'] as const)[pick];
  return (['e', 'w', 'e', 's', 'w', 'e', 'n', 'w'] as const)[pick];
}

type Shape = (x: number, y: number) => number;
/** Distance to the edge of a turned box: below zero inside. */
export const boxAt = (c: Pt, long: number, wide: number, angle: number): Shape => {
  const cos = exact.cos(angle), sin = exact.sin(angle);
  return (x, y) => { const dx = x - c.x, dy = y - c.y, u = Math.abs(dx * cos + dy * sin) - long / 2, v = Math.abs(dy * cos - dx * sin) - wide / 2, a = Math.max(u, 0), b = Math.max(v, 0); return Math.sqrt(a * a + b * b) + Math.min(Math.max(u, v), 0); };
};
export const blobAt = (c: Pt, rx: number, ry: number, angle = 0): Shape => {
  const cos = exact.cos(angle), sin = exact.sin(angle), least = Math.min(rx, ry);
  return (x, y) => { const dx = x - c.x, dy = y - c.y, u = (dx * cos + dy * sin) / rx, v = (dy * cos - dx * sin) / ry, r = Math.sqrt(u * u + v * v); return (r - 1) * least * (r > 1 ? 1.15 : 1); };
};
export function streamAt(s: Stream): Shape {
  // Asked for every cell of the sheet: the piece that was nearest last time is most likely nearest again, and the others fall out at once.
  const n = s.line.length, ax = s.line.map((p) => p.x), ay = s.line.map((p) => p.y), w = s.wide; let last = 1;
  const to = (i: number, x: number, y: number): number => { const dx = ax[i] - ax[i - 1], dy = ay[i] - ay[i - 1], ux = x - ax[i - 1], uy = y - ay[i - 1], t = Math.max(0, Math.min(1, (ux * dx + uy * dy) / (dx * dx + dy * dy || 1))), vx = ux - dx * t, vy = uy - dy * t; return Math.sqrt(vx * vx + vy * vy) - (w[i - 1] + (w[i] - w[i - 1]) * t) / 2; };
  return (x, y) => {
    let best = to(last, x, y);
    for (let i = 1; i < n; i++) {
      const reach = best + (w[i - 1] > w[i] ? w[i - 1] : w[i]) / 2, a = ax[i - 1], b = ax[i], c = ay[i - 1], d = ay[i];
      if ((a < b ? a : b) - reach > x || (a > b ? a : b) + reach < x || (c < d ? c : d) - reach > y || (c > d ? c : d) + reach < y) continue;
      const here = to(i, x, y); if (here < best) { best = here; last = i; }
    }
    return best;
  };
}

/** A bent line through the points, with `n` steps between two of them. */
export function bow(points: readonly Pt[], n = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      out.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
export const stream = (points: readonly Pt[], wide: readonly number[]): Stream => ({ line: bow(points, 9), wide: wide.flatMap((w, i) => (i < wide.length - 1 ? Array.from({ length: 9 }, (_, k) => w + ((wide[i + 1] - w) * k) / 9) : [w])) });

export const STEP = 10;
export const smoothstep = (v: number): number => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };

/** Lays out coast, rivers, lakes and mountains of a district. `attempt` changes the details, never the kind of country. */
export function makeLand(seed: number, attempt: number): Land {
  const kind = landOf(seed), side = sideOf(seed, kind), rng = new Rng(hash32(`${seed}|land-v3|${attempt}`)), W = WALL_W, H = WALL_H;
  const upright = side === 'n' || side === 's', turned = rng.bool(0.5), L = upright ? H : W;
  /** u runs from deep inland (0) out to the sea (1), v along the coast. */
  const at = (u: number, v: number): Pt => { const k = turned ? 1 - v : v; return side === 'e' ? { x: u * W, y: k * H } : side === 'w' ? { x: (1 - u) * W, y: k * H } : side === 's' ? { x: k * W, y: u * H } : { x: k * W, y: (1 - u) * H }; };
  const outward = (x: number, y: number): number => (side === 'e' ? x : side === 'w' ? W - x : side === 's' ? y : H - y);
  const big = rough(hash32(`${seed}|big|${attempt}`), 3), small = rough(hash32(`${seed}|small|${attempt}`), 3), ridge = rough(hash32(`${seed}|ridge|${attempt}`), 3);
  const land: Land = { kind, side, ground: new Grid(1, 1, STEP), steep: () => 0, streams: [], docks: [], hub: at(0.5, 0.5), pier: null, depot: null, basins: [] };
  /** Waters with the height of their own ripples: a canal is straight, a lake is not. */
  const water: { shape: Shape; sway: number }[] = [], isles: { shape: Shape; sway: number }[] = [];
  /** Where men built the shore, it is straight. */
  let calm = 480;

  const basin = (p: Pt, angle: number, long: number, wide: number): void => { water.push({ shape: boxAt(p, long, wide, angle), sway: 0 }); land.basins.push(p); };
  const pierAt = (u: number, v: number, long: number): void => { const a = at(u - 0.02, v), b = at(u + long / L, v + rng.float(-0.05, 0.05)); land.pier = { from: a, to: b }; isles.push({ shape: boxAt(mix(a, b, 0.5), Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)), 32, exact.atan2(b.y - a.y, b.x - a.x)), sway: 0 }); };
  const sea = (u: number, sway: number): void => { const edge = u * L; water.push({ shape: (x, y) => edge - outward(x, y), sway }); };
  const lake = (c: Pt, rx: number, ry: number, angle: number, sway: number): void => { water.push({ shape: blobAt(c, rx, ry, angle), sway }); };
  const flow = (points: Pt[], wide: number[], sway: number): Stream => { const s = stream(points, wide); land.streams.push(s); water.push({ shape: streamAt(s), sway }); return s; };

  switch (kind) {
    case 'harbour': {
      const u0 = rng.float(0.7, 0.76), v0 = rng.float(0.34, 0.44), d1 = rng.float(-0.05, 0.05), d2 = rng.float(-0.14, 0.02);
      sea(u0, 90);
      const s = flow([at(1.1, v0), at(u0, v0), at(u0 * 0.72, v0 + d1), at(0.3, v0 + d1 * 0.6 + d2 * 0.5), at(0.13, v0 + d2), at(-0.08, v0 + d2 - 0.03)], [360, 290, 215, 165, 125, 110], 9);
      const mid = at(u0 * 0.66, v0 + d1 * 0.9);
      if (rng.bool(0.75)) { const c = mid; lake(c, 330, 165, upright ? Math.PI / 2 : 0, 6); land.depot = { c, long: 330, wide: 74 }; isles.push({ shape: boxAt(c, 340, 84, upright ? Math.PI / 2 : 0), sway: 0 }); }
      for (const [k, flip] of [[11, 1], [15, -1], [20, 1], [25, -1]] as const) { const p = s.line[k], q = s.line[k + 1], a = exact.atan2(q.y - p.y, q.x - p.x), deep = s.wide[k] / 2 + 34 + (land.depot && k > 13 && k < 22 ? 52 : 0), f = flip * (turned ? -1 : 1); if (rng.bool(0.8)) basin({ x: p.x - exact.sin(a) * deep * f, y: p.y + exact.cos(a) * deep * f }, a + Math.PI / 2, 130, rng.float(84, 118)); }
      pierAt(u0, rng.float(0.66, 0.8), rng.float(240, 330));
      land.docks = [at(u0 * 0.86, v0 + 0.02), at(u0 * 0.5, v0 + d1)];
      land.hub = at(rng.float(0.34, 0.46), v0 + 0.33);
      break;
    }
    case 'river': {
      const y = [rng.float(0.3, 0.44), rng.float(0.5, 0.66), rng.float(0.34, 0.46), rng.float(0.56, 0.68), rng.float(0.4, 0.54)], up = rng.bool(0.5), f = (v: number): number => (up ? v : 1 - v) * H;
      const s = flow([{ x: -120, y: f(y[0]) }, { x: 560, y: f(y[0] - 0.05) }, { x: 1060, y: f(y[1]) }, { x: 1640, y: f(y[2]) }, { x: 2220, y: f(y[3]) }, { x: 2700, y: f(y[4]) }, { x: 3120, y: f(y[4] + 0.05) }], [150, 158, 168, 190, 182, 176, 200], 22);
      const b = s.line[30], e = { x: b.x + rng.float(-260, 260), y: b.y < H / 2 ? -80 : H + 80 };
      flow([e, mix(e, b, 0.45), b], [44, 52, 60], 14);
      const k = rng.int(23, 27), p = s.line[k], q = s.line[k + 1], a = exact.atan2(q.y - p.y, q.x - p.x), g = up ? 1 : -1;
      basin({ x: p.x - exact.sin(a) * 120 * g, y: p.y + exact.cos(a) * 120 * g }, a, 210, 96);
      if (rng.bool(0.6)) { const c = s.line[40]; lake(c, 250, 140, 0.1, 10); isles.push({ shape: blobAt(c, 168, 58, 0.1), sway: 8 }); }
      land.docks = [p]; calm = 300;
      land.hub = { x: s.line[18].x + rng.float(-40, 80), y: s.line[18].y + (s.line[18].y > H / 2 ? -360 : 360) };
      break;
    }
    case 'mountain': {
      const c = side === 's' ? { x: W * rng.float(0.36, 0.64), y: H * 1.04 } : { x: side === 'e' ? W * 1.02 : -W * 0.02, y: H * rng.float(0.66, 0.78) };
      lake(c, side === 's' ? 1080 : 900, side === 's' ? 560 : 640, side === 's' ? rng.float(-0.06, 0.06) : 0, 90);
      const from = { x: W * rng.float(0.3, 0.7), y: 330 }, to = mix(c, from, side === 's' ? 0.28 : 0.38);
      flow([from, { x: from.x + rng.float(-120, 120), y: 560 }, { x: mix(from, to, 0.55).x + rng.float(-140, 140), y: mix(from, to, 0.55).y }, to], [14, 26, 36, 52], 10);
      const edge = (x: number): number => 470 + ridge(x / 560, 3) * 190;
      land.steep = (x, y) => smoothstep((edge(x) - y) / 110 + 0.5);
      land.docks = [mix(c, { x: W / 2, y: H * 0.62 }, side === 's' ? 0.62 : 0.66)]; calm = 260;
      land.hub = { x: W / 2 + (from.x < W / 2 ? 1 : -1) * rng.float(120, 360), y: H * rng.float(0.5, 0.56) };
      break;
    }
    case 'mine': {
      const v = rng.float(0.26, 0.38), s = flow([at(1.08, v), at(0.8, v + 0.02), at(0.55, v - 0.02), at(0.3, v + 0.05), at(-0.08, v + 0.03)], [92, 88, 84, 80, 76], 0);
      lake(at(rng.float(0.84, 0.92), rng.float(0.78, 0.86)), 330, 220, rng.float(-0.4, 0.4), 50);
      const b = s.line[rng.int(12, 20)], q = s.line[21], a = exact.atan2(q.y - b.y, q.x - b.x);
      basin({ x: b.x - exact.sin(a) * 84, y: b.y + exact.cos(a) * 84 }, a, 240, 96);
      basin({ x: s.line[7].x, y: s.line[7].y }, a, 260, 170);
      land.docks = [b, s.line[7]]; calm = 900;
      land.hub = at(rng.float(0.42, 0.56), v + 0.3);
      break;
    }
    case 'lakes': {
      const a = at(rng.float(0.74, 0.84), rng.float(0.26, 0.34)), b = at(rng.float(0.36, 0.46), rng.float(0.66, 0.74)), c = at(rng.float(0.1, 0.16), rng.float(0.18, 0.26));
      lake(a, 560, 350, rng.float(-0.4, 0.4), 110); lake(b, 400, 235, rng.float(-0.5, 0.5), 80); lake(c, 260, 190, rng.float(-0.5, 0.5), 60);
      flow([a, { x: mix(a, b, 0.5).x + rng.float(-90, 90), y: mix(a, b, 0.5).y + rng.float(-90, 90) }, b], [46, 40, 46], 12);
      flow([b, { x: mix(b, c, 0.5).x + rng.float(-90, 90), y: mix(b, c, 0.5).y }, c], [36, 30, 36], 12);
      if (rng.bool(0.8)) isles.push({ shape: blobAt({ x: a.x + rng.float(-120, 120), y: a.y + rng.float(-50, 50) }, 120, 66, 0.2), sway: 16 });
      land.docks = [mix(a, { x: W / 2, y: H / 2 }, 0.52)]; calm = 220;
      land.hub = mix(mix(a, b, 0.52), { x: W / 2, y: H / 2 }, 0.5);
      break;
    }
    case 'islands': {
      water.push({ shape: () => -4000, sway: 0 });
      const plan = rng.pick([
        [[0.25, 0.34, 600, 480], [0.7, 0.3, 700, 430], [0.34, 0.8, 560, 330], [0.77, 0.77, 590, 350]], [[0.3, 0.3, 690, 400], [0.78, 0.36, 520, 480], [0.22, 0.78, 540, 340], [0.64, 0.8, 660, 320]], [[0.2, 0.5, 490, 660], [0.56, 0.27, 560, 390], [0.58, 0.78, 590, 360], [0.89, 0.5, 400, 560]],
      ]);
      for (const [x, y, rx, ry] of plan) isles.push({ shape: blobAt({ x: (turned ? 1 - x : x) * W + rng.float(-30, 30), y: y * H + rng.float(-24, 24) }, rx * rng.float(1.04, 1.12), ry * rng.float(1.06, 1.14), rng.float(-0.12, 0.12)), sway: 74 });
      const c = { x: (turned ? 1 - plan[1][0] : plan[1][0]) * W, y: plan[1][1] * H }, d = { x: (turned ? 1 - plan[0][0] : plan[0][0]) * W, y: plan[0][1] * H };
      land.docks = [mix(c, d, 0.36)]; calm = 260; land.hub = mix(d, c, 0.08);
      break;
    }
    case 'mills': {
      sea(rng.float(0.8, 0.86), 46);
      const v = rng.float(0.34, 0.42), w = rng.float(0.68, 0.76), s = flow([at(1.1, v), at(0.7, v), at(0.4, v + 0.015), at(-0.08, v + 0.01)], [104, 92, 86, 84], 0);
      flow([at(1.1, w), at(0.6, w - 0.02), at(-0.08, w - 0.01)], [40, 36, 36], 0);
      flow([at(0.3, v), at(0.285, (v + w) / 2), at(0.3, w)], [34, 34, 34], 0);
      const p = s.line[8], q = s.line[9], a = exact.atan2(q.y - p.y, q.x - p.x), f = turned ? -1 : 1;
      basin({ x: p.x - exact.sin(a) * 86 * f, y: p.y + exact.cos(a) * 86 * f }, a, 230, 104);
      land.docks = [p]; calm = 700; land.hub = at(0.52, (v + w) / 2);
      break;
    }
    case 'hilltown': {
      const c = { x: W * (side === 'e' ? 0.46 : side === 'w' ? 0.54 : 0.5), y: H * rng.float(0.45, 0.5) }, from = side === 's' ? Math.PI * 0.98 : side === 'e' ? -Math.PI * 0.42 : Math.PI * 1.42, turn = side === 'e' ? 1 : side === 's' ? -1 : -1, r = rng.float(700, 760);
      const arc = [0, 0.25, 0.5, 0.75, 1].map((k) => { const a = from + turn * k * Math.PI * 0.84; return { x: c.x + exact.cos(a) * r * 1.16, y: c.y + exact.sin(a) * r * 0.86 }; }), first = arc[0], last = arc[4];
      // Both ends run on until they have left the sheet.
      const out = (p: Pt, a: number, way: number): Pt => { let q = p; for (let i = 0; i < 40 && q.x > -120 && q.x < W + 120 && q.y > -120 && q.y < H + 120; i++) q = { x: q.x + (-exact.sin(a) * turn * way + exact.cos(a) * 0.9) * 60, y: q.y + (exact.cos(a) * turn * way + exact.sin(a) * 0.9) * 60 }; return q; };
      const s = flow([out(first, from, -1), ...arc, out(last, from + turn * Math.PI * 0.84, 1)], [118, 124, 130, 142, 138, 134, 140], 12);
      const p = s.line[30];
      land.docks = [p]; calm = 240; land.hub = c;
      break;
    }
    case 'border': {
      const x = rng.float(0.6, 0.68), s = flow([at(x + 0.04, -0.08), at(x - 0.03, 0.2), at(x + 0.05, 0.45), at(x - 0.02, 0.72), at(x + 0.05, 1.08)], [104, 112, 124, 128, 136], 18);
      lake(at(rng.float(0.2, 0.28), rng.float(0.2, 0.3)), 300, 190, rng.float(-0.4, 0.4), 60);
      const p = s.line[20]; lake(p, 210, 170, 0, 16);
      land.docks = [p]; calm = 220; land.hub = at(x - 0.3, 0.55);
      break;
    }
  }

  const ground = new Grid(Math.round(W / STEP) + 1, Math.round(H / STEP) + 1, STEP);
  land.ground = ground.fill((x, y) => {
    let tame = 1;
    for (const d of land.docks) { const dx = x - d.x, dy = y - d.y; tame = Math.min(tame, 0.05 + 0.95 * smoothstep((Math.sqrt(dx * dx + dy * dy) - calm * 0.72) / (calm * 0.7))); }
    const wave = big(x / 330, y / 330) * 0.85 + small(x / 84, y / 84) * 0.28;
    let value = 4000;
    for (const w of water) value = Math.min(value, w.shape(x, y) + wave * w.sway * tame);
    for (const i of isles) value = Math.max(value, -i.shape(x, y) + wave * i.sway * (i.sway ? tame : 0));
    return value;
  });
  return land;
}
