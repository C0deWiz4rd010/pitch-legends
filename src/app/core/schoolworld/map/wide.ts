import * as exact from '../exact';
import { NOTES, WATER_WORDS } from '../../../data/story-mode/atlas-words';
import { Lay, TOWN_BACK, TOWN_FRONT, TOWN_NEVER } from '../../../data/story-mode/school-words';
import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import { School, SchoolWorld } from '../world';
import { HOUSES, curve } from './blocks';
import { Draft } from './build';
import { Grid, rough } from './field';
import { LetterCase } from './letters';
import { Box, Pt, along, boxOf, boxesMeet, crossing, dist, distToLine, distToSegment, lengthOf, mix, slab } from './shapes';
import { AreaLook, BothWords, MAP_BOX, Place, Route, SHEET_HEIGHT, SHEET_WIDTH, Sheet, SheetScale } from './sheet';

export type WideScale = Exclude<SheetScale, 'district'>;

/** Sheet units for one kilometre, and the kilometres the farthest school may lie away. */
const PLAN: Record<WideScale, { unit: number; tiers: readonly number[]; villages: number; apart: number; number: number }> = {
  city: { unit: 136, tiers: [1, 2], villages: 0, apart: 210, number: 2 },
  region: { unit: 16.5, tiers: [3], villages: 17, apart: 230, number: 3 },
  country: { unit: 2.9, tiers: [4], villages: 11, apart: 260, number: 4 },
};
const STEP = 20;
const TINTS: readonly AreaLook[] = ['tint-a', 'tint-b', 'tint-c', 'tint-d', 'tint-e'];

interface Node extends Pt { id: string; name: BothWords; lay: Lay; school?: School; home?: boolean }

/** City, region or country of a world: where the sea is, where everybody lives and how one gets there. */
export function wideSheet(world: SchoolWorld, scale: WideScale): Sheet {
  // A seed whose coast leaves no room for a school is rare; then the sea is drawn anew, always in the same order.
  for (let attempt = 0; attempt < 12; attempt++) { const sheet = draw(world, scale, attempt); if (sheet) return sheet; }
  throw new Error(`no ${scale} map for ${world.word}`);
}

function draw(world: SchoolWorld, scale: WideScale, attempt: number): Sheet | null {
  const plan = PLAN[scale], seed = hash32(`${world.seed}|${scale}-map-v1|${attempt}`), rng = new Rng(seed), draft = new Draft(seed, rng, 30, 600), set = new LetterCase();
  // All sheets of a world agree on where the sea lies.
  const side = (['n', 'e', 'w', 'n'] as const)[hash32(`${world.seed}|sea`) % 4], o = { n: pt(0, -1), e: pt(1, 0), w: pt(-1, 0) }[side];
  const mid = pt(SHEET_WIDTH / 2, SHEET_HEIGHT / 2), reach = side === 'n' ? SHEET_HEIGHT / 2 : SHEET_WIDTH / 2, big = rough(seed + 1, 5), fine = rough(seed + 2, 4), wild = rough(seed + 3, 3);
  const grid = (): Grid => new Grid(Math.ceil(SHEET_WIDTH / STEP) + 1, Math.ceil(SHEET_HEIGHT / STEP) + 1, STEP);

  // How far up from the sea: below zero is water. The country ends in water on three sides, the others on one.
  const ground = grid().fill((x, y) => {
    const n = big(x / 900, y / 900), sea = reach - ((x - mid.x) * o.x + (y - mid.y) * o.y);
    if (scale !== 'country') return Math.min((sea - reach * (o.x ? 0.46 : 0.36)) / 900 + n * 0.3, (fine(x / 420 + 9, y / 420) + 0.63) * 1.4);
    const flank = o.x ? Math.min(y, SHEET_HEIGHT - y) : Math.min(x, SHEET_WIDTH - x);
    return Math.min((Math.min(sea, flank * 1.15) - 300) / 800 + n * 0.62, (fine(x / 420 + 9, y / 420) + 0.66) * 1.4);
  });
  const main = mainland(ground), toSea = ground.distanceTo((v) => v < 0), isLand = (p: Pt): boolean => main[ground.index(p.x, p.y)] === 1;
  const high = grid().fill((x, y) => { const up = reach + (mid.x - x) * o.x + (mid.y - y) * o.y; return up / (2 * reach) * 0.75 + wild(x / 620, y / 620) * 0.55; });
  const woods = grid().fill((x, y) => Math.min(fine(x / 330 + 50, y / 330) - (scale === 'city' ? 0.34 : 0.2), (ground.at(x, y) - 0.07) * 3));

  const view: Box = [MAP_BOX[0] + 70, MAP_BOX[1] + 80, MAP_BOX[2] - 70, MAP_BOX[3] - 60];
  const [cartouche, legend] = corners(ground);
  const fits = (p: Pt, room = 40): boolean => p.x > view[0] && p.x < view[2] && p.y > view[1] && p.y < view[3] && isLand(p) && toSea.at(p.x, p.y) >= 42
    && ![cartouche, legend].some((box) => boxesMeet(box, [p.x - room, p.y - room, p.x + room, p.y + room]));

  // Home lies by the water, with room around it for the longest journey.
  const far = Math.max(...world.schools.filter((s) => plan.tiers.includes(s.tier)).map((s) => s.km)) * plan.unit;
  const home = top(points(ground, 3).filter((p) => fits(p, 90) && toSea.at(p.x, p.y) < 190), (p) => {
    let room = 0;
    for (let a = 0; a < 24; a++) if (fits({ x: p.x + exact.cos(a * 0.262) * far * 0.9, y: p.y + exact.sin(a * 0.262) * far * 0.9 })) room++;
    return Math.min(room, 9) + rng.float(0, 1.5);
  });
  if (!home) return null;

  // Rivers come from the high ground; the first one reaches the sea at home.
  const rivers: Pt[][] = [], wet = new Uint8Array(ground.data.length);
  const shore = points(ground, 2).filter((p) => ground.at(p.x, p.y) < 0 && toSea.at(p.x, p.y) === 0 && ground.at(p.x - o.x * 46, p.y - o.y * 46) > 0), springs = points(ground, 4).filter((p) => isLand(p) && toSea.at(p.x, p.y) > 420);
  for (let i = 0; i < (scale === 'country' ? 4 : 3) && shore.length && springs.length; i++) {
    const mouth = i === 0 ? top(shore, (p) => -dist(p, home))! : rng.pick(shore), spring = top(springs, (p) => high.at(p.x, p.y) * 900 + dist(p, mouth) * 0.5 - (rivers.some((river) => distToLine(p, river) < 420) ? 2000 : 0) + rng.float(0, 300))!;
    const line = ground.way(spring, mouth, (j) => (wet[j] ? 0.5 : 1 + Math.max(0, high.data[j]) * 3 + Math.abs(fine(ground.point(j).x / 150, ground.point(j).y / 150)) * 9));
    if (!line) continue;
    const sea = line.findIndex((p, k) => k > 6 && ground.at(p.x, p.y) < -0.01), joins = line.findIndex((p) => wet[ground.index(p.x, p.y)] === 1), end = [sea < 0 ? line.length : sea + 2, joins < 0 ? line.length : joins + 1];
    const river = line.slice(0, Math.min(...end));
    if (river.length < 14) continue;
    for (const p of river) wet[ground.index(p.x, p.y)] = 1;
    rivers.push(curve(river.filter((_, k) => k % 2 === 0 || k === river.length - 1)));
  }
  const toRiver = (p: Pt): number => Math.min(9999, ...rivers.map((river) => distToLine(p, river)));

  // Lattice steps taken out, ends kept; where the smooth line would cut through a bay, the plain one stays.
  const tidy = (line: Pt[]): Pt[] => { const smooth = line.length < 5 ? line : curve(line.filter((_, i) => i % 3 === 0 || i === line.length - 1)); return smooth.every((p) => ground.at(p.x, p.y) >= 0) ? smooth : line; };

  // Who lives where: as far away as his bus ride says, on ground that suits him.
  const suits = (lay: Lay, p: Pt): number => {
    const sea = toSea.at(p.x, p.y), up = high.at(p.x, p.y);
    if (lay === 'coast') return -Math.abs(sea - 75) / 90;
    if (lay === 'river') return -Math.abs(toRiver(p) - 45) / 90;
    if (lay === 'hill') return up * 3 + Math.min(sea, 400) / 400;
    if (lay === 'wood') return Math.min(0.2, woods.at(p.x, p.y)) * 7;
    if (lay === 'plain') return -Math.abs(up - 0.3) * 2 - Math.max(0, woods.at(p.x, p.y)) * 3;
    return lay === 'rich' ? up : -toRiver(p) / 900;
  };
  const nodes: Node[] = [{ id: 'home', name: scale === 'city' ? world.district : { de: world.city, en: world.city }, lay: 'coast', home: true, x: home.x, y: home.y }];
  const schools = world.schools.filter((s) => plan.tiers.includes(s.tier)).sort((a, b) => a.km - b.km);
  for (const school of schools) {
    const apart = school.tier === 1 ? 105 : plan.apart, away = Math.max(apart, school.km * plan.unit);
    let found: Pt | null = null;
    for (const loose of [0.06, 0.14, 0.3]) {
      const spots: Pt[] = [];
      for (let a = 0; a < 90; a++) for (const r of [-1, 0, 1]) { const p = pt(home.x + exact.cos(a * 0.0698) * away * (1 + r * loose), home.y + exact.sin(a * 0.0698) * away * (1 + r * loose)); if (fits(p, school.tier === 1 ? 40 : 75) && toRiver(p) > 26 && nodes.every((n) => dist(n, p) >= Math.min(apart, n.school?.tier === 1 ? 150 : 999))) spots.push(p); }
      found = top(spots, (p) => suits(school.lay, p) + rng.float(0, 0.5));
      if (found) break;
    }
    if (!found) return null;
    nodes.push({ id: school.id, name: scale === 'city' && school.tier === 2 ? school.name : school.call, lay: school.lay, school, x: found.x, y: found.y });
  }

  // Places without a team of their own. They are on the map so that the others lie somewhere.
  const names = new Set([world.city, ...world.towns.map((t) => t.name), ...world.cities.map((t) => t.name), ...world.schools.map((s) => s.place)]);
  for (let i = 0; i < plan.villages; i++) {
    const p = top(Array.from({ length: 40 }, () => pt(rng.float(view[0], view[2]), rng.float(view[1], view[3]))).filter((q) => fits(q, 60) && toRiver(q) > 24 && nodes.every((n) => dist(n, q) > 170)), (q) => -Math.max(0, high.at(q.x, q.y) - 0.5) * 4 + rng.float(0, 1));
    if (!p) break;
    const lay: Lay = toSea.at(p.x, p.y) < 120 ? 'coast' : toRiver(p) < 120 ? 'river' : woods.at(p.x, p.y) > 0 ? 'wood' : high.at(p.x, p.y) > 0.6 ? 'hill' : 'plain', name = village(rng, lay, names);
    if (name) nodes.push({ id: `v${i}`, name: { de: name, en: name }, lay, x: p.x, y: p.y });
  }

  // Roads join everybody to the nearest neighbour who is already joined, then a few shorten the way.
  const roads: { line: Pt[]; main: boolean }[] = [], paved = new Uint8Array(ground.data.length), joined = [nodes[0]], left = nodes.slice(1), links: [Node, Node][] = [];
  while (left.length) {
    let pair: [Node, Node] = [joined[0], left[0]], best = Infinity;
    for (const a of joined) for (const b of left) { const d = dist(a, b) * (a.home ? 0.85 : 1); if (d < best) { best = d; pair = [a, b]; } }
    links.push(pair);
    joined.push(pair[1]);
    left.splice(left.indexOf(pair[1]), 1);
  }
  for (const a of nodes.filter((n) => n.school)) { const b = top(nodes.filter((n) => n !== a && n.school && !links.some((l) => l.includes(a) && l.includes(n))), (n) => -dist(a, n)); if (b && rng.bool(0.5) && !links.some((l) => l.includes(a) && l.includes(b))) links.push([a, b]); }
  const dry = (j: number): number => (main[j] ? 1 + Math.max(0, high.data[j] - 0.4) * 5 + (toSea.data[j] < 30 ? 2 : 0) + (wet[j] ? 9 : 0) : Infinity);
  for (const [a, b] of links) {
    const line = ground.way(a, b, (j) => (paved[j] ? 0.42 : dry(j) + Math.abs(wild(ground.point(j).x / 130, ground.point(j).y / 130)) * 0.9));
    if (!line) return null;
    for (const p of line) paved[ground.index(p.x, p.y)] = 1;
    roads.push({ line: tidy([a, ...line.slice(1, -1), b]), main: !!(a.school || a.home) && !!(b.school || b.home) });
  }

  // The railway runs from home to the three farthest ends.
  const routes: Route[] = [], ends = nodes.filter((n) => n.school && n.school.tier !== 1).sort((a, b) => dist(b, home) - dist(a, home)), termini: Node[] = [], tracked = new Uint8Array(ground.data.length);
  for (const end of ends) if (termini.length < 3 && termini.every((t) => dist(t, end) > 620)) termini.push(end);
  for (const end of termini) {
    const line = ground.way(home, end, (j) => (tracked[j] ? 0.35 : dry(j) * 1.1 + (paved[j] ? 1.6 : 0)));
    if (!line) continue;
    for (const p of line) tracked[ground.index(p.x, p.y)] = 1;
    routes.push({ look: scale === 'city' ? 'tram' : 'train', line: tidy([home, ...line.slice(1, -1), end]) });
  }
  const landing = (p: Pt): Pt | null => top(shore.filter((q) => dist(p, q) < 260), (q) => -dist(p, q)), from = landing(home), port = top(nodes.filter((n) => !n.home && toSea.at(n.x, n.y) < 150 && dist(n, home) > 500 && landing(n)), (n) => dist(n, home));
  if (from && port) { const line = ground.way(from, landing(port)!, (j) => (ground.data[j] < 0.01 ? 1 + Math.max(0, 1 - toLandOf(j) / 90) * 3 : Infinity)); if (line && line.length > 12) routes.push({ look: 'ferry', line: curve(line.filter((_, i) => i % 3 === 0 || i === line.length - 1)) }); }
  function toLandOf(j: number): number { return -Math.max(-1, ground.data[j]) * 900; }

  // Print: sea, land, the parts of the land, woods and hills, then lines, then what stands.
  draft.area('water', [[pt(0, 0), pt(SHEET_WIDTH, 0), pt(SHEET_WIDTH, SHEET_HEIGHT), pt(0, SHEET_HEIGHT)]]);
  const coast = ground.rings(0).map((ring) => curve(ring.filter((_, i) => i % 2 === 0)));
  if (coast.length) draft.area('land', coast, 2);
  const parts = scale === 'region' ? [] : scale === 'city' ? nodes.filter((n) => n.home || n.school?.tier === 2) : [nodes[0], ...spread(nodes.filter((n) => n.school), 5)];
  const spots = parts.length ? Array.from(ground.data, (_, j) => draft.warp(ground.point(j))) : [], frayed = parts.length && scale === 'city' ? spots.map((_, j) => { const p = ground.point(j); return big(p.x / 200, p.y / 200) * 130; }) : [];
  parts.forEach((part, i) => {
    const mine = grid();
    for (let j = 0; j < mine.data.length; j++) {
      const own = dist(spots[j], part);
      let other = Infinity;
      for (const p of parts) if (p !== part) other = Math.min(other, dist(spots[j], p));
      mine.data[j] = Math.min((other - own) / 400, ground.data[j], frayed.length ? (440 - own + frayed[j]) / 400 : 9);
    }
    const rings = mine.rings(0).map((ring) => curve(ring.filter((_, k) => k % 2 === 0)));
    if (!rings.length) return;
    draft.area(TINTS[i % TINTS.length], rings);
    for (const ring of rings) draft.line('border', [...ring, ring[0]], scale === 'city' ? 2 : 4);
  });
  // Fields in strips, each group turned its own way.
  for (let i = 0; i < 130; i++) {
    const p = pt(rng.float(view[0], view[2]), rng.float(view[1], view[3])), turn = rng.float(0, Math.PI), wide = rng.float(26, 46), long = rng.float(90, 170), count = rng.int(2, 5);
    if (scale === 'country' || !isLand(p) || toSea.at(p.x, p.y) < 190 || woods.at(p.x, p.y) > -0.08 || high.at(p.x, p.y) > 0.72 || nodes.some((n) => dist(n, p) < (scale === 'city' ? 560 : 210)) || rivers.some((r) => nearLine(p, r, 130)) || roads.some((r) => nearLine(p, r.line, 130))) continue;
    for (let k = 0; k < count; k++) draft.area((['field-a', 'field-b', 'field-c', 'field-d'] as const)[rng.int(0, 3)], [draft.bent(slab(pt(p.x - exact.sin(turn) * (k - count / 2) * wide, p.y + exact.cos(turn) * (k - count / 2) * wide), turn, long, wide - 3))]);
  }
  for (const ring of woods.rings(0)) if (ring.length > 14) draft.area('forest', [curve(ring.filter((_, i) => i % 2 === 0))]);
  for (const ring of coast) { draft.line('coast', [...ring, ring[0]], 3); }
  for (const river of rivers) draft.line('river', river, scale === 'city' ? 26 : 9);
  for (const road of roads) draft.line(road.main && scale !== 'city' ? 'highway' : 'road', road.line, road.main ? 9 : 5);
  for (const road of roads) for (const river of rivers) for (const p of meets(road.line, river)) { const a = nearAngle(road.line, p); draft.line('bridge', [pt(p.x - exact.cos(a) * 24, p.y - exact.sin(a) * 24), pt(p.x + exact.cos(a) * 24, p.y + exact.sin(a) * 24)], road.main ? 13 : 9); }
  for (const route of routes) draft.line(route.look === 'ferry' ? 'ferry' : scale === 'city' ? 'tram' : 'rail', route.line, route.look === 'ferry' ? 3 : 4);

  // Lettering of the schools comes first, because every one of them must be readable.
  for (const box of [cartouche, legend]) set.keep(box);
  for (const n of nodes) set.keep([n.x - 17, n.y - 17, n.x + 17, n.y + 17]);
  for (const n of [...nodes].filter((x) => x.home || x.school).sort((a, b) => Number(!!b.home) - Number(!!a.home) || (b.school?.tier ?? 9) - (a.school?.tier ?? 9) || a.y - b.y)) {
    const look = n.home ? 'capital' : 'town';
    if (![n.home ? 46 : n.school?.tier === 1 ? 27 : 36, 30, 25, 22].some((size) => set.beside(n.name, look, size, n, 24))) return null;
  }
  const clear = (p: Pt, room: number): boolean => nodes.every((n) => dist(n, p) > room) && ![...roads, ...routes].some((r) => nearLine(p, r.line, room * 0.55)) && !rivers.some((r) => nearLine(p, r, room * 0.55));
  const standing: Box[] = [];
  const stand = (box: Box): boolean => { if (standing.some((other) => boxesMeet(box, other)) || [cartouche, legend].some((other) => boxesMeet(box, other)) || set.placed.some((l) => boxesMeet(box, l.box))) return false; standing.push(box); return true; };
  for (const n of nodes) {
    const urban = scale === 'city', count = n.home ? 46 : urban ? (n.school?.tier === 1 ? 10 : 52) : n.school ? 24 : 7, wide = urban ? (n.school?.tier === 1 ? 80 : 300) : n.home ? 110 : n.school ? 80 : 46, size = urban ? 30 : 15, turn = rng.float(-0.5, 0.5);
    const kind = HOUSES[n.lay === 'works' ? 'halls' : n.lay === 'rich' ? 'villas' : n.lay === 'town' || n.home ? 'blocks' : 'rows'];
    for (let i = 0, built = 0; i < count * 5 && built < count; i++) {
      const a = rng.float(0, Math.PI * 2), r = 24 + wide * Math.sqrt(rng.float(0, 1)), p = pt(n.x + exact.cos(a) * r, n.y + exact.sin(a) * r), long = size * rng.float(0.8, 1.7), deep = size * rng.float(0.6, 0.9);
      if (!isLand(p) || toSea.at(p.x, p.y) < size || rivers.some((l) => nearLine(p, l, size + 8)) || roads.some((l) => nearLine(p, l.line, size * 0.8)) || !stand([p.x - long * 0.55, p.y - long * 0.55, p.x + long * 0.55, p.y + long * 0.55])) continue;
      const shrinkBy = urban ? 1 : 0.5, thing = draft.houseOn(slab(p, turn + (rng.bool(0.5) ? Math.PI / 2 : 0), long, deep), kind);
      thing.high = thing.high! * shrinkBy; thing.rise = thing.rise! * shrinkBy;
      built++;
    }
  }
  for (let i = 0; i < 260; i++) {
    const p = pt(rng.float(view[0], view[2]), rng.float(view[1], view[3])), up = high.at(p.x, p.y), steep = scale === 'country' && up > 0.66, size = steep ? rng.float(46, 92) : rng.float(28, 54);
    if (up < (scale === 'city' ? 0.78 : 0.56) || !isLand(p) || toSea.at(p.x, p.y) < 110 || !clear(p, 70) || !stand([p.x - size, p.y - size * 0.9, p.x + size, p.y + 6])) continue;
    draft.other(steep ? 'mountain' : 'hill', p, size, size * (steep ? 0.95 : 0.42));
  }
  for (let i = 0; i < 1500; i++) {
    const p = pt(rng.float(view[0], view[2]), rng.float(view[1], view[3]));
    if (woods.at(p.x, p.y) > 0.02 && isLand(p) && clear(p, 26) && stand([p.x - 9, p.y - 16, p.x + 9, p.y + 2])) draft.sprite(rng.pick(['tree-a', 'tree-b', 'tree-c', 'tree-d']), p, rng.float(10, 16));
  }

  for (const n of nodes.filter((x) => !x.home && !x.school)) set.beside(n.name, 'note', 23, n, 15);
  const open = top(points(ground, 6).filter((p) => ground.at(p.x, p.y) < -0.05 && p.x > view[0] + 300 && p.x < view[2] - 300 && p.y > view[1] + 60 && p.y < view[3] - 60), (p) => -ground.at(p.x, p.y));
  if (open) for (const size of [68, 52, 40]) if (set.beside(rng.pick([...(scale === 'city' ? WATER_WORDS.bay : WATER_WORDS.sea)]), 'water', size, open, 10)) break;
  rivers.forEach((river, i) => { const name = WATER_WORDS.river[(hash32(`${world.seed}|river`) + i) % WATER_WORDS.river.length], text = { de: name, en: name }; for (const at of [0.35, 0.55, 0.2, 0.75]) if (set.set(text, 'water', 26, lift(river, 16), at)) break; });
  if (scale !== 'city') { const peak = top(draft.things.filter((t) => t.look === 'mountain' || t.look === 'hill'), (t) => high.at(t.x, t.y)); if (peak) set.beside(rng.pick([...(scale === 'country' ? WATER_WORDS.range : WATER_WORDS.hill)]), 'range', 34, peak, 30); }
  if (scale === 'country') parts.forEach((part, i) => { const text = { de: world.regions[i], en: world.regions[i] }; for (const size of [40, 32, 26]) if (set.beside(text, 'state', size, { x: part.x, y: part.y + 60 }, 60) ?? set.beside(text, 'state', size, { x: part.x, y: part.y - 90 }, 80)) break; });
  for (const note of rng.shuffle([...NOTES[scale]]).slice(0, 4)) for (let k = 0; k < 8; k++) { const p = pt(rng.float(view[0], view[2]), rng.float(view[1], view[3])); if (isLand(p) && clear(p, 60) && set.beside(note, 'note', 24, p, 10)) break; }

  const places: Place[] = nodes.map((n) => ({
    id: n.id, name: n.name, x: n.x, y: n.y, kind: n.home ? 'home' : n.school ? (scale === 'city' ? 'school' : scale === 'region' ? 'town' : 'city') : 'town', ground: n.school?.ground,
    way: n.school ? tidy([home, ...(ground.way(home, n, (j) => (paved[j] ? 0.4 : dry(j) * 3)) ?? []).slice(1, -1), n]) : undefined,
  }));
  return {
    scale, seed, number: plan.number, places, routes, cartouche, legend, smoke: [], areas: draft.areas, lines: draft.lines, things: draft.sorted(), letters: set.placed,
    title: scale === 'city' ? { de: world.city, en: world.city } : scale === 'region' ? { de: world.region, en: world.region } : { de: world.country, en: world.country },
    subtitle: { city: { de: 'Stadtplan', en: 'City map' }, region: { de: 'Umland mit Busverbindungen', en: 'Region with bus routes' }, country: { de: 'Das ganze Land', en: 'The whole country' } }[scale],
    isWater: (x, y) => ground.at(x, y) < 0, km: (a, b) => dist(a, b) / plan.unit,
  };
}

const pt = (x: number, y: number): Pt => ({ x, y });

function top<T>(list: readonly T[], score: (item: T) => number): T | null {
  let best: T | null = null, most = -Infinity;
  for (const item of list) { const value = score(item); if (value > most) { most = value; best = item; } }
  return best;
}

/** Every n-th point of the lattice in both directions. */
function points(grid: Grid, every: number): Pt[] {
  const out: Pt[] = [];
  for (let r = 0; r < grid.rows; r += every) for (let c = 0; c < grid.cols; c += every) out.push(grid.point(r * grid.cols + c));
  return out;
}

/** Marks the largest piece of land, so that nobody lives on an island without a road. */
function mainland(grid: Grid): Uint8Array {
  const seen = new Int32Array(grid.data.length), n = grid.cols;
  let best = 0, most = 0, mark = 0;
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || grid.data[start] < 0) continue;
    const queue = [start];
    seen[start] = ++mark;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k], c = i % n;
      for (const j of [c > 0 ? i - 1 : -1, c < n - 1 ? i + 1 : -1, i - n, i + n]) if (j >= 0 && j < seen.length && !seen[j] && grid.data[j] >= 0) { seen[j] = mark; queue.push(j); }
    }
    if (queue.length > most) { most = queue.length; best = mark; }
  }
  return Uint8Array.from(seen, (m) => (m === best && best ? 1 : 0));
}

/** The two corners with the most water, for the title and the legend. */
function corners(ground: Grid): [Box, Box] {
  const boxes = (wide: number, tall: number): Box[] => [[MAP_BOX[0] + 30, MAP_BOX[1] + 30], [MAP_BOX[2] - 30 - wide, MAP_BOX[1] + 30], [MAP_BOX[0] + 30, MAP_BOX[3] - 30 - tall], [MAP_BOX[2] - 30 - wide, MAP_BOX[3] - 30 - tall]].map(([x, y]) => [x, y, x + wide, y + tall]);
  const water = (box: Box): number => { let sum = 0; for (let x = box[0]; x < box[2]; x += 60) for (let y = box[1]; y < box[3]; y += 60) if (ground.at(x, y) < 0) sum++; return sum; };
  const title = top(boxes(820, 250), water)!, legend = top(boxes(560, 400).filter((box) => !boxesMeet(box, title)), water)!;
  return [title, legend];
}

/** Places that lie far from each other, starting with the first. */
function spread<T extends Pt>(list: T[], count: number): T[] {
  const out: T[] = [];
  while (out.length < Math.min(count, list.length)) out.push(top(list.filter((x) => !out.includes(x)), (x) => (out.length ? Math.min(...out.map((y) => dist(x, y))) : 0))!);
  return out;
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

function nearLine(p: Pt, line: readonly Pt[], room: number): boolean {
  for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i]; if (Math.min(a.x, b.x) - room < p.x && Math.max(a.x, b.x) + room > p.x && Math.min(a.y, b.y) - room < p.y && Math.max(a.y, b.y) + room > p.y && distToSegment(p, a, b) < room) return true; }
  return false;
}

function meets(a: readonly Pt[], b: readonly Pt[]): Pt[] {
  const out: Pt[] = [], whole = boxOf(b, 4);
  for (let i = 1; i < a.length; i++) {
    const box = boxOf([a[i - 1], a[i]], 2);
    if (!boxesMeet(box, whole)) continue;
    for (let k = 1; k < b.length; k++) { const p = crossing(a[i - 1], a[i], b[k - 1], b[k]); if (p && !out.some((q) => dist(p, q) < 40)) out.push(p); }
  }
  return out;
}

function nearAngle(line: readonly Pt[], p: Pt): number {
  const at = top(line.slice(1).map((b, i) => [line[i], b] as const), ([a, b]) => -distToSegment(p, a, b))!;
  return exact.atan2(at[1].y - at[0].y, at[1].x - at[0].x);
}

/** The same line a little above itself, for a name that follows it. */
function lift(line: readonly Pt[], by: number): Pt[] {
  const total = lengthOf(line), count = Math.max(2, Math.round(total / 60));
  return Array.from({ length: count + 1 }, (_, i) => { const p = along(line, (total * i) / count); return mix(p, pt(p.x, p.y - by), 1); });
}
