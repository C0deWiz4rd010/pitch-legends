import { Grid } from './field';
import { Box, Pt, boxOf, inside } from './shapes';
import { WALL_H, WALL_W } from './wall';

/** What already lies on a spot of the sheet. */
export const WATER = 1, ROAD = 2, RAIL = 4, PLACE = 8, NAME = 16, STEEP = 32, PENNANT = 64, TITLE = 128, HOUSE = 256, /** Strip below something that must be seen: a tree may stand there, a house would hide it. */ SHADE = 512, /** Kept open for a road that comes later. */ KEEP = 1024;
const SIZE = 10;

/** A lattice that knows which ground is taken, so that nothing is ever laid on something else. */
export class Room {
  readonly cols = WALL_W / SIZE;
  readonly rows = WALL_H / SIZE;
  readonly data = new Uint16Array(this.cols * this.rows);
  private readonly sums = new Map<number, Int32Array>();

  private touched(): void { this.sums.clear(); }

  fill(bit: number, test: (x: number, y: number) => boolean): void {
    for (let r = 0, i = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++, i++) if (test((c + 0.5) * SIZE, (r + 0.5) * SIZE)) this.data[i] |= bit;
    this.touched();
  }

  box(bit: number, [x0, y0, x1, y1]: Box): void {
    const c1 = Math.min(this.cols, Math.ceil(x1 / SIZE)), r1 = Math.min(this.rows, Math.ceil(y1 / SIZE));
    for (let r = Math.max(0, Math.floor(y0 / SIZE)); r < r1; r++) for (let c = Math.max(0, Math.floor(x0 / SIZE)); c < c1; c++) this.data[r * this.cols + c] |= bit;
    this.touched();
  }

  ring(bit: number, ring: readonly Pt[]): void {
    const [x0, y0, x1, y1] = boxOf(ring);
    for (let r = Math.max(0, Math.floor(y0 / SIZE)); r < Math.min(this.rows, Math.ceil(y1 / SIZE)); r++) for (let c = Math.max(0, Math.floor(x0 / SIZE)); c < Math.min(this.cols, Math.ceil(x1 / SIZE)); c++) if (inside(ring, (c + 0.5) * SIZE, (r + 0.5) * SIZE)) this.data[r * this.cols + c] |= bit;
    this.touched();
  }

  line(bit: number, line: readonly Pt[], wide: number): void {
    const half = wide / 2 + SIZE * 0.4;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy || 1;
      const c0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - half) / SIZE)), c1 = Math.min(this.cols - 1, Math.floor((Math.max(a.x, b.x) + half) / SIZE)), r0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - half) / SIZE)), r1 = Math.min(this.rows - 1, Math.floor((Math.max(a.y, b.y) + half) / SIZE));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const x = (c + 0.5) * SIZE, y = (r + 0.5) * SIZE, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / len)), ex = x - a.x - dx * t, ey = y - a.y - dy * t;
        if (ex * ex + ey * ey <= half * half) this.data[r * this.cols + c] |= bit;
      }
    }
    this.touched();
  }

  at(x: number, y: number): number { const c = Math.floor(x / SIZE), r = Math.floor(y / SIZE); return c < 0 || r < 0 || c >= this.cols || r >= this.rows ? 2047 : this.data[r * this.cols + c]; }

  private sum(mask: number): Int32Array {
    let sum = this.sums.get(mask);
    if (!sum) {
      const n = this.cols + 1;
      sum = new Int32Array(n * (this.rows + 1));
      for (let r = 0; r < this.rows; r++) { let row = 0; for (let c = 0; c < this.cols; c++) { if (this.data[r * this.cols + c] & mask) row++; sum[(r + 1) * n + c + 1] = sum[r * n + c + 1] + row; } }
      this.sums.set(mask, sum);
    }
    return sum;
  }

  /** How many lattice squares of a box are taken by something of the mask. */
  count([x0, y0, x1, y1]: Box, mask: number): number {
    const sum = this.sum(mask), n = this.cols + 1, c0 = Math.max(0, Math.floor(x0 / SIZE)), r0 = Math.max(0, Math.floor(y0 / SIZE)), c1 = Math.min(this.cols, Math.ceil(x1 / SIZE)), r1 = Math.min(this.rows, Math.ceil(y1 / SIZE));
    return c1 <= c0 || r1 <= r0 ? 0 : sum[r1 * n + c1] - sum[r0 * n + c1] - sum[r1 * n + c0] + sum[r0 * n + c0];
  }
  free(box: Box, mask: number): boolean { return this.count(box, mask) === 0; }

  lineFree(a: Pt, b: Pt, mask: number): boolean {
    const n = Math.max(1, Math.ceil(Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) / 5));
    for (let i = 0; i <= n; i++) if (this.at(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n) & mask) return false;
    return true;
  }

  /** Distance of every spot to the nearest one that is taken by something of the mask. */
  gap(mask: number): Grid {
    const grid = new Grid(this.cols, this.rows, SIZE, SIZE / 2, SIZE / 2);
    for (let i = 0; i < grid.data.length; i++) grid.data[i] = this.data[i] & mask ? 1 : 0;
    return grid.distanceTo((v) => v > 0);
  }

  /** The best free box of a size. `value` judges the middle of a box; null rules it out. */
  find(wide: number, high: number, mask: number, within: Box, step: number, value: (x: number, y: number, box: Box) => number | null): Box | null {
    let best: Box | null = null, most = -Infinity;
    for (let y = within[1]; y + high <= within[3]; y += step) for (let x = within[0]; x + wide <= within[2]; x += step) {
      const box: Box = [x, y, x + wide, y + high];
      if (!this.free(box, mask)) continue;
      const v = value(x + wide / 2, y + high / 2, box);
      if (v !== null && v > most) { most = v; best = box; }
    }
    return best;
  }
}
