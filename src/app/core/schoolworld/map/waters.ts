import * as exact from '../exact';
import { Pt } from './shapes';

/** What a shore is made of: distances to boxes, blobs and rivers, below zero inside, and the bent lines that rivers follow. */
export type Shape = (x: number, y: number) => number;
/** A river from its source to its mouth, with its width at every point. */
export interface Stream { line: Pt[]; wide: number[]; /** An arm or a side of something else: it has no name of its own. */ mute?: boolean }

/** Distance to the edge of a turned box: below zero inside. */
export const boxAt = (c: Pt, long: number, wide: number, angle: number): Shape => {
  const cos = exact.cos(angle), sin = exact.sin(angle);
  return (x, y) => { const dx = x - c.x, dy = y - c.y, u = Math.abs(dx * cos + dy * sin) - long / 2, v = Math.abs(dy * cos - dx * sin) - wide / 2, a = Math.max(u, 0), b = Math.max(v, 0); return Math.sqrt(a * a + b * b) + Math.min(Math.max(u, v), 0); };
};
export const blobAt = (c: Pt, rx: number, ry: number, angle = 0): Shape => {
  const cos = exact.cos(angle), sin = exact.sin(angle), least = Math.min(rx, ry);
  return (x, y) => { const dx = x - c.x, dy = y - c.y, u = (dx * cos + dy * sin) / rx, v = (dy * cos - dx * sin) / ry, r = Math.sqrt(u * u + v * v); return (r - 1) * least * (r > 1 ? 1.15 : 1); };
};
export function streamAt(s: Stream): Shape {
  // Asked for every cell of the sheet: the piece that was nearest last time is most likely nearest again, and the others fall out at once.
  const n = s.line.length, ax = s.line.map((p) => p.x), ay = s.line.map((p) => p.y), w = s.wide; let last = 1;
  const to = (i: number, x: number, y: number): number => { const dx = ax[i] - ax[i - 1], dy = ay[i] - ay[i - 1], ux = x - ax[i - 1], uy = y - ay[i - 1], t = Math.max(0, Math.min(1, (ux * dx + uy * dy) / (dx * dx + dy * dy || 1))), vx = ux - dx * t, vy = uy - dy * t; return Math.sqrt(vx * vx + vy * vy) - (w[i - 1] + (w[i] - w[i - 1]) * t) / 2; };
  return (x, y) => {
    let best = to(last, x, y);
    for (let i = 1; i < n; i++) {
      const reach = best + (w[i - 1] > w[i] ? w[i - 1] : w[i]) / 2, a = ax[i - 1], b = ax[i], c = ay[i - 1], d = ay[i];
      if ((a < b ? a : b) - reach > x || (a > b ? a : b) + reach < x || (c < d ? c : d) - reach > y || (c > d ? c : d) + reach < y) continue;
      const here = to(i, x, y); if (here < best) { best = here; last = i; }
    }
    return best;
  };
}

/** A bent line through the points, with `n` steps between two of them. */
export function bow(points: readonly Pt[], n = 10): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t * t * t);
      out.push({ x: f(a.x, b.x, c.x, d.x), y: f(a.y, b.y, c.y, d.y) });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}
export const stream = (points: readonly Pt[], wide: readonly number[]): Stream => ({ line: bow(points, 9), wide: wide.flatMap((w, i) => (i < wide.length - 1 ? Array.from({ length: 9 }, (_, k) => w + ((wide[i + 1] - w) * k) / 9) : [w])) });
export const smoothstep = (v: number): number => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
