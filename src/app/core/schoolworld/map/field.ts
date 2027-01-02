import { hash32 } from '../../visual-identity';
import { Pt, dist } from './shapes';

/** Smooth noise between -1 and 1 that always belongs to its seed. */
export function noise(seed: number): (x: number, y: number) => number {
  const table = new Float32Array(1024);
  let state = hash32(`noise|${seed}`) | 1;
  for (let i = 0; i < 1024; i++) {
    state = Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0;
    table[i] = ((state ^ (state >>> 13)) >>> 0) / 2147483648 - 1;
  }
  const at = (ix: number, iy: number): number => table[(Math.imul(ix, 374761393) + Math.imul(iy, 668265263) ^ Math.imul(ix ^ iy, 1274126177)) >>> 7 & 1023];
  return (x, y) => {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const top = at(ix, iy) * (1 - u) + at(ix + 1, iy) * u, low = at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u;
    return top * (1 - v) + low * v;
  };
}

/** Several octaves of noise: big shapes first, then ever smaller ones. */
export function rough(seed: number, octaves: number): (x: number, y: number) => number {
  const layers = Array.from({ length: octaves }, (_, i) => noise(seed + i * 101));
  return (x, y) => {
    let sum = 0, size = 1, total = 0, scale = 1;
    for (const layer of layers) { sum += layer(x * scale, y * scale) * size; total += size; size *= 0.52; scale *= 2.03; }
    return sum / total;
  };
}

/** Numbers on a lattice over the sheet, read smoothly in between. */
export class Grid {
  readonly data: Float32Array;
  constructor(readonly cols: number, readonly rows: number, readonly step: number, readonly left = 0, readonly top = 0) {
    this.data = new Float32Array(cols * rows);
  }

  fill(value: (x: number, y: number) => number): this {
    for (let r = 0, i = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++, i++) this.data[i] = value(this.left + c * this.step, this.top + r * this.step);
    return this;
  }

  index(x: number, y: number): number {
    const c = Math.max(0, Math.min(this.cols - 1, Math.round((x - this.left) / this.step))), r = Math.max(0, Math.min(this.rows - 1, Math.round((y - this.top) / this.step)));
    return r * this.cols + c;
  }

  point(index: number): Pt {
    return { x: this.left + (index % this.cols) * this.step, y: this.top + Math.floor(index / this.cols) * this.step };
  }

  at(x: number, y: number): number {
    const gx = Math.max(0, Math.min(this.cols - 1.001, (x - this.left) / this.step)), gy = Math.max(0, Math.min(this.rows - 1.001, (y - this.top) / this.step));
    const c = Math.floor(gx), r = Math.floor(gy), u = gx - c, v = gy - r, i = r * this.cols + c, d = this.data;
    return (d[i] * (1 - u) + d[i + 1] * u) * (1 - v) + (d[i + this.cols] * (1 - u) + d[i + this.cols + 1] * u) * v;
  }

  /** Distance of every lattice point to the nearest one that passes, in sheet units (two sweeps). */
  distanceTo(passes: (value: number) => boolean): Grid {
    const out = new Grid(this.cols, this.rows, this.step, this.left, this.top), d = out.data, n = this.cols, side = this.step, skew = this.step * 1.414;
    for (let i = 0; i < d.length; i++) d[i] = passes(this.data[i]) ? 0 : 1e9;
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (c > 0) d[i] = Math.min(d[i], d[i - 1] + side);
      if (r > 0) { d[i] = Math.min(d[i], d[i - n] + side); if (c > 0) d[i] = Math.min(d[i], d[i - n - 1] + skew); if (c < n - 1) d[i] = Math.min(d[i], d[i - n + 1] + skew); }
    }
    for (let r = this.rows - 1; r >= 0; r--) for (let c = n - 1; c >= 0; c--) {
      const i = r * n + c;
      if (c < n - 1) d[i] = Math.min(d[i], d[i + 1] + side);
      if (r < this.rows - 1) { d[i] = Math.min(d[i], d[i + n] + side); if (c < n - 1) d[i] = Math.min(d[i], d[i + n + 1] + skew); if (c > 0) d[i] = Math.min(d[i], d[i + n - 1] + skew); }
    }
    return out;
  }

  /**
   * The lines where the field crosses `level`, with the higher ground on the right. Closed rings first point = last point;
   * the lattice edge counts as lower ground, so every ring closes.
   */
  rings(level: number): Pt[][] {
    const cols = this.cols + 2, rows = this.rows + 2;
    const value = (c: number, r: number): number => (c === 0 || r === 0 || c === cols - 1 || r === rows - 1 ? level - 1e-3 : this.data[(r - 1) * this.cols + c - 1]);
    const next = new Map<number, { to: number; p: Pt }>();
    // An edge of the lattice has one number: twice its left or upper corner, plus one when it runs down.
    const across = (c: number, r: number): number => (r * cols + c) * 2, down = (c: number, r: number): number => (r * cols + c) * 2 + 1;
    const place = (edge: number): Pt => {
      const c = (edge >> 1) % cols, r = Math.floor((edge >> 1) / cols), a = value(c, r), b = edge & 1 ? value(c, r + 1) : value(c + 1, r);
      const t = Math.max(0.02, Math.min(0.98, (level - a) / (b - a || 1)));
      return edge & 1 ? { x: this.left + (c - 1) * this.step, y: this.top + (r - 1 + t) * this.step } : { x: this.left + (c - 1 + t) * this.step, y: this.top + (r - 1) * this.step };
    };
    const link = (from: number, to: number): void => { next.set(from, { to, p: place(from) }); };
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
      const a = value(c, r) >= level, b = value(c + 1, r) >= level, d = value(c + 1, r + 1) >= level, e = value(c, r + 1) >= level;
      const top = across(c, r), right = down(c + 1, r), low = across(c, r + 1), left = down(c, r);
      const kind = (a ? 8 : 0) | (b ? 4 : 0) | (d ? 2 : 0) | (e ? 1 : 0);
      if (kind === 1) link(left, low); else if (kind === 2) link(low, right); else if (kind === 3) link(left, right);
      else if (kind === 4) link(right, top); else if (kind === 5) { link(left, top); link(right, low); } else if (kind === 6) link(low, top);
      else if (kind === 7) link(left, top); else if (kind === 8) link(top, left); else if (kind === 9) link(top, low);
      else if (kind === 10) { link(top, right); link(low, left); } else if (kind === 11) link(top, right); else if (kind === 12) link(right, left);
      else if (kind === 13) link(right, low); else if (kind === 14) link(low, left);
    }
    const rings: Pt[][] = [];
    for (const start of [...next.keys()]) {
      if (!next.has(start)) continue;
      const ring: Pt[] = [];
      let edge = start;
      for (let guard = next.size + 2; guard > 0; guard--) {
        const found = next.get(edge);
        if (!found) break;
        ring.push(found.p);
        next.delete(edge);
        edge = found.to;
      }
      if (ring.length > 5) rings.push(ring);
    }
    return rings.sort((a, b) => b.length - a.length);
  }

  /** What it costs to get from some places to every other one. */
  spread(from: readonly Pt[], cost: (index: number) => number): Float32Array {
    const n = this.cols, best = new Float32Array(this.data.length).fill(Infinity), heap: number[] = [];
    for (const p of from) { const i = this.index(p.x, p.y); best[i] = 0; push(heap, best, i); }
    while (heap.length) {
      const i = pop(heap, best), c = i % n, r = Math.floor(i / n);
      for (const [dc, dr] of STEPS) {
        const cc = c + dc, rr = r + dr; if (cc < 0 || rr < 0 || cc >= n || rr >= this.rows) continue;
        const j = rr * n + cc, total = best[i] + cost(j) * this.step * (dc && dr ? 1.414 : 1);
        if (total < best[j] - 1e-3) { best[j] = total; push(heap, best, j); }
      }
    }
    return best;
  }

  /** The cheapest way between two places. `cost` is per unit of length; Infinity blocks. */
  way(from: Pt, to: Pt, cost: (index: number, previous: number) => number): Pt[] | null {
    const start = this.index(from.x, from.y), goal = this.index(to.x, to.y), n = this.cols, best = new Float32Array(this.data.length).fill(Infinity), back = new Int32Array(this.data.length).fill(-1);
    const heap: number[] = [start], key = new Float32Array(this.data.length), end = this.point(goal);
    const hope = (i: number): number => dist(this.point(i), end) * 0.35;
    best[start] = 0;
    key[start] = hope(start);
    while (heap.length) {
      const i = pop(heap, key);
      if (i === goal) break;
      const c = i % n, r = Math.floor(i / n);
      for (const [dc, dr] of STEPS) {
        const cc = c + dc, rr = r + dr;
        if (cc < 0 || rr < 0 || cc >= n || rr >= this.rows) continue;
        const j = rr * n + cc, price = cost(j, i);
        if (price === Infinity) continue;
        const total = best[i] + price * this.step * (dc && dr ? 1.414 : 1);
        if (total < best[j] - 1e-4) { best[j] = total; back[j] = i; key[j] = total + hope(j); push(heap, key, j); }
      }
    }
    if (best[goal] === Infinity) return null;
    const line: Pt[] = [];
    for (let i = goal; i !== -1; i = back[i]) line.push(this.point(i));
    return line.reverse();
  }
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

function push(heap: number[], key: Float32Array, item: number): void {
  let i = heap.push(item) - 1;
  while (i > 0) { const up = (i - 1) >> 1; if (key[heap[up]] <= key[item]) break; heap[i] = heap[up]; i = up; }
  heap[i] = item;
}

function pop(heap: number[], key: Float32Array): number {
  const top = heap[0], last = heap.pop()!;
  if (heap.length) {
    let i = 0;
    for (;;) {
      let down = i * 2 + 1;
      if (down >= heap.length) break;
      if (down + 1 < heap.length && key[heap[down + 1]] < key[heap[down]]) down++;
      if (key[heap[down]] >= key[last]) break;
      heap[i] = heap[down];
      i = down;
    }
    heap[i] = last;
  }
  return top;
}
