import { NOTES } from '../../../data/story-mode/atlas-words';
import { Lay, Pair, TOWN_BACK, TOWN_FRONT, TOWN_NEVER } from '../../../data/story-mode/school-words';
import { HOME_SCHOOL } from '../../../data/story-mode/written-schools';
import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import type { School, SchoolWorld } from '../world';
import { Grid, rough } from './field';
import { Side, Stream, blobAt, bow, landOf, sideOf, smoothstep, stream, streamAt } from './lands';
import { HOUSE, NAME, PENNANT, PLACE, RAIL, ROAD, Room, SHADE, STEEP, TITLE, WATER } from './room';
import { Box, Pt, along, area, boxOf, boxesMeet, dist, distToLine, lengthOf, mix } from './shapes';
import type { BothWords, SheetScale } from './sheet';
import { Site, house, r1, r2, round, scatter } from './town';
import { LandKind, Paint, RemarkTag, ShoreLook, WALL_H, WALL_W, WallBridge, WallMap, WallNet, WallPlace, WallRoad, WallShore } from './wall';
import { railBridges, schoolHouse } from './wall-district';
import { hold } from './wall-life';
import { phoneView, Lettering, ROSE, TAKEN, best, nameWidth, roseSpot, titleSpot } from './wall-names';
import { DRY_LINES, HOME_REASON, LAKE_STOCK, LANDMARKS, RANGE_STOCK, REASONS, SEA_STOCK, STREAM_STOCK, WIDE_LINES } from './wall-words';

export type WideSheet = Exclude<SheetScale, 'district'>;
interface Plan {
  tier: number;
  /** Sheet units for a kilometre; what the ruler says and how long it is. */
  unit: number; ruler: number; km: number;
  /** Size of the school buildings, of houses, trees and landmarks. */
  school: number; house: number; tree: number; mark: number;
  /** Places without a team, and how near two places may come. */
  others: number; apart: number;
  marks: number;
}
const PLAN: Record<WideSheet, Plan> = {
  city: { tier: 2, unit: 108, ruler: 216, km: 2, school: 0.8, house: 1, tree: 0.82, mark: 0.86, others: 20, apart: 330, marks: 6 },
  region: { tier: 3, unit: 16.2, ruler: 243, km: 15, school: 0.64, house: 0.86, tree: 0.72, mark: 0.66, others: 15, apart: 300, marks: 5 },
  country: { tier: 4, unit: 2.85, ruler: 285, km: 100, school: 0.56, house: 0.78, tree: 0.62, mark: 0.56, others: 9, apart: 300, marks: 9 },
};
const both = ([de, en]: Pair): BothWords => ({ de, en }), STEP = 20, TAU = Math.PI * 2;
const SALT: readonly LandKind[] = ['harbour', 'islands', 'mills'];

interface Wide { kind: LandKind; side: Side; ground: Grid; steep: (x: number, y: number) => number; streams: Stream[]; /** Runs from deep inland (0) to the far side by the sea (1). */ inland: (p: Pt) => number }

/** City, region or country of a world, as the same kind of wall map as the district. */
export function wallWide(world: SchoolWorld, scale: WideSheet): WallMap {
  for (let attempt = 0; attempt < 80; attempt++) { const map = draw(world, scale, attempt); if (map) return map; }
  throw new Error(`no ${scale} map for ${world.word}`);
}

function lie(seed: number, scale: WideSheet, attempt: number): Wide {
  const kind = landOf(seed), side = sideOf(seed, kind), W = WALL_W, H = WALL_H, rng = new Rng(hash32(`${seed}|${scale}-land-v3|${attempt}`)), upright = side === 'n' || side === 's', L = upright ? H : W, salt = SALT.includes(kind);
  const at = (u: number, v: number): Pt => (side === 'e' ? { x: u * W, y: v * H } : side === 'w' ? { x: (1 - u) * W, y: v * H } : side === 's' ? { x: v * W, y: u * H } : { x: v * W, y: (1 - u) * H }), outward = (x: number, y: number): number => (side === 'e' ? x : side === 'w' ? W - x : side === 's' ? y : H - y);
  const big = rough(hash32(`${seed}|${scale}|big|${attempt}`), 4), small = rough(hash32(`${seed}|${scale}|small|${attempt}`), 3), waters: { shape: (x: number, y: number) => number; sway: number; own?: boolean }[] = [], isles: typeof waters = [], streams: Stream[] = [];
  const flow = (points: Pt[], wide: number[], sway: number): void => { const s = stream(points, wide); streams.push(s); waters.push({ shape: streamAt(s), sway }); }, lake = (c: Pt, rx: number, ry: number, sway: number): void => { waters.push({ shape: blobAt(c, rx, ry, rng.float(-0.5, 0.5)), sway: Math.max(sway, ry * 0.42), own: true }); }, isle = (c: Pt, r: number): void => { isles.push({ shape: blobAt(c, r, r * rng.float(0.45, 0.8), rng.float(-0.9, 0.9)), sway: r * 0.46, own: true }); };
  const ragged = rough(hash32(`${seed}|${scale}|ragged|${attempt}`), 2);
  const ridge = rough(hash32(`${seed}|${scale}|ridge|${attempt}`), 3);
  let steep = (_x: number, _y: number): number => 0;
  const range = (a: Pt, b: Pt, wide: number): void => { const shape = streamAt(stream([a, mix(a, b, 0.5), b], [wide, wide * 1.25, wide])), before = steep; steep = (x, y) => Math.max(before(x, y), smoothstep((-shape(x, y) + ridge(x / 420, y / 420) * 130) / 90 + 0.35)); };
  const across = (v0: number, v1: number, wide: readonly number[], sway: number): void => flow([at(1.06, v0), at(0.8, v0 + rng.float(-0.05, 0.05)), at(0.55, (v0 + v1) / 2 + rng.float(-0.12, 0.12)), at(0.28, v1 + rng.float(-0.08, 0.08)), at(-0.08, v1)], [...wide], sway);
  if (scale === 'country') {
    // A land mass with the sea on one side and bites out of two others. Behind the back of it somebody else lives.
    const edge = 0.83 * L;
    waters.push({ shape: (x, y) => edge - outward(x, y), sway: 210 });
    for (const v of [0, 1]) { const c = at(rng.float(0.5, 0.86), v === 0 ? -0.06 : 1.06), r = rng.float(300, 560); waters.push({ shape: blobAt(c, upright ? r * 0.8 : r * 1.5, upright ? r * 1.5 : r * 0.72), sway: 130 }); }
    for (let i = 0; i < (kind === 'islands' ? 8 : 4); i++) isle(at(rng.float(0.86, 0.97), rng.float(0.1, 0.9)), rng.float(46, kind === 'islands' ? 150 : 90));
    const peak = at(rng.float(0.2, 0.34), rng.float(0.2, 0.4)), other = at(rng.float(0.16, 0.34), rng.float(0.62, 0.84)); range(peak, mix(peak, other, rng.float(0.5, 0.8)), kind === 'mountain' ? 300 : 210);
    for (const v of [0.24, 0.5, 0.78]) { const from = at(rng.float(0.3, 0.4), v + rng.float(-0.06, 0.06)); flow([from, at(0.55, v + rng.float(-0.1, 0.1)), at(0.74, v + rng.float(-0.08, 0.08)), at(0.98, v + rng.float(-0.05, 0.05))], [20, 22, 26, 34], 1.5); }
    for (let i = 0; i < (kind === 'lakes' ? 7 : 2); i++) lake(at(rng.float(0.35, 0.7), rng.float(0.14, 0.86)), rng.float(70, 130), rng.float(45, 80), 34);
  } else {
    const city = scale === 'city';
    if (kind === 'islands') { if (city) { waters.push({ shape: () => -4000, sway: 0 }); for (const [x, y, rx, ry] of rng.pick([[[0.31, 0.44, 900, 760], [0.8, 0.28, 560, 400], [0.79, 0.77, 590, 390]], [[0.66, 0.5, 960, 760], [0.17, 0.3, 480, 420], [0.18, 0.78, 500, 360]]])) isles.push({ shape: blobAt({ x: x * W, y: y * H }, rx, ry), sway: 110 }); } else { const e = 0.62 * L; waters.push({ shape: (x, y) => e - outward(x, y), sway: 190 }); for (let i = 0; i < 9; i++) isle(at(rng.float(0.74, 0.96), 0.06 + i * 0.11), rng.float(120, 260)); } }
    else if (salt) { const e = (city ? 0.8 : 0.77) * L; waters.push({ shape: (x, y) => e - outward(x, y), sway: city ? 110 : 190 }); if (!city) for (let i = 0; i < 4; i++) isle(at(rng.float(0.86, 0.96), rng.float(0.1, 0.9)), rng.float(50, 130)); }
    else if (kind === 'mountain') lake(at(1.0, rng.float(0.4, 0.6)), upright ? 900 : 640, upright ? 480 : 620, 90);
    const v = rng.float(0.36, 0.62), w = city ? [150, 112, 92, 78, 64] : [52, 40, 32, 24, 18];
    if (kind !== 'islands') across(v, rng.float(0.3, 0.7), kind === 'mills' || kind === 'mine' ? w.map((x) => x * 0.8) : w, kind === 'mills' || kind === 'mine' ? 2 : city ? 20 : 4);
    if (!city || kind === 'mills') { const k = rng.float(0.2, 0.8), from = at(rng.float(0.1, 0.3), k < 0.5 ? -0.05 : 1.05), to = streams[0]?.line[18] ?? at(0.6, 0.5); flow([from, mix(from, to, 0.5), to], city ? [34, 40, 46] : [21, 24, 28], city ? 8 : 2); }
    if (kind === 'lakes') for (const [u, q] of [[0.78, 0.2], [0.24, 0.24], [0.3, 0.84], [0.82, 0.8]].slice(0, city ? 3 : 4)) lake(at(u + rng.float(-0.05, 0.05), q + rng.float(-0.05, 0.05)), city ? rng.float(250, 360) : rng.float(160, 290), city ? rng.float(150, 220) : rng.float(100, 170), 60);
    else if (kind === 'mine' || (!city && !salt)) lake(at(rng.float(0.16, 0.84), rng.pick([0.16, 0.84])), city ? 300 : 170, city ? 190 : 110, 40);
    if (kind === 'mountain') range({ x: -60, y: 150 }, { x: W + 60, y: 190 }, city ? 380 : 560); else if (!city && (kind === 'hilltown' || kind === 'border' || kind === 'lakes')) range(at(0.02, 0.1), at(rng.float(0.1, 0.3), 0.95), 190);
  }
  const ground = new Grid(Math.round(W / 10) + 1, Math.round(H / 10) + 1, 10).fill((x, y) => {
    const wave = big(x / 420, y / 420) + small(x / 90, y / 90) * 0.24;
    const own = ragged(x / 120, y / 120);
    let value = 4000;
    for (const q of waters) value = Math.min(value, q.shape(x, y) + (q.own ? own : wave) * q.sway);
    for (const q of isles) value = Math.max(value, -q.shape(x, y) + (q.own ? own : wave) * q.sway);
    return value;
  });
  return { kind, side, ground, steep, streams, inland: (p) => outward(p.x, p.y) / L };
}

interface Spot { id: string; c: Pt; lay: Lay; name: BothWords; school?: School; home?: boolean; box: Box; size: number; town: number }

function draw(world: SchoolWorld, scale: WideSheet, attempt: number): WallMap | null {
  const plan = PLAN[scale], land = lie(world.seed, scale, attempt), { ground, steep, kind } = land, rng = new Rng(hash32(`${world.seed}|wall-${scale}-v1|${attempt}`)), salt = SALT.includes(kind), k = plan.school, city = scale === 'city', country = scale === 'country';
  const middle = { x: WALL_W / 2, y: WALL_H / 2 }, title = titleSpot(ground, middle), roseBox = roseSpot(ground, middle, title), held: Box[] = [title, roseBox], room = new Room(), wood = rough(hash32(`${world.seed}|${scale}|woods|${attempt}`), 3);
  room.fill(WATER, (x, y) => ground.at(x, y) < 12); room.fill(STEEP, (x, y) => steep(x, y) > 0.5);
  for (const b of held) room.box(TITLE, b);
  const mainland = largest(ground), onMain = (p: Pt): boolean => mainland[ground.index(p.x, p.y)] === 1, toWater = room.gap(WATER), toStream = (p: Pt): number => Math.min(2000, ...land.streams.map((s) => distToLine(p, s.line)));
  // Nobody lives beyond the frontier.
  const border = country || kind === 'border' ? line(land, country ? 0.1 : 0.085, rng) : null, abroad = (p: Pt): boolean => !!border && land.inland(p) < (country ? 0.145 : 0.125);
  if (border) room.line(STEEP, border, 30);
  const spots: Spot[] = [], FREE = WATER | PLACE | TITLE | STEEP | NAME | PENNANT;
  const fits = (box: Box): boolean => box[0] > 100 && box[1] > 176 && box[2] < WALL_W - 100 && box[3] < WALL_H - 130 && room.free(box, FREE) && onMain({ x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 }) && !abroad({ x: box[0], y: box[1] }) && !abroad({ x: box[2], y: box[3] });
  // A box holds the building, its pitch and a border of grass. Names come later and lie beside it.
  const bw = Math.ceil(252 * k), pitchH = Math.ceil(66 * k) + 8, bh = Math.ceil(154 * k) + pitchH + 8, hw = Math.ceil(336 * k), hh = Math.ceil(146 * k) + pitchH + 8;

  const far = Math.max(...world.schools.filter((s) => s.tier === plan.tier).map((s) => s.km)) * plan.unit, seats: Pt[] = [];
  for (let y = 320; y < WALL_H - 300; y += 40) for (let x = 300; x < WALL_W - 300; x += 40) seats.push({ x, y });
  const homeAt = best(seats, (p) => {
    if (!fits([p.x - hw / 2, p.y - hh / 2, p.x + hw / 2, p.y + hh / 2])) return null;
    let open = 0;
    for (let a = 0; a < 20; a++) for (const r of [0.5, 0.95]) { const x = p.x + exact.cos((a * TAU) / 20) * far * r, y = p.y + exact.sin((a * TAU) / 20) * far * r; if (x > 260 && y > 300 && x < WALL_W - 260 && y < WALL_H - 300 && ground.at(x, y) > 60 && steep(x, y) < 0.3) open++; }
    const shore = ground.at(p.x, p.y) - hh / 2;
    return Math.min(open, 22) * 0.5 - (salt ? Math.abs(shore - 60) / 70 : city ? Math.abs(shore - 90) / 140 : Math.abs(shore - 60) / 200) + noiseAt(rng, p);
  });
  if (!homeAt) return null;
  const put = (spot: Omit<Spot, 'box'>, w: number, h: number): Spot => { const box: Box = [spot.c.x - w / 2, spot.c.y - h / 2, spot.c.x + w / 2, spot.c.y + h / 2], done = { ...spot, box }; room.box(PLACE, box); spots.push(done); return done; };
  put({ id: 'home', c: homeAt, lay: salt ? 'coast' : 'river', name: country || scale === 'region' ? { de: world.city, en: world.city } : world.district, home: true, size: k * 0.94, town: city ? 0 : country ? 205 : 290 }, hw, hh);

  const suits = (lay: Lay, p: Pt): number => {
    const g = toWater.at(p.x, p.y);
    switch (lay) { case 'coast': return -Math.abs(ground.at(p.x, p.y) - bh / 2 - 40) / 110; case 'river': return -Math.max(0, toStream(p) - bh / 2 - 60) / 130; case 'hill': return -Math.max(0, 320 - g) / 500 + steep(p.x, p.y - 170) * 1.4; case 'wood': return wood(p.x / 420, p.y / 420) * 2; case 'plain': return -Math.max(0, wood(p.x / 420, p.y / 420)) * 2 - steep(p.x, p.y - 200); case 'rich': return Math.min(1, g / 300) * 0.4 + wood(p.x / 300, p.y / 300); default: return -toStream(p) / 1100; }
  };
  const schools = world.schools.filter((s) => s.tier === plan.tier).sort((a, b) => b.km - a.km || (a.id < b.id ? -1 : 1));
  for (const school of schools) {
    let found: Pt | null = null;
    for (const loose of [0.08, 0.2, 0.36, 0.52, ...(attempt > 3 ? [0.7, 0.9] : [])]) {
      const list: Pt[] = [], away = Math.max(plan.apart * 1.05, school.km * plan.unit);
      for (let a = 0; a < 72; a++) for (const r of [-1, -0.5, 0, 0.5]) { const d = Math.max(plan.apart, away * (1 + r * loose)), p = { x: Math.round(homeAt.x + exact.cos((a * TAU) / 72) * d), y: Math.round(homeAt.y + exact.sin((a * TAU) / 72) * d) }; if (fits([p.x - bw / 2 - 12, p.y - bh / 2 - 12, p.x + bw / 2 + 12, p.y + bh / 2 + 54]) && spots.every((s) => dist(s.c, p) > plan.apart)) list.push(p); }
      found = best(list, (p) => suits(school.lay, p) - spots.reduce((sum, s) => sum + Math.max(0, 1 - dist(s.c, p) / 520) * 2, 0) + noiseAt(rng, p) * 0.4);
      if (found) break;
    }
    if (!found) return null;
    put({ id: school.id, c: found, lay: school.lay, name: school.call, school, size: k, town: city ? 0 : country ? rng.float(136, 168) : rng.float(176, 222) }, bw, bh);
  }

  // Every town gets its name before anybody builds a road, or the sheet is drawn anew.
  const letters = new Lettering(room, ground);
  for (const t of spots) {
    const look = city ? ('quarter' as const) : ('town' as const), sizes = t.home && !city ? [56, 48, 42] : city ? [38, 34, 30] : [42, 36, 32], [x0, y0, x1, y1] = t.box, half = (size: number): number => nameWidth(t.name, look, size) / 2 + 22;
    const at = (size: number): Pt[] => [{ x: t.c.x, y: y0 - size * 0.6 }, { x: x1 + half(size), y: y1 - 40 }, { x: x0 - half(size), y: y1 - 40 }, { x: t.c.x, y: y1 + size * 0.6 }];
    if (!sizes.some((size) => at(size).some((p) => letters.label(t.name, look, [size], p, 34, 'land', { step: 10 }))) && !letters.label(t.name, look, sizes, { x: t.c.x, y: y0 - 30 }, 150, 'land', { step: 10 })) return null;
  }

  const flags = new Map<string, Box>();
  for (const t of spots) { const flag = pennantFor(room, t.box); if (!flag) return null; room.box(PENNANT, flag); flags.set(t.id, flag); }

  // One big thing to steer by in every corner, then places without a team: the others have to lie somewhere.
  const site = new Site(rng, ground, hash32(`${world.seed}|${scale}|site|${attempt}`)), kept: Box[] = [...held], stock = rng.shuffle(LANDMARKS.filter((m) => !m.lands || m.lands.includes(kind) || !city)), marked: { box: Box; name: BothWords }[] = [];
  for (const mark of stock) {
    if (marked.length >= plan.marks) break;
    const w = mark.wide * plan.mark, h = mark.high * plan.mark, list: Pt[] = Array.from({ length: 70 }, () => ({ x: Math.round(rng.float(200, WALL_W - 200)), y: Math.round(rng.float(300, WALL_H - 200)) })).filter((p) => fits([p.x - w / 2 - 10, p.y - h - 6, p.x + w / 2 + 10, p.y + 8]) && marked.every((m) => dist(centre4(m.box), p) > 420));
    const p = best(list, (q) => { const g = ground.at(q.x, q.y), near = Math.min(...spots.map((s) => dist(s.c, q))); return (mark.near === 'shore' ? -Math.max(0, g - 120) / 160 : mark.near === 'high' ? steep(q.x, q.y - 160) : 0) - (city ? 0 : Math.abs(near - (country ? 210 : 320)) / 300); });
    if (!p) continue;
    const box: Box = [p.x - w / 2, p.y - h, p.x + w / 2, p.y + 10 * plan.mark];
    room.box(PLACE, box); kept.push(box); marked.push({ box, name: both(rng.pick(mark.names)) });
    site.sign(mark.sign, p.x, p.y, plan.mark);
    const name = marked[marked.length - 1].name;
    if (!letters.label(name, 'mark', city ? [32, 28] : [30, 26], { x: p.x, y: p.y + 30 }, 40, 'land', { step: 10 })) letters.label(name, 'mark', [26], { x: p.x, y: p.y + 30 }, 120, 'land', { step: 10 });
  }
  const names = new Set([world.city, ...world.towns.map((t) => t.name), ...world.cities.map((t) => t.name), ...world.schools.map((s) => s.place)]);
  const others: { c: Pt; name: BothWords | null; town: number }[] = [];
  for (let i = 0; i < plan.others; i++) {
    const r = city ? 26 : country ? 40 : 48, p = best(Array.from({ length: 50 }, () => ({ x: Math.round(rng.float(180, WALL_W - 180)), y: Math.round(rng.float(260, WALL_H - 170)) })).filter((q) => fits([q.x - r, q.y - r, q.x + r, q.y + r]) && others.every((o) => dist(o.c, q) > 260) && spots.every((s) => dist(s.c, q) > 250)), (q) => Math.min(620, ...spots.map((s) => dist(s.c, q)), ...others.map((o) => dist(o.c, q))) / 300 + noiseAt(rng, q));
    if (!p) break;
    const lay: Lay = ground.at(p.x, p.y) < 130 ? (salt || country ? 'coast' : 'river') : wood(p.x / 420, p.y / 420) > 0.2 ? 'wood' : steep(p.x, p.y - 200) > 0.3 ? 'hill' : 'plain', name = city ? null : village(rng, lay, names);
    if (name) letters.label({ de: name, en: name }, 'town', [30, 26], { x: p.x, y: p.y + 62 }, 46, 'land', { step: 10 });
    others.push({ c: p, name: name ? { de: name, en: name } : null, town: city ? 0 : country ? rng.float(54, 78) : rng.float(64, 96) });
  }

  const roads = weave(land, room, spots, others, wood, border, city ? 3 : 2);
  if (!roads) return null;
  for (const e of roads.net.edges) room.line(ROAD, e.line, 22);
  const tracks = rails(land, room, spots, country ? 3 : 2);
  for (const t of tracks) room.line(RAIL, t, 18);

  const places: WallPlace[] = [];
  for (const s of [spots[0], ...spots.slice(1).sort((a, b) => a.c.y - b.c.y)]) {
    const pennant = flags.get(s.id)!;
    const [x0, y0, x1, y1] = s.box, x = s.c.x, pw = 138 * k, gate = roads.gates.get(s.id)!, e = roads.net.edges[gate.edge], door = roads.net.nodes[gate.at ? e.b : e.a];
    places.push({
      id: s.id, kind: s.home ? 'home' : 'school', sign: s.home ? 'school-home' : `school-${schoolHouse(s.school!)}`, color: s.home ? HOME_SCHOOL.primary : s.school!.primary, name: s.home ? { de: HOME_SCHOOL.name.de, en: HOME_SCHOOL.name.en } : s.school!.name, size: s.size,
      ...(s.school ? { call: s.school.call } : {}),
      x: door.x, y: door.y, box: [x0, y0, x1, y1].map(r1) as Box, foot: { x: r1(x), y: r1(y1 - pitchH - 6) }, pitch: [x - pw / 2, y1 - pitchH, x + pw / 2, y1 - 5].map(r1) as Box, ground: s.home ? 'cinder' : s.school!.ground, pennant, km: s.school?.km, gate,
      reason: both(s.home ? HOME_REASON : REASONS[s.lay][hash32(`${world.seed}|why|${s.id}`) % REASONS[s.lay].length]),
    });
  }
  const words = new Rng(hash32(`${world.seed}|${scale}|names`)), deepest = best(pointsOf(ground, 6).filter((p) => p.x > 260 && p.x < 2740 && p.y > 230 && p.y < 1740 && room.free([p.x - 170, p.y - 40, p.x + 170, p.y + 40], TAKEN & ~WATER)), (p) => Math.min(340, -ground.at(p.x, p.y)));
  if (deepest && ground.at(deepest.x, deepest.y) < -70) letters.label(both(words.pick(salt || country ? SEA_STOCK : LAKE_STOCK)), 'water', [64, 52, 40], deepest, 440, 'water');
  if (country) stateNames(world, land, room, letters, homeAt);
  const flowing = words.shuffle(STREAM_STOCK);
  if (city) land.streams.forEach((s, i) => { letters.label(both(flowing[i]), 'water', [34, 28], s.line[Math.floor(s.line.length * 0.5)], 900, 'water', { step: 10 }); });
  if (room.count([80, 80, WALL_W - 80, WALL_H - 80], STEEP) > 900) { const high = best(pointsOf(ground, 8).filter((p) => p.x > 300 && p.x < 2700 && p.y > 230 && p.y < 1700), (p) => steep(p.x, p.y) - Math.abs(p.x - 1500) / 9000); if (high) letters.label(both(words.pick(RANGE_STOCK)), 'range', [44, 36], high, 420, 'land', { mask: TAKEN & ~STEEP }); }
  if (border) letters.label({ de: 'Ausland', en: 'Abroad' }, 'note', [38, 30], best(border.filter((p) => p.x > 130 && p.y > 160 && p.x < 2870 && p.y < 1850), (p) => -Math.abs(p.y - 900) - Math.abs(p.x - 1500)) ?? middle, 420, 'land', { value: (x, y) => (land.inland({ x, y }) < (country ? 0.07 : 0.06) ? 900 : 0) });
  for (const note of words.shuffle([...NOTES[scale]]).slice(0, 3)) letters.label(note, 'note', [32], { x: words.float(400, 2600), y: words.float(400, 1700) }, 700, 'land', { value: () => 0 });
  const own = places.find((p) => p.id === 'home')!, phone = phoneView([Math.min(own.box[0], own.pennant![0]), own.box[1], Math.max(own.box[2], own.pennant![2]), own.box[3]]), plaque = letters.phone(phone);
  if (!plaque) return null;
  const green = (x: number, y: number): boolean => wood(x / 420, y / 420) > 0.12, tag: RemarkTag = salt || country ? 'sea' : 'lake';
  const margins = letters.remarks([{ about: tag, on: 'water', fits: () => true }, { about: tag, on: 'water', fits: () => true }, { about: 'wood', on: 'land', fits: green }, { about: 'field', on: 'land', fits: (x, y) => !green(x, y) }, { about: 'height', on: 'land', fits: (x, y) => steep(x, y) > 0.6 }, { about: 'road', on: 'land', fits: () => true }], rng);

  // Now it is filled: houses first, then fields, woods, peaks and whatever swims.
  for (const b of [...places.map((p) => p.box), ...marked.map((m) => m.box), ...letters.names.filter((n) => n.prints.includes('room')).map((n) => n.box), roseBox]) room.box(SHADE, [b[0] - 6, b[3], b[2] + 6, b[3] + 26]);
  const full = (TAKEN & ~PENNANT) | HOUSE | SHADE, wallRoads: WallRoad[] = [...roads.list, ...tracks.map((t): WallRoad => ({ line: t.map(round), wide: 12, look: 'rail' }))], bridges: WallBridge[] = [...roads.bridges, ...tracks.flatMap((t) => railBridges(t, ground))];
  if (border) wallRoads.push({ line: border.map(round), wide: 3, look: 'border' });
  washes(site, land, wood, world, spots, others, scale, border, attempt);
  loners(site, room, land, scale, wood, abroad);
  site.gap = room.gap(full);
  towns(site, [...spots.map((s) => ({ c: s.c, lay: s.lay, town: s.town, big: !!s.home })), ...others.map((o) => ({ c: o.c, lay: (['town', 'works', 'plain', 'rich'] as const)[rng.int(0, 3)], town: o.town, big: false }))], scale, rough(hash32(`${world.seed}|${scale}|edge`), 3));
  for (const h of site.houses) room.box(HOUSE, boxOf([h.a, h.b], 5));
  site.gap = room.gap(full);
  if (!country) fields(site, room, wood, steep, city);
  peaks(site, room, steep, scale);
  site.gap = room.gap((full & ~SHADE) | HOUSE);
  const whole: Pt[] = [{ x: 64, y: 64 }, { x: WALL_W - 64, y: 64 }, { x: WALL_W - 64, y: WALL_H - 64 }, { x: 64, y: WALL_H - 64 }], firs = kind === 'mountain' || kind === 'border' || kind === 'lakes' ? 0.72 : 0.4;
  scatter(site, whole, city ? 900 : country ? 2500 : 2100, (p) => { if (wood(p.x / 420, p.y / 420) < 0.1 && !rng.bool(0.1)) return; if (rng.bool(firs)) site.sign('fir', p.x, p.y, rng.float(20, 31) * plan.tree); else site.sign('tree', p.x, p.y, rng.float(7, 10.5) * plan.tree); }, 10, 15);
  sail(site, ground, [...held, ...letters.names.filter((n) => n.prints.includes('room')).map((n) => n.box), ...margins.map((m): Box => [m.x - m.wide / 2, m.y - m.size, m.x + m.wide / 2, m.y + 10]), ...places.map((p) => p.box), ...marked.map((m) => m.box), ...bridges.map((b) => boxOf(b.line, 20))], salt || country, margins.find((m) => m.on === 'water') ?? null);
  run(site, room, roads.list, tracks, city);
  const { coast, shores } = coasts(ground, kind, spots[0].c, hash32(`${world.seed}|${scale}|shore`), city);

  return {
    scale, word: world.word, seed: world.seed, land: kind, phone, plaque, coast, shores, patches: site.patches, roads: wallRoads, bridges, houses: site.houses.sort((a, b) => a.y - b.y), signs: site.signs, names: letters.names, places, margins, kept, net: roads.net,
    title: { box: title, name: city ? { de: world.city, en: world.city } : scale === 'region' ? { de: world.region, en: world.region } : { de: world.country, en: world.country }, sheet: both(WIDE_LINES[scale]), dry: both(DRY_LINES[hash32(`${world.seed}|dry|${scale}`) % DRY_LINES.length]), ruler: { long: plan.ruler, text: { de: `${plan.km} km`, en: `${plan.km} km` } } },
    rose: { x: roseBox[0] + 112, y: roseBox[1] + 146, r: ROSE },
  };
}

const noiseAt = (rng: Rng, p: Pt): number => { void p; return rng.next(); };
const centre4 = (b: Box): Pt => ({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 });
function pointsOf(grid: Grid, every: number): Pt[] { const out: Pt[] = []; for (let r = 0; r < grid.rows; r += every) for (let c = 0; c < grid.cols; c += every) out.push({ x: c * grid.step, y: r * grid.step }); return out; }

/** The frontier, close to the inland edge. */
function line(land: Wide, u: number, rng: Rng): Pt[] {
  const at = (v: number, by: number): Pt => { const w = u + by; return land.side === 'e' ? { x: w * WALL_W, y: v * WALL_H } : land.side === 'w' ? { x: (1 - w) * WALL_W, y: v * WALL_H } : land.side === 's' ? { x: v * WALL_W, y: w * WALL_H } : { x: v * WALL_W, y: (1 - w) * WALL_H }; };
  return bow([-0.05, 0.14, 0.32, 0.5, 0.68, 0.86, 1.05].map((v) => at(v, rng.float(-0.022, 0.022))), 8);
}

/** Marks the largest piece of land. */
function largest(grid: Grid): Uint8Array {
  const seen = new Int32Array(grid.data.length), n = grid.cols; let top = 0, most = 0, mark = 0;
  for (let start = 0; start < seen.length; start += 7) {
    if (seen[start] || grid.data[start] < 12) continue;
    const queue = [start]; seen[start] = ++mark;
    // Rivers can be bridged: a narrow water counts as land here.
    for (let q = 0; q < queue.length; q++) { const i = queue[q], c = i % n; for (const j of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < seen.length && !seen[j] && grid.data[j] > -80) { seen[j] = mark; queue.push(j); } }
    if (queue.length > most) { most = queue.length; top = mark; }
  }
  return Uint8Array.from(seen, (m, i) => (m === top && top && grid.data[i] > 12 ? 1 : 0));
}

function pennantFor(room: Room, box: Box): Box | null {
  const [pw, ph] = [128, 186], mid = centre4(box), list: Box[] = [];
  for (let y = box[1] - ph - 60; y <= box[3] + 60; y += 20) for (let x = box[0] - pw - 80; x <= box[2] + 80; x += 20) if (x > 80 && y > 170 && x + pw < WALL_W - 80 && y + ph < WALL_H - 90) list.push([x, y, x + pw, y + ph]);
  return best(list, (b) => (room.free(b, PLACE | NAME | ROAD | RAIL | PENNANT | TITLE) ? -dist(centre4(b), mid) : null));
}

interface Woven { net: WallNet; list: WallRoad[]; bridges: WallBridge[]; gates: Map<string, { edge: number; at: number }> }
/** Roads between everybody, laid on the lattice, then taken apart again into crossings and the stretches between them. */
function weave(land: Wide, room: Room, spots: readonly Spot[], others: readonly { c: Pt; town: number }[], wood: (x: number, y: number) => number, border: readonly Pt[] | null, links: number): Woven | null {
  const { ground, steep } = land, grid = new Grid(WALL_W / STEP + 1, WALL_H / STEP + 1, STEP), bend = rough(hash32(`bend|${spots[0].c.x}|${spots[0].c.y}`), 2);
  for (let i = 0; i < grid.data.length; i++) { const p = grid.point(i), g = ground.at(p.x, p.y), blocked = !room.free([p.x - 14, p.y - 14, p.x + 14, p.y + 14], PLACE | TITLE | NAME | PENNANT); grid.data[i] = blocked || p.x < 70 || p.y < 70 || p.x > WALL_W - 70 || p.y > WALL_H - 70 ? Infinity : g < -150 ? Infinity : g < 22 ? 13 + Math.max(0, -g - 30) / 2 : 1 + steep(p.x, p.y) * 9 + Math.max(0, 1 - g / 60) * 1.4 + Math.max(0, wood(p.x / 420, p.y / 420)) + (bend(p.x / 130, p.y / 130) + 1) * 2.2; }
  /** The next free crossing of the lattice: a gate stands beside its box, never in it. */
  const open = (p: Pt): Pt => best([0, -1, 1, -2, 2, -3, 3].flatMap((c) => [0, 1, -1, 2, 3].map((q) => grid.point(grid.index(p.x + c * STEP, p.y + q * STEP)))), (q) => (grid.data[grid.index(q.x, q.y)] > 9 ? null : -dist(p, q))) ?? p;
  const door = (b: Box): Pt => best([{ x: (b[0] + b[2]) / 2, y: b[3] + 28 }, { x: b[0] - 28, y: b[3] - 30 }, { x: b[2] + 28, y: b[3] - 30 }, { x: (b[0] + b[2]) / 2, y: b[1] - 28 }].map(open), (q) => { const i = grid.index(q.x, q.y), d = Math.max(Math.max(b[0] - q.x, q.x - b[2], 0), Math.max(b[1] - q.y, q.y - b[3], 0)); return grid.data[i] > 9 ? null : -d - (q.y > b[3] ? 0 : 12); }) ?? { x: b[0], y: b[3] + 28 };
  const nodes = [...spots.map((s) => ({ id: s.id, p: door(s.box), main: true })), ...others.map((o, i) => ({ id: `v${i}`, p: open(o.c), main: false }))];
  for (const s of nodes.slice(0, spots.length)) if (grid.data[grid.index(s.p.x, s.p.y)] === Infinity) return null;
  const pairs: [number, number][] = [], joined = [0], left = nodes.map((_, i) => i).slice(1), known = (a: number, b: number): boolean => pairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  while (left.length) { let pick = [0, left[0]], least = Infinity; for (const a of joined) for (const b of left) { const d = dist(nodes[a].p, nodes[b].p) * (a === 0 ? 0.85 : 1); if (d < least) { least = d; pick = [a, b]; } } pairs.push([pick[0], pick[1]]); joined.push(pick[1]); left.splice(left.indexOf(pick[1]), 1); }
  nodes.forEach((a, i) => { for (const { j } of nodes.map((b, j) => ({ j, d: dist(a.p, b.p) })).filter(({ j }) => j !== i).sort((x, y) => x.d - y.d || x.j - y.j).slice(0, links)) if (!known(i, j)) pairs.push([i, j]); });
  const used = new Map<number, number>(), step = new Map<string, number>(), key = (a: number, b: number): string => (a < b ? `${a}/${b}` : `${b}/${a}`);
  const lay = (from: Pt, to: Pt, weight: number): boolean => { const way = grid.way(from, to, (i) => (grid.data[i] === Infinity ? Infinity : used.has(i) ? 0.45 : grid.data[i])); if (!way) return false; const ids = way.map((p) => grid.index(p.x, p.y)); ids.forEach((i, q) => { used.set(i, 1); if (q) { const e = key(ids[q - 1], i); step.set(e, Math.max(step.get(e) ?? 0, weight)); } }); return true; };
  for (const [a, b] of pairs) lay(nodes[a].p, nodes[b].p, nodes[a].main && nodes[b].main ? 2 : 1);
  // The long way from home to every school carries the most traffic.
  for (const s of nodes.slice(1, spots.length)) if (!lay(nodes[0].p, s.p, 2)) return null;
  // Roads that leave the sheet, so that the world does not end at the frame.
  for (const e of [{ x: 70, y: 620 }, { x: WALL_W - 80, y: 980 }, { x: 1180, y: 80 }, { x: 1820, y: WALL_H - 80 }]) { const i = grid.index(e.x, e.y); if (grid.data[i] === Infinity || grid.data[i] > 9 || (border && ground.at(e.x, e.y) < 60)) continue; const near = best(nodes, (m) => -dist(m.p, e))!; lay(near.p, grid.point(i), 1); }
  // Diagonals that only cut a corner of the lattice would leave tiny triangles.
  const around = new Map<number, number[]>();
  for (const e of step.keys()) { const [a, b] = e.split('/').map(Number); around.set(a, [...(around.get(a) ?? []), b]); around.set(b, [...(around.get(b) ?? []), a]); }
  for (const [a, list] of around) for (const b of [...list]) for (const c of list) if (b < c && around.get(b)?.includes(c)) { const worst = [[a, b], [b, c], [a, c]].map(([p, q]) => ({ p, q, d: dist(grid.point(p), grid.point(q)) })).sort((x, y) => y.d - x.d || x.p - y.p)[0]; if (!around.get(worst.p)!.includes(worst.q)) continue; around.set(worst.p, around.get(worst.p)!.filter((x) => x !== worst.q)); around.set(worst.q, around.get(worst.q)!.filter((x) => x !== worst.p)); const w = step.get(key(worst.p, worst.q)) ?? 1; for (const o of [a, b, c]) for (const q of [a, b, c]) if (o < q && step.has(key(o, q))) step.set(key(o, q), Math.max(w, step.get(key(o, q))!)); step.delete(key(worst.p, worst.q)); }
  // A road that ends after a few houses at nobody's door is not worth its ink.
  const doors = new Set(nodes.slice(0, spots.length).map((m) => grid.index(m.p.x, m.p.y))), short = links === 3 ? 13 : 5, rim = (i: number): boolean => { const p = grid.point(i); return p.x < 120 || p.y < 120 || p.x > WALL_W - 120 || p.y > WALL_H - 120; };
  for (const tip of [...around.keys()].sort((a, b) => a - b)) {
    if (doors.has(tip) || rim(tip) || around.get(tip)!.length !== 1) continue;
    const walk = [tip]; let next = around.get(tip)![0];
    while (around.get(next)!.length === 2 && !doors.has(next) && walk.length <= short) { walk.push(next); next = around.get(next)!.find((x) => x !== walk[walk.length - 2])!; }
    if (walk.length > short || doors.has(next)) continue;
    for (const i of walk) around.set(i, []);
    around.set(next, around.get(next)!.filter((x) => x !== walk[walk.length - 1]));
  }
  const stops = new Map(nodes.filter((m) => around.get(grid.index(m.p.x, m.p.y))?.length).map((m) => [grid.index(m.p.x, m.p.y), m.id])), isNode = (i: number): boolean => around.get(i)!.length !== 2 || stops.has(i), index = new Map<number, number>(), points: Pt[] = [], edges: WallNet['edges'] = [], list: WallRoad[] = [], bridges: WallBridge[] = [], seen = new Set<string>();
  const nodeOf = (i: number): number => { if (!index.has(i)) { index.set(i, points.length); points.push(grid.point(i)); } return index.get(i)!; };
  for (const start of [...around.keys()].sort((a, b) => a - b)) {
    if (!around.get(start)!.length || !isNode(start)) continue;
    for (const first of around.get(start)!) {
      if (seen.has(key(start, first))) continue;
      const ids = [start, first]; seen.add(key(start, first)); let weight = step.get(key(start, first)) ?? 1;
      while (!isNode(ids[ids.length - 1])) { const here = ids[ids.length - 1], next = around.get(here)!.find((x) => x !== ids[ids.length - 2])!; if (next === undefined || seen.has(key(here, next))) break; seen.add(key(here, next)); weight = Math.max(weight, step.get(key(here, next)) ?? 1); ids.push(next); }
      const raw = ids.map((i) => grid.point(i)), line = soften(raw, (p, from) => room.free([p.x - 11, p.y - 11, p.x + 11, p.y + 11], PLACE | TITLE | NAME | PENNANT) && (ground.at(p.x, p.y) > 24 || ground.at(from.x, from.y) <= 24));
      edges.push({ a: nodeOf(ids[0]), b: nodeOf(ids[ids.length - 1]), line: line.map(round) });
      const look: WallRoad['look'] = links === 3 ? (weight > 1 ? 'main' : 'road') : weight > 1 ? 'motorway' : 'road', wide = links === 3 ? (weight > 1 ? 19 : 13) : weight > 1 ? 15 : 8;
      list.push({ line: line.map(round), wide, look });
      for (const b of railBridges(line, ground)) bridges.push({ ...b, wide: wide - 1, look: lengthOf(b.line) > 130 ? 'arch' : 'stone' });
    }
  }
  const gates = new Map<string, { edge: number; at: number }>();
  for (const s of spots) { const p = nodes.find((m) => m.id === s.id)!.p, node = index.get(grid.index(p.x, p.y)); if (node === undefined) return null; const e = edges.findIndex((x) => x.a === node || x.b === node); gates.set(s.id, { edge: e, at: edges[e].a === node ? 0 : r1(lengthOf(edges[e].line)) }); }
  return { net: { nodes: points.map(round), edges }, list: list.sort((a, b) => a.wide - b.wide), bridges, gates };
}

/** Takes the eight directions of the lattice out of a way. A point only moves where it may stand, and so may what joins it to the next. */
function soften(raw: readonly Pt[], may: (to: Pt, from: Pt) => boolean): Pt[] {
  let run: Pt[] = raw.slice();
  for (let pass = 0; pass < 44; pass++) for (let i = 1 + (pass % 2); i < run.length - 1; i += 2) { const p = run[i], a = run[i - 1], b = run[i + 1], q = mix(p, mix(a, b, 0.5), 0.8); if (may(q, p) && may(mix(a, q, 0.5), p) && may(mix(q, b, 0.5), p)) run[i] = q; }
  for (let round = 0; round < 2; round++) run = run.flatMap((p, i) => { if (!i || i === run.length - 1) return [p]; const a = mix(p, run[i - 1], 0.25), b = mix(p, run[i + 1], 0.25); return may(a, p) && may(b, p) && may(mix(a, b, 0.5), p) ? [a, b] : [p]; });
  return run;
}

/** Railways from home to the farthest towns and on to the edge of the sheet. */
function rails(land: Wide, room: Room, spots: readonly Spot[], count: number): Pt[][] {
  const { ground, steep } = land, grid = new Grid(WALL_W / STEP + 1, WALL_H / STEP + 1, STEP), gap = room.gap(ROAD), out: Pt[][] = [], laid = new Set<number>();
  for (let i = 0; i < grid.data.length; i++) { const p = grid.point(i), g = ground.at(p.x, p.y); grid.data[i] = !room.free([p.x - 16, p.y - 16, p.x + 16, p.y + 16], PLACE | TITLE | NAME | PENNANT) || g < -130 || steep(p.x, p.y) > 0.5 ? Infinity : g < 22 ? 16 : 1 + Math.max(0, 1 - gap.at(Math.min(p.x, WALL_W - 6), Math.min(p.y, WALL_H - 6)) / 30) * 5; }
  const near = ({ box: b }: Spot): Pt | null => best([b[3] - 20, b[1] + 20, (b[1] + b[3]) / 2].flatMap((y) => [b[2] + 30, b[0] - 30, b[2] + 50, b[0] - 50].map((x) => grid.point(grid.index(x, y)))), (p) => (grid.data[grid.index(p.x, p.y)] < 16 ? 0 : null)), home = near(spots[0]), ends = spots.slice(1).sort((a, b) => dist(b.c, spots[0].c) - dist(a.c, spots[0].c)), chosen: Spot[] = [];
  for (const e of ends) if (chosen.length < count && chosen.every((c) => dist(c.c, e.c) > 800)) chosen.push(e);
  for (const e of chosen) {
    const stop = near(e), way = home && stop && grid.way(home, stop, (i) => (grid.data[i] === Infinity ? Infinity : laid.has(i) ? 0.4 : grid.data[i]));
    if (!way || way.length < 12) continue;
    // Where the new line joins one that lies already, it ends.
    const ids = way.map((p) => grid.index(p.x, p.y)), from = out.length ? Math.max(0, ids.reduce((last, i, q) => (laid.has(i) ? q : last), 0)) : 0;
    ids.forEach((i) => laid.add(i));
    if (way.length - from > 8) out.push(soften(way.slice(from), (p) => room.free([p.x - 9, p.y - 9, p.x + 9, p.y + 9], PLACE | TITLE | NAME | PENNANT)));
  }
  return out;
}

const STATES = ['#e8cfa0', '#d3d69a', '#e9c3a0', '#dfd3b4', '#c9d3a8', '#ead79a'];
/** Names of the regions, each in the widest open spot of its own land. The home region lies around home, and what is called after a direction lies there if it can. */
function stateNames(world: SchoolWorld, land: Wide, room: Room, letters: Lettering, home: Pt): void {
  const left = stateSeeds(world, land), take = (value: (p: Pt) => number): Pt => { const p = best(left, value)!; left.splice(left.indexOf(p), 1); return p; }, put = (name: string, c: Pt): void => { letters.label({ de: name, en: name }, 'state', [42, 34, 28], c, 330, 'land', { mask: TAKEN & ~STEEP, value: (x, y) => -room.count([x - 90, y - 30, x + 90, y + 30], STEEP) * 9 }); };
  const way = (name: string): ((p: Pt) => number) | null => (name.startsWith('Nord') ? (p) => -p.y : name.startsWith('Süd') ? (p) => p.y : name.startsWith('Ost') ? (p) => p.x : name.startsWith('West') ? (p) => -p.x : null);
  put(world.region, take((p) => -dist(p, home)));
  const rest = world.regions.filter((n) => n !== world.region).sort((a, b) => Number(!way(a)) - Number(!way(b)));
  for (const name of rest) if (left.length) put(name, take(way(name) ?? (() => 0)));
}
/** Where the capitals of the regions would be, if anybody had asked. */
function stateSeeds(world: SchoolWorld, land: Wide): Pt[] {
  const rng = new Rng(hash32(`${world.seed}|states`)), out: Pt[] = [], list = Array.from({ length: 260 }, () => ({ x: rng.float(300, WALL_W - 300), y: rng.float(280, WALL_H - 240) })).filter((p) => land.ground.at(p.x, p.y) > 110 && land.inland(p) > 0.16);
  while (out.length < 6) { const p = best(list, (q) => (out.length ? Math.min(...out.map((o) => dist(o, q))) : -dist(q, { x: WALL_W / 2, y: WALL_H / 2 }))); if (!p) break; out.push(p); }
  return out;
}

/** The colours of the ground: quarters of the city, woods of the region, states of the country. */
function washes(site: Site, land: Wide, wood: (x: number, y: number) => number, world: SchoolWorld, spots: readonly Spot[], others: readonly { c: Pt }[], scale: WideSheet, border: readonly Pt[] | null, attempt: number): void {
  const { ground } = land, cell = 20, wave = rough(hash32(`${world.seed}|${scale}|wash|${attempt}`), 3), warp = (x: number, y: number): Pt => ({ x: x + wave(x / 300, y / 300) * 170, y: y + wave(x / 300 + 40, y / 300) * 170 });
  const rings = (value: (x: number, y: number) => number): Pt[][] => new Grid(WALL_W / cell + 1, WALL_H / cell + 1, cell).fill(value).rings(0).filter((r) => Math.abs(area(r)) > 5000).map((r) => bow(r.filter((_, i) => i % 2 === 0), 2).map(round));
  const beyond = (x: number, y: number): number => { if (!border) return -9999; let least = Infinity, side = 1; for (let i = 1; i < border.length; i++) { const a = border[i - 1], b = border[i], m = mix(a, b, 0.5), d = dist(m, { x, y }); if (d < least) { least = d; side = land.side === 'e' ? m.x - x : land.side === 'w' ? x - m.x : land.side === 's' ? m.y - y : y - m.y; } } return side; };
  if (scale === 'country') {
    const seeds = stateSeeds(world, land), sunk = (x: number, y: number): number => ground.at(x, y) + 40;
    seeds.forEach((s, i) => { for (const r of rings((x, y) => { const p = warp(x, y); let other = Infinity; for (const o of seeds) if (o !== s) other = Math.min(other, dist(o, p)); return Math.min((other - dist(s, p)) / 2, sunk(x, y), -beyond(x, y)); })) site.patch('state', r, STATES[i % STATES.length], { edge: 2.2 }); });
  } else {
    const all = [...spots.map((s) => ({ c: s.c, lay: s.lay })), ...others.map((o, i) => ({ c: o.c, lay: (['town', 'works', 'plain', 'rich', 'hill'] as const)[i % 5] }))], tint: Record<Lay, string> = { coast: '#eddcb2', river: '#eed6ac', hill: '#dadaa3', wood: '#c6cf8d', plain: '#d8d99c', town: '#f0d3a8', works: '#dfcba4', rich: '#d5d79c' };
    if (scale === 'city') for (const s of all) for (const r of rings((x, y) => { const p = warp(x, y); let other = Infinity; for (const o of all) if (o !== s) other = Math.min(other, dist(o.c, p)); return Math.min((other - dist(s.c, p)) / 2, 420 - dist(s.c, p)); })) site.patch('tint', r, tint[s.lay]);
    else for (const s of spots) for (const r of rings((x, y) => 190 - dist(s.c, warp(x, y)))) site.patch('tint', r, '#f1d9b0');
    const soil = rough(hash32(`${world.seed}|${scale}|soil`), 3);
    if (scale === 'region') { for (const r of rings((x, y) => (soil(x / 380, y / 380) - 0.16) * 300)) site.patch('tint', r, '#dcdf9e'); for (const r of rings((x, y) => (-soil(x / 380, y / 380) - 0.2) * 300)) site.patch('tint', r, '#ead9a6'); }
    for (const r of rings((x, y) => (wood(x / 420, y / 420) - 0.14) * 300)) site.patch('tint', r, '#c6cf8d');
  }
  if (border) for (const r of rings((x, y) => Math.min(beyond(x, y), ground.at(x, y) + 40))) site.patch('state', r, '#ddd8c6');
}

const WALLS: Record<Lay, readonly Paint[]> = { coast: ['white', 'cream', 'blue', 'ochre'], river: ['cream', 'rose', 'stone'], hill: ['white', 'cream', 'stone'], wood: ['wood', 'cream', 'white'], plain: ['cream', 'brick', 'white'], town: ['cream', 'rose', 'ochre', 'stone', 'white'], works: ['brick', 'stone', 'brick'], rich: ['white', 'cream', 'rose'] };
const ROOFS: Record<Lay, readonly Paint[]> = { coast: ['red', 'blue', 'slate'], river: ['red', 'slate', 'red'], hill: ['slate', 'red'], wood: ['brick', 'green', 'wood'], plain: ['red', 'red', 'brick'], town: ['red', 'red', 'brick', 'slate', 'ochre'], works: ['slate', 'coal', 'brick'], rich: ['slate', 'green', 'red'] };
/** Small houses in rows. Every town has its own direction and its own colours; in the city one town touches the next. */
function towns(site: Site, list: readonly { c: Pt; lay: Lay; town: number; big: boolean }[], scale: WideSheet, edge: (x: number, y: number) => number): void {
  const { rng } = site, k = PLAN[scale].house, city = scale === 'city';
  list.forEach((t, me) => {
    const angle = rng.float(-0.42, 0.42), cos = exact.cos(angle), sin = exact.sin(angle), villa = t.lay === 'rich' || t.lay === 'hill' || t.lay === 'wood', works = t.lay === 'works', du = (villa ? 34 : works ? 36 : 21) * k, dv = (villa ? 36 : works ? 38 : 31) * k, reach = city ? 540 : t.town * 1.5, every = villa ? 5 : 7;
    for (let v = -Math.ceil(reach / dv); v <= reach / dv; v++) for (let u = -Math.ceil(reach / du); u <= reach / du; u++) {
      if (u % every === 0 || (v % 5 === 0 && !villa)) continue;
      const at = (a: number, b: number): Pt => ({ x: t.c.x + a * cos - b * sin, y: t.c.y + a * sin + b * cos }), p = at(u * du, v * dv), d = dist(p, t.c), limit = city ? 430 + edge(p.x / 170, p.y / 170) * 210 : t.town * (1.12 + edge(p.x / 60, p.y / 60) * 0.5);
      if (d > limit || !site.clear(p, 11 * k) || (city && list.some((o, i) => i !== me && dist(o.c, p) < d))) continue;
      if (rng.bool(villa ? 0.3 : 0.08)) { if (rng.bool(0.6)) site.sign('tree', p.x, p.y, rng.float(6, 8.5) * k); continue; }
      const w = (villa ? 21 : works ? 31 : 18.5) * k * rng.float(0.86, 1.08), deep = (works ? 21 : 15) * k, core = t.big || t.lay === 'town' ? Math.max(0, 1 - d / (city ? 260 : t.town)) * 12 : 0;
      house(site, at(u * du + w / 2, v * dv + deep / 2), at(u * du - w / 2, v * dv + deep / 2), deep, { high: (rng.float(villa ? 9 : 10, villa ? 13 : 17) + core) * k, rise: rng.float(7, 11) * k, gable: rng.bool(0.5), wall: rng.pick(WALLS[t.lay]), roof: rng.pick(ROOFS[t.lay]), every: 6, floor: 8 });
      if (works && rng.bool(0.05)) site.sign('chimney', p.x, p.y - 4, 0.62, { more: rng.bool(0.7) ? 1 : 0 });
    }
  });
}

const FIELD = ['#dcc077', '#c5cc86', '#d9bd90', '#e7d695', '#b9c87c', '#cfd58b'];
/** Fields in strips, each group turned its own way. */
function fields(site: Site, room: Room, wood: (x: number, y: number) => number, steep: (x: number, y: number) => number, city: boolean): void {
  const { rng } = site;
  for (let i = 0; i < (city ? 160 : 420); i++) {
    const c = { x: rng.float(80, WALL_W - 80), y: rng.float(90, WALL_H - 80) }, turn = rng.float(-0.6, 0.6), cos = exact.cos(turn), sin = exact.sin(turn), rows = rng.int(2, 5), wide = rng.float(26, 38), long = rng.float(70, 130);
    if (wood(c.x / 420, c.y / 420) > 0.1 || steep(c.x, c.y) > 0.2) continue;
    const group: Pt[][] = [], free = (q: readonly Pt[]): boolean => [q[0], q[1], q[2], q[3], mix(q[0], q[2], 0.5), mix(q[0], q[1], 0.5), mix(q[2], q[3], 0.5)].every((p) => !(room.at(p.x, p.y) & HOUSE));
    for (let r = 0; r < rows; r++) {
      const at = (a: number, b: number): Pt => ({ x: c.x + a * cos - b * sin, y: c.y + a * sin + b * cos }), v = (r - rows / 2) * wide, q = [at(-long / 2, v + 1.5), at(long / 2, v + 1.5), at(long / 2, v + wide - 1.5), at(-long / 2, v + wide - 1.5)];
      if (q.some((p, j) => !site.clear(p, 9) || !site.clear(mix(p, q[(j + 1) % 4], 0.5), 9)) || !free(q)) continue;
      site.patch('field', q, rng.pick(FIELD), { edge: 0.9, turn: r2(rng.bool(0.5) ? turn : turn + 1.5), gap: rng.bool(0.6) ? 4.6 : 6.4, stroke: rng.bool(0.5) ? '#b98534' : '#6f8f55' });
      group.push(q);
    }
    for (const q of group) room.ring(HOUSE, q);
    if (i % 24 === 0) site.gap = room.gap(TAKEN & ~PENNANT | HOUSE | SHADE);
  }
  site.gap = room.gap(TAKEN & ~PENNANT | HOUSE | SHADE);
}

/** Peaks where it is steep, humps where it only pretends to be. */
function peaks(site: Site, room: Room, steep: (x: number, y: number) => number, scale: WideSheet): void {
  const { rng } = site, k = scale === 'city' ? 0.92 : scale === 'region' ? 0.72 : 0.56, dx = 150 * k, dy = 58 * k;
  for (let y = 120, row = 0; y < WALL_H - 70; y += dy, row++) for (let x = 60 + (row % 2 ? dx / 2 : 0); x < WALL_W - 50; x += dx) {
    const p = { x: x + rng.float(-26, 26) * k, y: y + rng.float(-9, 9) * k }, s = steep(p.x, p.y), w = 78 * k, h = 128 * k;
    if (s > 0.55) { if (room.free([p.x - w, p.y - h, p.x + w, p.y + 4], NAME | TITLE | PLACE | HOUSE | ROAD | RAIL | WATER)) { site.sign('peak', p.x, p.y, rng.float(0.78, 1.15) * k, { flip: rng.bool(0.5) }); } } else if (s > 0.16 && rng.bool(0.5) && room.free([p.x - w, p.y - 40 * k, p.x + w, p.y + 4], NAME | TITLE | PLACE | HOUSE | ROAD | RAIL | WATER)) { site.sign('hill', p.x, p.y, rng.float(0.7, 1) * k); }
  }
}

/** What stands alone: mills, beasts, the little things one only sees from near by. */
function loners(site: Site, room: Room, land: Wide, scale: WideSheet, wood: (x: number, y: number) => number, abroad: (p: Pt) => boolean): void {
  const { rng } = site, solid = WATER | ROAD | RAIL | PLACE | NAME | STEEP | TITLE | HOUSE, k = PLAN[scale].mark;
  const country = scale === 'country';
  const put = (sign: string, n: number, w: number, h: number, size: number, fits: (x: number, y: number) => boolean, more: () => Partial<Parameters<Site['sign']>[4]> = () => ({})): void => { for (let i = 0, guard = 0; i < n && guard < 200; guard++) { const x = Math.round(rng.float(120, WALL_W - 120)), y = Math.round(rng.float(200, WALL_H - 110)), b: Box = [x - w * size, y - h * size, x + w * size, y + 8]; if (!room.free(b, solid) || !fits(x, y) || abroad({ x, y })) continue; site.sign(sign, x, y, size, more()); hold(room, b, 12); i++; } };
  const sea = (x: number, y: number): boolean => land.ground.at(x, y) < 70 && [0, 1, 2, 3, 4, 5, 6, 7].some((a) => land.ground.at(x + exact.cos((a * TAU) / 8) * 210, y + exact.sin((a * TAU) / 8) * 210) < -110), few = scale === 'city' ? 1 : 4;
  const open = (x: number, y: number): boolean => wood(x / 420, y / 420) < 0.05, green = (x: number, y: number): boolean => !open(x, y), { kind } = land;
  put('windmill', kind === 'mills' ? 9 : 3, 38, 72, k, open); put('cows', few, 40, 24, 1, open); put('sheep', few, 40, 24, 1, open); put('hay', few + 1, 24, 18, 1, open); put('campfire', 2, 26, 24, 1, green);
  if (scale !== 'city') { put('cabin', 5, 20, 32, 0.9, green); put('logs', 2, 18, 24, 1, green); put('kite', 2, 30, 40, 1, open); }
  if (kind === 'mine') put('slag', 4, 66, 56, k, () => true, () => ({ flip: rng.bool(0.5) }));
  if (country) put('hill', 12, 70, 34, 0.62, (x, y) => land.ground.at(x, y) > 120);
  if (country) put('lighthouse', 3, 24, 120, 0.72, sea);
  else if (kind === 'harbour' || kind === 'islands' || kind === 'mills') put('lighthouse', 2, 24, 120, 0.84, sea);
  if (scale === 'city') { put('tank', 4, 26, 42, 0.8, (x, y) => land.ground.at(x, y) < 260); put('allotment', 16, 24, 26, 1, () => true); put('crane', kind === 'harbour' || kind === 'river' || kind === 'mine' ? 8 : 2, 42, 66, 0.72, (x, y) => land.ground.at(x, y) < 46, () => ({ flip: rng.bool(0.5), paint: rng.pick(['slate', 'ochre', 'red']) })); }
}

/** Ships, boats and what else the sea has to offer. */
function sail(site: Site, ground: Grid, used: Box[], salt: boolean, joke: Pt | null): void {
  const { rng } = site, put = (sign: string, n: number, box: Box, more: () => Partial<Parameters<Site['sign']>[4]> = () => ({}), close = false): void => {
    for (let i = 0, guard = 0; i < n && guard < 200; guard++) {
      const near = close && joke && guard < 90, x = near ? joke.x + rng.float(-260, 260) : rng.float(110, WALL_W - 110), y = near ? joke.y + rng.float(-190, 190) : rng.float(180, WALL_H - 100), b: Box = [x + box[0], y + box[1], x + box[2], y + box[3]];
      let wet = b[0] > 72 && b[2] < WALL_W - 72 && b[1] > 76 && b[3] < WALL_H - 72;
      for (let j = 0; j <= 4 && wet; j++) for (const q of [b[1] * 0.6 + b[3] * 0.4, b[3]]) if (ground.at(b[0] + ((b[2] - b[0]) * j) / 4, q) > -12) { wet = false; break; }
      if (!wet || used.some((o) => boxesMeet(o, b))) continue;
      used.push(b); site.sign(sign, x, y, rng.float(0.86, 1.05), { flip: rng.bool(0.5), afloat: true, ...more() }); i++;
    }
  };
  put(salt ? 'serpent' : 'pike', 1, [-70, -70, 168, 12], undefined, true);
  if (salt) put('freighter', 4, [-118, -74, 118, 8], () => ({ more: rng.int(150, 210) }));
  put('ferry', 2, [-62, -52, 62, 8]); put('barge', salt ? 1 : 2, [-66, -26, 66, 8]); put('sailboat', 9, [-18, -40, 18, 8], () => ({ paint: rng.pick(['cream', 'ochre', 'red', 'white']) })); put('tug', 3, [-28, -28, 30, 8]); put(salt ? 'gull' : 'ducks', 6, [-16, -10, 16, 6]); if (salt) put('buoy', 4, [-8, -18, 8, 6]);
}

/** Trains on every line, trams and cars in the city. */
function run(site: Site, room: Room, roads: readonly WallRoad[], tracks: readonly Pt[][], city: boolean): void {
  const { rng } = site, clear = (p: Pt, w: number, h: number): boolean => room.free([p.x - w, p.y - h, p.x + w, p.y + 8], PLACE | NAME | TITLE | WATER), flat = (a: number): number => { while (a > Math.PI / 2) a -= Math.PI; while (a < -Math.PI / 2) a += Math.PI; return r2(a); };
  for (const t of tracks) for (let guard = 0; guard < 40; guard++) {
    const long = lengthOf(t), n = 4, d = rng.float(80, Math.max(90, long - 80 - n * 41)), cars = Array.from({ length: n }, (_, i) => along(t, d + i * 41));
    if (long < 320 || cars.some((p) => p.x < 130 || p.x > WALL_W - 130 || p.y < 170 || p.y > WALL_H - 130 || !clear(p, 22, 20))) continue;
    cars.forEach((p, i) => { if (i === n - 1) site.sign('engine', p.x, p.y + 4, 1, { turn: flat(p.angle), flip: Math.abs(p.angle) > Math.PI / 2 }); else site.sign('wagon', p.x, p.y + 4, 1, { turn: flat(p.angle), more: 10, paint: i % 2 ? 'red' : 'cream' }); });
    break;
  }
  for (const t of tracks) for (const p of [t[0], t[t.length - 1]]) { const b: Box = [p.x - 46, p.y - 46, p.x + 46, p.y - 8]; if (!room.free(b, PLACE | NAME | TITLE | WATER | ROAD | HOUSE)) continue; site.sign('station', p.x, p.y - 10, 0.46); room.box(HOUSE, b); }
  const cars: Pt[] = [];
  for (const r of rng.shuffle([...roads])) { const long = lengthOf(r.line); if (cars.length > 14 || long < 90) continue; const p = along(r.line, long * rng.float(0.3, 0.7)); if (p.x < 110 || p.x > WALL_W - 110 || p.y < 110 || p.y > WALL_H - 110 || !clear(p, 10, 8) || cars.some((o) => dist(o, p) < 140)) continue; if (city && r.look === 'main' && cars.length < 4 && clear(p, 44, 18)) site.sign('tram', p.x, p.y + 4, 0.8, { turn: r2(p.angle) }); else site.sign('car', p.x, p.y + 2, 1, { turn: r2(p.angle) }); cars.push(p); }
}

function coasts(ground: Grid, kind: LandKind, home: Pt, seed: number, city: boolean): { coast: Pt[][]; shores: WallShore[] } {
  const wave = rough(seed, 2), looks: readonly ShoreLook[] = kind === 'mills' ? ['dyke', 'beach', 'dyke'] : kind === 'islands' || kind === 'mountain' ? ['cliff', 'beach', 'bank'] : ['bank', 'beach', 'reed'];
  const coast = ground.rings(0).filter((r) => Math.abs(area(r)) > 900).map((r) => { const n = r.length; return r.map((p, i) => round(mix(p, mix(r[(i + n - 1) % n], r[(i + 1) % n], 0.5), 0.5))); }), shores: WallShore[] = [];
  for (const ring of coast) {
    const look = ring.map((p): ShoreLook | null => { if (p.x < 30 || p.y < 30 || p.x > WALL_W - 30 || p.y > WALL_H - 30) return null; if (dist(p, home) < (city ? 620 : 190)) return 'quay'; const v = wave(p.x / 300, p.y / 300); return v < -0.15 ? looks[0] : v < 0.2 ? looks[1] : looks[2]; });
    for (let i = 1, from = 0; i <= ring.length; i++) if (i === ring.length || look[i] !== look[from]) { if (look[from] && i - from > 3) shores.push({ look: look[from]!, line: ring.slice(from, Math.min(ring.length, i + 1)), seed: hash32(`${seed}|${shores.length}`) }); from = i; }
  }
  return { coast, shores };
}

function village(rng: Rng, lay: Lay, names: Set<string>): string | null {
  for (let guard = 0; guard < 60; guard++) {
    const front = rng.pick(TOWN_FRONT.filter((part) => part.lay.includes(lay))), back = rng.pick(TOWN_BACK.filter((part) => part.lay.includes(lay) && !front.word.toLowerCase().endsWith(part.word[0]))), name = front.word + back.word;
    if (TOWN_NEVER.has(name) || [...names].some((other) => other.startsWith(front.word))) continue;
    names.add(name);
    return name;
  }
  return null;
}
