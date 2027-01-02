import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import type { SchoolWorld } from '../world';
import { Grid, rough } from './field';
import type { Side } from './lands';
import { Box, Pt, dist, mix } from './shapes';
import type { SheetScale } from './sheet';
import { LandKind, WALL_H, WALL_W } from './wall';
import { heartOf } from './wall-district';
import { Stream, blobAt, bow, smoothstep, stream, streamAt } from './waters';

export type WideSheet = Exclude<SheetScale, 'district'>;
/** The land of a larger sheet. It is not invented anew but drawn around the district: same river on the same side of the own school, same sea, same frontier. */
export interface Wide {
  kind: LandKind;
  side: Side;
  ground: Grid;
  steep: (x: number, y: number) => number;
  /** The first one is the river of the world. */
  streams: Stream[];
  lakes: { c: Pt; rx: number; ry: number }[];
  /** Upper reaches, too narrow for the lattice: lines with a width at every point. */
  brooks: Stream[];
  sea: boolean;
  home: Pt;
  /** Runs from deep inland (0) to the far side by the sea (1). */
  inland: (p: Pt) => number;
}

export const SALT: readonly LandKind[] = ['harbour', 'islands', 'mills'];
/** A district is squeezed into the middle of its city: directions stay, distances shrink, and the own school gets elbow room. */
const ELBOW = 150, SQUEEZE = 0.3;

export function lie(world: SchoolWorld, scale: WideSheet, attempt: number, homeBox: readonly [number, number]): Wide {
  const { seed } = world, { land: near, map } = heartOf(world), { kind, side } = near, W = WALL_W, H = WALL_H, rng = new Rng(hash32(`${seed}|${scale}-land-v4|${attempt}`)), upright = side === 'n' || side === 's', L = upright ? H : W, V = upright ? W : H, salt = near.sea, city = scale === 'city', country = scale === 'country';
  const at = (u: number, v: number): Pt => (side === 'e' ? { x: u * W, y: v * H } : side === 'w' ? { x: (1 - u) * W, y: v * H } : side === 's' ? { x: v * W, y: u * H } : { x: v * W, y: (1 - u) * H }), outward = (x: number, y: number): number => (side === 'e' ? x : side === 'w' ? W - x : side === 's' ? y : H - y);
  const big = rough(hash32(`${seed}|${scale}|big|${attempt}`), 4), small = rough(hash32(`${seed}|${scale}|small|${attempt}`), 3), ragged = rough(hash32(`${seed}|${scale}|ragged|${attempt}`), 2), ridge = rough(hash32(`${seed}|${scale}|ridge|${attempt}`), 3);
  const waters: { shape: (x: number, y: number) => number; sway: number; own?: boolean }[] = [], isles: typeof waters = [], streams: Stream[] = [], brooks: Stream[] = [], lakes: Wide['lakes'] = [];
  const flow = (points: readonly Pt[], wide: readonly number[], sway: number, raw = false): Stream => {
    const s: Stream = raw ? { line: points.slice(), wide: wide.slice() } : stream(points, wide), from = s.wide.findIndex((w) => w >= 15), whole = from < 0 ? s.line.length : from; streams.push(s);
    // What the lattice cannot hold is drawn as a line that grows.
    if (whole > 0) brooks.push({ line: s.line.slice(0, whole + 2), wide: s.wide.slice(0, whole + 2) });
    if (s.line.length - whole > 1) waters.push({ shape: streamAt({ line: s.line.slice(whole), wide: s.wide.slice(whole) }), sway });
    return s;
  };
  const lake = (c: Pt, rx: number, ry: number): void => { waters.push({ shape: blobAt(c, rx, ry, rng.float(-0.5, 0.5)), sway: Math.max(26, ry * 0.42), own: true }); lakes.push({ c, rx, ry }); }, isle = (c: Pt, r: number): void => { isles.push({ shape: blobAt(c, r, r * rng.float(0.45, 0.8), rng.float(-0.9, 0.9)), sway: r * 0.46, own: true }); };
  let steep = (_x: number, _y: number): number => 0;
  const range = (a: Pt, b: Pt, wide: number): void => { const shape = streamAt(stream([a, mix(a, b, 0.5), b], [wide, wide * 1.25, wide])), before = steep; steep = (x, y) => Math.max(before(x, y), smoothstep((-shape(x, y) + ridge(x / 420, y / 420) * 130) / 90 + 0.35)); };
  const wander = (a: Pt, b: Pt, bends: number, far: number): Pt[] => { const long = dist(a, b) || 1, nx = -(b.y - a.y) / long, ny = (b.x - a.x) / long, out = [a]; let way = rng.bool(0.5) ? 1 : -1; for (let i = 0; i < bends; i++) { const p = mix(a, b, (i + 0.5 + rng.float(-0.2, 0.2)) / bends), by = far * rng.float(0.5, 1) * way; out.push({ x: p.x + nx * by, y: p.y + ny * by }); way = -way; } return [...out, b]; };

  const own = map.places.find((p) => p.id === 'home')!.box, old = { x: (own[0] + own[2]) / 2, y: (own[1] + own[3]) / 2 }, river = near.streams[0] as Stream | undefined;
  /** How far the sea is from the own school, in the direction in which it lies. */
  const coastAway = ((): number => { const d = side === 'e' ? { x: 1, y: 0 } : side === 'w' ? { x: -1, y: 0 } : side === 's' ? { x: 0, y: 1 } : { x: 0, y: -1 }; for (let r = 0; r < 3000; r += 20) { const x = old.x + d.x * r, y = old.y + d.y * r; if (x < 0 || y < 0 || x > W || y > H) return r; if (near.ground.at(x, y) < -60 && near.water.some((l) => !l.flow && !l.cut && l.shape(x, y) < 0)) return r; } return 1500; })();
  const [hw, hh] = homeBox, half = (upright ? hh : hw) / 2;
  let home: Pt;

  if (city) {
    const away = ELBOW + SQUEEZE * coastAway; home = at(salt && kind !== 'islands' ? 1 - Math.max(0.1, rng.float(0.13, 0.2)) - away / L : rng.float(0.42, 0.6), rng.float(0.4, 0.6));
    if (kind === 'mountain') home = { x: W * rng.float(0.4, 0.6), y: H * rng.float(0.5, 0.6) };
    home = { x: Math.max(330, Math.min(W - 330, home.x)), y: Math.max(420, Math.min(H - 380, home.y)) };
    const back = (x: number, y: number): Pt => { const dx = x - home.x, dy = y - home.y, d = Math.sqrt(dx * dx + dy * dy) || 1, r = Math.max(0, d - ELBOW) / SQUEEZE; return { x: old.x + (dx / d) * r, y: old.y + (dy / d) * r }; }, ahead = (p: Pt): Pt => { const dx = p.x - old.x, dy = p.y - old.y, r = Math.sqrt(dx * dx + dy * dy) || 1, d = ELBOW + SQUEEZE * r; return { x: home.x + (dx / r) * d, y: home.y + (dy / r) * d }; };
    const wet = near.water.filter((l) => !l.flow && !l.cut), dry = near.isles.filter((l) => !l.cut);
    if (kind === 'islands') {
      // Around the islets of the district lie the large islands that carry the rest of the city.
      const far = rng.pick([[[0.31, 0.44, 900, 760], [0.8, 0.28, 560, 400], [0.79, 0.77, 590, 390]], [[0.66, 0.5, 960, 760], [0.17, 0.3, 480, 420], [0.18, 0.78, 500, 360]], [[0.5, 0.3, 1250, 430], [0.28, 0.82, 700, 300], [0.78, 0.82, 640, 300]]] as const).map(([x, y, rx, ry]) => blobAt({ x: x * W, y: y * H }, rx, ry));
      waters.push({ shape: (x, y) => { const q = back(x, y), d = dist({ x, y }, home); let close = -400; for (const l of dry) close = Math.max(close, -l.shape(q.x, q.y) * SQUEEZE); let wide = -400; for (const f of far) wide = Math.max(wide, -f(x, y)); const t = smoothstep((d - 420) / 220); return close * (1 - t) + wide * t; }, sway: 46 });
    } else if (wet.length) waters.push({ shape: (x, y) => { const q = back(x, y); let v = 4000; for (const l of wet) v = Math.min(v, l.shape(q.x, q.y)); for (const l of dry) v = Math.max(v, -l.shape(q.x, q.y)); return v * SQUEEZE; }, sway: 30 });
    for (const l of near.lakes) { const c = ahead(l.c); lakes.push({ c, rx: l.rx * 0.36, ry: l.ry * 0.36 }); }
    near.streams.forEach((s, i) => {
      const line = s.line.map(ahead), wide = s.wide.map((w) => Math.max(w < 12 ? 4 : 24, w * 0.44)), inner = (p: Pt): boolean => p.x > 30 && p.y > 30 && p.x < W - 30 && p.y < H - 30, off = (p: Pt): boolean => p.x < 0 || p.y < 0 || p.x > W || p.y > H;
      // Where the river left the district it runs on, straight away from it: so it can never meet itself.
      const on = (p: Pt, w: number, grow: number): { line: Pt[]; wide: number[] } => { const a = exact.atan2(p.y - home.y, p.x - home.x), turn = rng.float(-0.22, 0.22), out: Pt[] = [], ww: number[] = [], r0 = dist(p, home), phase = rng.float(0, 6); for (let k = 1, q = p; k < 60 && inner(q); k++) { const r = r0 + k * 46, t = a + turn * smoothstep((r - r0) / 700) + 0.1 * exact.sin(phase + r / 170) * smoothstep((r - r0) / 260); q = { x: home.x + exact.cos(t) * r, y: home.y + exact.sin(t) * r }; out.push(q); ww.push(Math.max(20, w + grow * k)); } return { line: out, wide: ww }; };
      const first = off(s.line[0]) ? on(line[0], wide[0], -0.9) : null, last = off(s.line[s.line.length - 1]) ? on(line[line.length - 1], wide[wide.length - 1], i ? 0 : 1.2) : null;
      const all = { line: [...(first?.line.reverse() ?? []), ...line, ...(last?.line ?? [])], wide: [...(first?.wide.reverse() ?? []), ...wide, ...(last?.wide ?? [])] };
      flow(all.line, all.wide, 7, true).mute = s.mute;
    });
    if (kind === 'mountain') range({ x: -60, y: 130 }, { x: W + 60, y: 160 }, 300);
  } else {
    // The own town is a handful of houses here, but the river still passes on the same side.
    const edge = country ? 0.84 : salt ? 0.78 : 1.2, gap = half + (country ? 70 : 84), u = salt ? edge - gap / L - 0.05 : country ? rng.float(0.42, 0.6) : rng.float(0.42, 0.62);
    home = at(u, rng.float(0.36, 0.64)); home = { x: Math.max(420, Math.min(W - 420, home.x)), y: Math.max(520, Math.min(H - 420, home.y)) };
    if (kind === 'mountain' && !country) home.y = Math.max(home.y, 1020);
    if (salt || country) {
      const e = edge * L; waters.push({ shape: (x, y) => { const calm = smoothstep((dist({ x, y }, home) - 260) / 360); return e - outward(x, y) + (big(x / 420, y / 420) + small(x / 90, y / 90) * 0.24) * (country ? 200 : 170) * (salt ? 0.15 + 0.85 * calm : 1); }, sway: 0 });
      // Bites out of the two other coasts.
      if (country) for (const v of [0, 1]) { const c = at(rng.float(0.5, 0.86), v === 0 ? -0.06 : 1.06), r = rng.float(300, 520); if (dist(c, home) > r * 1.5 + 260) waters.push({ shape: blobAt(c, upright ? r * 0.8 : r * 1.5, upright ? r * 1.5 : r * 0.72), sway: 130 }); }
      for (let i = 0; i < (kind === 'islands' ? 9 : country ? 4 : 5); i++) { const c = at(rng.float(edge + 0.07, 0.97), kind === 'islands' ? 0.06 + i * 0.11 : rng.float(0.1, 0.9)); if (dist(c, home) > 420) isle(c, kind === 'islands' ? rng.float(90, country ? 140 : 230) : rng.float(44, 110)); }
    }
    const high: Pt[] = [];
    if (country) { const a = at(rng.float(0.2, 0.3), rng.float(0.16, 0.36)), b = at(rng.float(0.18, 0.32), rng.float(0.64, 0.86)); range(a, mix(a, b, rng.float(0.55, 0.9)), kind === 'mountain' ? 290 : 200); high.push(a, mix(a, b, 0.5)); }
    else if (kind === 'mountain') { range({ x: -60, y: 130 }, { x: W + 60, y: 170 }, 480); high.push({ x: W * rng.float(0.2, 0.8), y: 320 }); }
    else if (kind === 'hilltown' || kind === 'border' || kind === 'lakes') { const a = at(0.02, 0.1), b = at(rng.float(0.1, 0.24), 0.95); range(a, b, 170); high.push(mix(a, b, rng.float(0.25, 0.75))); }
    const thin = country ? 0.62 : 1, clear = (p: Pt): Pt => p;
    if (river) {
      let k = 0, least = Infinity; river.line.forEach((p, i) => { const d = dist(p, old); if (d < least && p.x > 0 && p.y > 0 && p.x < W && p.y < H) { least = d; k = i; } });
      const q = river.line[k], n = { x: (q.x - old.x) / least, y: (q.y - old.y) / least }, a = river.line[Math.max(0, k - 1)], b = river.line[Math.min(river.line.length - 1, k + 1)], run = { x: -n.y, y: n.x }, sign = (b.x - a.x) * run.x + (b.y - a.y) * run.y >= 0 ? 1 : -1, t = { x: run.x * sign, y: run.y * sign };
      const wide = (country ? 30 : 46), by = Math.abs(n.x) * (hw / 2) + Math.abs(n.y) * (hh / 2) + wide / 2 + (country ? 26 : 34), p = { x: home.x + n.x * by, y: home.y + n.y * by }, along = country ? 130 : 190, before = { x: p.x - t.x * along - n.x * -18, y: p.y - t.y * along - n.y * -18 }, after = { x: p.x + t.x * along + n.x * 18, y: p.y + t.y * along + n.y * 18 };
      const spring = high.length ? best2(high, (h) => dist(h, before)) : at(rng.float(0.06, 0.16), rng.float(0.2, 0.8)), mouth = at(1.06, Math.max(0.08, Math.min(0.92, (upright ? after.x : after.y) / V + rng.float(-0.12, 0.12))));
      const upper = wander(spring, before, country ? 3 : 3, dist(spring, before) * 0.16), lower = wander(after, mouth, 3, dist(after, mouth) * 0.13), points = [...upper.slice(0, -1), before, p, after, ...lower.slice(1)], n0 = points.length, w = points.map((_, i) => (3 + (wide * 1.25 - 3) * smoothstep((i + 0.6) / n0 * 1.15)));
      flow(points.map(clear), w, 1.5);
      if (!high.length || kind === 'lakes') lake(spring, country ? 90 : 190, country ? 58 : 120);
      // The tributaries come from the far side and never pass the own town.
      const main = streams[0].line; for (let i = 0; i < (country ? 2 : 2); i++) { const join = main[Math.round(main.length * rng.float(i ? 0.66 : 0.24, i ? 0.84 : 0.4))], flank = (upright ? join.x / W : join.y / H) < 0.5 === (i === 0) ? 0.04 : 0.96, from = at(rng.float(0.16, 0.5), flank); if (waters.some((q) => !streams.length || q.shape(from.x, from.y) < 90) || dist(from, home) < 520 || dist(join, home) < 240 || distLine(home, from, join) < 330) continue; flow(wander(from, join, 2, dist(from, join) * 0.16), [3, 10 * thin + 4, 17 * thin + 5, 22 * thin + 4], 1.5); }
    }
    if (country) for (const v of [0.14, 0.86]) { const from = at(rng.float(0.3, 0.42), v + rng.float(-0.05, 0.05)), to = at(1.02, v + rng.float(-0.06, 0.06)), line = wander(from, to, 4, 74); if (distLine(home, from, to) > 380 && streams.every((s) => s.line.every((p) => bow(line, 4).every((q) => dist(p, q) > 90)))) flow(line, [3, 9, 14, 19, 23, 27], 1.5); }
    const more = kind === 'lakes' ? (country ? 6 : 4) : country ? 2 : salt ? 0 : 1;
    for (let i = 0, guard = 0; i < more && guard < 40; guard++) { const c = at(rng.float(0.24, 0.8), rng.float(0.1, 0.9)), rx = country ? rng.float(66, 120) : rng.float(150, 260), ry = rx * rng.float(0.5, 0.66); if (dist(c, home) < rx + 330 || lakes.some((l) => dist(l.c, c) < l.rx + rx + 150) || steep(c.x, c.y) > 0.3) continue; lake(c, rx, ry); i++; }
  }
  const ground = new Grid(Math.round(W / 10) + 1, Math.round(H / 10) + 1, 10).fill((x, y) => {
    const wave = big(x / 420, y / 420) + small(x / 90, y / 90) * 0.24, o = ragged(x / 120, y / 120); let value = 4000;
    for (const q of waters) value = Math.min(value, q.shape(x, y) + (q.own ? o : wave) * q.sway);
    for (const q of isles) value = Math.max(value, -q.shape(x, y) + (q.own ? o : wave) * q.sway);
    return value;
  });
  // A brook that reaches the sea is a brook no longer.
  const runs = brooks.map((b) => { let at = 0, long = 0, from = 0; b.line.forEach((p, i) => { if (p.x > 0 && p.y > 0 && p.x < W && p.y < H && ground.at(p.x, p.y) < -16) from = i + 1; else if (i - from > long) { long = i - from; at = from; } }); return { line: b.line.slice(Math.max(0, at - 1), at + long + 2), wide: b.wide.slice(Math.max(0, at - 1), at + long + 2) }; }).filter((b) => b.line.length > 4);
  return { kind, side, ground, steep, streams, lakes, brooks: runs, sea: salt || country, home: { x: Math.round(home.x), y: Math.round(home.y) }, inland: (p) => outward(p.x, p.y) / L };
}
const best2 = (list: readonly Pt[], cost: (p: Pt) => number): Pt => list.reduce((a, b) => (cost(b) < cost(a) ? b : a));
const distLine = (p: Pt, a: Pt, b: Pt): number => { const l = dist(a, b) || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (l * l))); return dist(p, mix(a, b, t)); };
export const less = ([a, b, c, d]: Box, by: number): Box => [a + by, b + by, c - by, d - by];
