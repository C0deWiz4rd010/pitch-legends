import * as exact from '../exact';
import type { Draft, Side } from './lands';
import { Pt, mix } from './shapes';
import type { LandKind } from './wall';

/**
 * The basic plans of the districts: four to six for every kind of country, each with places, swings and widths of its own. No spot is fixed;
 * two words of the same plan share an idea, not a drawing.
 */
type Plan = (d: Draft) => void;

const OPPOSITE: Record<Side, Side> = { n: 's', s: 'n', e: 'w', w: 'e' };
const TAU = Math.PI * 2;
/** An open bow around a point, run on until both ends have left the sheet. */
function bend(d: Draft, c: Pt, rx: number, ry: number, from: number, sweep: number): Pt[] {
  const n = 5, arc = Array.from({ length: n }, (_, i) => { const a = from + (sweep * i) / (n - 1); return { x: c.x + exact.cos(a) * rx, y: c.y + exact.sin(a) * ry }; }), turn = sweep > 0 ? 1 : -1;
  const out = (p: Pt, a: number, way: number): Pt => { let q = p; for (let i = 0; i < 70 && q.x > -120 && q.x < d.W + 120 && q.y > -120 && q.y < d.H + 120; i++) q = { x: q.x + (-exact.sin(a) * turn * way + exact.cos(a) * 0.8) * 50, y: q.y + (exact.cos(a) * turn * way + exact.sin(a) * 0.8) * 50 }; return q; };
  return [out(arc[0], from, -1), ...arc, out(arc[n - 1], from + sweep, 1)];
}
/** Which rim a line leaves over. */
const exit = (d: Draft, p: Pt): Side => (p.x < 0 ? 'w' : p.x > d.W ? 'e' : p.y < 0 ? 'n' : 's');
/** Where the river goes the sea lies, on every larger sheet; never beyond the frontier. */
function leave(d: Draft, side: Side, line?: Pt[]): void { if (side !== d.land.frontier) { d.land.side = side; return; } if (line) { line.reverse(); const other = exit(d, line[line.length - 1]); d.land.side = other === side ? OPPOSITE[side] : other; } }
const sides = (d: Draft): Side => d.rng.pick(['n', 'e', 's', 'w'] as const);
/** A brook or a second river that joins the first one. */
function joins(d: Draft, s: { line: Pt[] }, from: Pt, t: number, wide: number, sway: number): void { const to = s.line[Math.round(t * (s.line.length - 1))]; d.flow(d.wander(from, to, 1, 130), [wide * 0.8, wide * 0.9, wide], sway); }

const harbour: readonly Plan[] = [
  // An estuary with basins, perhaps an island of warehouses.
  (d) => {
    const { rng, land } = d, u0 = rng.float(0.7, 0.84), v0 = rng.float(0.24, 0.5), d1 = rng.float(-0.08, 0.08), d2 = rng.float(-0.2, 0.2);
    d.sea(u0, 90);
    const s = d.flow([d.at(-0.08, v0 + d2), d.at(0.16, v0 + d2), d.at(0.36, v0 + (d1 + d2) * 0.5), d.at(u0 * 0.72, v0 + d1), d.at(u0, v0), d.at(1.1, v0)], [110, 125, 160, 210, rng.float(250, 310), 360], 9), mid = d.at(u0 * 0.66, v0 + d1 * 0.9);
    if (rng.bool(0.6)) { d.water.push({ shape: (x, y) => { const dx = (x - mid.x) / (d.upright ? 165 : 330), dy = (y - mid.y) / (d.upright ? 330 : 165); return (Math.sqrt(dx * dx + dy * dy) - 1) * 165; }, sway: 6 }); d.depot(mid); }
    for (const t of [0.42, 0.52, 0.64, 0.72]) if (rng.bool(0.6)) d.basin(s, t, 150, rng.float(84, 118), rng.bool(0.5), true);
    const p = rng.float(0.68, 0.84); d.pier(d.at(u0 - 0.03, p), d.at(u0 + rng.float(240, 340) / d.L, p + rng.float(-0.06, 0.06)));
    land.docks = [d.at(u0 * 0.86, v0 + 0.02), d.at(u0 * 0.5, v0 + d1)]; land.hub = d.at(rng.float(0.3, 0.5), v0 + 0.33); d.calm = 480; land.weave = rng.bool(0.5) ? 'fan' : 'loose';
  },
  // A great round bay with the town around it.
  (d) => {
    const { rng, land } = d, u0 = rng.float(0.84, 0.92), v = rng.float(0.36, 0.64), r = rng.float(400, 520), c = d.at(u0 - 0.04, v);
    d.sea(u0, 60); d.water.push({ shape: (x, y) => { const dx = x - c.x, dy = y - c.y; return Math.sqrt(dx * dx + dy * dy) - r * 1.25; }, sway: 60 });
    const in2 = d.at(u0 - 0.04 - (r * 1.15) / d.L, v + rng.float(-0.1, 0.1)); d.flow(d.wander(d.rim(OPPOSITE[land.side], rng.float(0.15, 0.85)), in2, 2, 210), [84, 92, 104, 124], 12);
    d.pier(d.at(u0 - 0.05, v - (r * 1.2) / (d.upright ? d.W : d.H)), d.at(u0 - 0.02, v - (r * 0.5) / (d.upright ? d.W : d.H)));
    land.docks = [in2]; d.calm = 460; land.hub = d.at(u0 - 0.04 - (r * 1.25 + 380) / d.L, v + rng.float(-0.05, 0.05)); land.weave = rng.bool(0.6) ? 'fan' : 'tilt';
  },
  // The corner of the land: sea on two sides.
  (d) => {
    const { rng, land } = d, u0 = rng.float(0.8, 0.88), v0 = rng.float(0.78, 0.86);
    d.sea(u0, 90); d.flank(v0, 90);
    const s = d.flow(d.wander(d.at(-0.08, rng.float(0.12, 0.4)), d.at(u0 + 0.06, rng.float(0.2, 0.5)), 2, 190), [96, 110, 130, 170], 12);
    if (rng.bool(0.7)) d.basin(s, 0.7, 170, 110, false, true); d.pier(d.at(u0 - 0.04, v0 - 0.05), d.at(u0 + 0.13, v0 + 0.1));
    land.docks = [d.at(u0, v0 - 0.2)]; d.calm = 420; land.hub = d.at(u0 - 0.24, v0 - 0.3); land.weave = rng.pick(['tilt', 'loose', 'fan'] as const);
  },
  // Behind a long spit lies a quiet lagoon.
  (d) => {
    const { rng, land } = d, u0 = rng.float(0.6, 0.7), c = d.at(u0 + rng.float(0.15, 0.19), rng.float(0.34, 0.66)), v0 = rng.float(0.15, 0.85);
    d.sea(u0, 80); d.isle(c, rng.float(0.3, 0.4) * (d.upright ? d.W : d.H), rng.float(110, 140), d.upright ? 0 : Math.PI / 2, 26);
    const s = d.flow(d.wander(d.at(-0.08, rng.float(0.15, 0.85)), d.at(u0 + 0.03, v0), 1, 260), [90, 110, 150], 12);
    d.basin(s, 0.6, 190, 110, rng.bool(0.5)); land.docks = [d.at(u0, 0.5)]; d.calm = 420; land.hub = d.at(u0 - 0.26, 0.5 + (0.5 - v0) * 0.5); land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
  // An inlet runs deep into the town.
  (d) => {
    const { rng, land } = d, u0 = rng.float(0.84, 0.92), v0 = rng.float(0.3, 0.7), u1 = rng.float(0.16, 0.34), v1 = rng.float(0.25, 0.75);
    d.sea(u0, 70);
    const s = d.flow([d.at(u1, v1), d.at((u1 + u0) * 0.44, v1 + rng.float(-0.14, 0.14)), d.at((u1 + u0) * 0.6, v0 + rng.float(-0.12, 0.12)), d.at(u0, v0), d.at(1.1, v0)], [190, 230, 250, 320, 420], 30), a = s.line[16];
    d.flow([d.at(-0.08, v1 + rng.float(-0.2, 0.2)), d.at(u1, v1)], [78, 90], 8); d.flow([d.at((u1 + u0) * 0.42, v1 > 0.5 ? rng.float(0.1, 0.2) : rng.float(0.8, 0.9)), a], [130, 180], 20).mute = true;
    d.pier(d.at(u0 - 0.03, v0 + 0.2), d.at(u0 + 0.08, v0 + 0.1)); land.docks = [s.line[6]]; d.calm = 380; land.hub = d.beside(s, 0.25, 420).p; land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
];

const river: readonly Plan[] = [
  // From one side to the other, with swings of its own.
  (d) => {
    const { rng, land } = d, b = rng.int(1, 3), s = d.flow(d.wander(d.rim('w', rng.float(0.16, 0.84)), d.rim('e', rng.float(0.16, 0.84)), b, b === 1 ? 480 : 330), d.widths(b + 2, 150, 196), 22), flip = rng.bool(0.5);
    if (rng.bool(0.6)) joins(d, s, d.rim(rng.bool(0.5) ? 'n' : 's', rng.float(0.1, 0.9)), rng.float(0.2, 0.8), 62, 14);
    d.basin(s, rng.float(0.25, 0.75), 210, 96); d.settle(s, rng.float(0.3, 0.7), 380); land.side = 'e'; if (flip) { s.line.reverse(); land.side = 'w'; } land.weave = rng.bool(0.6) ? 'ribbon' : 'loose';
  },
  // From the top down.
  (d) => {
    const { rng, land } = d, b = rng.int(1, 2), s = d.flow(d.wander(d.rim('n', rng.float(0.2, 0.8)), d.rim('s', rng.float(0.2, 0.8)), b, 430), d.widths(b + 2, 150, 200), 22);
    if (rng.bool(0.6)) joins(d, s, d.rim(rng.bool(0.5) ? 'w' : 'e', rng.float(0.15, 0.85)), rng.float(0.25, 0.75), 60, 14);
    d.basin(s, rng.float(0.3, 0.7), 210, 96, rng.bool(0.5)); d.settle(s, rng.float(0.35, 0.65), 420); land.side = 's'; land.weave = rng.bool(0.6) ? 'ribbon' : 'tilt';
  },
  // One great loop with the town inside.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.34, 0.66), y: d.H * rng.float(0.42, 0.58) }, sweep = rng.float(0.56, 0.68) * TAU * (rng.bool(0.5) ? 1 : -1), line = bend(d, c, rng.float(640, 820), rng.float(430, 540), rng.float(0, TAU), sweep), s = d.flow(line, d.widths(7, 140, 180), 16);
    d.basin(s, 0.5, 200, 96, true); land.docks = [s.line[27]]; land.hub = c; land.side = exit(d, line[6]); land.weave = rng.pick(['loose', 'tilt', 'loose'] as const);
  },
  // It splits around a long island and finds itself again.
  (d) => {
    const { rng, land } = d, down = rng.bool(0.35), from = down ? d.rim('n', rng.float(0.3, 0.7)) : d.rim('w', rng.float(0.3, 0.7)), to = down ? d.rim('s', rng.float(0.3, 0.7)) : d.rim('e', rng.float(0.3, 0.7)), t0 = rng.float(0.16, 0.3), t1 = rng.float(0.72, 0.86), a = mix(from, to, t0), b = mix(from, to, t1), half = rng.float(300, 360);
    const side = (t: number, by: number): Pt => { const p = mix(a, b, t); return down ? { x: p.x + by, y: p.y } : { x: p.x, y: p.y + by }; }, k = rng.float(0.35, 0.65);
    const s = d.flow([from, a, side(k * 0.5, half * 0.86), side(k, half), side((1 + k) / 2, half * 0.8), b, to], [170, 176, 150, 140, 144, 176, 190], 14); d.flow([a, side(k * 0.5, -half * 0.8), side(1 - k, -half), side(1 - k * 0.4, -half * 0.76), b], [130, 112, 104, 108, 130], 14).mute = true;
    land.docks = [s.line[27]]; d.calm = 260; land.hub = side(k, rng.bool(0.5) ? half + 460 : 0); land.side = down ? 's' : 'e'; land.weave = 'loose';
  },
  // Two rivers meet below the town.
  (d) => {
    const { rng, land } = d, out = sides(d), m = { x: d.W * rng.float(0.38, 0.62), y: d.H * rng.float(0.4, 0.6) }, back = OPPOSITE[out], cross: readonly Side[] = out === 'n' || out === 's' ? ['w', 'e'] : ['n', 's'], other = rng.pick(cross);
    const s = d.flow([d.rim(back, rng.float(0.1, 0.4)), { x: mix(d.rim(back, 0.3), m, 0.55).x, y: mix(d.rim(back, 0.3), m, 0.55).y + rng.float(-160, 160) }, m, mix(m, d.rim(out, 0.5), 0.5), d.rim(out, rng.float(0.3, 0.7))], [130, 140, 176, 196, 210], 18);
    d.flow([d.rim(other, rng.float(0.15, 0.85)), { x: mix(d.rim(other, 0.5), m, 0.5).x + rng.float(-180, 180), y: mix(d.rim(other, 0.5), m, 0.5).y + rng.float(-90, 90) }, m], [110, 118, 130], 16);
    land.docks = [m]; d.calm = 340; land.hub = d.beside(s, 0.4, 430, true).p; land.side = out; land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
  // A broad stream along one edge only, and a small one through the houses.
  (d) => {
    const { rng, land } = d, edge = sides(d), up = edge === 'n' || edge === 's', lie = edge === 'n' || edge === 'w' ? rng.float(0.1, 0.16) : rng.float(0.84, 0.9), a = up ? d.rim('w', lie + rng.float(-0.05, 0.05)) : d.rim('n', lie), b = up ? d.rim('e', lie + rng.float(-0.05, 0.05)) : d.rim('s', lie);
    const s = d.flow(d.wander(a, b, 3, 90), d.widths(5, 300, 350), 30), t = rng.float(0.2, 0.8); joins(d, s, d.rim(OPPOSITE[edge], rng.float(0.12, 0.88)), t, 84, 14);
    d.basin(s, Math.max(0.15, t - 0.2), 180, 120, false, true); d.basin(s, Math.min(0.85, t + 0.16), 180, 120, false, true); if (rng.bool(0.6)) d.isle(s.line[Math.round((1 - t) * 30)], 190, 52, up ? 0 : Math.PI / 2, 8);
    d.settle(s, t + (t > 0.5 ? -0.12 : 0.12), 560); land.side = up ? 'e' : 's'; land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
];

/** Steep ground along the upper edge, as high as `edge` says. */
const ridge = (d: Draft, edge: (x: number) => number): void => d.massif((x, y) => edge(x) + d.ridge(x / 560, 3) * 150 - y);
const hump = (x: number, c: number, w: number, h: number): number => { const k = (x - c) / w; return h * exact.exp(-k * k); };
const mountain: readonly Plan[] = [
  // A wall of peaks, a brook, and the lake in a lower corner.
  (d) => {
    const { rng, land } = d, left = rng.bool(0.5), c = { x: left ? -40 : d.W + 40, y: d.H * rng.float(0.62, 0.96) }, from = { x: d.W * rng.float(0.28, 0.72), y: 330 }, to = mix(c, from, 0.42);
    ridge(d, () => 440); d.lake(c, rng.float(700, 980), rng.float(460, 640), rng.float(-0.3, 0.3), 90);
    d.flow([from, { x: from.x + rng.float(-160, 160), y: 620 }, { x: mix(from, to, 0.55).x + rng.float(-140, 140), y: mix(from, to, 0.55).y }, to], [4, 40, 60, 78], 10);
    land.docks = [mix(c, { x: d.W / 2, y: d.H * 0.62 }, 0.66)]; d.calm = 260; land.hub = { x: d.W * (left ? 0.58 : 0.42), y: d.H * rng.float(0.5, 0.6) }; land.side = left ? 'w' : 'e'; land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
  // The lake fills the middle of the valley, the town runs around it.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.34, 0.66), y: d.H * rng.float(0.56, 0.66) }, big = rng.bool(0.5) ? 1 : -1, rx = rng.float(430, 560), ry = rng.float(230, 290);
    ridge(d, (x) => 320 + hump(x, d.W * (big > 0 ? 0.08 : 0.92), 620, 420)); d.lake(c, rx, ry, rng.float(-0.25, 0.25), 60);
    const from = { x: d.W * (big > 0 ? rng.float(0.55, 0.85) : rng.float(0.15, 0.45)), y: 250 }, out: Side = rng.pick([big > 0 ? 'e' : 'w', 's'] as const), end = d.rim(out, out === 's' ? rng.float(0.2, 0.8) : rng.float(0.7, 0.9));
    d.flow([from, { x: mix(from, c, 0.5).x + rng.float(-120, 120), y: mix(from, c, 0.5).y }, c, mix(c, end, 0.6), end], [4, 56, 80, 86, 96], 12);
    land.docks = [{ x: c.x, y: c.y - ry }]; d.calm = 240; land.hub = { x: c.x + big * (rx + 330), y: c.y - 60 }; land.side = out; land.weave = 'loose';
  },
  // A pass: the river breaks through the peaks and runs down the sheet.
  (d) => {
    const { rng, land } = d, x0 = d.W * rng.float(0.24, 0.76), end = d.rim('s', rng.float(0.15, 0.85));
    ridge(d, (x) => 560 - hump(x, x0, 260, 620) + hump(x, x0 > d.W / 2 ? 200 : d.W - 200, 500, 180));
    const s = d.flow(d.wander({ x: x0, y: -120 }, end, 2, 330), [90, 108, 126, 150], 16); if (rng.bool(0.6)) d.lake(s.line[Math.round(rng.float(0.5, 0.75) * 27)], 260, 170, rng.float(-0.4, 0.4), 40);
    d.settle(s, 0.6, 430); land.side = 's'; land.weave = rng.bool(0.5) ? 'ribbon' : 'loose';
  },
  // A long lake at the foot of the sheet, mountains on both flanks.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.36, 0.64), y: d.H * rng.float(0.98, 1.06) }, from = { x: d.W * rng.float(0.4, 0.6), y: 280 };
    ridge(d, (x) => 250 + hump(x, 0, 420, rng0(d, 560, 760)) + hump(x, d.W, 420, rng0(d, 420, 700))); d.lake(c, rng.float(1000, 1350), rng.float(400, 500), rng.float(-0.05, 0.05), 80);
    d.flow([from, { x: d.W * rng.float(0.3, 0.7), y: 720 }, { x: d.W * rng.float(0.3, 0.7), y: 1180 }, { x: c.x, y: d.H * 0.84 }], [4, 52, 74, 92], 12);
    if (rng.bool(0.6)) d.isle({ x: c.x + rng.float(-500, 500), y: d.H * 0.86 }, 130, 54, 0.1, 14);
    land.docks = [{ x: c.x + rng.float(-300, 300), y: d.H * 0.78 }]; d.calm = 260; land.hub = { x: d.W * rng.float(0.38, 0.62), y: d.H * 0.52 }; land.side = 's'; land.weave = rng.bool(0.5) ? 'loose' : 'fan';
  },
];
const rng0 = (d: Draft, a: number, b: number): number => (a + b) / 2 + (d.ridge(a, b) * (b - a)) / 2;

const mine: readonly Plan[] = [
  // One canal with its harbours, and a flooded pit.
  (d) => {
    const { rng, land } = d, v = rng.float(0.2, 0.7), s = d.flow([d.at(-0.08, v + rng.float(-0.12, 0.12)), d.at(0.3, v + 0.05), d.at(0.55, v - 0.02), d.at(0.8, v + 0.02), d.at(1.08, v)], [76, 80, 84, 88, 92], 0);
    d.lake(d.at(rng.float(0.12, 0.9), v > 0.45 ? rng.float(0.08, 0.2) : rng.float(0.8, 0.94)), rng.float(260, 360), rng.float(170, 240), rng.float(-0.4, 0.4), 50);
    d.basin(s, rng.float(0.2, 0.45), 240, 110); d.basin(s, rng.float(0.6, 0.8), 260, 170, rng.bool(0.5)); d.settle(s, rng.float(0.35, 0.65), 480); d.calm = 900; land.weave = rng.pick(['loose', 'grid'] as const);
  },
  // Two canals meet in a turning basin.
  (d) => {
    const { rng, land } = d, m = { x: d.W * rng.float(0.3, 0.7), y: d.H * rng.float(0.34, 0.66) }, out = rng.pick(['e', 'w'] as const), leg = rng.pick(['n', 's'] as const), y = m.y / d.H;
    const s = d.flow([d.rim(OPPOSITE[out], y + rng.float(-0.06, 0.06)), m, d.rim(out, y + rng.float(-0.06, 0.06))], [84, 88, 92], 0); d.flow([d.rim(leg, m.x / d.W + rng.float(-0.05, 0.05)), m], [78, 80], 0).mute = true; d.lake(m, 190, 140, 0, 0); land.lakes.pop();
    d.basin(s, rng.float(0.68, 0.8), 240, 150, rng.bool(0.5)); land.docks = [m]; d.calm = 900; land.hub = { x: m.x + (m.x > d.W / 2 ? -430 : 430), y: m.y + (leg === 'n' ? 380 : -380) }; land.side = out; land.weave = rng.bool(0.5) ? 'grid' : 'tilt';
  },
  // Pits that filled up: four small lakes in a row, a brook between them.
  (d) => {
    const { rng, land } = d, out = sides(d), a = d.rim(OPPOSITE[out], rng.float(0.2, 0.8)), b = d.rim(out, rng.float(0.2, 0.8)), way = d.wander(a, b, 3, 480), s = d.flow(way, [66, 70, 72, 74, 76], 8);
    way.slice(1, 4).forEach((p, i) => d.lake(p, rng.float(200, 330) - i * 20, rng.float(130, 210), rng.float(-0.8, 0.8), 40)); d.lake({ x: d.W - way[2].x, y: way[2].y > d.H / 2 ? d.H * 0.14 : d.H * 0.86 }, rng.float(150, 260), 130, rng.float(-0.5, 0.5), 40);
    d.settle(s, rng.bool(0.5) ? 0.38 : 0.62, 470); d.calm = 240; land.side = out; land.weave = rng.pick(['loose', 'tilt'] as const);
  },
  // The canal cuts a corner off the sheet.
  (d) => {
    const { rng, land } = d, out = rng.pick(['e', 'w'] as const), leg = rng.pick(['n', 's'] as const), a = d.rim(OPPOSITE[out], rng.float(0.25, 0.75)), b = d.rim(leg, out === 'e' ? rng.float(0.5, 0.85) : rng.float(0.15, 0.5)), k = mix(a, b, rng.float(0.35, 0.65)), s = d.flow([a, { x: k.x, y: a.y + (b.y > a.y ? 60 : -60) }, b], [84, 88, 92], 0);
    d.basin(s, 0.3, 300, 150, rng.bool(0.5)); d.basin(s, 0.66, 220, 120, rng.bool(0.5)); d.lake({ x: out === 'e' ? d.W * rng.float(0.8, 0.95) : d.W * rng.float(0.05, 0.2), y: leg === 'n' ? d.H * 0.86 : d.H * 0.16 }, rng.float(260, 380), rng.float(170, 240), rng.float(-0.4, 0.4), 50);
    d.settle(s, 0.5, 520); d.calm = 900; land.side = leg; land.weave = rng.bool(0.5) ? 'grid' : 'tilt';
  },
];

const lakes: readonly Plan[] = [
  // Three lakes on a string.
  (d) => {
    const { rng, land } = d, a = d.at(rng.float(0.7, 0.86), rng.float(0.16, 0.5)), b = d.at(rng.float(0.34, 0.52), rng.float(0.6, 0.84)), c = d.at(rng.float(0.08, 0.2), rng.float(0.12, 0.4));
    d.lake(a, rng.float(460, 600), rng.float(300, 380), rng.float(-0.5, 0.5), 110); d.lake(b, rng.float(320, 430), rng.float(200, 260), rng.float(-0.6, 0.6), 80); d.lake(c, rng.float(200, 300), rng.float(150, 210), rng.float(-0.5, 0.5), 60);
    const half = (p: Pt, q: Pt): Pt => ({ x: mix(p, q, 0.5).x + rng.float(-110, 110), y: mix(p, q, 0.5).y + rng.float(-110, 110) }); d.flow([c, half(c, b), b, half(b, a), a], [60, 64, 72, 76, 80], 12);
    if (rng.bool(0.8)) d.isle({ x: a.x + rng.float(-120, 120), y: a.y + rng.float(-50, 50) }, 120, 66, 0.2, 16);
    land.docks = [mix(a, { x: d.W / 2, y: d.H / 2 }, 0.52)]; d.calm = 220; land.hub = mix(mix(a, b, 0.52), { x: d.W / 2, y: d.H / 2 }, 0.5); land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
  // One large lake in the middle, with an island.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.38, 0.62), y: d.H * rng.float(0.42, 0.58) }, rx = rng.float(560, 740), ry = rng.float(290, 360), out = sides(d);
    d.lake(c, rx, ry, rng.float(-0.35, 0.35), 90); d.isle({ x: c.x + rng.float(-200, 200), y: c.y + rng.float(-50, 50) }, rng.float(130, 190), rng.float(70, 96), rng.float(-0.4, 0.4), 18);
    const s = d.flow([c, mix(c, d.rim(out, rng.float(0.25, 0.75)), 0.6), d.rim(out, rng.float(0.25, 0.75))], [72, 78, 86], 14); if (rng.bool(0.6)) d.lake(d.rim(OPPOSITE[out], rng.float(0.1, 0.9)), 330, 240, 0.2, 70);
    void s; land.docks = [{ x: c.x + rng.float(-200, 200), y: c.y + (rng.bool(0.5) ? ry : -ry) }]; d.calm = 260; land.hub = { x: c.x + (c.x > d.W / 2 ? -1 : 1) * (rx + 300), y: c.y + rng.float(-200, 200) }; land.side = out; land.weave = 'loose';
  },
  // A long finger of water right across.
  (d) => {
    const { rng, land } = d, down = rng.bool(0.5), tilt = rng.float(0.16, 0.5) * (rng.bool(0.5) ? 1 : -1), c = { x: d.W * rng.float(0.32, 0.68), y: d.H * rng.float(0.4, 0.6) }, angle = down ? Math.PI / 2 + tilt : tilt, long = down ? rng.float(680, 820) : rng.float(900, 1150);
    d.lake(c, long, rng.float(150, 200), angle, 60); const end = { x: c.x + exact.cos(angle) * long * 0.9, y: c.y + exact.sin(angle) * long * 0.9 }, out: Side = down ? 's' : 'e'; d.flow([end, mix(end, d.rim(out, 0.5), 0.6), d.rim(out, rng.float(0.2, 0.8))], [70, 76, 84], 12);
    d.lake({ x: c.x > d.W / 2 ? d.W * rng.float(0.08, 0.2) : d.W * rng.float(0.8, 0.92), y: d.H * rng.float(0.2, 0.8) }, rng.float(200, 290), rng.float(140, 200), rng.float(-0.6, 0.6), 60);
    land.docks = [c]; d.calm = 240; land.hub = { x: c.x + exact.sin(angle) * 560 * (c.x > d.W / 2 ? -1 : 1), y: c.y - exact.cos(angle) * 480 * (c.y > d.H / 2 ? 1 : -1) }; land.side = out; land.weave = rng.bool(0.5) ? 'tilt' : 'loose';
  },
  // Many small ones, like drops.
  (d) => {
    const { rng, land } = d, out = sides(d), put: Pt[] = [];
    for (let guard = 0; guard < 200 && put.length < 6; guard++) { const p = { x: rng.float(160, d.W - 160), y: rng.float(160, d.H - 140) }; if (put.some((q) => Math.abs(q.x - p.x) < 620 && Math.abs(q.y - p.y) < 480)) continue; put.push(p); d.lake(p, rng.float(190, 320), rng.float(130, 200), rng.float(-0.9, 0.9), 60); }
    const last = put.reduce((a, b) => (Math.abs(b.x - d.W / 2) < Math.abs(a.x - d.W / 2) ? b : a)); d.flow([last, mix(last, d.rim(out, 0.5), 0.6), d.rim(out, rng.float(0.25, 0.75))], [70, 76, 82], 14);
    land.docks = [last]; d.calm = 240; land.hub = { x: last.x + (last.x > d.W / 2 ? -480 : 480), y: last.y + (last.y > d.H / 2 ? -300 : 300) }; land.side = out; land.weave = rng.pick(['loose', 'tilt'] as const);
  },
  // Half the sheet is water, the town looks out on it.
  (d) => {
    const { rng, land } = d, c = d.at(1.02, rng.float(0.3, 0.7)), deep = (d.upright ? 0.42 : 0.36) * d.L, along2 = rng.float(0.5, 0.66) * (d.upright ? d.W : d.H);
    d.lake(c, d.upright ? along2 : deep, d.upright ? deep : along2, rng.float(-0.12, 0.12), 110); d.isle(d.at(rng.float(0.82, 0.9), rng.float(0.3, 0.7)), 150, 80, rng.float(-0.4, 0.4), 20);
    const s = d.flow(d.wander(d.at(-0.08, rng.float(0.15, 0.85)), mix(c, d.at(0.5, 0.5), 0.4), 2, 260), [56, 66, 76, 88], 14); d.lake(s.line[9], rng.float(200, 280), rng.float(130, 190), rng.float(-0.5, 0.5), 50);
    land.docks = [d.at(0.68, rng.float(0.4, 0.6))]; d.calm = 260; land.hub = d.at(0.42, rng.float(0.4, 0.6)); land.weave = rng.pick(['fan', 'loose'] as const);
  },
];

const ISLES: readonly (readonly (readonly [number, number, number, number])[])[] = [
  [[0.25, 0.31, 690, 520], [0.74, 0.28, 700, 480], [0.31, 0.83, 660, 340], [0.79, 0.8, 620, 390]],
  [[0.3, 0.5, 840, 780], [0.74, 0.2, 560, 350], [0.86, 0.56, 430, 360], [0.68, 0.86, 560, 280]],
  [[0.2, 0.5, 490, 660], [0.56, 0.27, 560, 390], [0.58, 0.78, 590, 360], [0.89, 0.5, 400, 560]],
  // Two halves with a sound between them.
  [[0.27, 0.5, 740, 780], [0.77, 0.5, 620, 800]],
  // A half moon open to one side.
  [[0.22, 0.36, 660, 620], [0.58, 0.2, 720, 400], [0.17, 0.72, 520, 500], [0.42, 0.9, 640, 330], [0.86, 0.34, 400, 470], [0.8, 0.84, 430, 290]],
  // One above the other, with crumbs between them.
  [[0.46, 0.25, 1320, 460], [0.55, 0.82, 1300, 380], [0.08, 0.56, 190, 70], [0.93, 0.52, 170, 80]],
];
const islands: readonly Plan[] = ISLES.map((plan): Plan => (d) => {
  const { rng, land } = d, mx = rng.bool(0.5), my = rng.bool(0.5), at = (x: number, y: number): Pt => ({ x: (mx ? 1 - x : x) * d.W, y: (my ? 1 - y : y) * d.H }); land.sea = true;
  d.water.push({ shape: () => -4000, sway: 0 });
  for (const [x, y, rx, ry] of plan) { const p = at(x, y); d.isle({ x: p.x + rng.float(-70, 70), y: p.y + rng.float(-40, 40) }, rx * rng.float(0.98, 1.16), ry * rng.float(1, 1.16), rng.float(-0.16, 0.16), 74); }
  const a = at(plan[0][0], plan[0][1]), b = at(plan[1][0], plan[1][1]); land.docks = [mix(a, b, rng.float(0.4, 0.6))]; d.calm = 240; land.hub = mix(a, b, 0.06); land.weave = rng.pick(['loose', 'loose', 'tilt'] as const);
});

const mills: readonly Plan[] = [
  // Dyke, two canals and one that joins them.
  (d) => {
    const { rng, land } = d, v = rng.float(0.24, 0.44), w = rng.float(0.64, 0.8), k = rng.float(0.16, 0.6); d.sea(rng.float(0.78, 0.88), 46);
    const s = d.flow([d.at(-0.08, v + 0.01), d.at(0.4, v + 0.015), d.at(0.7, v), d.at(1.1, v)], [84, 86, 92, 104], 0); d.flow([d.at(-0.08, w - 0.01), d.at(0.6, w - 0.02), d.at(1.1, w)], [36, 36, 40], 0); d.flow([d.at(k, v), d.at(k - 0.015, (v + w) / 2), d.at(k, w)], [34, 34, 34], 0);
    d.basin(s, rng.float(0.3, 0.55), 230, 104); d.calm = 700; land.docks = [s.line[12]]; land.hub = d.at(0.52, (v + w) / 2); land.weave = 'grid';
  },
  // A town inside a square of canals.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.36, 0.64), y: d.H * rng.float(0.44, 0.56) }, a = rng.float(560, 700), b = rng.float(330, 420), out = rng.pick(['e', 'w'] as const), f = out === 'e' ? 1 : -1, r = rng.float(-0.1, 0.1), turn = (u: number, v: number): Pt => ({ x: c.x + u * f - v * r, y: c.y + v + u * r }), loop: [number, number][] = [[-a, -b], [a, -b], [a, b], [-a, b], [-a, -b]];
    const s = d.flow([d.rim(OPPOSITE[out], c.y / d.H + rng.float(-0.15, 0.15)), turn(-a, 0)], [88, 88], 0); for (let i = 1; i < 5; i++) d.flow([turn(...loop[i - 1]), turn(...loop[i])], [74, 74], 0).mute = true; d.flow([turn(a, 0), d.rim(out, c.y / d.H + rng.float(-0.15, 0.15))], [92, 100], 0).mute = true;
    void s; land.docks = [turn(a, 0)]; d.calm = 900; land.hub = c; land.side = out; land.weave = 'grid';
  },
  // Polders: narrow canals run down to the dyke side by side.
  (d) => {
    const { rng, land } = d, out = rng.pick(['n', 's'] as const); land.side = out; d.sea(rng.float(0.74, 0.84), 30); const n = rng.int(2, 4), main = rng.int(0, n - 1), xs = Array.from({ length: n }, (_, i) => (i + 0.5 + rng.float(-0.2, 0.2)) / n), ditch = rng.float(0.2, 0.42);
    const all = [main, ...xs.map((_, i) => i).filter((i) => i !== main)]; for (const i of all) d.flow([d.at(i === main ? -0.08 : ditch, xs[i]), d.at(0.5, xs[i]), d.at(1.1, xs[i])], i === main ? [90, 96, 110] : [38, 38, 42], 0);
    d.flow([d.at(ditch, -0.08), d.at(ditch, 1.08)], [34, 34], 0); d.basin(land.streams[0], 0.55, 200, 120, rng.bool(0.5)); land.docks = [d.at(0.72, xs[main])]; d.calm = 700; land.hub = d.at(0.52, (xs[main] + xs[(main + 1) % n]) / 2); land.weave = 'grid';
  },
  // A broad lazy river behind its dykes, and one straight cut through its bend.
  (d) => {
    const { rng, land } = d, down = rng.bool(0.4), a = down ? d.rim('n', rng.float(0.25, 0.75)) : d.rim('w', rng.float(0.25, 0.75)), b = down ? d.rim('s', rng.float(0.25, 0.75)) : d.rim('e', rng.float(0.25, 0.75)), s = d.flow(d.wander(a, b, 1, down ? 760 : 560), [180, 200, 220], 18);
    d.flow([s.line[4], s.line[14]], [44, 44], 0); d.basin(s, 0.5, 260, 110, true); land.docks = [s.line[9]]; d.calm = 300; land.hub = d.beside(s, 0.5, 560).p; land.side = down ? 's' : 'e'; land.weave = rng.bool(0.5) ? 'grid' : 'loose';
  },
];

const hilltown: readonly Plan[] = [
  // The river lays itself around the hill.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.36, 0.64), y: d.H * rng.float(0.42, 0.55) }, line = bend(d, c, rng.float(700, 760) * 1.16, rng.float(700, 760) * 0.86, rng.float(0, TAU), rng.float(0.34, 0.5) * TAU * (rng.bool(0.5) ? 1 : -1)), s = d.flow(line, d.widths(7, 120, 142), 12);
    land.docks = [s.line[30]]; d.calm = 240; land.hub = c; land.side = exit(d, line[6]); land.weave = 'rings';
  },
  // It runs past below the walls.
  (d) => {
    const { rng, land } = d, edge = sides(d), up = edge === 'n' || edge === 's', c = { x: d.W * (edge === 'w' ? 0.62 : edge === 'e' ? 0.38 : rng.float(0.36, 0.64)), y: d.H * (edge === 'n' ? 0.6 : edge === 's' ? 0.42 : rng.float(0.42, 0.58)) }, off = up ? 680 : 900, f = edge === 'n' || edge === 'w' ? -1 : 1, p = up ? { x: c.x, y: c.y + off * f } : { x: c.x + off * f, y: c.y };
    const a = up ? { x: -120, y: p.y + rng.float(-200, 200) } : { x: p.x + rng.float(-320, 320), y: -120 }, b = up ? { x: d.W + 120, y: p.y + rng.float(-200, 200) } : { x: p.x + rng.float(-320, 320), y: d.H + 120 }, s = d.flow([a, p, b], [120, 134, 146], 14);
    if (rng.bool(0.7)) joins(d, s, d.rim(OPPOSITE[edge], rng.pick([rng.float(0.04, 0.14), rng.float(0.86, 0.96)])), rng.pick([0.14, 0.86]), 56, 12); land.docks = [p]; d.calm = 240; land.hub = c; land.side = up ? 'e' : 's'; land.weave = 'rings';
  },
  // Water on every side: two arms hold the whole town.
  (d) => {
    const { rng, land } = d, c = { x: d.W * rng.float(0.42, 0.58), y: d.H * rng.float(0.46, 0.54) }, rx = 840, ry = 620, y = c.y + rng.float(-120, 120), a = { x: c.x - rx, y }, b = { x: c.x + rx, y: 2 * c.y - y }, arm = (f: number): Pt[] => [a, { x: c.x - rx * 0.62, y: c.y + ry * 0.78 * f }, { x: c.x, y: c.y + ry * f }, { x: c.x + rx * 0.62, y: c.y + ry * 0.78 * f }, b];
    const s = d.flow([d.rim('w', rng.float(0.2, 0.8)), ...arm(rng.bool(0.5) ? 1 : -1), d.rim('e', rng.float(0.2, 0.8))], [120, 124, 116, 112, 116, 130, 140], 10), other = s.line[27].y > c.y ? -1 : 1; d.flow(arm(other), [96, 84, 80, 84, 96], 10).mute = true;
    land.docks = [s.line[27]]; d.calm = 240; land.hub = c; land.side = 'e'; land.weave = rng.bool(0.5) ? 'loose' : 'tilt';
  },
  // Lakes at the foot of the hill and a brook through the vineyards.
  (d) => {
    const { rng, land } = d, out = sides(d), c = { x: d.W * rng.float(0.38, 0.62), y: d.H * rng.float(0.44, 0.56) }, left = c.x > d.W / 2, l = { x: left ? d.W * rng.float(0.04, 0.12) : d.W * rng.float(0.88, 0.96), y: d.H * rng.float(0.16, 0.84) }, end = d.rim(out === (left ? 'w' : 'e') ? (left ? 's' : 'n') : out, left ? 0.24 : 0.76);
    d.lake(l, rng.float(400, 520), rng.float(330, 460), rng.float(-0.4, 0.4), 70); d.flow([l, { x: mix(l, end, 0.5).x, y: mix(l, end, 0.5).y }, end], [72, 78, 84], 14); d.lake({ x: d.W - l.x + (left ? -120 : 120), y: d.H - l.y }, 260, 180, rng.float(-0.4, 0.4), 50);
    land.docks = [mix(l, c, 0.5)]; d.calm = 220; land.hub = c; land.side = exit(d, end); land.weave = 'rings';
  },
];

const border: readonly Plan[] = [
  // A river with a pond in it, a lake in the wood.
  (d) => {
    const { rng, land } = d, u = rng.float(0.3, 0.7), s = d.flow(d.wander(d.at(u + rng.float(-0.1, 0.1), -0.08), d.at(u + rng.float(-0.1, 0.1), 1.08), 2, 210), [104, 116, 126, 136], 18), k = rng.float(0.3, 0.7), p = s.line[Math.round(k * 27)];
    d.lake(p, rng.float(200, 280), rng.float(150, 200), rng.float(-0.5, 0.5), 30); d.lake(d.at(u > 0.5 ? rng.float(0.12, 0.26) : rng.float(0.7, 0.82), rng.float(0.14, 0.86)), rng.float(230, 320), rng.float(150, 210), rng.float(-0.4, 0.4), 60);
    land.docks = [p]; d.calm = 220; land.hub = d.at(u + (u > 0.5 ? -0.24 : 0.24), rng.float(0.4, 0.6)); land.weave = rng.pick(['loose', 'tilt'] as const); leave(d, exit(d, s.line[s.line.length - 1]), s.line);
  },
  // The river crosses the frontier and pays no toll.
  (d) => {
    const { rng, land } = d, b = rng.int(1, 3), s = d.flow(d.wander(d.at(-0.08, rng.float(0.15, 0.85)), d.at(1.08, rng.float(0.15, 0.85)), b, b > 1 ? 300 : 440), d.widths(b + 2, 112, 146), 18);
    if (rng.bool(0.5)) joins(d, s, d.at(rng.float(0.1, 0.5), rng.bool(0.5) ? -0.08 : 1.08), rng.float(0.4, 0.7), 56, 12); d.settle(s, rng.float(0.35, 0.6), 400); d.calm = 220; land.weave = rng.pick(['ribbon', 'loose'] as const);
  },
  // A lake in the middle of the wood, the town on its shore.
  (d) => {
    const { rng, land } = d, c = d.at(rng.float(0.34, 0.58), rng.float(0.34, 0.66)), rx = rng.float(380, 520), ry = rng.float(230, 300), out = rng.pick((['n', 'e', 's', 'w'] as const).filter((q) => q !== land.frontier));
    d.lake(c, rx, ry, rng.float(-0.6, 0.6), 80); d.isle({ x: c.x + rng.float(-90, 90), y: c.y }, 90, 48, 0.2, 12); d.flow([c, mix(c, d.rim(out, 0.5), 0.6), d.rim(out, rng.float(0.2, 0.8))], [70, 78, 86], 14); d.flow(d.wander(d.rim(OPPOSITE[out], rng.float(0.2, 0.8)), c, 1, 180), [56, 62, 70], 14);
    land.docks = [{ x: c.x, y: c.y + (out === 'n' ? ry : -ry) }]; d.calm = 220; land.hub = { x: c.x + (c.x > d.W / 2 ? -1 : 1) * (rx + 280), y: c.y }; land.weave = 'loose'; leave(d, out);
  },
  // A horseshoe: the town sits in it and has one dry way out.
  (d) => {
    const { rng, land } = d, c = d.at(rng.float(0.36, 0.52), rng.float(0.42, 0.58)), line = bend(d, c, rng.float(560, 680), rng.float(420, 500), rng.float(0, TAU), rng.float(0.55, 0.66) * TAU * (rng.bool(0.5) ? 1 : -1)), s = d.flow(line, d.widths(7, 100, 130), 16);
    land.docks = [s.line[27]]; d.calm = 220; land.hub = c; land.weave = rng.pick(['loose', 'tilt'] as const); leave(d, exit(d, line[6]), s.line);
  },
];

export const PLANS: Readonly<Record<LandKind, readonly Plan[]>> = { harbour, river, mountain, mine, lakes, islands, mills, hilltown, border };
