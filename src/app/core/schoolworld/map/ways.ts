import { Box, Pt, beside, crossing, dist, lengthOf, mix } from './shapes';
import { WALL_FRAME, WALL_H, WALL_W, type WallMap } from './wall';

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

/** The ways of a week, all from one place, in sheet units. They follow the streets; where two share a street they lie side by side. */
export function waysFrom(map: WallNetOf, from: string, to: readonly string[], side = 13): Pt[][] {
  const { nodes, edges } = map.net, start = map.places.find((p) => p.id === from);
  if (!start) return to.map(() => []);
  const long = edges.map((e) => lengthOf(e.line)), out = edges.map((e) => (leaves(e.line) ? 50 : 1)), worn = new Map<number, number>();
  return to.map((id, nth) => {
    const end = map.places.find((p) => p.id === id);
    if (!end || end === start) return [];
    const best = nodes.map(() => FAR), via = nodes.map(() => -1), done = nodes.map(() => false), price = (i: number): number => (1 + (worn.get(i) ?? 0) * 0.7) * out[i], a = start.gate, b = end.gate;
    const meet = (node: number, cost: number, edge: number): void => { if (cost < best[node]) { best[node] = cost; via[node] = edge; } };
    // From a gate only the piece up to the crossing counts: the rest of the street may well run off the sheet.
    const piece = (i: number, at: number, stop: number): number => Math.abs(at - stop) * (1 + (worn.get(i) ?? 0) * 0.7) * (leaves(cutLine(edges[i].line, at, stop)) ? 50 : 1);
    meet(edges[a.edge].a, piece(a.edge, a.at, 0), -2); meet(edges[a.edge].b, piece(a.edge, a.at, long[a.edge]), -3);
    for (;;) {
      let here = -1;
      for (let i = 0; i < nodes.length; i++) if (!done[i] && best[i] < FAR && (here < 0 || best[i] < best[here])) here = i;
      if (here < 0) break;
      done[here] = true;
      edges.forEach((e, i) => { if (e.a === here) meet(e.b, best[here] + long[i] * price(i), i); else if (e.b === here) meet(e.a, best[here] + long[i] * price(i), i); });
    }
    const last = edges[b.edge], left = best[last.a] + piece(b.edge, b.at, 0), right = best[last.b] + piece(b.edge, b.at, long[b.edge]), line: Pt[] = [], used: number[] = [];
    if (a.edge === b.edge && piece(a.edge, a.at, b.at) <= Math.min(left, right)) { line.push(...cutLine(edges[a.edge].line, a.at, b.at)); used.push(a.edge); } else {
      if (Math.min(left, right) >= FAR) return [];
      let node = left <= right ? last.a : last.b; const parts: Pt[][] = [cutLine(last.line, node === last.a ? 0 : long[b.edge], b.at)]; used.push(b.edge);
      for (let guard = 0; guard <= nodes.length && via[node] >= 0; guard++) { const i = via[node], e = edges[i], back = e.b === node; parts.unshift(back ? e.line.slice() : e.line.slice().reverse()); used.push(i); node = back ? e.a : e.b; }
      parts.unshift(cutLine(edges[a.edge].line, a.at, via[node] === -2 ? 0 : long[a.edge])); used.push(a.edge);
      for (const p of parts.flat()) line.push(p);
    }
    const shared = used.some((i) => worn.has(i)); for (const i of new Set(used)) worn.set(i, (worn.get(i) ?? 0) + 1);
    const clean = [{ x: start.x, y: start.y }, ...line, { x: end.x, y: end.y }].filter((p, i, all) => !i || dist(p, all[i - 1]) > 0.5);
    if (!shared) return clean;
    // Beside the first one as far as there is room, but both ends meet the gates.
    const solid = [...map.places.filter((p) => p !== start && p !== end).map((p) => p.box), ...map.places.flatMap((p) => [p.pitch, p.pennant].filter((b) => b !== undefined)), ...map.kept, ...map.names.filter((n) => n.prints.includes('room')).map((n) => n.box)];
    for (const by of nth % 2 ? [side, -side, side * 0.6, -side * 0.6] : [-side, side, -side * 0.6, side * 0.6]) { const moved = beside(clean, by).map((p, i, all) => (i && i < all.length - 1 ? p : clean[i])); if (!leaves(moved) && !solid.some((b) => touches(moved, b))) return moved; }
    return clean;
  });
}
type WallNetOf = Pick<WallMap, 'net' | 'places' | 'kept' | 'names'>;
