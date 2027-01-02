import { hash32 } from '../../visual-identity';
import { Grid, rough } from './field';
import { NAME, PENNANT, PLACE, ROAD, Room, TITLE } from './room';
import { Box, Pt, dist, lengthOf, mix } from './shapes';
import { r1, round } from './town';
import { WALL_H, WALL_W, WallBridge, WallNet, WallPlace, WallRoad } from './wall';
import { railBridges } from './wall-district';
import type { Wide } from './wall-lie';
import { best } from './wall-names';

const STEP = 20, HELD = PLACE | TITLE | NAME | PENNANT;
/** A school with its pitch: roads end at the edge of the pitch, on three sides. */
export interface Station { id: string; c: Pt; box: Box; pitch: Box }
export interface Woven { net: WallNet; list: WallRoad[]; bridges: WallBridge[]; gates: Map<string, WallPlace['gates']> }
export interface Web {
  stations: readonly Station[];
  /** Villages and other places a road may end at. */
  stops: readonly Pt[];
  /** Roads that are there before all others: the ring around an old town, and a great square. */
  rings: readonly (readonly Pt[])[];
  /** Where roads leave the sheet, so that the world does not end at the frame. */
  exits: readonly Pt[];
  wood: (x: number, y: number) => number;
  city: boolean;
  links: number;
}

/** A bridge needs two banks: without them a road would run along the coast through the sea. */
export const fordOf = (ground: Grid, reach: number) => (p: Pt): boolean => ([[1, 0], [0, 1], [1, 1], [1, -1]] as const).some(([x, y]) => [1, -1].every((f) => { for (let i = 1; i <= reach; i++) { const q = { x: p.x + x * f * i * STEP, y: p.y + y * f * i * STEP }; if (q.x < 0 || q.y < 0 || q.x > WALL_W || q.y > WALL_H) return false; if (ground.at(q.x, q.y) > 26) return true; } return false; }));
/** How far every spot is from some doors, over land and bridges: what a school costs in walking before anybody builds a road to it. */
export function walkFrom(land: Wide, doors: readonly Pt[], home: Box): (p: Pt) => number {
  const { ground, steep } = land, grid = new Grid(WALL_W / STEP + 1, WALL_H / STEP + 1, STEP), ford = fordOf(ground, 7);
  for (let i = 0; i < grid.data.length; i++) { const p = grid.point(i), g = ground.at(p.x, p.y); grid.data[i] = p.x < 70 || p.y < 70 || p.x > WALL_W - 70 || p.y > WALL_H - 70 || (p.x > home[0] - 20 && p.x < home[2] + 20 && p.y > home[1] - 20 && p.y < home[3] + 20) ? Infinity : g < 22 ? (ford(p) ? 2 : Infinity) : 1 + steep(p.x, p.y) * 4; }
  const best = grid.spread(doors, (i) => grid.data[i]); return (p) => best[grid.index(p.x, p.y)];
}

/** Roads between everybody, laid on the lattice, then taken apart again into crossings and the stretches between them. */
export function weave(land: Wide, room: Room, web: Web): Woven | null {
  const { ground, steep } = land, { stations, city, wood } = web, grid = new Grid(WALL_W / STEP + 1, WALL_H / STEP + 1, STEP), n = grid.cols, bend = rough(hash32(`bend|${stations[0].c.x}|${stations[0].c.y}`), 2), reach = land.kind === 'islands' && city ? 9 : 7;
  const ford = fordOf(ground, reach);
  for (let i = 0; i < grid.data.length; i++) {
    const p = grid.point(i), g = ground.at(p.x, p.y), blocked = p.x < 70 || p.y < 70 || p.x > WALL_W - 70 || p.y > WALL_H - 70 || !room.free([p.x - 14, p.y - 14, p.x + 14, p.y + 14], HELD);
    grid.data[i] = blocked ? Infinity : g < 22 ? (ford(p) ? 4.5 : Infinity) : 1 + steep(p.x, p.y) * 9 + Math.max(0, 1 - g / 60) * 1.2 + Math.max(0, wood(p.x / 420, p.y / 420)) * 0.5 + (bend(p.x / 240, p.y / 240) + 1) * 0.55;
  }
  /** The next free crossing of the lattice: a door stands beside its box, never in it. */
  const open = (p: Pt, far = 3): Pt | null => best(Array.from({ length: (far * 2 + 1) * (far * 2 + 1) }, (_, k) => grid.point(grid.index(p.x + ((k % (far * 2 + 1)) - far) * STEP, p.y + (Math.floor(k / (far * 2 + 1)) - far) * STEP))), (q) => (grid.data[grid.index(q.x, q.y)] > 4 ? null : -dist(p, q)));
  // Inside its own box a way runs from the middle of the pitch to one of the doors.
  const yard = new Int16Array(grid.data.length).fill(-1), gate = new Int16Array(grid.data.length), doors: { p: Pt; lane: Pt; of: number }[] = [], start: Pt[] = [];
  stations.forEach((s, of) => {
    const [x0, , x1, y1] = s.box, [a, b, c, d] = s.pitch, my = (b + d) / 2, mid = { x: (a + c) / 2, y: my }; start.push(grid.point(grid.index(mid.x, mid.y)));
    for (const [want, lane] of [[{ x: mid.x, y: Math.ceil((y1 + 34) / STEP) * STEP }, { x: mid.x, y: d + 2 }], [{ x: Math.floor((x0 - 34) / STEP) * STEP, y: my }, { x: a - 2, y: my }], [{ x: Math.ceil((x1 + 34) / STEP) * STEP, y: my }, { x: c + 2, y: my }]] as [Pt, Pt][]) {
      const p = open(want); if (!p || (p.x > x0 && p.x < x1 && p.y > s.box[1] && p.y < y1) || doors.some((o) => dist(o.p, p) < 30)) continue;
      doors.push({ p, lane, of }); gate[grid.index(p.x, p.y)] = of + 1; const k = Math.ceil(dist(start[of], p) / 6); for (let i = 0; i <= k; i++) { const q = mix(start[of], p, i / k), j = grid.index(q.x, q.y); if (i < k && j !== grid.index(p.x, p.y)) yard[j] = of; }
    }
  });
  if (stations.some((_, i) => !doors.some((o) => o.of === i))) return null;
  const used = new Uint8Array(grid.data.length), step = new Map<string, number>(), key = (a: number, b: number): string => (a < b ? `${a}/${b}` : `${b}/${a}`), note = (ids: readonly number[], weight: number): void => ids.forEach((i, q) => { used[i] = 1; if (!q) return; const p = ids[q - 1]; if (yard[i] >= 0 || yard[p] >= 0) return; const e = key(p, i); step.set(e, Math.max(step.get(e) ?? 0, weight)); });
  const lay = (from: Pt, to: Pt, weight: number, a = -2, b = -2): boolean => { const way = grid.way(from, to, (i, was) => { const y = yard[i], z = yard[was]; if (y >= 0) return (y === a || y === b) && (z === y || gate[was] === y + 1) ? 0.35 : Infinity; if (z >= 0 && gate[i] !== z + 1) return Infinity; return used[i] ? grid.data[i] * 0.6 : grid.data[i]; }); if (!way) return false; note(way.map((p) => grid.index(p.x, p.y)), weight); return true; };
  const crossings: Pt[] = [];
  for (const ring of web.rings) {
    const ids: number[] = []; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], k = Math.ceil(dist(a, b) / 8); for (let t = 0; t < k; t++) { const q = mix(a, b, t / k), j = grid.index(q.x, q.y); if (ids[ids.length - 1] !== j) ids.push(j); } }
    ids.push(ids[0]); for (const i of ids) { const p = grid.point(i); if (ground.at(p.x, p.y) < 24 || room.at(p.x, p.y) & (TITLE | NAME | PENNANT)) return null; grid.data[i] = Math.min(1, grid.data[i]); }
    // Only steps to a neighbour make a road: where the lattice skips one, it is filled in.
    const whole: number[] = []; ids.forEach((i, q) => { if (q) { const a = grid.point(ids[q - 1]), b = grid.point(i); if (Math.abs(a.x - b.x) > STEP || Math.abs(a.y - b.y) > STEP) whole.push(grid.index((a.x + b.x) / 2, (a.y + b.y) / 2)); } whole.push(i); });
    note(whole, 2); for (let k = 0; k < 6; k++) crossings.push(grid.point(whole[Math.floor((k / 6) * whole.length)]));
  }
  const stops = web.stops.map((p) => open(p)).filter((p) => p !== null), all = [...start.map((p, i) => ({ p, of: i })), ...stops.map((p) => ({ p, of: -2 })), ...crossings.map((p) => ({ p, of: -2 }))];
  // The ways from the own school are walked most, so they come first and come straight.
  for (const i of stations.map((_, k) => k).slice(1).sort((a, b) => dist(stations[a].c, stations[0].c) - dist(stations[b].c, stations[0].c))) if (!lay(start[0], start[i], 2, 0, i)) return null;
  const pairs: [number, number][] = [], known = (a: number, b: number): boolean => pairs.some(([p, q]) => (p === a && q === b) || (p === b && q === a)), ring = (i: number): boolean => i >= stations.length + stops.length;
  const joined = stations.map((_, i) => i), left = all.map((_, i) => i).slice(stations.length);
  while (left.length) { let pick = [0, left[0]], least = Infinity; for (const a of joined) for (const b of left) { const d = dist(all[a].p, all[b].p); if (d < least) { least = d; pick = [a, b]; } } if (!(ring(pick[0]) && ring(pick[1]))) pairs.push([pick[0], pick[1]]); joined.push(pick[1]); left.splice(left.indexOf(pick[1]), 1); }
  all.forEach((a, i) => { if (ring(i)) return; for (const { j } of all.map((b, j) => ({ j, d: dist(a.p, b.p) })).filter(({ j }) => j !== i).sort((x, y) => x.d - y.d || x.j - y.j).slice(0, web.links)) if (!known(i, j)) pairs.push([i, j]); });
  for (const [a, b] of pairs) lay(all[a].p, all[b].p, all[a].of >= 0 && all[b].of >= 0 ? 2 : 1, all[a].of, all[b].of);
  for (const e of web.exits) { const i = grid.index(e.x, e.y); if (grid.data[i] > 4) continue; const near = best(all, (m) => -dist(m.p, e))!; lay(near.p, grid.point(i), city ? 2 : 1, near.of); }

  // Diagonals that only cut a corner of the lattice would leave tiny triangles.
  const around = new Map<number, number[]>();
  for (const e of step.keys()) { const [a, b] = e.split('/').map(Number); around.set(a, [...(around.get(a) ?? []), b]); around.set(b, [...(around.get(b) ?? []), a]); }
  for (const [a, list] of around) for (const b of [...list]) for (const c of list) if (b < c && around.get(b)!.includes(c) && around.get(a)!.includes(b) && around.get(a)!.includes(c)) { const worst = [[a, b], [b, c], [a, c]].map(([p, q]) => ({ p, q, d: dist(grid.point(p), grid.point(q)) })).sort((x, y) => y.d - x.d || x.p - y.p)[0]; if (!around.get(worst.p)!.includes(worst.q)) continue; around.set(worst.p, around.get(worst.p)!.filter((x) => x !== worst.q)); around.set(worst.q, around.get(worst.q)!.filter((x) => x !== worst.p)); const w = step.get(key(worst.p, worst.q)) ?? 1; for (const o of [a, b, c]) for (const q of [a, b, c]) if (o < q && step.has(key(o, q))) step.set(key(o, q), Math.max(w, step.get(key(o, q))!)); step.delete(key(worst.p, worst.q)); }
  // A road ends at a door, in a village or at the edge of the sheet. What ends anywhere else is not worth its ink.
  const ends = new Set([...doors.map((o) => grid.index(o.p.x, o.p.y)), ...stops.map((p) => grid.index(p.x, p.y))]), rim = (i: number): boolean => { const c = i % n, r = Math.floor(i / n); return c < 6 || r < 6 || c > n - 7 || r > grid.rows - 7; };
  for (const tip of [...around.keys()].sort((a, b) => a - b)) { let i = tip; while (!ends.has(i) && !rim(i) && around.get(i)!.length === 1) { const next = around.get(i)![0]; around.set(i, []); around.set(next, around.get(next)!.filter((x) => x !== i)); i = next; } }
  const isNode = (i: number): boolean => around.get(i)!.length !== 2 || ends.has(i), index = new Map<number, number>(), points: Pt[] = [], edges: WallNet['edges'] = [], list: WallRoad[] = [], bridges: WallBridge[] = [], seen = new Set<string>();
  const nodeOf = (i: number): number => { if (!index.has(i)) { index.set(i, points.length); points.push(grid.point(i)); } return index.get(i)!; };
  for (const from of [...around.keys()].sort((a, b) => a - b)) {
    if (!around.get(from)!.length || !isNode(from)) continue;
    for (const first of around.get(from)!) {
      if (seen.has(key(from, first))) continue;
      const ids = [from, first]; seen.add(key(from, first)); let weight = step.get(key(from, first)) ?? 1;
      while (!isNode(ids[ids.length - 1])) { const here = ids[ids.length - 1], next = around.get(here)!.find((x) => x !== ids[ids.length - 2])!; if (next === undefined || seen.has(key(here, next))) break; seen.add(key(here, next)); weight = Math.max(weight, step.get(key(here, next)) ?? 1); ids.push(next); }
      const line = soften(ids.map((i) => grid.point(i)), (p, was) => room.free([p.x - 11, p.y - 11, p.x + 11, p.y + 11], HELD) && (ground.at(p.x, p.y) > 24 || ground.at(was.x, was.y) <= 24));
      edges.push({ a: nodeOf(ids[0]), b: nodeOf(ids[ids.length - 1]), line: line.map(round) });
      const wide = city ? (weight > 1 ? 15 : 10) : weight > 1 ? 14 : 8;
      list.push({ line: line.map(round), wide, look: city ? (weight > 1 ? 'main' : 'road') : weight > 1 ? 'motorway' : 'road' });
      for (const b of railBridges(line, ground)) bridges.push({ ...b, wide: wide - 1, look: lengthOf(b.line) > 110 ? 'arch' : 'stone' });
    }
  }
  const gates = new Map<string, WallPlace['gates']>(), lanes: WallRoad[] = [];
  stations.forEach((s, of) => {
    const out: WallPlace['gates'] = [];
    for (const o of doors) { if (o.of !== of) continue; const node = index.get(grid.index(o.p.x, o.p.y)); if (node === undefined) continue; const e = edges.findIndex((x) => x.a === node || x.b === node); if (e >= 0) out.push({ edge: e, at: edges[e].a === node ? 0 : r1(lengthOf(edges[e].line)), lane: [o.lane, o.p].map(round) }); }
    gates.set(s.id, out);
  });
  if ([...gates.values()].some((g) => !g.length)) return null;
  // The last piece looks like the road it belongs to.
  for (const g of gates.values()) for (const o of g) { const road = list[o.edge]; lanes.push({ line: o.lane, wide: road.wide, look: road.look }); }
  return { net: { nodes: points.map(round), edges }, list: [...list, ...lanes].sort((a, b) => a.wide - b.wide), bridges, gates };
}

/** Takes the eight directions of the lattice out of a way. A point only moves where it may stand, and so may what joins it to the next. */
export function soften(raw: readonly Pt[], may: (to: Pt, from: Pt) => boolean): Pt[] {
  let run: Pt[] = raw.slice();
  for (let pass = 0; pass < 44; pass++) for (let i = 1 + (pass % 2); i < run.length - 1; i += 2) { const p = run[i], a = run[i - 1], b = run[i + 1], q = mix(p, mix(a, b, 0.5), 0.8); if (may(q, p) && may(mix(a, q, 0.5), p) && may(mix(q, b, 0.5), p)) run[i] = q; }
  for (let round = 0; round < 2; round++) run = run.flatMap((p, i) => { if (!i || i === run.length - 1) return [p]; const a = mix(p, run[i - 1], 0.25), b = mix(p, run[i + 1], 0.25); return may(a, p) && may(b, p) && may(mix(a, b, 0.5), p) ? [a, b] : [p]; });
  return run;
}

/** Railways from home to the farthest towns and on to the edge of the sheet. */
export function rails(land: Wide, room: Room, spots: readonly Station[], count: number): Pt[][] {
  const { ground, steep } = land, grid = new Grid(WALL_W / STEP + 1, WALL_H / STEP + 1, STEP), gap = room.gap(ROAD), out: Pt[][] = [], laid = new Set<number>();
  for (let i = 0; i < grid.data.length; i++) { const p = grid.point(i), g = ground.at(p.x, p.y); grid.data[i] = !room.free([p.x - 16, p.y - 16, p.x + 16, p.y + 16], PLACE | TITLE | NAME | PENNANT) || g < -110 || steep(p.x, p.y) > 0.5 ? Infinity : g < 22 ? 16 : 1 + Math.max(0, 1 - gap.at(Math.min(p.x, WALL_W - 6), Math.min(p.y, WALL_H - 6)) / 30) * 5; }
  const near = ({ box: b }: Station): Pt | null => best([b[3] - 20, b[1] + 20, (b[1] + b[3]) / 2].flatMap((y) => [b[2] + 30, b[0] - 30, b[2] + 50, b[0] - 50].map((x) => grid.point(grid.index(x, y)))), (p) => (grid.data[grid.index(p.x, p.y)] < 16 ? 0 : null)), home = near(spots[0]), ends = spots.slice(1).sort((a, b) => dist(b.c, spots[0].c) - dist(a.c, spots[0].c)), chosen: Station[] = [];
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
