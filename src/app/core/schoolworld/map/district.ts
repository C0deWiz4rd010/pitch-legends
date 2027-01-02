import * as exact from '../exact';
import { NOTES, PLACE_WORDS, QUARTER_WORDS, WATER_WORDS } from '../../../data/story-mode/atlas-words';
import { STREET_NAMES, StreetTheme } from '../../../data/story-mode/street-names';
import { hash32 } from '../../visual-identity';
import { Rng } from '../../util';
import { Grain, HOUSES, close, divide, fill, pitch, spot } from './blocks';
import { Draft } from './build';
import { LetterCase } from './letters';
import { Box, Cell, Pt, area, boxOf, boxesMeet, centre, crossing, cut, dist, distToLine, frame, inside, mix, shrink, slab } from './shapes';
import { BothWords, MAP_BOX, PitchGround, Place, PlaceKind, Route, SHEET_HEIGHT, SHEET_WIDTH, Sheet } from './sheet';

export interface SchoolBrief {
  id: string;
  name: BothWords;
  own?: boolean;
  ground: PitchGround;
  /** The quarter it would like to stand in. */
  grain?: StreetTheme;
}

export interface DistrictBrief {
  seed: number;
  name: BothWords;
  number: number;
  schools: readonly SchoolBrief[];
}

interface Quarter { cell: Cell; grain: Grain; deep: number; own: boolean }
interface Plot { ring: Pt[]; grain: Grain; free: boolean }

const KM_PER_UNIT = 0.0011;

/** The streets around a school, from the harbour to the last stop of the tram. */
export function districtSheet(brief: DistrictBrief): Sheet {
  const rng = new Rng(hash32(`${brief.seed}|district-map-v1`)), draft = new Draft(brief.seed, rng), set = new LetterCase();
  const side = rng.pick(['n', 'e', 'w', 's', 'n'] as const), upright = side === 'n' || side === 's', tilt = rng.float(-0.13, 0.13);
  const out = { n: -Math.PI / 2, s: Math.PI / 2, e: 0, w: Math.PI }[side] + tilt, o = { x: exact.cos(out), y: exact.sin(out) }, t = { x: -o.y, y: o.x };
  const mid = { x: SHEET_WIDTH / 2, y: SHEET_HEIGHT / 2 }, reach = (upright ? SHEET_HEIGHT : SHEET_WIDTH) / 2, half = (upright ? SHEET_WIDTH : SHEET_HEIGHT) / 2;
  const shore = reach * rng.float(0.54, 0.63) * (upright ? 1 : 1.08), at = (deep: number, lateral: number): Pt => ({ x: mid.x + o.x * (shore - deep) + t.x * lateral, y: mid.y + o.y * (shore - deep) + t.y * lateral });
  const depthOf = (p: Pt): number => shore - ((p.x - mid.x) * o.x + (p.y - mid.y) * o.y), lateralOf = (p: Pt): number => (p.x - mid.x) * t.x + (p.y - mid.y) * t.y;
  const far = shore + reach, along = out + Math.PI / 2;

  // Land, harbour basins and the canal.
  const world: Cell = { ring: [{ x: -260, y: -260 }, { x: SHEET_WIDTH + 260, y: -260 }, { x: SHEET_WIDTH + 260, y: SHEET_HEIGHT + 260 }, { x: -260, y: SHEET_HEIGHT + 260 }], gap: [0, 0, 0, 0] };
  let land = pick(cut(world, at(0, 0), along, 0), (c) => depthOf(centre(c.ring)) > 0);
  const canals: { line: [Pt, Pt]; wide: number }[] = [];
  const ways = upright ? [-0.52, rng.float(-0.04, 0.1), 0.56] : [-0.34, 0.36];
  const radials = ways.map((share) => ({ p: at(0, (share + rng.float(-0.05, 0.05)) * half * 1.05), angle: out + rng.float(-0.1, 0.1) }));
  if (rng.bool(0.7)) {
    const gapAt = rng.int(0, ways.length - 2), share = (ways[gapAt] + ways[gapAt + 1]) / 2 + rng.float(-0.05, 0.05), wide = rng.float(46, 62), p = at(0, share * half * 1.05), angle = out + rng.float(-0.16, 0.16);
    const strip = takeStrip(land, p, angle, wide);
    if (strip) { land = strip.rest; canals.push({ line: strip.line, wide }); }
  }
  const strandWidth = rng.float(190, 240), docks: Cell[] = [], basins: Cell[] = [], inland: Cell[] = [], cranes: Pt[] = [];
  for (const piece of land) {
    const done = cut(piece, at(strandWidth, 0), along + rng.float(-0.02, 0.02), 13);
    if (!done) { inland.push(piece); continue; }
    const [strip, rest] = depthOf(centre(done.left.ring)) < depthOf(centre(done.right.ring)) ? [done.left, done.right] : [done.right, done.left];
    inland.push(rest);
    const parts = divide(draft, strip, strandWidth * 420, 0, [], 0.05);
    parts.forEach((part, i) => {
      if (parts.length > 2 && i % 3 === 1) {
        const inner = pick(cut(part, at(strandWidth * 0.72, 0), along, 13), (c) => depthOf(centre(c.ring)) < strandWidth * 0.72);
        basins.push(...inner);
        docks.push(...pick(cut(part, at(strandWidth * 0.72, 0), along, 0), (c) => depthOf(centre(c.ring)) >= strandWidth * 0.72));
      } else docks.push(part);
    });
  }
  const ground: Cell[] = [...docks, ...inland];

  // The railway, then the big roads, each one cut through everything.
  const railAt = far * rng.float(0.5, 0.6), railAngle = along + rng.float(-0.09, 0.09), railWide = 46, rails: [Pt, Pt][] = [];
  const pieces: Cell[] = [];
  for (const piece of inland) {
    const strip = takeStrip([piece], at(railAt, 0), railAngle, railWide);
    if (strip) { pieces.push(...strip.rest); rails.push(strip.line); } else pieces.push(piece);
  }
  const rail = span(rails.flat(), t);
  const roads: { line: [Pt, Pt]; tram: boolean }[] = [], tramRoad = rng.int(0, radials.length - 1);
  let quarters = pieces;
  const slice = (p: Pt, angle: number, gap: number, tram: boolean): void => {
    const seams: Pt[] = [], next: Cell[] = [];
    for (const cell of quarters) { const done = cut(cell, p, angle, gap); if (done) { next.push(done.left, done.right); seams.push(...done.seam); } else next.push(cell); }
    quarters = next;
    if (seams.length) roads.push({ line: span(seams, { x: exact.cos(angle), y: exact.sin(angle) }), tram });
  };
  radials.forEach((road, i) => slice(road.p, road.angle, i === tramRoad ? 19 : 15, i === tramRoad));
  for (const share of upright ? [0.34, 0.79] : [0.3, 0.44, 0.8]) slice(at(far * (share + rng.float(-0.03, 0.03)), 0), along + rng.float(-0.09, 0.09), 14, false);

  // What each quarter is like follows from where it lies.
  const tramLine = roads.find((road) => road.tram)!.line;
  const view: Box = [MAP_BOX[0] + 30, MAP_BOX[1] + 30, MAP_BOX[2] - 30, MAP_BOX[3] - 30];
  const corner = corners(side, rng);
  const shown = (ring: readonly Pt[], grow = 0): boolean => { const box = boxOf(ring.map(draft.warp), grow); return box[0] > view[0] && box[1] > view[1] && box[2] < view[2] && box[3] < view[3] && !boxesMeet(box, corner.title) && !boxesMeet(box, corner.legend); };
  const list: Quarter[] = quarters.map((cell) => ({ cell, grain: 'blocks' as Grain, deep: depthOf(centre(cell.ring)) / far, own: false }));
  const visible = list.filter((q) => { const c = draft.warp(centre(q.cell.ring)); return c.x > view[0] && c.x < view[2] && c.y > view[1] && c.y < view[3]; });
  const home = best(visible.filter((q) => Math.abs(area(q.cell.ring)) > 150_000), (q) => q.deep * 2 - distToLine(centre(q.cell.ring), tramLine) / 1400 + (shown(frameBox(q.cell.ring)) ? 1 : 0)) ?? visible[0];
  home.own = true;
  home.grain = 'rows';
  const byDeep = rng.shuffle(visible.filter((q) => q !== home));
  const claim = (grain: Grain, score: (q: Quarter) => number): void => { const q = best(byDeep.filter((x) => x.grain === 'blocks'), score); if (q) q.grain = grain; };
  claim('old', (q) => -q.deep - Math.abs(lateralOf(centre(q.cell.ring))) / 3000);
  claim('works', (q) => -distToLine(centre(q.cell.ring), rail) / 300 + q.deep);
  claim('gardens', (q) => q.deep + rng.float(0, 0.3));
  claim('tower', (q) => q.deep * 0.5 + rng.float(0, 0.5));
  if (byDeep.length > 7) claim('villas', (q) => Math.abs(lateralOf(centre(q.cell.ring))) / 1500 + rng.float(0, 0.4));
  if (byDeep.length > 9) claim('rows', (q) => q.deep + rng.float(0, 0.4));
  for (const q of list) if (!visible.includes(q)) q.grain = q.deep > 0.75 ? 'fields' : rng.pick(['blocks', 'rows', 'gardens'] as const);

  // Streets and blocks.
  draft.area('water', [[{ x: 0, y: 0 }, { x: SHEET_WIDTH, y: 0 }, { x: SHEET_WIDTH, y: SHEET_HEIGHT }, { x: 0, y: SHEET_HEIGHT }]]);
  for (const cell of ground) draft.area('land', [draft.bent(cell.ring)]);
  for (const cell of ground) draft.line('quay', close(draft.bent(cell.ring)), 2.2);
  const plots: Plot[] = [], lanes: { seam: [Pt, Pt]; theme: StreetTheme; wide: number }[] = [];
  const SIZE: Record<Grain, number> = { old: 6200, blocks: 15500, rows: 15000, tower: 68000, gardens: 24000, villas: 24000, works: 52000, park: 1e9, fields: 60000, docks: 1e9 };
  for (const q of list) {
    const big: [Pt, Pt][] = [];
    for (const part of divide(draft, q.cell, 104_000, 12, big)) {
      const ring = shrink(part.ring, part.gap.map((g) => g + 3));
      if (ring) plots.push({ ring, grain: q.grain, free: shown(part.ring, 6) });
    }
    for (const seam of big) lanes.push({ seam, theme: q.grain in STREET_NAMES ? (q.grain as StreetTheme) : 'rows', wide: 24 });
  }

  // Places first: the schools with their pitches, then everything the story visits.
  const places: Place[] = [], smoke: Pt[] = [], taken = new Set<Plot>(), routes: Route[] = [];
  const add = (kind: PlaceKind, p: Pt, name: BothWords, over: Partial<Place> = {}): Place => { const q = draft.warp(p), place: Place = { id: `${kind}-${places.length}`, kind, name, x: q.x, y: q.y, ...over }; places.push(place); set.keep([q.x - 34, q.y - 40, q.x + 34, q.y + 14]); return place; };
  const roomy = (plot: Plot, long: number, wide: number): boolean => { const f = frame(plot.ring); return plot.free && !taken.has(plot) && f.long >= long && f.wide >= wide && Math.abs(area(plot.ring)) > f.long * f.wide * 0.62; };
  const ownCell = home.cell.ring;
  for (const school of [...brief.schools].sort((a, b) => Number(!!b.own) - Number(!!a.own))) {
    const options = plots.filter((plot) => roomy(plot, 250, 196) && !!layout(plot.ring, !!school.own));
    const plot = best(options, (x) => {
      const c = centre(x.ring), near = places.length ? Math.min(...places.map((p) => dist(p, draft.warp(c)))) : 900;
      return (school.own ? (inside(ownCell, c.x, c.y) ? 4 : 0) - distToLine(c, tramLine) / 400 + depthOf(c) / far : Math.min(near, 900) / 300 + (x.grain === school.grain ? 1.6 : 0)) + Math.min(frame(x.ring).wide, 260) / 260;
    });
    if (!plot) continue;
    taken.add(plot);
    campus(draft, plot.ring, school, add, routes);
  }
  const other = (kind: PlaceKind, grains: readonly Grain[], long: number, wide: number, build: (ring: Pt[], name: BothWords) => Pt | null): void => {
    const plot = best(plots.filter((x) => roomy(x, long, wide) && (!grains.length || grains.includes(x.grain))), (x) => Math.min(700, Math.min(...places.map((p) => dist(p, draft.warp(centre(x.ring)))))) / 700 - Math.abs(area(x.ring)) / 400_000 + rng.float(0, 0.3));
    if (!plot) return;
    const name = rng.pick([...PLACE_WORDS[kind]]), p = build(plot.ring, name);
    if (!p) return;
    taken.add(plot);
    add(kind, p, name);
  };
  other('park', ['blocks', 'rows', 'villas', 'old'], 180, 150, (ring) => { fill(draft, ring, 'park'); return frame(ring).c; });
  other('market', ['old'], 120, 90, (ring) => square(draft, ring));
  other('church', ['old', 'blocks', 'villas'], 120, 90, (ring) => church(draft, ring));
  other('hall', ['blocks', 'works', 'rows', 'tower'], 120, 90, (ring) => hallPlot(draft, ring));
  other('depot', ['works', 'blocks', 'rows'], 150, 100, (ring) => depot(draft, ring));
  other('cage', ['tower', 'blocks', 'works'], 120, 100, (ring) => cage(draft, ring));
  other('workshop', ['works', 'blocks', 'rows'], 110, 90, (ring) => { fill(draft, ring, 'works'); return frame(ring).c; });
  for (const plot of plots) {
    if (taken.has(plot)) continue;
    const seams: [Pt, Pt][] = [];
    for (const part of divide(draft, { ring: plot.ring, gap: plot.ring.map(() => 0) }, SIZE[plot.grain], plot.grain === 'old' ? 8.5 : plot.grain === 'gardens' ? 5 : 10.5, seams)) {
      const block = shrink(part.ring, part.gap.map((g) => (g ? g + 2 : 0)));
      if (block) fill(draft, block, plot.grain);
    }
    for (const seam of seams) lanes.push({ seam, theme: plot.grain in STREET_NAMES ? (plot.grain as StreetTheme) : 'rows', wide: 20 });
  }
  for (const cell of docks) {
    const ring = shrink(cell.ring, cell.gap.map((g) => g + 4));
    if (!ring) continue;
    fill(draft, ring, 'docks');
    const f = frame(ring);
    for (let k = -1; k <= 1; k++) { const p = { x: f.c.x + t.x * k * 130, y: f.c.y + t.y * k * 130 }, edge = { x: p.x + o.x * (depthOf(p) - 20), y: p.y + o.y * (depthOf(p) - 20) }; if (inside(cell.ring, edge.x, edge.y) && Math.abs(k * 130) < f.long / 2 - 20 && rng.bool(0.75)) cranes.push(edge); }
  }
  for (const p of cranes) draft.other('crane', draft.warp(p), 22, rng.float(64, 86), { angle: o.x > 0.5 || (Math.abs(o.x) < 0.5 && rng.bool(0.5)) ? 1 : -1 });
  const pier = best(docks.filter((c) => shown(c.ring, -40)), (c) => Math.abs(area(c.ring)) / 1e5 + rng.float(0, 1));
  if (pier) { const c = centre(pier.ring); add('harbour', { x: c.x + o.x * (depthOf(c) - 26), y: c.y + o.y * (depthOf(c) - 26) }, rng.pick([...PLACE_WORDS.harbour])); }
  for (const kind of ['gardens', 'kiosk', 'library', 'bakery', 'office'] as const) {
    const grains: readonly Grain[] = kind === 'gardens' ? ['gardens'] : kind === 'office' || kind === 'library' ? ['old', 'blocks', 'villas'] : ['blocks', 'rows', 'tower', 'old'];
    const plot = best(plots.filter((x) => x.free && !taken.has(x) && grains.includes(x.grain)), (x) => Math.min(600, ...places.map((p) => dist(p, draft.warp(centre(x.ring))))) + rng.float(0, 200));
    if (plot) { taken.add(plot); const ring = plot.ring, i = rng.int(0, ring.length - 1); add(kind, kind === 'gardens' ? centre(ring) : mix(mix(ring[i], ring[(i + 1) % ring.length], 0.5), centre(ring), 0.12), rng.pick([...PLACE_WORDS[kind]])); }
  }

  // Lines over the ground: railway, tram, bridges.
  const railLine = draft.bent(rail, 40, false);
  draft.area('rail', [draft.bent(slab(mix(rail[0], rail[1], 0.5), exact.atan2(rail[1].y - rail[0].y, rail[1].x - rail[0].x), dist(rail[0], rail[1]), railWide - 4), 40)], 0.9);
  for (const by of [-11, 0, 11]) draft.line('rail', shift(railLine, by), 5);
  routes.push({ look: 'train', line: railLine });
  const stop = best([0.3, 0.42, 0.55, 0.68].map((k) => mix(rail[0], rail[1], k)).filter((p) => shown([p], 60) && !canals.some((c) => distToLine(p, c.line) < 120) && !places.some((q) => q.ring && (inside(q.ring, draft.warp(p).x, draft.warp(p).y) || distToLine(draft.warp(p), close(q.ring)) < 95)) && !roads.some((r) => distToLine(p, r.line) < 90)), (p) => Math.min(...places.map((q) => dist(q, draft.warp(p)))));
  if (stop) { const angle = exact.atan2(rail[1].y - rail[0].y, rail[1].x - rail[0].x); draft.slab({ x: stop.x - exact.sin(angle) * 34, y: stop.y + exact.cos(angle) * 34 }, angle, 96, 24, HOUSES.stores, { high: 20 }); draft.slab({ x: stop.x + exact.sin(angle) * 2, y: stop.y - exact.cos(angle) * 2 }, angle, 120, 7, HOUSES.sheds, { high: 9, rise: 2, roof: 'flat', tint: 6 }); add('station', { x: stop.x - exact.sin(angle) * 34, y: stop.y + exact.cos(angle) * 34 }, rng.pick([...PLACE_WORDS.station])); }
  const strips = [...canals.map((c) => ({ line: c.line, wide: c.wide })), { line: rail, wide: railWide }];
  for (const road of roads) for (const strip of strips) {
    const hit = crossing(road.line[0], road.line[1], strip.line[0], strip.line[1]);
    if (!hit) continue;
    const angle = exact.atan2(road.line[1].y - road.line[0].y, road.line[1].x - road.line[0].x), long = strip.wide / 2 + 14;
    draft.line('bridge', draft.bent([{ x: hit.x - exact.cos(angle) * long, y: hit.y - exact.sin(angle) * long }, { x: hit.x + exact.cos(angle) * long, y: hit.y + exact.sin(angle) * long }], 20, false), road.tram ? 36 : 28);
  }
  for (const canal of canals) { const hit = crossing(rail[0], rail[1], canal.line[0], canal.line[1]); if (hit) { const a = exact.atan2(rail[1].y - rail[0].y, rail[1].x - rail[0].x), l = canal.wide / 2 + 10; const over = draft.bent([{ x: hit.x - exact.cos(a) * l, y: hit.y - exact.sin(a) * l }, { x: hit.x + exact.cos(a) * l, y: hit.y + exact.sin(a) * l }], 20, false); draft.line('bridge', over, railWide); for (const by of [-11, 0, 11]) draft.line('rail', shift(over, by), 5); } }
  const own = places.find((p) => p.kind === 'home');
  if (own) {
    const start = tramLine[0], end = tramLine[1], water = depthOf(start) < depthOf(end) ? start : end, last = project(unwarpNear(draft, own), tramLine);
    const line = draft.bent([water, last], 36, false);
    draft.line('tram', line, 6);
    const loop = routes.find((r) => r.look === 'tram');
    if (loop) { const near = loop.line.reduce((a, p) => (dist(p, line[line.length - 1]) < dist(a, line[line.length - 1]) ? p : a)); draft.line('tram', [line[line.length - 1], near], 6); loop.line = [...line, ...rotateTo(loop.line, near)]; }
  }
  for (const road of roads) avenue(draft, road.line, road.tram ? 23 : 19, strips);

  // Life on the water.
  const isWater = (x: number, y: number): boolean => !ground.some((cell) => inside(draftRing(draft, cell), x, y));
  for (let i = 0; i < 26; i++) {
    const p = { x: rng.float(view[0] + 60, view[2] - 60), y: rng.float(view[1] + 60, view[3] - 60) };
    if (![[-60, 0], [60, 0], [0, 0], [0, -30], [0, 24]].every(([dx, dy]) => isWater(p.x + dx, p.y + dy)) || hits(p, corner.title, 50) || hits(p, corner.legend, 50) || draft.things.some((x) => x.sprite?.startsWith('ship') && dist(x, p) < 150)) continue;
    draft.sprite(rng.pick(['ship-freighter', 'ship-tug', 'ship-cutter', 'ship-sail', 'ship-sail']), p, rng.float(26, 40), { angle: rng.bool(0.5) ? 1 : -1 });
  }
  const berth = places.find((p) => p.kind === 'harbour');
  if (berth) { const away = { x: berth.x + o.x * 700 + t.x * 500, y: berth.y + o.y * 700 + t.y * 500 }, line = bend(berth, { x: berth.x + o.x * 240, y: berth.y + o.y * 240 }, away); draft.line('ferry', line, 2); routes.push({ look: 'ferry', line }); }

  // Lettering: water, quarters, places, streets, and last the remarks.
  set.keep(corner.title); set.keep(corner.legend);
  for (const place of places) if (place.ring) set.keep(boxOf(place.ring));
  const sea = at(-(reach - shore) * 0.5, (corner.titleSide === 'start' ? 0.3 : -0.3) * half), seaName = rng.pick([...WATER_WORDS.bay]);
  for (const by of [0, 0.2, -0.2, 0.4, -0.4]) { const c = { x: sea.x + t.x * by * half, y: sea.y + t.y * by * half }; if (set.set(seaName, 'water', 50, arc(c, upright ? 0 : 1.2, 900, 60))) break; }
  for (const canal of canals) { const name = rng.pick([...WATER_WORDS.canal]), line = draft.bent(canal.line, 40, false); for (const k of [0.3, 0.5, 0.7, 0.18]) if (set.set(name, 'water', 19, shift(line, 6), k)) break; }
  const used = new Set<string>();
  for (const q of visible) {
    const theme: StreetTheme = q.grain in QUARTER_WORDS ? (q.grain as StreetTheme) : 'blocks', words = rng.shuffle([...QUARTER_WORDS[theme]]).find((x) => !used.has(x.de));
    if (!words || visible.length > 9 && !q.own && q.grain === 'blocks' && rng.bool(0.3)) continue;
    const f = frame(q.cell.ring), c = draft.warp(f.c);
    for (const size of [44, 38, 32, 27]) for (const dy of [0, 70, -70, 130, -130]) for (const dx of [0, 90, -90]) { if (used.has(words.de)) break; if (set.set(words, 'quarter', size, arc({ x: c.x + dx, y: c.y + dy }, rng.float(-0.12, 0.12), 1100, rng.float(-30, 30)))) used.add(words.de); }
  }
  for (const place of places) set.beside(place.name, 'place', place.kind === 'home' ? 25 : place.kind === 'school' ? 22 : 18, place, place.kind === 'home' || place.kind === 'school' ? 40 : 30);
  const names = new Map<StreetTheme, string[]>(Object.entries(STREET_NAMES).map(([k, v]) => [k as StreetTheme, rng.shuffle([...v])]));
  const streetName = (theme: StreetTheme): string | undefined => names.get(theme)!.pop() ?? names.get('blocks')!.pop() ?? names.get('rows')!.pop();
  for (const road of roads) { const name = road.tram ? 'Linienallee' : streetName('blocks'); if (name) for (const k of [0.25, 0.6]) set.set({ de: name, en: name }, 'street', 15, shift(draft.bent(road.line, 40, false), 5), k); }
  for (const lane of lanes.sort((a, b) => dist(...b.seam) - dist(...a.seam))) {
    if (dist(...lane.seam) < 120) continue;
    const line = draft.bent(lane.seam, 30, false), middle = line[line.length >> 1];
    if (middle.x < view[0] || middle.x > view[2] || middle.y < view[1] || middle.y > view[3]) continue;
    const name = streetName(lane.theme);
    if (name && !set.set({ de: name, en: name }, 'street', 11.5, shift(line, 4))) names.get(lane.theme)!.unshift(name);
  }
  for (const note of rng.shuffle([...NOTES.district]).slice(0, 7)) {
    for (let guard = 30; guard > 0; guard--) { const p = { x: rng.float(view[0], view[2] - 200), y: rng.float(view[1], view[3]) }; if (set.set(note, 'note', 13, [p, { x: p.x + 230, y: p.y - 6 }], 0)) { if (note.de === 'Hund') draft.sprite('dog', { x: p.x - 12, y: p.y }, 9); break; } }
  }
  for (const thing of draft.things) if (thing.look === 'tower' && thing.sprite === 'chimney') smoke.push({ x: thing.x, y: thing.y - thing.high! });
  return {
    scale: 'district', seed: brief.seed, number: brief.number, title: brief.name, subtitle: { de: 'Bezirk', en: 'District' }, areas: draft.areas, lines: draft.lines, things: draft.sorted(), letters: set.placed, places, routes, smoke,
    cartouche: corner.title, legend: corner.legend, isWater, km: (a, b) => Math.round(dist(a, b) * KM_PER_UNIT * 1.25 * 10) / 10,
  };
}

/** Title over the water, key in the opposite corner. */
function corners(side: 'n' | 'e' | 's' | 'w', rng: Rng): { title: Box; legend: Box; titleSide: 'start' | 'end' } {
  const [l, t, r, b] = MAP_BOX, left = rng.bool(0.5), tw = 860, th = 300, lw = 470, lh = 440;
  const tx = side === 'w' ? l : side === 'e' ? r - tw : left ? l : r - tw, ty = side === 's' ? b - th : side === 'n' ? t : left ? t : b - th;
  const lx = tx === l ? r - lw : l, ly = ty === t ? b - lh : t;
  return { title: [tx, ty, tx + tw, ty + th], legend: [lx, ly, lx + lw, ly + lh], titleSide: (side === 'n' ? tx !== l : tx === l) ? 'start' : 'end' };
}

interface Campus { angle: number; long: number; wide: number; field: Pt; main: Pt; wing: Pt; yard: Pt; block: number }

/** Where pitch and building of a school go, so that both stay on their own ground. Null when they do not fit. */
function layout(ring: readonly Pt[], own: boolean): Campus | null {
  const f = frame(ring), cos = exact.cos(f.angle), sin = exact.sin(f.angle), p = (u: number, v: number): Pt => ({ x: f.c.x + cos * u - sin * v, y: f.c.y + sin * u + cos * v });
  const fits = (foot: Pt[]): boolean => foot.every((q) => inside(ring, q.x, q.y));
  for (const size of [1, 0.9, 0.8]) for (const flip of [1, -1]) for (const shift of [-0.04, 0.05, -0.12, 0.12, -0.2, 0.2]) {
    const wide = Math.min(128, f.wide * 0.52) * size, long = Math.min(206, f.long * 0.72) * size, back = -flip * (f.wide / 2 - (own ? 52 : 36)), u = shift * f.long, block = Math.min(150, f.long * 0.5) * size;
    const spot = { angle: f.angle, long, wide, field: p(u, flip * f.wide * 0.16), main: p(u, back), wing: p(u + block / 2 + 22, back * 0.86), yard: p(u, back * 0.72), block };
    if (fits(slab(spot.field, f.angle, long + 20, wide + 20)) && fits(slab(spot.main, f.angle, block + 8, 40)) && fits(slab(spot.wing, f.angle, 34, 58))) return spot;
  }
  return null;
}

function campus(draft: Draft, ring: Pt[], school: SchoolBrief, add: (kind: PlaceKind, p: Pt, name: BothWords, over?: Partial<Place>) => Place, routes: Route[]): void {
  const at = layout(ring, !!school.own);
  if (!at) return;
  const rng = draft.rng, { angle, long, wide, field } = at, main = draft.warp(at.main);
  draft.area(school.own ? 'meadow' : 'park', [draft.bent(ring)], 1);
  if (school.own) {
    const track = shrink(ring, 11);
    if (track) { const loop = draft.bent(roundRing(track), 24); draft.line('tram', close(loop), 6); routes.push({ look: 'tram', line: loop }); }
  }
  const bent = pitch(draft, field, angle, long, wide, school.ground, !school.own || rng.bool(0.5));
  const kind = { ...HOUSES.stores, high: [26, 34] as [number, number], rise: [10, 14] as [number, number], tints: [0, 1, 3] as const, walls: [3, 1, 0] as const };
  const yard = slab(at.yard, angle, at.block + 30, 42);
  if (yard.every((q) => inside(ring, q.x, q.y))) draft.area('asphalt', [draft.bent(yard)], 0.7);
  const house = draft.slab(at.main, angle, at.block, 32, kind, { roof: 'hip' });
  draft.slab(at.wing, angle + Math.PI / 2, 52, 28, kind, { roof: 'gable', high: house.high! - 8, tint: house.tint, wall: house.wall });
  draft.other('tower', main, 6, house.high! + house.rise! + 16, { sprite: 'belfry', y: main.y + 17 });
  const edge = shrink(ring, school.own ? 22 : 9);
  if (edge) for (let i = 0; i < edge.length; i++) { const a = edge[i], b = edge[(i + 1) % edge.length], n = Math.round(dist(a, b) / 30); for (let k = 0; k < n; k++) { const q = mix(a, b, (k + rng.float(0.2, 0.8)) / n); if (rng.bool(0.6) && !near(q, field, angle, long + 26, wide + 26) && !near(q, at.main, angle, at.block + 90, 66)) draft.sprite(rng.pick(['tree-a', 'tree-b', 'tree-c', 'poplar']), draft.warp(q), rng.float(9, 13)); } }
  add(school.own ? 'home' : 'school', at.main, school.name, { id: school.id, ground: school.ground, ring: bent });
}

/** Whether a point lies in a turned rectangle. */
function near(q: Pt, c: Pt, angle: number, long: number, wide: number): boolean {
  const dx = q.x - c.x, dy = q.y - c.y, u = dx * exact.cos(angle) + dy * exact.sin(angle), v = -dx * exact.sin(angle) + dy * exact.cos(angle);
  return Math.abs(u) < long / 2 && Math.abs(v) < wide / 2;
}

function square(draft: Draft, ring: Pt[]): Pt {
  const f = frame(ring), rng = draft.rng;
  draft.area('plaza', [draft.bent(ring)], 1);
  const c = f.c, cos = exact.cos(f.angle), sin = exact.sin(f.angle), p = (u: number, v: number): Pt => ({ x: c.x + cos * u - sin * v, y: c.y + sin * u + cos * v });
  const hall = draft.slab(p(-f.long * 0.28, -f.wide * 0.22), f.angle, Math.min(92, f.long * 0.38), 32, HOUSES.stores, { high: 30, rise: 14, roof: 'hip', tint: 4 });
  draft.other('tower', { x: hall.x, y: hall.y + 17 }, 8, 74, { sprite: 'townhall' });
  draft.sprite('fountain', draft.warp(p(f.long * 0.12, 0)), 13);
  for (let i = 0; i < 11; i++) { const q = p(f.long * rng.float(-0.1, 0.42), f.wide * (i % 2 ? 0.3 : -0.3) + rng.float(-5, 5)); draft.sprite(rng.pick(['stall-a', 'stall-b', 'stall-c']), draft.warp(q), 9); }
  return p(f.long * 0.12, f.wide * 0.12);
}

function church(draft: Draft, ring: Pt[]): Pt {
  const f = frame(ring), rng = draft.rng, edge = shrink(ring, 8) ?? ring;
  draft.area('park', [draft.bent(ring)], 1);
  draft.slab(f.c, f.angle, Math.min(84, f.long * 0.5), 28, HOUSES.stores, { high: 26, rise: 18, roof: 'gable', tint: 3, wall: 1 });
  const end = draft.warp({ x: f.c.x - exact.cos(f.angle) * Math.min(50, f.long * 0.3), y: f.c.y - exact.sin(f.angle) * Math.min(50, f.long * 0.3) });
  draft.other('tower', { x: end.x, y: end.y + 9 }, 11, 66, { sprite: 'spire' });
  for (let i = 0; i < 14; i++) { const q = spot(draft, edge); if (q && !near(q, f.c, f.angle, f.long * 0.72, 54)) draft.sprite(rng.pick(['tree-a', 'tree-b', 'tree-d', 'fir']), draft.warp(q), rng.float(8, 13)); }
  return { x: f.c.x, y: f.c.y + 2 };
}

function hallPlot(draft: Draft, ring: Pt[]): Pt {
  const f = frame(ring);
  draft.area('plaza', [draft.bent(ring)], 1);
  draft.slab(f.c, f.angle, Math.min(128, f.long * 0.62), Math.min(58, f.wide * 0.5), HOUSES.halls, { roof: 'hip', high: 24, rise: 15, tint: 4, wall: 3 });
  const edge = shrink(ring, 9) ?? ring;
  for (let i = 0; i < 12; i++) { const q = spot(draft, edge); if (q && !near(q, f.c, f.angle, f.long * 0.72, f.wide * 0.66)) draft.sprite(draft.rng.pick(['tree-b', 'tree-c', 'car', 'car']), draft.warp(q), draft.rng.float(6, 9)); }
  return f.c;
}

function depot(draft: Draft, ring: Pt[]): Pt {
  const f = frame(ring), cos = exact.cos(f.angle), sin = exact.sin(f.angle), p = (u: number, v: number): Pt => ({ x: f.c.x + cos * u - sin * v, y: f.c.y + sin * u + cos * v });
  draft.area('gravel', [draft.bent(ring)], 1);
  for (let k = -2; k <= 2; k++) { const a = p(-f.long * 0.4, k * 13), b = p(f.long * 0.42, k * 13); if (inside(ring, a.x, a.y) && inside(ring, b.x, b.y)) draft.line('tram', draft.bent([a, b], 30, false), 5); }
  draft.slab(p(-f.long * 0.12, 0), f.angle, Math.min(130, f.long * 0.46), Math.min(72, f.wide * 0.6), HOUSES.halls, { roof: 'saw' });
  for (let k = -1; k <= 1; k++) if (draft.rng.bool(0.75)) draft.sprite('tramcar', draft.warp(p(f.long * 0.28, k * 26)), 15, { angle: f.angle });
  return f.c;
}

function cage(draft: Draft, ring: Pt[]): Pt {
  const f = frame(ring), long = Math.min(96, f.long * 0.56), wide = Math.min(56, f.wide * 0.5), foot = slab(f.c, f.angle, long, wide), bent = draft.bent(foot, 24);
  draft.area('asphalt', [draft.bent(ring)], 1);
  draft.area('turf', [bent], 1);
  draft.line('pitch', draft.bent([mix(foot[0], foot[1], 0.5), mix(foot[3], foot[2], 0.5)], 20, false), 1.2);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { const p = draft.warp(foot[a]), q = draft.warp(foot[b]), m = mix(p, q, 0.5); draft.other('net', { x: m.x, y: Math.max(p.y, q.y) }, dist(p, q) / 2, 15, { sprite: 'fence', ring: [p, q] }); }
  for (const side of [-1, 1]) for (let k = -2; k <= 2; k++) draft.sprite(draft.rng.pick(['car', 'bush', 'tree-c', 'car']), draft.warp({ x: f.c.x + exact.cos(f.angle) * k * 24 - exact.sin(f.angle) * side * f.wide * 0.38, y: f.c.y + exact.sin(f.angle) * k * 24 + exact.cos(f.angle) * side * f.wide * 0.38 }), 6);
  return f.c;
}

/** Trees along both sides of a big road, never on a bridge. */
function avenue(draft: Draft, line: [Pt, Pt], by: number, strips: { line: [Pt, Pt]; wide: number }[]): void {
  const total = dist(...line);
  for (let u = 20; u < total; u += draft.rng.float(26, 44)) for (const side of [-1, 1]) {
    const angle = exact.atan2(line[1].y - line[0].y, line[1].x - line[0].x), c = mix(line[0], line[1], u / total), p = { x: c.x - exact.sin(angle) * side * by, y: c.y + exact.cos(angle) * side * by };
    if (draft.rng.bool(0.62) && !strips.some((s) => distToLine(p, s.line) < s.wide / 2 + 16)) draft.sprite(draft.rng.pick(['tree-a', 'tree-b', 'tree-c']), draft.warp(p), draft.rng.float(7, 10));
  }
}

const pick = (done: { left: Cell; right: Cell } | null, test: (cell: Cell) => boolean): Cell[] => (done ? [done.left, done.right].filter(test) : []);

/** Takes a strip of ground out of a list of cells. */
function takeStrip(cells: readonly Cell[], p: Pt, angle: number, wide: number): { rest: Cell[]; line: [Pt, Pt] } | null {
  const nx = -exact.sin(angle), ny = exact.cos(angle), a = { x: p.x - (nx * wide) / 2, y: p.y - (ny * wide) / 2 }, b = { x: p.x + (nx * wide) / 2, y: p.y + (ny * wide) / 2 }, rest: Cell[] = [], ends: Pt[] = [];
  const side = (q: Pt): number => (q.x - p.x) * nx + (q.y - p.y) * ny;
  for (const cell of cells) {
    const middle = cut(cell, p, angle, 0);
    if (middle) ends.push(...middle.seam);
    for (const [line, sign] of [[a, -1], [b, 1]] as const) {
      const done = cut(cell, line, angle, 0);
      if (done) rest.push(...[done.left, done.right].filter((c) => side(centre(c.ring)) * sign > wide / 2));
      else if (side(centre(cell.ring)) * sign > wide / 2) rest.push(cell);
    }
  }
  return ends.length ? { rest, line: span(ends, { x: exact.cos(angle), y: exact.sin(angle) }) } : null;
}

/** The two outermost of many points along a direction. */
function span(points: readonly Pt[], along: Pt): [Pt, Pt] {
  const key = (p: Pt): number => p.x * along.x + p.y * along.y, sorted = [...points].sort((a, b) => key(a) - key(b));
  return [sorted[0], sorted[sorted.length - 1]];
}

function best<T>(list: readonly T[], score: (item: T) => number): T | undefined {
  let top: T | undefined, high = -Infinity;
  for (const item of list) { const value = score(item); if (value > high) { high = value; top = item; } }
  return top;
}

const frameBox = (ring: readonly Pt[]): Pt[] => { const f = frame(ring); return slab(f.c, f.angle, Math.min(f.long, 320), Math.min(f.wide, 260)); };
const shift = (line: readonly Pt[], by: number): Pt[] => line.map((p, i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], len = dist(a, b) || 1, flip = b.x < a.x ? -1 : 1; return { x: p.x - ((b.y - a.y) / len) * by * flip, y: p.y + ((b.x - a.x) / len) * by * flip }; });
const hits = (p: Pt, box: Box, grow: number): boolean => p.x > box[0] - grow && p.x < box[2] + grow && p.y > box[1] - grow && p.y < box[3] + grow;
const bend = (a: Pt, b: Pt, c: Pt): Pt[] => Array.from({ length: 25 }, (_, i) => { const t = i / 24; return mix(mix(a, b, t), mix(b, c, t), t); });
const arc = (c: Pt, angle: number, long: number, high: number): Pt[] => Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1, x = (u * long) / 2, y = (u * u - 0.4) * high; return { x: c.x + exact.cos(angle) * x - exact.sin(angle) * y, y: c.y + exact.sin(angle) * x + exact.cos(angle) * y }; });
const project = (p: Pt, line: [Pt, Pt]): Pt => { const dx = line[1].x - line[0].x, dy = line[1].y - line[0].y, k = ((p.x - line[0].x) * dx + (p.y - line[0].y) * dy) / (dx * dx + dy * dy); return mix(line[0], line[1], Math.max(0, Math.min(1, k))); };
const unwarpNear = (draft: Draft, p: Pt): Pt => { let q = { x: p.x, y: p.y }; for (let i = 0; i < 4; i++) { const r = draft.warp(q); q = { x: q.x + p.x - r.x, y: q.y + p.y - r.y }; } return q; };
const rotateTo = (ring: readonly Pt[], p: Pt): Pt[] => { const i = ring.indexOf(p); return [...ring.slice(i), ...ring.slice(0, i), p]; };
const roundRing = (ring: readonly Pt[]): Pt[] => ring.flatMap((p, i) => { const a = ring[(i + ring.length - 1) % ring.length], b = ring[(i + 1) % ring.length], r = 30, pa = mix(p, a, Math.min(0.4, r / dist(p, a))), pb = mix(p, b, Math.min(0.4, r / dist(p, b))); return [pa, mix(mix(pa, p, 0.6), mix(pb, p, 0.6), 0.5), pb]; });

const rings = new WeakMap<Cell, Pt[]>();
const draftRing = (draft: Draft, cell: Cell): Pt[] => { let ring = rings.get(cell); if (!ring) rings.set(cell, (ring = draft.bent(cell.ring))); return ring; };
