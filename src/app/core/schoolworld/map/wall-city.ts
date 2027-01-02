import type { Pair } from '../../../data/story-mode/school-words';
import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import type { SchoolWorld } from '../world';
import { Grid, rough } from './field';
import { HOUSE, KEEP, NAME, PLACE, ROAD, Room, SHADE } from './room';
import { Box, Pt, area, boxOf, boxesMeet, dist, mix } from './shapes';
import type { BothWords } from './sheet';
import { Site, fill, house, r2, round, scatter } from './town';
import { WALL_H, WALL_W, WallRoad } from './wall';
import { SALT, Wide } from './wall-lie';
import { Lettering, TAKEN, best } from './wall-names';
import type { Grain } from './wall-words';
import { bow } from './waters';

/**
 * What makes one city look unlike the next from the other end of the room: an old town inside a ring, three or four large shapes,
 * and districts with borders of their own.
 */
type Ring = 'wall' | 'star' | 'avenue' | 'square';
type Shape = 'docks' | 'park' | 'works' | 'yard' | 'track' | 'airfield' | 'gardens' | 'wood' | 'towers';
export interface CityPlan { core: { c: Pt; r: number; ring: Ring; road: Pt[] }; shapes: { kind: Shape; box: Box; ring: Pt[] }[] }

const TAU = Math.PI * 2, both = ([de, en]: Pair): BothWords => ({ de, en });
const RINGS: readonly Ring[] = ['wall', 'star', 'avenue', 'square'];
const CORE_NAMES: Record<Ring, readonly Pair[]> = { wall: [['Altstadt', 'Old Town'], ['Mauerviertel', 'Wall Quarter']], star: [['Zitadelle', 'Citadel'], ['Zackenburg', 'Zigzag Fort']], avenue: [['Innenring', 'Inner Ring'], ['Ringstadt', 'Ring Town']], square: [['Planquadrat', 'Grid Square'], ['Karree', 'The Square']] };
const SHAPES: readonly { kind: Shape; wide: number; high: number; fits?: (land: Wide) => boolean; names: readonly Pair[] }[] = [
  { kind: 'docks', wide: 330, high: 170, fits: (l) => l.sea || l.kind === 'river' || l.kind === 'mine', names: [['Freihafen', 'Free Port'], ['Kistenkai', 'Crate Quay']] },
  { kind: 'park', wide: 360, high: 260, names: [['Stadtpark', 'City Park'], ['Entenwiese', 'Duck Meadow']] },
  { kind: 'works', wide: 340, high: 210, names: [['Nagelwerke', 'Nail Works'], ['Kesselwerk', 'Boiler Works']] },
  { kind: 'yard', wide: 400, high: 150, names: [['Güterbahnhof', 'Goods Yard'], ['Abstellgleise', 'Sidings']] },
  { kind: 'track', wide: 360, high: 220, names: [['Rennbahn', 'Race Track'], ['Trabrennbahn', 'Trotting Track']] },
  { kind: 'airfield', wide: 420, high: 210, names: [['Flugplatz', 'Airfield'], ['Landebahn, kurz', 'Runway, Short']] },
  { kind: 'gardens', wide: 330, high: 220, names: [['Laubenstadt', 'Shed City'], ['Kohlkolonie', 'Cabbage Colony']] },
  { kind: 'wood', wide: 380, high: 280, names: [['Stadtwald', 'City Wood'], ['Hundewald', 'Dog Wood']] },
  { kind: 'towers', wide: 320, high: 230, names: [['Hochstadt', 'High Town'], ['Aufzugviertel', 'Lift Quarter']] },
];
const circle = (c: Pt, r: number, n: number): Pt[] => Array.from({ length: n }, (_, i) => ({ x: c.x + exact.cos((i / n) * TAU) * r, y: c.y + exact.sin((i / n) * TAU) * r }));
/** A rectangle with soft corners that was never measured exactly. */
const blob = ([x0, y0, x1, y1]: Box, seed: number): Pt[] => { const wave = rough(seed, 2), c = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, n = 40; return Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, u = exact.cos(a), v = exact.sin(a), k = 1 / Math.sqrt(Math.sqrt(u * u * u * u + v * v * v * v)), f = 0.94 + wave(u * 1.4 + 3, v * 1.4) * 0.09; return { x: c.x + u * k * f * (x1 - x0) * 0.5, y: c.y + v * k * f * (y1 - y0) * 0.5 }; }); };

/** Finds ground for the old town and the large shapes. They come right after the own school: everything else lies around them. */
export function planCity(world: SchoolWorld, land: Wide, room: Room, home: Box, rng: Rng, free: (box: Box) => boolean, most: number, r = 186): CityPlan | null {
  const { ground, streams } = land, at = { x: (home[0] + home[2]) / 2, y: (home[1] + home[3]) / 2 }, spots: Pt[] = [], ring = RINGS[hash32(`${world.seed}|ring`) % 4], noise = rough(hash32(`${world.seed}|core`), 2), line = streams[0]?.line ?? [];
  for (let y = 430; y < WALL_H - 380; y += 30) for (let x = 380; x < WALL_W - 380; x += 30) spots.push({ x, y });
  const bank = (p: Pt): number => { let left = 0; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if ((a.y > p.y) !== (b.y > p.y) && a.x + ((p.y - a.y) * (b.x - a.x)) / (b.y - a.y || 1) > p.x) left++; } return left % 2; }, own = bank(at);
  const c = best(spots, (p) => { const d = dist(p, at); if (d < r + 250 || d > 900 || !circle(p, r + 54, 16).every((q) => ground.at(q.x, q.y) > 34) || !free([p.x - r - 46, p.y - r - 46, p.x + r + 46, p.y + r + 46])) return null; return -Math.abs(d - 560) / 300 - Math.max(0, ground.at(p.x, p.y) - r - 90) / 160 + (bank(p) !== own ? 0.7 : 0) + noise(p.x / 300, p.y / 300) * 0.6 - Math.abs(p.y - WALL_H / 2) / 1400; });
  if (!c) return null;
  const road = circle(c, r + 44, 48); room.ring(PLACE, circle(c, r + 2, 48)); room.ring(KEEP, circle(c, r + 66, 48));
  const shapes: CityPlan['shapes'] = [], order = [...SHAPES].map((s) => ({ s, k: hash32(`${world.seed}|shape|${s.kind}`) })).sort((a, b) => a.k - b.k).map(({ s }) => s).filter((s) => !s.fits || s.fits(land)), must = SALT.includes(land.kind) ? order.filter((s) => s.kind === 'docks') : [];
  for (const s of [...must, ...order.filter((o) => !must.includes(o))]) {
    if (shapes.length >= most) break;
    const turn = s.kind === 'docks' && rng.bool(0.5), w = turn ? s.high : s.wide, h = turn ? s.wide : s.high;
    const spot = best(Array.from({ length: 130 }, () => ({ x: Math.round(rng.float(130 + w / 2, WALL_W - 130 - w / 2)), y: Math.round(rng.float(210 + h / 2, WALL_H - 160 - h / 2)) })).filter((p) => free([p.x - w / 2 - 20, p.y - h / 2 - 20, p.x + w / 2 + 20, p.y + h / 2 + 20]) && shapes.every((o) => dist(mid(o.box), p) > 560)), (p) => { const g = ground.at(p.x, p.y), far = dist(p, c); return -Math.abs(far - (s.kind === 'airfield' || s.kind === 'wood' ? 1100 : 680)) / 500 - (s.kind === 'docks' ? Math.max(0, g - Math.min(w, h) / 2 - 24) / 50 : 0) - Math.max(0, 1 - dist(p, at) / 560) * 2; });
    if (!spot) continue;
    const box: Box = [spot.x - w / 2, spot.y - h / 2, spot.x + w / 2, spot.y + h / 2], edge = blob(box, hash32(`${world.seed}|${s.kind}|edge`)); room.ring(PLACE, edge); shapes.push({ kind: s.kind, box, ring: edge });
  }
  return { core: { c, r, ring, road }, shapes };
}
const mid = (b: Box): Pt => ({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 });

/** Names stand on the shapes themselves, as on every city map. */
export function nameCity(world: SchoolWorld, plan: CityPlan, letters: Lettering, schools: readonly Box[]): void {
  const say = (list: readonly Pair[], key: string): BothWords => both(list[hash32(`${world.seed}|${key}`) % list.length]), { core } = plan;
  letters.label(say(CORE_NAMES[core.ring], 'core'), 'quarter', [36, 30], { x: core.c.x, y: core.c.y - core.r - 84 }, 130, 'land', { step: 10 });
  for (const s of plan.shapes) { const c = mid(s.box), low = s.kind === 'yard' || s.kind === 'works' || s.kind === 'docks' || s.kind === 'towers' ? s.box[3] - 30 : c.y; letters.label(say(SHAPES.find((o) => o.kind === s.kind)!.names, s.kind), 'mark', [32, 28, 24], { x: c.x, y: low }, 60, 'land', { step: 10, mask: TAKEN & ~PLACE, value: (_x, _y, b) => (schools.some((o) => boxesMeet(b, [o[0] - 12, o[1] - 14, o[2] + 12, o[3] + 12])) ? null : 0) }); }
}

const DISTRICTS = ['#ead09a', '#cfd798', '#e7c69f', '#d9d2ae', '#c6d3a2', '#ecd9a0', '#dcc7a6', '#d6dca6'], OWN = '#efb9a2';
export interface Quarter { c: Pt; own: boolean }
/** Districts with a dashed border each. The own one stands out: another colour and a broad red line around it. */
export function borders(site: Site, land: Wide, world: SchoolWorld, seats: readonly Quarter[], plan: CityPlan, attempt: number): WallRoad[] {
  const { ground } = land, main = land.streams[0]?.line.filter((_, i, l) => i % 5 === 0 || i === l.length - 1) ?? [], over = (p: Pt, q: Pt): boolean => { let odd = false; for (let i = 1; i < main.length; i++) { const a = main[i - 1], b = main[i], s = (c: Pt): boolean => (q.x - p.x) * (c.y - p.y) - (q.y - p.y) * (c.x - p.x) > 0, t = (c: Pt): boolean => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0; if (s(a) !== s(b) && t(p) !== t(q)) odd = !odd; } return odd; },
    // A park or an old town belongs to one district as a whole.
    solid: Box[] = [[plan.core.c.x - plan.core.r, plan.core.c.y - plan.core.r, plan.core.c.x + plan.core.r, plan.core.c.y + plan.core.r], ...plan.shapes.map((s) => s.box)], whole = (x: number, y: number): Pt | null => { const b = solid.find((o) => x > o[0] - 6 && x < o[2] + 6 && y > o[1] - 6 && y < o[3] + 6); return b ? mid(b) : null; }, cell = 20, wave = rough(hash32(`${world.seed}|districts|${attempt}`), 2), out: WallRoad[] = [], cols = WALL_W / cell + 1, rows = WALL_H / cell + 1, near = new Float32Array(cols * rows), who = new Int16Array(cols * rows), second = new Float32Array(cols * rows);
  for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) { const x = c * cell, y = r * cell, at = { x, y }, p = whole(x, y) ?? { x: x + wave(x / 260, y / 260) * 90, y: y + wave(x / 260 + 40, y / 260) * 90 }; let a = Infinity, b = Infinity, w = 0; seats.forEach((s, k) => { const near = dist(s.c, p) - (s.own ? 50 : 0), d = near < b ? near + (over(s.c, at) ? 420 : 0) : near; if (d < a) { b = a; a = d; w = k; } else if (d < b) b = d; }); near[i] = a; second[i] = b; who[i] = w; }
  seats.forEach((s, k) => {
    const rings = new Grid(cols, rows, cell).fill((x, y) => { const i = Math.round(y / cell) * cols + Math.round(x / cell), g = ground.at(x, y), d = dist(s.c, { x, y }); if (d > 760) return -100; const v = who[i] === k ? (second[i] - near[i]) / 2 : (near[i] - second[i]) / 2 - (dist(s.c, { x, y }) > 900 ? 400 : 0); return Math.min(who[i] === k ? v : Math.min(v, -0.5), 410 + wave(x / 170 + 9, y / 170) * 120 - near[i], g + 30); }).rings(0).filter((r) => Math.abs(area(r)) > 9000).map((r) => bow(r.filter((_, i) => i % 2 === 0), 2).map(round));
    for (const ring of rings) { site.patch('state', ring, s.own ? OWN : DISTRICTS[(hash32(`${world.seed}|tint`) + k * 3) % DISTRICTS.length], { edge: s.own ? 0 : 1.8 }); if (s.own) out.push({ line: [...ring, ring[0]], wide: 4, look: 'limit' }); }
  });
  return out;
}

/** Builds the old town and everything on the large shapes. */
export function build(site: Site, room: Room, plan: CityPlan, fir: number): WallRoad[] {
  const { rng } = site, { c, r, ring } = plan.core, out: WallRoad[] = [], clear = (): void => { site.gap = room.gap((TAKEN & ~PLACE & ~KEEP) | HOUSE | SHADE); }, turned = rng.float(-0.3, 0.3);
  const on = (a: number, d: number): Pt => ({ x: c.x + exact.cos(a) * d, y: c.y + exact.sin(a) * d });
  if (ring === 'star') {
    const star = (k: number): Pt[] => Array.from({ length: 16 }, (_, i) => on((i / 16) * TAU + turned, (i % 2 ? r * 0.8 : r * 1.0) * k));
    site.patch('pond', star(1), '#9cc3bd', { edge: 1.6 }); site.patch('block', star(0.88), '#cdd596', { edge: 1.6 }); site.patch('block', circle(c, r * 0.66, 24), '#ecd3a4', { edge: 1 });
  } else site.patch('block', circle(c, r - 2, 40), ring === 'avenue' ? '#cdd596' : '#ecd3a4', { edge: 1.4 });
  const size = ring === 'star' ? r * 0.64 : ring === 'avenue' ? r - 34 : r - 20, town: Pt[] = ring === 'square' ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: c.x + x * size * 0.74, y: c.y + y * size * 0.74 })) : circle(c, size, 32);
  if (ring === 'avenue' || ring === 'square') site.patch('block', town, '#ecd3a4', { edge: 1 });
  // A cathedral, a square before it, and four streets to the gates.
  const inner = [0, 1, 2, 3].map((i) => (i / 4) * TAU + (ring === 'square' ? 0 : turned)); for (const a of inner) { const line = [on(a, 44), on(a, r + 42)].map(round); out.push({ line, wide: 7, look: 'road' }); room.line(ROAD, line, 9); }
  const high = { x: c.x, y: c.y + 34 }; room.box(HOUSE, [c.x - 58, c.y - 88, c.x + 58, c.y + 46]); site.sign(ring === 'star' ? 'castle' : ring === 'square' ? 'palace' : 'cathedral', high.x, high.y, ring === 'star' ? 0.5 : ring === 'square' ? 0.5 : 0.62);
  // Rows of old houses one inside the other, all with their backs to the middle.
  for (let k = size - (ring === 'square' ? 8 : 2); k > 66; k -= 46) {
    const row = town.map((p) => mix(c, p, k / size)), set: Box[] = [];
    row.forEach((a, i) => { const b = row[(i + 1) % row.length], n = Math.max(1, Math.round(dist(a, b) / rng.float(23, 29))); for (let t = 0; t < n; t++) { const p = mix(a, b, (t + 0.03) / n), q = mix(a, b, (t + 0.97) / n), m = mix(mix(p, q, 0.5), c, 13 / k), box: Box = [m.x - 13, m.y - 16, m.x + 13, m.y + 12]; if (!room.free(box, ROAD | NAME | HOUSE) || rng.bool(0.04)) continue; house(site, p, q, 23, { high: rng.float(18, 32), rise: rng.float(9, 16), gable: rng.bool(0.5), wall: rng.pick(['cream', 'ochre', 'rose', 'white']), roof: rng.pick(['red', 'red', 'brick', 'slate']) }); set.push(box); } });
    for (const b of set) room.box(HOUSE, b);
  }
  if (ring === 'wall') for (let i = 0; i < 52; i++) { const a = ((i + 0.5) / 52) * TAU, p = on(a, r - 8); if (inner.some((t) => Math.abs(exact.sin((a - t) / 2)) < 0.07)) continue; site.sign(i % 6 === 0 ? 'turret' : 'rampart', p.x, p.y, 0.9, { turn: r2(a + Math.PI / 2) }); }
  if (ring === 'avenue') for (let i = 0; i < 44; i++) { const p = on(((i + 0.5) / 44) * TAU, r - 16); if (room.free([p.x - 8, p.y - 8, p.x + 8, p.y + 8], ROAD | NAME)) site.sign('tree', p.x, p.y, 8); }
  if (ring === 'square') scatter(site, circle(c, r - 14, 32), 46, (p) => site.sign('tree', p.x, p.y, rng.float(6, 8)), 12, 22);

  const grains: Partial<Record<Shape, Grain>> = { works: 'works', docks: 'ware', gardens: 'garden', wood: 'wood', towers: 'tower' };
  for (const s of plan.shapes) {
    const [x0, y0, x1, y1] = s.box, m = mid(s.box), w = x1 - x0, h = y1 - y0, oval = (k: number): Pt[] => Array.from({ length: 48 }, (_, i) => { const a = (i / 48) * TAU, u = exact.cos(a), v = exact.sin(a), e = (w - h) / 2; return { x: m.x + Math.max(-1, Math.min(1, u * 1.6)) * e * 0.8 + u * (h / 2) * k, y: m.y + v * (h / 2) * k }; });
    const put = (sign: string, x: number, y: number, size: number, hw: number, hh: number, more: Parameters<Site['sign']>[4] = {}): void => { const b: Box = [x - hw, y - hh, x + hw, y + 6]; if (!room.free(b, NAME | HOUSE | ROAD)) return; site.sign(sign, x, y, size, more); room.box(HOUSE, b); };
    const ground = ({ docks: '#dfc59a', works: '#d9c39c', yard: '#d8c8a4', park: '#a9c479', wood: '#a8bd74', track: '#bcd07f', airfield: '#c8d58c', gardens: '#c9d489', towers: '#dadba6' } as const)[s.kind];
    site.patch(s.kind === 'wood' ? 'wood' : s.kind === 'park' ? 'park' : 'block', s.ring, ground, { edge: 1.8, tufts: s.kind === 'park' || s.kind === 'track' || s.kind === 'airfield' ? 60 : 0 }); clear();
    if (s.kind === 'track') { site.patch('gravel', oval(0.86), '#dcae7c', { edge: 1.6 }); site.patch('park', oval(0.56), '#a9c479', { edge: 1.4, tufts: 40 }); put('hall', m.x, y0 + 30, 0.8, 50, 40); for (let i = 0; i < 30; i++) { const p = oval(1.02)[Math.floor((i / 30) * 48)]; if (room.free([p.x - 7, p.y - 7, p.x + 7, p.y + 7], NAME)) site.sign('tree', p.x, p.y, 6.5); } }
    else if (s.kind === 'airfield') { const a = 0.22, bar = (u: number, v: number, l: number, t: number, q: number): Pt[] => { const cos = exact.cos(q), sin = exact.sin(q); return [[-l, -t], [l, -t], [l, t], [-l, t]].map(([x, y]) => ({ x: m.x + u + x * cos - y * sin, y: m.y + v + x * sin + y * cos })); }; for (const [v, q] of [[-34, a], [30, -a * 0.8]] as const) { site.patch('gravel', bar(0, v, w * 0.42, 13, q), '#d9d2bf', { edge: 1.4 }); const cos = exact.cos(q), sin = exact.sin(q); out.push({ line: [{ x: m.x - w * 0.36 * cos, y: m.y + v - w * 0.36 * sin }, { x: m.x + w * 0.36 * cos, y: m.y + v + w * 0.36 * sin }].map(round), wide: 1.6, look: 'path' }); } for (const x of [x0 + 74, x0 + 124]) put('store', x, y1 - 22, 0.7, 22, 34); put('radio', x1 - 54, y1 - 24, 0.34, 16, 80); }
    else if (s.kind === 'yard') { for (let i = 0; i < 6; i++) { const y = y0 + 34 + i * ((h - 78) / 5), inset = 26 + Math.abs(i - 2.5) * 12, line = [{ x: x0 + inset, y }, { x: x1 - inset, y }]; if (room.free([x0 + inset, y - 4, x1 - inset, y + 4], NAME)) { out.push({ line, wide: 9, look: 'rail' }); const at = rng.float(0.15, 0.5); for (let k = 0; k < 3 + (i % 3); k++) site.sign('wagon', r2(x0 + w * at + k * 41 * 0.8), y + 4, 0.8, { turn: 0, more: 10, paint: rng.pick(['red', 'ochre', 'slate', 'cream']) }); } } }
    else if (s.kind === 'park') { const pond = Array.from({ length: 22 }, (_, i) => { const a = (i / 22) * TAU; return { x: m.x - w * 0.2 + exact.cos(a) * w * 0.15, y: m.y + h * 0.2 + exact.sin(a) * h * 0.12 }; }); site.patch('pond', pond, '#9cc3bd', { edge: 1.4 }); room.ring(HOUSE, pond); const walk = bow([{ x: x0 + 24, y: m.y - 30 }, { x: m.x - 40, y: m.y - h * 0.24 }, { x: m.x + 50, y: m.y + h * 0.14 }, { x: x1 - 26, y: m.y + 26 }], 8).map(round); out.push({ line: walk, wide: 1.6, look: 'path' }); room.line(HOUSE, walk, 10); put('bigball', x1 - 74, y0 + 96, 0.34, 26, 60); clear(); scatter(site, s.ring, 130, (p) => site.sign('tree', p.x, p.y, rng.float(6.5, 9.5)), 9, 17); }
    else { const g = grains[s.kind]!; if (s.kind === 'docks') for (let i = 0; i < 4; i++) { const p = mix({ x: x0 + 46, y: y0 + 66 }, { x: x1 - 46, y: y0 + 66 }, i / 3); put('crane', p.x, p.y, 0.72, 30, 60, { flip: i % 2 === 0, paint: rng.pick(['slate', 'ochre', 'red']) }); } if (s.kind === 'works') { put('gasometer', x0 + 62, y1 - 60, 0.5, 34, 70); put('chimney', x1 - 54, y0 + 84, 0.9, 12, 60, { more: 1 }); } clear(); fill(site, s.ring, g, g === 'garden' ? 0.12 : rng.float(-0.2, 0.2), { fir }); }
    for (const q of [boxOf(s.ring)]) room.box(HOUSE, q);
  }
  return out;
}
