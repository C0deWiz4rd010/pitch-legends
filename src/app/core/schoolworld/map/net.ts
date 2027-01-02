import type { Rng } from '../../util';
import * as exact from '../exact';
import type { Grid } from './field';
import { Land, bow } from './lands';
import { Pt, centre, crossing, dist, lengthOf, mix } from './shapes';
import { WALL_H, WALL_W } from './wall';
import { leaves } from './ways';

export interface Street {
  a: number;
  b: number;
  line: Pt[];
  /** From where to where it runs over water, as points of the line. */
  over?: [number, number];
  /** Which long road it belongs to. */
  chain: string;
  main?: boolean;
}
export interface Quarter { ring: Pt[]; c: Pt; /** Number of the piece it was joined to when a street fell out. */ group: number }
export interface Streets { nodes: Pt[]; streets: Street[]; quarters: Quarter[]; rows: Pt[][]; /** Crossings that reach each other without leaving the sheet. */ inner: Set<number> }

const SHORE = 50, STEPS = 10;

/** Pushes a point inland until a road fits between it and the water. */
function ashore(ground: Grid, p: Pt, room: number, reach: number): Pt {
  let q = p;
  for (let i = 0; i < 26; i++) {
    const g = ground.at(q.x, q.y);
    if (g >= room || g < -reach) break;
    const dx = ground.at(q.x + 14, q.y) - ground.at(q.x - 14, q.y), dy = ground.at(q.x, q.y + 14) - ground.at(q.x, q.y - 14), l = Math.sqrt(dx * dx + dy * dy);
    if (l < 0.5) break;
    const by = Math.min(room - g + 1, 16) / l;
    q = { x: q.x + dx * by, y: q.y + dy * by };
  }
  return q;
}

/** A lattice of crossings, bent to the manner of the country: streets that follow a river, rings around a hill, a fan behind a harbour. */
export function layStreets(land: Land, rng: Rng, attempt = 0): Streets | null {
  const { ground } = land, W = WALL_W, H = WALL_H, kind = land.kind;
  const style = kind === 'river' && attempt < 10 ? 'ribbon' : kind === 'hilltown' ? 'rings' : kind === 'mills' ? 'grid' : kind === 'harbour' && rng.bool(0.45) ? 'fan' : 'loose';
  const round = style === 'rings';
  const spread = (from: number, to: number, n: number, loose: number): number[] => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1) + (i && i < n - 1 ? rng.float(-loose, loose) : 0));
  let xs = spread(-130, W + 130, 8, 46), ys = spread(-130, H + 130, 6, 30), place: (i: number, j: number) => Pt;
  const jitter = style === 'grid' ? 10 : 34, sway: Pt[] = Array.from({ length: 120 }, () => ({ x: rng.float(-jitter, jitter), y: rng.float(-jitter, jitter) })), lean = rng.float(-0.12, 0.12), skew = rng.float(-0.1, 0.1), phase = rng.float(0, 6), swing = style === 'grid' ? 8 : rng.float(36, 64);
  const off = (i: number, j: number): Pt => sway[(i * 11 + j * 29) % 120];
  if (style === 'ribbon') {
    const river = land.streams[0].line;
    xs = spread(-130, W + 130, 7, 40); ys = [-1080, -610, -165, 165, 610, 1080];
    place = (i, j) => {
      const x = xs[i], ahead = river.findIndex((p) => p.x > x), k = ahead < 0 ? river.length - 1 : Math.max(1, ahead), a = river[k - 1], b = river[k], p = mix(a, b, Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x || 1)))), l = dist(a, b) || 1, t = ys[j], hold = Math.max(0, 1 - Math.abs(t) / 620) * 0.8, nx = (-(b.y - a.y) / l) * hold, near = Math.abs(t) < 200;
      return { x: p.x + nx * t + (near ? 0 : off(i, j).x), y: p.y * (near ? 1 : 0.86) + (near ? 0 : H * 0.07) + t + (near ? 0 : off(i, j).y * 0.7) };
    };
  } else if (round) {
    xs = spread(0, Math.PI * 2, 9, 0.07).slice(0, 8);
    ys = [235, 440, 850, 1290, 1740, 2200];
    place = (i, j) => { const a = xs[i] + lean + j * 0.05, r = ys[j] + (j > 1 ? off(i, j).x : 0); return { x: land.hub.x + exact.cos(a) * r * 1.16, y: land.hub.y + exact.sin(a) * r * 0.84 }; };
  } else if (style === 'fan') {
    const far = { n: { x: W / 2, y: -900 }, s: { x: W / 2, y: H + 900 }, e: { x: W + 900, y: H / 2 }, w: { x: -900, y: H / 2 } }[land.side], upright = land.side === 'n' || land.side === 's', out = exact.atan2(H / 2 - far.y, W / 2 - far.x);
    xs = spread(900, upright ? 3300 : 4100, upright ? 6 : 8, 34); ys = spread(upright ? -0.86 : -0.46, upright ? 0.86 : 0.46, upright ? 9 : 7, 0.02);
    place = (i, j) => { const a = out + ys[j], r = xs[i] + off(i, j).x; return { x: far.x + exact.cos(a) * r, y: far.y + exact.sin(a) * r + off(i, j).y * 0.5 }; };
  } else {
    place = (i, j) => { const x = xs[i], y = ys[j], p = off(i, j); return { x: x + (y - H / 2) * lean + p.x + swing * exact.sin(y / 300 + phase), y: y + (x - W / 2) * skew * 0.6 + p.y + swing * 0.8 * exact.sin(x / 410 + phase * 2) }; };
  }
  const nx = xs.length, ny = ys.length, raw: Pt[] = [], nodes: Pt[] = [], sunk: boolean[] = [], id = (i: number, j: number): number => j * nx + (round ? i % nx : i);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = place(i, j), q = ashore(ground, p, SHORE, 210);
    raw.push(p); nodes.push(q);
    sunk.push(ground.at(q.x, q.y) < SHORE - 8 || land.steep(q.x, q.y) > 0.25 || q.x < -260 || q.x > W + 260 || q.y < -230 || q.y > H + 230);
  }

  const streets: Street[] = [], rows: Pt[][] = [], sides = new Map<string, Pt[]>();
  const chain = (ids: number[], name: string, closed: boolean): void => {
    const points = ids.map((k) => (sunk[k] ? raw[k] : nodes[k])), smooth = closed ? bow([points[points.length - 1], ...points, points[0], points[1]], STEPS).slice(STEPS, -STEPS) : bow(points, STEPS);
    rows.push(smooth);
    for (let k = 0; k < (closed ? ids.length : ids.length - 1); k++) {
      const a = ids[k], b = ids[(k + 1) % ids.length], part = smooth.slice(k * STEPS, (k + 1) * STEPS + 1);
      let line = part;
      sides.set(`${a}-${b}`, part);
      if (sunk[a] || sunk[b]) continue;
      const straight = [nodes[a], ...part.slice(1, -1), nodes[b]];
      line = [nodes[a], ...part.slice(1, -1).map((p) => ashore(ground, p, SHORE - 4, 64)), nodes[b]];
      for (let pass = 0; pass < 2; pass++) line = line.map((p, i) => (i && i < line.length - 1 ? ashore(ground, mix(p, mix(line[i - 1], line[i + 1], 0.5), 0.5), SHORE - 6, 50) : p));
      // A road that would have to jump the water to stay dry takes a bridge instead.
      if (wetAt(ground, line)) line = straight;
      sides.set(`${a}-${b}`, line);
      const street = span(ground, { a, b, line, chain: name });
      if (street && !line.some((p) => land.steep(p.x, p.y) > 0.4)) streets.push(street);
    }
  };
  for (let j = 0; j < ny; j++) chain(Array.from({ length: nx }, (_, i) => id(i, j)), `r${j}`, round);
  for (let i = 0; i < nx; i++) chain(Array.from({ length: ny }, (_, j) => id(i, j)), `c${i}`, false);

  // Everybody must get everywhere: dry streets first, then the shortest bridges until the country hangs together.
  const team = nodes.map((_, i) => i), head = (i: number): number => { while (team[i] !== i) i = team[i] = team[team[i]]; return i; };
  // Only what stays on the sheet counts: a way must not go around over the frame.
  const kept: Street[] = [], within = (s: Street): boolean => !leaves(s.line);
  for (const s of streets) if (!s.over) { kept.push(s); if (within(s)) team[head(s.a)] = head(s.b); }
  const bridges = streets.filter((s) => s.over && within(s)).map((s) => ({ s, long: dist(s.line[s.over![0]], s.line[s.over![1]]) })).sort((p, q) => p.long - q.long || p.s.a - q.s.a || p.s.b - q.s.b);
  const spans: Street[] = [];
  const free = (s: Street): boolean => { const m = mix(s.line[s.over![0]], s.line[s.over![1]], 0.5); return spans.every((o) => dist(mix(o.line[o.over![0]], o.line[o.over![1]], 0.5), m) > 230); };
  for (const { s, long } of bridges) { if (head(s.a) === head(s.b) && !(long < 300 && spans.length < 5 && free(s) && rng.bool(0.6))) continue; kept.push(s); spans.push(s); team[head(s.a)] = head(s.b); }
  const members = new Map<number, number>();
  for (const s of kept) if (within(s)) members.set(head(s.a), (members.get(head(s.a)) ?? 0) + 1);
  for (let guard = 0; guard < 12; guard++) {
    const groups = [...new Set(kept.filter(within).map((s) => head(s.a)))];
    if (groups.length < 2) break;
    let best: Street | null = null, least = 620;
    for (let a = 0; a < nodes.length; a++) if (!sunk[a]) for (let b = a + 1; b < nodes.length; b++) if (!sunk[b] && head(a) !== head(b) && members.has(head(a)) && members.has(head(b))) {
      const d = dist(nodes[a], nodes[b]);
      if (d >= 900) continue;
      const s = span(ground, { a, b, line: Array.from({ length: 21 }, (_, k) => mix(nodes[a], nodes[b], k / 20)), chain: 'x' });
      if (!s || !within(s) || s.line.some((p) => land.steep(p.x, p.y) > 0.4) || kept.some((o) => o.a !== a && o.b !== a && o.a !== b && o.b !== b && crossing(nodes[a], nodes[b], nodes[o.a], nodes[o.b]))) continue;
      const long = s.over ? dist(s.line[s.over[0]], s.line[s.over[1]]) : 0;
      if (long < least) { least = long; best = s; }
    }
    if (!best) break;
    kept.push(best); if (best.over) spans.push(best);
    team[head(best.a)] = head(best.b);
  }
  const count = new Map<number, number>();
  for (const s of kept) if (within(s)) count.set(head(s.a), (count.get(head(s.a)) ?? 0) + lengthOf(s.line));
  const mainland = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0];
  if (mainland === undefined) return null;
  const inner = new Set(nodes.map((_, i) => i).filter((i) => head(i) === mainland));
  for (const s of kept) team[head(s.a)] = head(s.b);
  const [some] = inner; let all = kept.filter((s) => head(s.a) === head(some));

  // The two roads that cross near the old town carry the traffic.
  const near = (name: string): number => { let d = Infinity; for (const s of all) if (s.chain === name) for (const p of s.line) d = Math.min(d, dist(p, land.hub)); return d; };
  const names = [...new Set(all.map((s) => s.chain))], long = (name: string): number => all.reduce((sum, s) => sum + (s.chain === name ? lengthOf(s.line) : 0), 0);
  for (const letter of round ? ['c', 'c', 'r'] : ['r', 'c']) { const found = names.filter((n) => n[0] === letter && !all.some((s) => s.main && s.chain === n)).sort((a, b) => near(a) - long(a) * 0.35 - (near(b) - long(b) * 0.35) || (a < b ? -1 : 1))[0]; for (const s of all) if (s.chain === found) s.main = true; }
  for (const s of all) if (s.chain === 'x') s.main = true;

  // Some streets fall out, so that quarters differ in size; nobody is cut off by it.
  const degree = (k: number): number => all.filter((s) => s.a === k || s.b === k).length;
  for (const s of rng.shuffle(all.filter((x) => !x.main && !x.over))) {
    if (!rng.bool((style === 'grid' ? 0.14 : round ? 0.38 : 0.22) + Math.min(round ? 0.45 : 0.3, attempt * 0.07)) || degree(s.a) < 3 || degree(s.b) < 3) continue;
    const rest = all.filter((x) => x !== s);
    if (reaches(within(s) ? rest.filter(within) : rest, s.a, s.b)) all = rest;
  }

  const quarters: Quarter[] = [], open = new Set(all.map((s) => `${s.a}-${s.b}`)), side = (a: number, b: number): Pt[] => sides.get(`${a}-${b}`) ?? sides.get(`${b}-${a}`)?.slice().reverse() ?? [nodes[a], nodes[b]];
  const cellAt = new Map<string, number>();
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < (round ? nx : nx - 1); i++) {
    const a = id(i, j), b = id(i + 1, j), c = id(i + 1, j + 1), d = id(i, j + 1), ring = [...side(a, b).slice(0, -1), ...side(b, c).slice(0, -1), ...side(c, d).slice(0, -1), ...side(d, a).slice(0, -1)];
    cellAt.set(`${i}/${j}`, quarters.length);
    quarters.push({ ring, c: centre(ring), group: quarters.length });
  }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < (round ? nx : nx - 1); i++) {
    const me = quarters[cellAt.get(`${i}/${j}`)!], low = cellAt.get(`${i}/${j + 1}`), right = cellAt.get(`${round ? (i + 1) % nx : i + 1}/${j}`);
    if (low !== undefined && !open.has(`${id(i, j + 1)}-${id(i + 1, j + 1)}`) && !sunk[id(i, j + 1)] && !sunk[id(i + 1, j + 1)]) quarters[low].group = me.group;
    else if (right !== undefined && !open.has(`${id(i + 1, j)}-${id(i + 1, j + 1)}`) && !sunk[id(i + 1, j)] && !sunk[id(i + 1, j + 1)] && quarters[right].group === right) quarters[right].group = me.group;
  }
  if (round) { const ring = Array.from({ length: nx }, (_, i) => side(id(i, 0), id(i + 1, 0)).slice(0, -1)).flat(); quarters.push({ ring, c: centre(ring), group: quarters.length }); }
  return { nodes, streets: all, quarters, rows, inner };
}

/** The same line with points no further apart than 14 units. */
const fine = (line: readonly Pt[]): Pt[] => line.flatMap((p, i) => { if (!i) return [p]; const a = line[i - 1], n = Math.max(1, Math.ceil(dist(a, p) / 14)); return Array.from({ length: n }, (_, k) => mix(a, p, (k + 1) / n)); });
const wetAt = (ground: Grid, line: readonly Pt[]): boolean => fine(line).some((p) => ground.at(p.x, p.y) < 16);

/** A street that may cross one piece of water on a straight bridge. Null when it would have to swim. */
function span(ground: Grid, street: Street): Street | null {
  const s = { ...street, line: fine(street.line) }, wet = s.line.map((p) => ground.at(p.x, p.y) < 16), first = wet.indexOf(true), last = wet.lastIndexOf(true);
  if (first < 0) return street;
  if (first === 0 || last === wet.length - 1) return null;
  const a = s.line[first - 1], b = s.line[last + 1], long = dist(a, b);
  if (long > 560) return null;
  const n = Math.max(2, Math.round(long / 24));
  return { ...s, line: [...s.line.slice(0, first), ...Array.from({ length: n - 1 }, (_, k) => mix(a, b, (k + 1) / n)), ...s.line.slice(last + 1)], over: [first - 1, first - 1 + n] };
}

function reaches(streets: readonly Street[], from: number, to: number): boolean {
  const seen = new Set([from]), queue = [from];
  for (const k of queue) { if (k === to) return true; for (const s of streets) { const o = s.a === k ? s.b : s.b === k ? s.a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); queue.push(o); } } }
  return false;
}
