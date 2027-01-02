import type { Rng } from '../../util';
import * as exact from '../exact';
import { Grid } from './field';
import type { Land } from './lands';
import type { Streets } from './net';
import { HOUSE, NAME, PLACE, RAIL, ROAD, Room, SHADE, STEEP, TITLE, WATER } from './room';
import { Box, Pt, along, dist, distToLine, inside, lengthOf, mix } from './shapes';
import { Site, house, r2, round, scatter } from './town';
import { WALL_H, WALL_W, WallRoad } from './wall';
import type { Grain } from './wall-words';
import { bow } from './waters';

/** What moves, turns or guards on a wall map. Everything asks the lattice first and then takes its ground. */
const SOLID = WATER | ROAD | RAIL | PLACE | NAME | STEEP | TITLE | HOUSE;
/** Takes the ground of something and the strip below it, where a house would hide it. */
export function hold(room: Room, box: Box, below: number): void { room.box(HOUSE, box); room.box(SHADE, [box[0] - 6, box[3], box[2] + 6, box[3] + below]); }

/** The town wall of a hill town. It opens where a street passes. */
export function rampart(land: Land, room: Room): { p: Pt; turn: number; tower: boolean }[] {
  const out: { p: Pt; turn: number; tower: boolean }[] = [], n = 128;
  for (let i = 0; i < n; i++) {
    const at = (k: number): Pt => { const a = (k / n) * Math.PI * 2; return { x: land.hub.x + exact.cos(a) * 492 * 1.16, y: land.hub.y + exact.sin(a) * 492 * 0.84 }; }, a = at(i), b = at(i + 1), p = mix(a, b, 0.5);
    if (p.x < 90 || p.x > WALL_W - 90 || p.y < 110 || p.y > WALL_H - 90 || !room.free([p.x - 15, p.y - 15, p.x + 15, p.y + 15], WATER | ROAD | RAIL | TITLE)) continue;
    out.push({ p, turn: r2(exact.atan2(b.y - a.y, b.x - a.x)), tower: i % 8 === 0 });
  }
  for (const { p } of out) room.box(STEEP, [p.x - 17, p.y - 30, p.x + 17, p.y + 12]);
  return out;
}

/** The frontier: a line from edge to edge, close to the rim of the sheet. */
export function frontier(land: Land, room: Room, rng: Rng): Pt[] {
  const u = 0.085, at = (v: number, by: number): Pt => (land.frontier === 'w' ? { x: (u + by) * WALL_W, y: v * WALL_H } : land.frontier === 'e' ? { x: (1 - u - by) * WALL_W, y: v * WALL_H } : land.frontier === 'n' ? { x: v * WALL_W, y: (u + by + 0.03) * WALL_H } : { x: v * WALL_W, y: (1 - u - by) * WALL_H });
  const line = bow([-0.05, 0.18, 0.4, 0.62, 0.84, 1.05].map((v) => at(v, rng.float(-0.018, 0.018))), 8);
  room.line(STEEP, line, 26);
  return line.map(round);
}
export function guard(site: Site, room: Room, border: readonly Pt[], net: Streets): void {
  for (const s of net.streets) for (let i = 1; i < s.line.length; i++) { const p = s.line[i]; if (distToLine(p, border) < 12 && p.x > 120 && p.x < WALL_W - 120 && p.y > 150 && p.y < WALL_H - 120 && room.free([p.x - 40, p.y - 40, p.x + 40, p.y + 6], TITLE | NAME | PLACE | HOUSE)) { site.sign('barrier', p.x, p.y + 4, 1); hold(room, [p.x - 34, p.y - 34, p.x + 50, p.y + 6], 20); break; } }
  const long = lengthOf(border);
  for (let d = 90; d < long; d += 170) { const p = along(border, d); if (room.free([p.x - 8, p.y - 18, p.x + 8, p.y + 4], ROAD | RAIL | TITLE | NAME | HOUSE | WATER)) site.sign('stone', p.x, p.y + 3, 1); }
}

/** Mills, slag heaps, pylons: each stands alone in the open country. */
export function solitaires(site: Site, land: Land, room: Room, grainAt: (x: number, y: number) => Grain | null): WallRoad[] {
  const { rng } = site, { kind } = land, roads: WallRoad[] = [], open: readonly (Grain | null)[] = ['field', 'meadow', 'orchard', 'vine', 'marsh', 'wood'];
  const put = (sign: string, n: number, box: Box, below: number, fits: (x: number, y: number) => boolean, size = (): number => 1, more: () => Partial<Parameters<Site['sign']>[4]> = () => ({})): Pt[] => {
    const done: Pt[] = [];
    for (let i = 0, guard2 = 0; i < n && guard2 < 260; guard2++) { const x = Math.round(rng.float(120, WALL_W - 120)), y = Math.round(rng.float(220, WALL_H - 110)), b: Box = [x + box[0], y + box[1], x + box[2], y + box[3]]; if (!room.free(b, SOLID) || !fits(x, y)) continue; site.sign(sign, x, y, size(), more()); hold(room, b, below); done.push({ x, y }); i++; }
    return done;
  };
  const country = (x: number, y: number): boolean => open.includes(grainAt(x, y));
  if (kind === 'mills') { put('windmill', 9, [-40, -74, 40, 8], 40, (x, y) => country(x, y) || land.ground.at(x, y) < 150, () => rng.float(0.95, 1.2)); } else if (kind === 'harbour' || kind === 'river' || kind === 'border' || kind === 'islands') put('windmill', 2, [-40, -74, 40, 8], 40, country, () => 1);
  if (kind === 'mine') {
    put('slag', 3, [-66, -58, 66, 8], 30, (x, y) => country(x, y) || grainAt(x, y) === 'works', () => rng.float(1, 1.35), () => ({ flip: rng.bool(0.5) }));
    const from = { x: rng.float(300, 900), y: rng.float(260, 1700) }, to = { x: WALL_W - 90, y: rng.float(260, 1500) }, n = Math.round(dist(from, to) / 165), tops: Pt[] = [];
    for (let i = 0; i <= n; i++) { const p = mix(from, to, i / n); if (!room.free([p.x - 12, p.y - 50, p.x + 12, p.y + 4], SOLID)) { if (tops.length > 1) roads.push({ line: tops.splice(0).map(round), wide: 1, look: 'cable' }); tops.length = 0; continue; } site.sign('pylon', p.x, p.y, 1, { more: 46 }); hold(room, [p.x - 9, p.y - 46, p.x + 9, p.y + 4], 10); tops.push({ x: p.x, y: p.y - 46 }); }
    if (tops.length > 1) roads.push({ line: tops.map(round), wide: 1, look: 'cable' });
  }
  if (kind === 'mountain' || kind === 'lakes' || kind === 'border') { put('cabin', 5, [-20, -34, 20, 6], 20, (x, y) => grainAt(x, y) === 'wood' || grainAt(x, y) === 'meadow', () => rng.float(0.95, 1.15)); put('campfire', 2, [-26, -26, 26, 6], 16, country); put('logs', 2, [-18, -26, 22, 4], 10, (x, y) => grainAt(x, y) === 'wood'); }
  return roads;
}

/** A cable car from the valley up to one of the peaks. Call it when the peaks stand. */
export function cableCar(site: Site, room: Room): WallRoad | null {
  const { rng } = site, peaks = site.signs.filter((s) => s.sign === 'peak' && s.x > 260 && s.x < WALL_W - 260 && s.y > 320);
  let found: { a: Pt; b: Pt } | null = null, most = -Infinity;
  for (let i = 0; i < 260 && peaks.length; i++) {
    const top = peaks[rng.int(0, peaks.length - 1)], b = { x: top.x, y: top.y - 108 * top.size }, a = { x: Math.round(b.x + rng.float(-420, 420)), y: Math.round(rng.float(620, 940)) }, slope = Math.abs(a.x - b.x);
    if (b.y < 190 || b.x < 420 || b.x > WALL_W - 420 || !room.free([a.x - 34, a.y - 46, a.x + 34, a.y + 8], SOLID) || !room.lineFree(a, b, PLACE | NAME | TITLE)) continue;
    const v = -slope / 300 - a.y / 500 + (a.y - b.y) / 400;
    if (v > most) { most = v; found = { a, b }; }
  }
  if (!found) return null;
  const { a, b } = found, foot = { x: a.x, y: a.y - 26 }, hang = (t: number): Pt => { const p = mix(foot, b, t); return { x: p.x, y: p.y + 22 * 4 * t * (1 - t) }; };
  site.sign('cabin', a.x, a.y, 1.7, { paint: 'red' }); site.sign('cabin', b.x, b.y + 12, 0.9, { paint: 'red' }); hold(room, [a.x - 34, a.y - 46, a.x + 34, a.y + 8], 20);
  for (const t of [0.24, 0.58]) { const p = hang(t); site.sign('cable', p.x, p.y + 20, 1, { flip: t > 0.5 }); }
  return { line: Array.from({ length: 13 }, (_, i) => round(hang(i / 12))), wide: 1.6, look: 'cable' };
}

/** Trams on the main roads and round the own pitch, a train on the line, cars everywhere else. */
export function traffic(site: Site, room: Room, net: Streets, rail: readonly Pt[] | null, loop: readonly Pt[], goods: boolean): void {
  const { rng } = site, clear = (p: Pt, w: number, high: number): boolean => room.free([p.x - w, p.y - high, p.x + w, p.y + 8], PLACE | NAME | TITLE | WATER);
  const used: Pt[] = [], far = (p: Pt, d: number): boolean => used.every((o) => dist(o, p) > d);
  const mains = rng.shuffle(net.streets.filter((s) => s.main && !s.over)); let trams = 0;
  for (const s of mains) { if (trams > 3) break; const p = along(s.line, lengthOf(s.line) * rng.float(0.35, 0.65)); if (p.x < 120 || p.x > WALL_W - 120 || p.y < 190 || p.y > WALL_H - 120 || !clear(p, 46, 20) || !far(p, 420)) continue; site.sign('tram', p.x, p.y + 4, 1, { turn: r2(p.angle) }); used.push(p); trams++; }
  const q = along(loop, 40); site.sign('tram', q.x, q.y + 4, 1, { turn: r2(q.angle) });
  for (const s of rng.shuffle(net.streets.slice())) { if (used.length > 24) break; if (s.over) continue; const p = along(s.line, lengthOf(s.line) * rng.float(0.2, 0.8)); if (p.x < 100 || p.x > WALL_W - 100 || p.y < 100 || p.y > WALL_H - 100 || !clear(p, 8, 8) || !far(p, 90)) continue; site.sign('car', p.x, p.y + 3, 1, { turn: r2(p.angle) }); used.push(p); }
  if (!rail) return;
  const long = lengthOf(rail), n = goods ? 7 : 5;
  for (let guard2 = 0; guard2 < 40; guard2++) {
    const d = rng.float(200, long - 200 - n * 41), cars = Array.from({ length: n }, (_, i) => along(rail, d + i * 41));
    if (cars.some((p) => p.x < 130 || p.x > WALL_W - 130 || p.y < 170 || p.y > WALL_H - 130 || !clear(p, 22, 22))) continue;
    const straight = (a: number): number => { while (a > Math.PI / 2) a -= Math.PI; while (a < -Math.PI / 2) a += Math.PI; return r2(a); };
    cars.forEach((p, i) => { const back = Math.abs(p.angle) > Math.PI / 2; if (i === n - 1) site.sign('engine', p.x, p.y + 4, 1, { turn: straight(p.angle), flip: back }); else site.sign('wagon', p.x, p.y + 4, 1, { turn: straight(p.angle), more: goods ? 6 : 10, paint: goods ? (i % 2 ? 'coal' : 'slate') : i % 2 ? 'red' : 'cream' }); });
    return;
  }
}

/** Ferry lines: dotted over the water, never through a name. */
export function ferries(land: Land, room: Room): WallRoad[] {
  if (!['harbour', 'islands', 'lakes', 'river', 'mountain'].includes(land.kind) || !land.docks.length) return [];
  const step = 20, grid = new Grid(WALL_W / step + 1, WALL_H / step + 1, step).fill((x, y) => { const g = land.ground.at(x, y); return g > -26 || room.at(Math.min(x, WALL_W - 5), Math.min(y, WALL_H - 5)) & (NAME | TITLE | ROAD) ? Infinity : 1 + Math.max(0, 1 + g / 90) * 2; });
  const wet = (near: Pt): Pt | null => { let best: Pt | null = null, least = 340; for (let i = 0; i < grid.data.length; i++) if (grid.data[i] !== Infinity) { const p = grid.point(i), d = dist(p, near); if (d < least) { least = d; best = p; } } return best; };
  const from = wet(land.docks[0]);
  if (!from) return [];
  const ends: Pt[] = []; for (let i = 0; i < grid.data.length; i += 7) { const p = grid.point(i); if (grid.data[i] !== Infinity && (land.kind === 'lakes' || land.kind === 'mountain' ? land.ground.at(p.x, p.y) > -60 : p.x < 30 || p.x > WALL_W - 30 || p.y < 30 || p.y > WALL_H - 30)) ends.push(p); }
  const goal = ends.map((p) => ({ p, d: Math.abs(dist(p, from) - 1000) })).sort((a, b) => a.d - b.d || a.p.x - b.p.x || a.p.y - b.p.y).slice(0, 6);
  for (const { p } of goal) { const line = grid.way(from, p, (i) => grid.data[i]); if (line && lengthOf(line) > 420) return [{ line: smooth(line).map(round), wide: 1.8, look: 'ferry' }]; }
  return [];
}
const smooth = (line: readonly Pt[]): Pt[] => bow(line.filter((_, i) => i % 6 === 0 || i === line.length - 1), 5);

/** Single houses and trees in the gaps that the blocks left. */
export function infill(site: Site, ring: readonly Pt[], box: Box, grain: Grain, angle: number): void {
  const style = ({ old: [27, 40, 24, 21], dense: [29, 42, 26, 22], rows: [38, 46, 25, 17], villa: [56, 58, 30, 21], ware: [62, 60, 48, 30], works: [70, 66, 54, 34], fisher: [30, 38, 19, 18], chalet: [54, 54, 28, 20], miner: [30, 44, 26, 17] } as Partial<Record<Grain, readonly [number, number, number, number]>>)[grain], { rng } = site;
  if (!style) return;
  const [du, dv, wide, deep] = style, cos = exact.cos(angle), sin = exact.sin(angle), o = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 }, far = dist({ x: box[0], y: box[1] }, o) + 40, tall = grain === 'old' || grain === 'dense';
  for (let v = -far; v < far; v += dv) for (let u = -far; u < far; u += du) {
    const at = (a: number, b: number): Pt => ({ x: o.x + a * cos - b * sin, y: o.y + a * sin + b * cos }), w = wide * rng.float(0.85, 1.05), c = at(u, v), a = at(u + w / 2, v + deep / 2), b = at(u - w / 2, v + deep / 2), e = at(u + w / 2, v - deep / 2), f = at(u - w / 2, v - deep / 2);
    if (![a, b, c, e, f].every((p) => inside(ring, p.x, p.y) && site.clear(p, 9))) continue;
    if (rng.bool(0.86)) house(site, a, b, deep, { high: tall ? rng.float(17, 29) : grain === 'ware' || grain === 'works' ? rng.float(15, 24) : rng.float(12, 18), rise: rng.float(9, 14), gable: rng.bool(0.5), step: grain === 'old' && rng.bool(0.4), wall: rng.pick(grain === 'works' || grain === 'miner' ? ['brick', 'stone'] : ['cream', 'stone', 'ochre', 'rose', 'white']), roof: rng.pick(grain === 'works' || grain === 'ware' ? ['slate', 'red'] : ['red', 'red', 'brick', 'slate']) });
    const t = at(u + du / 2, v + rng.float(-6, 12)); if (rng.bool(tall ? 0.16 : 0.5) && inside(ring, t.x, t.y) && site.clear(t, 9)) site.sign(grain === 'chalet' ? 'fir' : 'tree', t.x, t.y, grain === 'chalet' ? rng.float(18, 26) : rng.float(5.5, 8.5));
  }
}

/** Where a quarter has ground left over somebody has built a row of houses, planted an orchard or fenced in a few gardens. */
export function leftovers(site: Site, room: Room, green: (x: number, y: number) => number, grown: (x: number, y: number) => boolean): void {
  const { rng } = site, ring: Pt[] = [{ x: 80, y: 130 }, { x: WALL_W - 80, y: 130 }, { x: WALL_W - 80, y: WALL_H - 90 }, { x: 80, y: WALL_H - 90 }], taken: Box[] = [];
  scatter(site, ring, 150, (p) => {
    if ([-46, 0, 46].some((d) => grown(p.x + d, p.y) || grown(p.x, p.y + d))) return;
    const turn = rng.float(-0.3, 0.3), cos = exact.cos(turn), sin = exact.sin(turn), at = (a: number, b: number): Pt => ({ x: p.x + a * cos - b * sin, y: p.y + a * sin + b * cos }), open = green(p.x / 300, p.y / 300) > 0, kind = rng.float(0, 1), box = (w: number, h: number): Box => [p.x - w, p.y - h, p.x + w, p.y + h * 0.7];
    if (kind < (open ? 0.34 : 0.72)) {
      const n = rng.int(2, 4), walls = rng.pick([['cream', 'white', 'rose'], ['brick', 'stone', 'cream'], ['ochre', 'cream', 'white']] as const), two = rng.bool(0.5);
      for (const row of two ? [-15, 17] : [0]) for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * 26; if (rng.bool(0.1)) continue; house(site, at(u + 11.5, row + 8), at(u - 11.5, row + 8), 17, { high: rng.float(12, 19), rise: rng.float(9, 13), gable: rng.bool(0.5), wall: rng.pick(walls), roof: rng.pick(['red', 'red', 'brick', 'slate']) }); }
      site.sign('tree', at(n * 13 + 10, 6).x, at(n * 13 + 10, 6).y, rng.float(6, 9)); taken.push(box(62, 38));
    } else if (kind < 0.84) {
      const rows = rng.int(2, 3); for (let v = 0; v < rows; v++) for (let u = 0; u < 4; u++) { const q = at((u - 1.5) * 21, (v - 1) * 20); site.sign('tree', q.x, q.y, 6.6); } taken.push(box(50, 36));
    } else { for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) { const q = at((u - 0.5) * 46, (v - 0.5) * 31 + 8); site.sign('allotment', q.x, q.y, 1); } taken.push(box(54, 40)); }
  }, 56, 128);
  for (const b of taken) room.box(HOUSE, b);
}
