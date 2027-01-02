import type { Rng } from '../../util';
import * as exact from '../exact';
import type { Grid } from './field';
import type { Land } from './lands';
import { Pt, centre, crossing, dist, lengthOf, mix } from './shapes';
import { WALL_H, WALL_W } from './wall';
import { bow } from './waters';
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
  // Bridges cross their water. Where no town comes about that way, they may lean a little, and in the end as they like.
  const slack = attempt < 18 ? 1 : attempt < 36 ? 1.4 : 9;
  const { ground } = land, W = WALL_W, H = WALL_H, river = land.streams[0]?.line ?? [], style = land.weave === 'ribbon' && (attempt > 9 || !river.length) ? 'loose' : land.weave;
  const round = style === 'rings', tilted = style === 'tilt';
  const spread = (from: number, to: number, n: number, loose: number): number[] => Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1) + (i && i < n - 1 ? rng.float(-loose, loose) : 0));
  let xs = spread(-130, W + 130, 7, 46), ys = spread(-130, H + 130, 6, 30), place: (i: number, j: number) => Pt;
  const jitter = style === 'grid' ? 10 : 34, sway: Pt[] = Array.from({ length: 120 }, () => ({ x: rng.float(-jitter, jitter), y: rng.float(-jitter, jitter) })), lean = rng.float(-0.12, 0.12), skew = rng.float(-0.1, 0.1), phase = rng.float(0, 6), swing = style === 'grid' ? 8 : rng.float(36, 64);
  const off = (i: number, j: number): Pt => sway[(i * 11 + j * 29) % 120];
  if (style === 'ribbon') {
    // Streets along the river and streets across it, whichever way it runs: a along, b across.
    const from = river[0], to = river[river.length - 1], down = Math.abs(to.y - from.y) > Math.abs(to.x - from.x), A = down ? H : W, B = down ? W : H, run = river.map((p) => (down ? { x: p.y, y: p.x } : p)), line = run[0].x <= run[run.length - 1].x ? run : run.reverse(), seen = line.filter((p) => p.x > 0 && p.x < A), mid = seen.reduce((sum, p) => sum + p.y, 0) / Math.max(1, seen.length), gap = down ? 430 : 442;
    xs = spread(-130, A + 130, down ? 6 : 7, 40); ys = [-165, 165]; while (mid + ys[0] > 60) ys.unshift(ys[0] - gap); while (mid + ys[ys.length - 1] < B - 60) ys.push(ys[ys.length - 1] + gap);
    place = (i, j) => {
      const x = xs[i], ahead = line.findIndex((p) => p.x > x), k = ahead < 0 ? line.length - 1 : Math.max(1, ahead), a = line[k - 1], b = line[k], p = mix(a, b, Math.max(0, Math.min(1, (x - a.x) / (b.x - a.x || 1)))), l = dist(a, b) || 1, t = ys[j], hold = Math.max(0, 1 - Math.abs(t) / 620) * 0.8, nx = (-(b.y - a.y) / l) * hold, near = Math.abs(t) < 200, o = off(i, j), q = { x: p.x + nx * t + (near ? 0 : o.x), y: p.y * (near ? 1 : 0.86) + (near ? 0 : mid * 0.14) + t + (near ? 0 : o.y * 0.7) };
      return down ? { x: q.y, y: q.x } : q;
    };
  } else if (round) {
    xs = spread(0, Math.PI * 2, 10, 0.07).slice(0, 9);
    ys = [235, 462, 950, 1440, 1930, 2430];
    place = (i, j) => { const a = xs[i] + lean + j * 0.05, r = ys[j] + (j > 1 ? off(i, j).x : 0); return { x: land.hub.x + exact.cos(a) * r * 1.16, y: land.hub.y + exact.sin(a) * r * 0.84 }; };
  } else if (style === 'fan') {
    const far = { n: { x: W / 2, y: -900 }, s: { x: W / 2, y: H + 900 }, e: { x: W + 900, y: H / 2 }, w: { x: -900, y: H / 2 } }[land.side], upright = land.side === 'n' || land.side === 's', out = exact.atan2(H / 2 - far.y, W / 2 - far.x);
    xs = spread(900, upright ? 3300 : 4100, upright ? 6 : 8, 34); ys = spread(upright ? -0.86 : -0.46, upright ? 0.86 : 0.46, upright ? 9 : 7, 0.02);
    place = (i, j) => { const a = out + ys[j], r = xs[i] + off(i, j).x; return { x: far.x + exact.cos(a) * r, y: far.y + exact.sin(a) * r + off(i, j).y * 0.5 }; };
  } else if (tilted) {
    // A town that was measured by another compass.
    const turn = rng.float(0.3, 0.72) * (rng.bool(0.5) ? 1 : -1), cos = exact.cos(turn), sin = exact.sin(turn); xs = spread(-2130, 2130, 10, 40); ys = spread(-1940, 1940, 9, 30);
    place = (i, j) => { const u = xs[i], v = ys[j], p = off(i, j), a = u + swing * exact.sin(v / 380 + phase), b = v + swing * 0.8 * exact.sin(u / 470 + phase * 2); return { x: W / 2 + a * cos - b * sin + p.x, y: H / 2 + a * sin + b * cos + p.y }; };
  } else {
    place = (i, j) => { const x = xs[i], y = ys[j], p = off(i, j); return { x: x + (y - H / 2) * lean + p.x + swing * exact.sin(y / 300 + phase), y: y + (x - W / 2) * skew * 0.6 + p.y + swing * 0.8 * exact.sin(x / 410 + phase * 2) }; };
  }
  const rim = tilted ? 430 : 250, nx = xs.length, ny = ys.length, raw: Pt[] = [], nodes: Pt[] = [], sunk: boolean[] = [], id = (i: number, j: number): number => j * nx + (round ? i % nx : i);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const p = place(i, j), q = ashore(ground, p, SHORE, 210);
    raw.push(p); nodes.push(q);
    sunk.push(ground.at(q.x, q.y) < SHORE - 8 || land.steep(q.x, q.y) > 0.25 || q.x < -rim || q.x > W + rim || q.y < -rim || q.y > H + rim);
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
      const street = span(ground, slack, { a, b, line, chain: name });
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
  const middle = (s: Street): Pt => mix(s.line[s.over![0]], s.line[s.over![1]], 0.5), free = (s: Street): boolean => spans.every((o) => dist(middle(o), middle(s)) > 230);
  // More than one is needed: near the old town every bridge that fits, further out some. Nobody likes to walk three times round.
  for (const { s, long } of bridges) { if (head(s.a) === head(s.b) && !(long < 330 && spans.length < 9 && free(s) && (dist(middle(s), land.hub) < 760 || rng.bool(0.55)))) continue; kept.push(s); spans.push(s); team[head(s.a)] = head(s.b); }
  const members = new Map<number, number>();
  for (const s of kept) if (within(s)) members.set(head(s.a), (members.get(head(s.a)) ?? 0) + 1);
  for (let guard = 0; guard < 12; guard++) {
    const groups = [...new Set(kept.filter(within).map((s) => head(s.a)))];
    if (groups.length < 2) break;
    let best: Street | null = null, least = 620;
    for (let a = 0; a < nodes.length; a++) if (!sunk[a]) for (let b = a + 1; b < nodes.length; b++) if (!sunk[b] && head(a) !== head(b) && members.has(head(a)) && members.has(head(b))) {
      const d = dist(nodes[a], nodes[b]);
      if (d >= 900) continue;
      const s = span(ground, slack, { a, b, line: Array.from({ length: 21 }, (_, k) => mix(nodes[a], nodes[b], k / 20)), chain: 'x' });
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

  // Where neighbours have to walk three times round, somebody built a bridge or an avenue long ago.
  const towns = [...inner].filter((i) => { const p = nodes[i]; return p.x > 120 && p.x < W - 120 && p.y > 120 && p.y < H - 120; }), tried = new Set<string>();
  for (let n = 0, guard = 0; n < 5 && guard < 24; guard++) {
    const far = walks(nodes.length, all.filter(within)); let pair: [number, number] | null = null, worst = 2.15;
    for (const a of towns) for (const b of towns) { const d = a < b ? dist(nodes[a], nodes[b]) : 0; if (d < 190 || d > 760 || tried.has(`${a}-${b}`)) continue; const r = Math.min(9, far[a * nodes.length + b] / d) - Math.max(0, dist(mix(nodes[a], nodes[b], 0.5), land.hub) - 700) / 900; if (r > worst) { worst = r; pair = [a, b]; } }
    if (!pair) break;
    const [a, b] = pair, s = span(ground, slack, { a, b, line: Array.from({ length: 21 }, (_, k) => mix(nodes[a], nodes[b], k / 20)), chain: `y${n}` }); tried.add(`${a}-${b}`);
    if (!s || !within(s) || s.line.some((p) => land.steep(p.x, p.y) > 0.4) || (s.over && (dist(s.line[s.over[0]], s.line[s.over[1]]) > 400 || spans.some((o) => dist(middle(o), middle(s)) < 190))) || all.some((o) => o.a !== a && o.b !== a && o.a !== b && o.b !== b && o.line.some((q, i) => i && crossing(o.line[i - 1], q, nodes[a], nodes[b])))) continue;
    all = [...all, s]; if (s.over) spans.push(s); n++;
  }

  // The two roads that cross near the old town carry the traffic.
  const near = (name: string): number => { let d = Infinity; for (const s of all) if (s.chain === name) for (const p of s.line) d = Math.min(d, dist(p, land.hub)); return d; };
  const names = [...new Set(all.map((s) => s.chain))], long = (name: string): number => all.reduce((sum, s) => sum + (s.chain === name ? lengthOf(s.line) : 0), 0);
  for (const letter of round ? ['c', 'c', 'r'] : ['r', 'c']) { const found = names.filter((n) => n[0] === letter && !all.some((s) => s.main && s.chain === n)).sort((a, b) => near(a) - long(a) * 0.35 - (near(b) - long(b) * 0.35) || (a < b ? -1 : 1))[0]; for (const s of all) if (s.chain === found) s.main = true; }
  for (const s of all) if (s.chain === 'x') s.main = true;

  // Some streets fall out, so that quarters differ in size; nobody is cut off by it.
  const degree = (k: number): number => all.filter((s) => s.a === k || s.b === k).length;
  const drop = (s: Street): boolean => { const rest = all.filter((x) => x !== s); if (degree(s.a) < 3 || degree(s.b) < 3 || !reaches(within(s) ? rest.filter(within) : rest, s.a, s.b)) return false; all = rest; return true; };
  // The own school with its tram loop needs a double plot, not too far from the old town and nowhere near the water.
  let plots = 0; for (const s of all.filter((x) => !x.main && !x.over && within(x)).map((x) => { const m = x.line[x.line.length >> 1], a = exact.atan2(x.line[x.line.length - 1].y - x.line[0].y, x.line[x.line.length - 1].x - x.line[0].x); return { x, v: Math.abs(dist(m, land.hub) - 660) / 300 + Math.max(0, 230 - ground.at(m.x, m.y)) / 60 + (m.x < 520 || m.x > W - 520 || m.y < 480 || m.y > H - 480 ? 2 : 0) + Math.abs(exact.cos(a)) * 0.6 + rng.float(0, 0.9) }; }).sort((p, q) => p.v - q.v)) if (plots < (attempt % 3) + 1 && drop(s.x)) plots++;
  for (const s of rng.shuffle(all.filter((x) => !x.main && !x.over))) {
    if (rng.bool((style === 'grid' ? 0.1 : round ? 0.34 : 0.18) + Math.min(round ? 0.45 : 0.3, attempt * 0.07))) drop(s);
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

/** Whether a bridge runs down its water, or along the coast, instead of across it: clearly longer than the water under it is wide. */
export function alongWater(ground: Grid, a: Pt, b: Pt, slack = 1): boolean {
  const long = dist(a, b); if (long < 90) return false;
  let deep = 0; for (let t = 0.1; t < 0.95; t += 0.1) { const c = mix(a, b, t); deep = Math.max(deep, 16 - ground.at(c.x, c.y)); }
  return long > (deep * 2.5 + 20) * slack;
}

/** A street that may cross one piece of water on a straight bridge. Null when it would have to swim. */
function span(ground: Grid, slack: number, street: Street): Street | null {
  const s = { ...street, line: fine(street.line) }, wet = s.line.map((p) => ground.at(p.x, p.y) < 16), first = wet.indexOf(true), last = wet.lastIndexOf(true);
  if (first < 0) return street;
  if (first === 0 || last === wet.length - 1) return null;
  const a = s.line[first - 1], b = s.line[last + 1], long = dist(a, b);
  if (long > 560 || alongWater(ground, a, b, slack)) return null;
  const n = Math.max(2, Math.round(long / 24));
  return { ...s, line: [...s.line.slice(0, first), ...Array.from({ length: n - 1 }, (_, k) => mix(a, b, (k + 1) / n)), ...s.line.slice(last + 1)], over: [first - 1, first - 1 + n] };
}

/** Shortest walks between all crossings. */
function walks(n: number, streets: readonly Street[]): Float64Array {
  const far = new Float64Array(n * n).fill(1e9), on = new Set<number>();
  for (const s of streets) { const l = lengthOf(s.line); far[s.a * n + s.b] = far[s.b * n + s.a] = Math.min(far[s.a * n + s.b], l); on.add(s.a); on.add(s.b); }
  const list = [...on]; for (const k of list) for (const i of list) { const ik = far[i * n + k]; if (ik < 1e9) for (const j of list) { const v = ik + far[k * n + j]; if (v < far[i * n + j]) far[i * n + j] = v; } }
  return far;
}

function reaches(streets: readonly Street[], from: number, to: number): boolean {
  const seen = new Set([from]), queue = [from];
  for (const k of queue) { if (k === to) return true; for (const s of streets) { const o = s.a === k ? s.b : s.b === k ? s.a : -1; if (o >= 0 && !seen.has(o)) { seen.add(o); queue.push(o); } } }
  return false;
}
