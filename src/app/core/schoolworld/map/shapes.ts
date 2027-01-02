/** Plane geometry for the wall maps. Everything here is pure; y points down, as on the sheet. */
import * as exact from '../exact';

export interface Pt {
  x: number;
  y: number;
}

export const pt = (x: number, y: number): Pt => ({ x, y });
export const mix = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const dist = (a: Pt, b: Pt): number => Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));

/** A box as [left, top, right, bottom]. */
export type Box = [number, number, number, number];

export function boxOf(points: readonly Pt[], grow = 0): Box {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (const p of points) {
    if (p.x < left) left = p.x;
    if (p.x > right) right = p.x;
    if (p.y < top) top = p.y;
    if (p.y > bottom) bottom = p.y;
  }
  return [left - grow, top - grow, right + grow, bottom + grow];
}

/** How far two boxes lie apart, edge to edge. */
export const gapOf = (a: Box, b: Box): number => { const x = Math.max(b[0] - a[2], a[0] - b[2], 0), y = Math.max(b[1] - a[3], a[1] - b[3], 0); return Math.sqrt(x * x + y * y); };
export const boxesMeet = (a: Box, b: Box): boolean => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

export function area(points: readonly Pt[]): number {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) sum += points[j].x * points[i].y - points[i].x * points[j].y;
  return sum / 2;
}

export function centre(points: readonly Pt[]): Pt {
  let x = 0, y = 0;
  for (const p of points) { x += p.x; y += p.y; }
  return { x: x / points.length, y: y / points.length };
}

export function inside(points: readonly Pt[], x: number, y: number): boolean {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i], b = points[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return dist(p, { x: a.x + dx * t, y: a.y + dy * t });
}

export function distToLine(p: Pt, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, distToSegment(p, line[i - 1], line[i]));
  return best;
}

export function crossing(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b.x - a.x, ry = b.y - a.y, sx = d.x - c.x, sy = d.y - c.y, det = rx * sy - ry * sx;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det, u = ((c.x - a.x) * ry - (c.y - a.y) * rx) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { x: a.x + rx * t, y: a.y + ry * t } : null;
}

export function lengthOf(line: readonly Pt[]): number {
  let sum = 0;
  for (let i = 1; i < line.length; i++) sum += dist(line[i - 1], line[i]);
  return sum;
}

/** The point and direction after `at` units along a line. */
export function along(line: readonly Pt[], at: number): { x: number; y: number; angle: number } {
  let rest = at;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], step = dist(a, b);
    if (rest <= step || i === line.length - 1) {
      const t = step ? rest / step : 0;
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, angle: exact.atan2(b.y - a.y, b.x - a.x) };
    }
    rest -= step;
  }
  return { ...line[0], angle: 0 };
}

/** Points every `step` units, ends included. */
export function resample(line: readonly Pt[], step: number): Pt[] {
  const total = lengthOf(line), count = Math.max(1, Math.round(total / step));
  return Array.from({ length: count + 1 }, (_, i) => { const p = along(line, (total * i) / count); return { x: p.x, y: p.y }; });
}

/** Chaikin: cuts the corners `rounds` times; an open line keeps its ends. */
export function smooth(points: readonly Pt[], rounds: number, closed = false): Pt[] {
  let line = points.slice();
  for (let round = 0; round < rounds; round++) {
    const next: Pt[] = closed ? [] : [line[0]];
    const last = closed ? line.length : line.length - 1;
    for (let i = 0; i < last; i++) {
      const a = line[i], b = line[(i + 1) % line.length];
      next.push(mix(a, b, 0.25), mix(a, b, 0.75));
    }
    if (!closed) next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}

/** A line moved sideways, to the right of its direction for positive amounts. */
export function beside(line: readonly Pt[], by: number): Pt[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], len = dist(a, b) || 1;
    return { x: p.x - ((b.y - a.y) / len) * by, y: p.y + ((b.x - a.x) / len) * by };
  });
}

/** A convex piece of ground; `gap` belongs to the edge from point i to point i+1: half the width of the road that runs there. */
export interface Cell {
  ring: Pt[];
  gap: number[];
}

/** Cuts a convex cell along the line through `p` in direction `angle`. Returns the pieces and the cut itself. */
export function cut(cell: Cell, p: Pt, angle: number, gap: number): { left: Cell; right: Cell; seam: [Pt, Pt] } | null {
  const nx = -exact.sin(angle), ny = exact.cos(angle);
  const side = cell.ring.map((q) => (q.x - p.x) * nx + (q.y - p.y) * ny);
  if (side.every((s) => s >= -1e-6) || side.every((s) => s <= 1e-6)) return null;
  const left: Cell = { ring: [], gap: [] }, right: Cell = { ring: [], gap: [] }, seam: Pt[] = [];
  const n = cell.ring.length;
  for (let i = 0; i < n; i++) {
    const a = cell.ring[i], b = cell.ring[(i + 1) % n], sa = side[i], sb = side[(i + 1) % n], g = cell.gap[i];
    const here = sa >= 0 ? right : left, there = sa >= 0 ? left : right;
    here.ring.push(a);
    here.gap.push(g);
    if (sa >= 0 !== sb >= 0) {
      const q = mix(a, b, sa / (sa - sb));
      here.ring.push(q);
      here.gap.push(gap);
      there.ring.push(q);
      there.gap.push(g);
      seam.push(q);
    }
  }
  if (seam.length !== 2 || left.ring.length < 3 || right.ring.length < 3) return null;
  return { left, right, seam: [seam[0], seam[1]] };
}

/** Shrinks a convex ring by a distance of its own per edge. Null when nothing useful is left. */
export function shrink(ring: readonly Pt[], by: readonly number[] | number): Pt[] | null {
  const clockwise = area(ring) > 0, n = ring.length;
  let out: Cell = { ring: ring.slice(), gap: ring.map(() => 0) };
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], len = dist(a, b), d = typeof by === 'number' ? by : by[i];
    if (len < 1e-6) continue;
    const nx = ((clockwise ? -1 : 1) * (b.y - a.y)) / len, ny = ((clockwise ? 1 : -1) * (b.x - a.x)) / len;
    const p = { x: a.x + nx * d, y: a.y + ny * d };
    const signed = out.ring.map((q) => (q.x - p.x) * nx + (q.y - p.y) * ny);
    if (signed.every((s) => s <= 0)) return null;
    if (signed.every((s) => s >= 0)) continue;
    const next: Pt[] = [];
    out.ring.forEach((q, k) => {
      const r = out.ring[(k + 1) % out.ring.length], sq = signed[k], sr = signed[(k + 1) % out.ring.length];
      if (sq >= 0) next.push(q);
      if (sq >= 0 !== sr >= 0) next.push(mix(q, r, sq / (sq - sr)));
    });
    out = { ring: next, gap: [] };
  }
  const clean = out.ring.filter((p, i) => dist(p, out.ring[(i + 1) % out.ring.length]) > 0.5);
  return clean.length >= 3 && Math.abs(area(clean)) > 30 ? clean : null;
}

/** The narrowest upright box around a ring: its axis, length and width. */
export function frame(ring: readonly Pt[]): { c: Pt; angle: number; long: number; wide: number } {
  let best = { c: centre(ring), angle: 0, long: 1, wide: Infinity }, least = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    if (dist(a, b) < 1) continue;
    const angle = exact.atan2(b.y - a.y, b.x - a.x), cos = exact.cos(angle), sin = exact.sin(angle);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const p of ring) {
      const u = p.x * cos + p.y * sin, v = -p.x * sin + p.y * cos;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const size = (u1 - u0) * (v1 - v0);
    if (size < least) {
      least = size;
      const u = (u0 + u1) / 2, v = (v0 + v1) / 2, c = { x: u * cos - v * sin, y: u * sin + v * cos };
      best = u1 - u0 >= v1 - v0 ? { c, angle, long: u1 - u0, wide: v1 - v0 } : { c, angle: angle + Math.PI / 2, long: v1 - v0, wide: u1 - u0 };
    }
  }
  return best;
}

/** A rectangle around `c`, `long` along `angle`. */
export function slab(c: Pt, angle: number, long: number, wide: number): Pt[] {
  const ux = (exact.cos(angle) * long) / 2, uy = (exact.sin(angle) * long) / 2, vx = (-exact.sin(angle) * wide) / 2, vy = (exact.cos(angle) * wide) / 2;
  return [pt(c.x - ux - vx, c.y - uy - vy), pt(c.x + ux - vx, c.y + uy - vy), pt(c.x + ux + vx, c.y + uy + vy), pt(c.x - ux + vx, c.y - uy + vy)];
}
