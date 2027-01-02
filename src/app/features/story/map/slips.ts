import type { Box, Pt } from '../../../core/schoolworld/map/shapes';
import { PrintMode, WALL_H, WALL_W, WallMap } from '../../../core/schoolworld/map/wall';

/** Carries a point of the sheet into the picture on the page. */
export type Lens = (p: Pt) => Pt;
/** What the page needs to know of a map once it is printed. */
export type WallPins = Pick<WallMap, 'scale' | 'word' | 'land' | 'title' | 'rose' | 'plaque' | 'names' | 'places' | 'net' | 'kept' | 'margins'>;
export const pinsOf = ({ scale, word, land, title, rose, plaque, names, places, net, kept, margins }: WallMap): WallPins => ({ scale, word, land, title, rose, plaque, names, places, net, kept, margins });

/** The sheet hangs in the room: four corners in picture pixels (top left, top right, bottom right, bottom left) say how. */
export function lensOf(corners: readonly [Pt, Pt, Pt, Pt]): Lens {
  const rows: number[][] = [], from = [[0, 0], [WALL_W, 0], [WALL_W, WALL_H], [0, WALL_H]];
  from.forEach(([x, y], i) => { const { x: u, y: v } = corners[i]; rows.push([x, y, 1, 0, 0, 0, -x * u, -y * u, u], [0, 0, 0, x, y, 1, -x * v, -y * v, v]); });
  for (let i = 0; i < 8; i++) {
    let top = i; for (let r = i; r < 8; r++) if (Math.abs(rows[r][i]) > Math.abs(rows[top][i])) top = r;
    [rows[i], rows[top]] = [rows[top], rows[i]];
    for (let r = 0; r < 8; r++) if (r !== i) { const f = rows[r][i] / rows[i][i]; for (let c = i; c < 9; c++) rows[r][c] -= f * rows[i][c]; }
  }
  const a = rows.map((r, i) => r[8] / r[i]);
  return ({ x, y }) => { const w = a[6] * x + a[7] * y + 1; return { x: (a[0] * x + a[1] * y + a[2]) / w, y: (a[3] * x + a[4] * y + a[5]) / w }; };
}
/** The upright box in the picture around a box of the sheet. */
export function boxThrough(lens: Lens, [x0, y0, x1, y1]: Box): Box {
  const q = [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }].map(lens), xs = q.map((p) => p.x), ys = q.map((p) => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/** Tracing paper over a school nobody knows yet: building and pitch, no more. */
export const paperBox = (place: Pick<WallPins['places'][number], 'box'>): Box => [place.box[0] - 10, place.box[1] - 12, place.box[2] + 10, place.box[3] + 10];

export interface Slip { id: string; /** The place it speaks of. */ at: string; /** Size in picture pixels, text included. */ wide: number; high: number }
export interface PinnedSlip { id: string; /** Upper left corner in picture pixels. */ x: number; y: number; /** How far it lies from its place; from about its own height on a thread should join them. */ away: number; thread: [Pt, Pt] }
export interface Pinboard {
  pins: WallPins; mode: PrintMode; lens: Lens;
  /** The part of the picture that shows the map and is not hidden by heads or tables. */
  view: Box;
  /** Most important first: they choose first. */
  slips: readonly Slip[];
  /** Ways in sheet units and half their width in picture pixels. */
  ways?: readonly (readonly Pt[])[]; rope?: number;
  /** Places whose pennant hangs. Leave out for all. */
  pennants?: readonly string[];
  /** Other boxes in picture pixels: tags, photographs, hands. */
  kept?: readonly Box[];
}
const CELL = 4;

/**
 * Lays every slip as near to its place as it gets without touching a school, a pitch, a name, a pennant, a way or another slip.
 * Null where the picture is too full for a slip: the page then says it in its list instead.
 */
export function pinSlips(board: Pinboard): (PinnedSlip | null)[] {
  const { pins, mode, lens, view, slips } = board, cols = Math.max(1, Math.ceil((view[2] - view[0]) / CELL)), rows = Math.max(1, Math.ceil((view[3] - view[1]) / CELL)), full = new Uint8Array(cols * rows);
  const block = (b: Box, grow = 2): void => { const x0 = Math.max(0, Math.floor((b[0] - grow - view[0]) / CELL)), y0 = Math.max(0, Math.floor((b[1] - grow - view[1]) / CELL)), x1 = Math.min(cols, Math.ceil((b[2] + grow - view[0]) / CELL)), y1 = Math.min(rows, Math.ceil((b[3] + grow - view[1]) / CELL)); for (let y = y0; y < y1; y++) full.fill(1, y * cols + x0, y * cols + Math.max(x0, x1)); };
  for (const p of pins.places) { block(boxThrough(lens, p.box)); if (p.pitch) block(boxThrough(lens, p.pitch)); if (p.pennant && (!board.pennants || board.pennants.includes(p.id))) block(boxThrough(lens, p.pennant)); }
  for (const n of pins.names) if (n.prints.includes(mode)) block(boxThrough(lens, n.box), 1);
  for (const b of pins.kept) block(boxThrough(lens, b));
  if (mode === 'phone') block(boxThrough(lens, pins.plaque));
  for (const b of board.kept ?? []) block(b, 0);
  const rope = board.rope ?? 7;
  for (const way of board.ways ?? []) { const line = way.map(lens); for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / CELL)); for (let t = 0; t <= n; t++) { const x = a.x + ((b.x - a.x) * t) / n, y = a.y + ((b.y - a.y) * t) / n; block([x - rope, y - rope, x + rope, y + rope], 0); } } }
  return slips.map((slip) => {
    const place = pins.places.find((p) => p.id === slip.at);
    if (!place) return null;
    const sum = new Int32Array((cols + 1) * (rows + 1)), line = cols + 1;
    for (let y = 0; y < rows; y++) for (let x = 0, run = 0; x < cols; x++) { run += full[y * cols + x]; sum[(y + 1) * line + x + 1] = sum[y * line + x + 1] + run; }
    const own = boxThrough(lens, place.box), w = Math.ceil(slip.wide / CELL), h = Math.ceil(slip.high / CELL), mx = (own[0] + own[2]) / 2, my = (own[1] + own[3]) / 2;
    let least = Infinity, found: { x: number; y: number } | null = null;
    for (let r = 0; r + h <= rows; r++) for (let c = 0; c + w <= cols; c++) {
      const x = view[0] + c * CELL, y = view[1] + r * CELL, gx = Math.max(0, own[0] - x - slip.wide, x - own[2]), gy = Math.max(0, own[1] - y - slip.high, y - own[3]), cost = gx + gy * 1.1 + (Math.abs(x + slip.wide / 2 - mx) + Math.abs(y + slip.high / 2 - my)) * 0.12 - (y >= own[3] ? 3 : 0);
      if (cost < least && sum[(r + h) * line + c + w] - sum[r * line + c + w] - sum[(r + h) * line + c] + sum[r * line + c] === 0) { least = cost; found = { x, y }; }
    }
    if (!found) return null;
    const { x, y } = found, box: Box = [x, y, x + slip.wide, y + slip.high], near = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
    block(box, 3);
    const p = { x: near(mx, box[0] + 6, box[2] - 6), y: near(my, box[1] + 6, box[3] - 6) }, q = { x: near(p.x, own[0], own[2]), y: near(p.y, own[1], own[3]) };
    return { id: slip.id, x, y, away: Math.round(Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2)), thread: [q, p] };
  });
}
