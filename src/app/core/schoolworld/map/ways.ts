import { Box, Pt, beside, crossing, dist, lengthOf, mix } from './shapes';
import { WALL_FRAME, WALL_H, WALL_W, nameBoxes, type WallMap, type WallNet, type WallPlace } from './wall';

const FAR = 1e12;
/** Whether a line runs over a box. */
export const touches = (line: readonly Pt[], [x0, y0, x1, y1]: Box): boolean => line.some((b, i) => { if (!i) return false; const a = line[i - 1]; if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) return false; return (b.x > x0 && b.x < x1 && b.y > y0 && b.y < y1) || [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].some(([px, py, qx, qy]) => crossing(a, b, { x: px, y: py }, { x: qx, y: qy }) !== null); });
/** Whether a line runs out over the frame of the sheet. Streets do, a way must not. */
export const leaves = (line: readonly Pt[]): boolean => line.some((p) => p.x < WALL_FRAME + 4 || p.y < WALL_FRAME + 4 || p.x > WALL_W - WALL_FRAME - 4 || p.y > WALL_H - WALL_FRAME - 4);
export function cutLine(line: readonly Pt[], from: number, to: number): Pt[] {
  const out: Pt[] = [], low = Math.min(from, to), high = Math.max(from, to); let run = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], long = dist(a, b), s = run, e = run + long;
    if (long && e >= low && s <= high) { if (!out.length) out.push(mix(a, b, Math.max(0, (low - s) / long))); out.push(mix(a, b, Math.min(1, (high - s) / long))); }
    run = e;
  }
  return from > to ? out.reverse() : out;
}

type Gates = WallPlace['gates'];
/** How far it is from every crossing to the nearest of some gates, over the streets that stay on the sheet, and over which edge one gets there. */
export function reachOf(net: WallNet, gates: Gates, price: (edge: number) => number = () => 1): { best: number[]; via: number[]; first: number[] } {
  const { nodes, edges } = net, best = nodes.map(() => FAR), via = nodes.map(() => -1), first = nodes.map(() => -1), done = nodes.map(() => false), long = edges.map((e) => lengthOf(e.line)), out = edges.map((e) => (leaves(e.line) ? 50 : 1)), at: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => { at[e.a].push(i); at[e.b].push(i); });
  const meet = (node: number, cost: number, edge: number, from: number): void => { if (cost < best[node]) { best[node] = cost; via[node] = edge; first[node] = from; } };
  gates.forEach((g, k) => { const e = edges[g.edge]; meet(e.a, lengthOf(g.lane) + piece(net, g.edge, g.at, 0) * price(g.edge), -2, k); meet(e.b, lengthOf(g.lane) + piece(net, g.edge, g.at, long[g.edge]) * price(g.edge), -3, k); });
  for (;;) {
    let here = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && best[i] < FAR && (here < 0 || best[i] < best[here])) here = i;
    if (here < 0) break;
    done[here] = true;
    for (const i of at[here]) meet(edges[i].a === here ? edges[i].b : edges[i].a, best[here] + long[i] * price(i) * out[i], i, first[here]);
  }
  return { best, via, first };
}
/** Length of the shortest way from the start of a reach to the nearest of some gates. */
export function shortest(net: WallNet, reach: { best: number[] }, start: Gates, gates: Gates): number {
  let least = FAR;
  for (const g of gates) {
    const e = net.edges[g.edge], own = lengthOf(g.lane);
    least = Math.min(least, reach.best[e.a] + piece(net, g.edge, g.at, 0) + own, reach.best[e.b] + piece(net, g.edge, g.at, lengthOf(e.line)) + own);
    for (const s of start) if (s.edge === g.edge) least = Math.min(least, lengthOf(s.lane) + own + piece(net, g.edge, s.at, g.at));
  }
  return least;
}
/** Length of a part of a street. From a gate only the piece up to the crossing counts: the rest of the street may well run off the sheet. */
function piece({ edges }: WallNet, i: number, at: number, stop: number): number { return Math.abs(at - stop) * (leaves(cutLine(edges[i].line, at, stop)) ? 50 : 1); }

/** The ways of a week, all from one place, in sheet units: from its own door to the door of the other. Where two share a street they lie side by side. */
export function waysFrom(map: WallNetOf, from: string, to: readonly string[], side = 13): Pt[][] {
  const { net } = map, { edges } = net, start = map.places.find((p) => p.id === from);
  if (!start) return to.map(() => []);
  const worn = new Map<number, number>();
  return to.map((id, nth) => {
    const end = map.places.find((p) => p.id === id);
    if (!end || end === start) return [];
    const price = (i: number): number => 1 + Math.min(2, worn.get(i) ?? 0) * 0.08, { best, via, first } = reachOf(net, start.gates, price);
    let least = FAR, goal: Gates[number] | null = null, straight = -1, node = -1;
    for (const g of end.gates) {
      const e = edges[g.edge], own = lengthOf(g.lane);
      for (const [n, stop] of [[e.a, 0], [e.b, lengthOf(e.line)]] as const) { const cost = best[n] + piece(net, g.edge, g.at, stop) * price(g.edge) + own; if (cost < least) { least = cost; goal = g; node = n; straight = -1; } }
      start.gates.forEach((s, k) => { if (s.edge !== g.edge) return; const cost = lengthOf(s.lane) + own + piece(net, g.edge, s.at, g.at); if (cost < least) { least = cost; goal = g; straight = k; } });
    }
    if (!goal || least >= FAR) return [];
    const parts: Pt[][] = [goal.lane.slice().reverse()], used = [goal.edge]; let gate = start.gates[Math.max(0, straight)];
    if (straight >= 0) parts.unshift(cutLine(edges[goal.edge].line, gate.at, goal.at)); else {
      const last = edges[goal.edge]; gate = start.gates[first[node]];
      parts.unshift(cutLine(last.line, node === last.a ? 0 : lengthOf(last.line), goal.at));
      for (let guard = 0; guard <= net.nodes.length && via[node] >= 0; guard++) { const i = via[node], e = edges[i], back = e.b === node; parts.unshift(back ? e.line.slice() : e.line.slice().reverse()); used.push(i); node = back ? e.a : e.b; }
      parts.unshift(cutLine(edges[gate.edge].line, gate.at, via[node] === -2 ? 0 : lengthOf(edges[gate.edge].line))); used.push(gate.edge);
    }
    parts.unshift(gate.lane.slice());
    const shared = used.some((i) => worn.has(i)); for (const i of new Set(used)) worn.set(i, (worn.get(i) ?? 0) + 1);
    const clean = trim(parts.flat());
    if (!shared) return clean;
    // Beside the first one as far as there is room, but both ends meet the doors.
    const solid = [...map.places.filter((p) => p !== start && p !== end).map((p) => p.box), ...map.places.flatMap((p) => [p.pitch, p.pennant].filter((b) => b !== undefined)).map(([a, b, c, d]): Box => [a + 1, b + 1, c - 1, d - 1]), ...map.kept, ...map.names.filter((n) => n.prints.includes('room')).flatMap(nameBoxes)];
    for (const by of nth % 2 ? [side, -side, side * 0.6, -side * 0.6] : [-side, side, -side * 0.6, side * 0.6]) { const moved = beside(clean, by).map((p, i, all) => (i && i < all.length - 1 ? p : clean[i])); if (!leaves(moved) && !solid.some((b) => touches(moved, b))) return moved; }
    return clean;
  });
}
/** Takes out points that lie on each other and a turn back on the spot: in by one end of a street and out by the same. */
function trim(line: readonly Pt[]): Pt[] { return line.filter((p, i) => !i || dist(p, line[i - 1]) > 0.5); }
type WallNetOf = Pick<WallMap, 'net' | 'places' | 'kept' | 'names'>;

/** How much longer a way is than the crow flies, from the middle of the first place to the edge of the second. */
export function detour(way: readonly Pt[], from: Box, to: Box): number { const x = (from[0] + from[2]) / 2, y = (from[1] + from[3]) / 2, dx = Math.max(to[0] - x, 0, x - to[2]), dy = Math.max(to[1] - y, 0, y - to[3]); return lengthOf(way) / Math.max(1, Math.sqrt(dx * dx + dy * dy)); }
