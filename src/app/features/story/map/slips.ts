import type { Box, Pt } from '../../../core/schoolworld/map/shapes';
import { PrintMode, WALL_H, WALL_W, WallMap, nameBoxes } from '../../../core/schoolworld/map/wall';
import { marginBox } from '../../../core/schoolworld/map/wall-names';
export { phoneView } from '../../../core/schoolworld/map/wall-phone';

/** Carries a point of the sheet into the picture on the page. */
export type Lens = (p: Pt) => Pt;
/** What the page needs to know of a map once it is printed. */
export type WallPins = Pick<WallMap, 'scale' | 'word' | 'land' | 'title' | 'rose' | 'phone' | 'names' | 'places' | 'net' | 'kept' | 'margins'>;
export const pinsOf = ({ scale, word, land, title, rose, phone, names, places, net, kept, margins }: WallMap): WallPins => ({ scale, word, land, title, rose, phone, names, places, net, kept, margins });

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

export interface Slip { id: string; /** The place it speaks of. */ at: string; /** Size in picture pixels, text included. */ wide: number; high: number; /** Own school and next game: as close to their school as it goes, and never left out while the school is in view. */ close?: boolean }
export interface PinnedSlip { id: string; /** Upper left corner in picture pixels. */ x: number; y: number; /** How far it lies from its place, at most `THREAD` times its own height, `FURTHEST` for a close one in a full corner. From about half its height on a thread should join them. */ away: number; thread: [Pt, Pt]; /** There was no free way for the thread of a close slip: it has to run above something. */ over?: boolean }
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
/** Longest thread in heights of a slip: for most, and for a slip that should hang close. */
export const THREAD = 2, CLOSE = 0.6, /** Where nothing else is left for it. */ FURTHEST = 4;
const CELL = 4, HARD = 1, SOFT = 2, /** Schools, ways, pennants, the title and other slips: nothing ever lies on them. Printed names are only HARD. */ FIRM = 4;
/** How a slip looks for room: what it must not touch, how long its thread may be, whether it may lie on the printed name of its own place, and whether its thread may cross something. */
interface Try { mask: number; reach: number; own?: boolean; loose?: boolean }
const TRIES: readonly Try[] = [{ mask: HARD | SOFT, reach: THREAD }, { mask: HARD, reach: THREAD }];
/** Who plays whom is never missing: beside the school, then over the printed name it repeats, then further off, and at last over other print. */
const FIRST: readonly Try[] = [{ mask: HARD | SOFT, reach: CLOSE }, { mask: HARD, reach: CLOSE }, { mask: HARD, reach: CLOSE, own: true }, { mask: HARD, reach: THREAD }, { mask: HARD, reach: THREAD, own: true }, { mask: FIRM, reach: CLOSE }, { mask: FIRM, reach: THREAD }, { mask: FIRM, reach: FURTHEST }, { mask: FIRM, reach: FURTHEST, loose: true }, { mask: FIRM, reach: FURTHEST * 3, loose: true }];

/**
 * Lays every slip as near to its place as it gets without touching a school, a pitch, a name, a remark, a pennant, a way or another slip.
 * Its thread is short and crosses none of them either.
 * Only when nothing else is left it may lie on a house without a pitch: a kiosk, a hall, a landmark.
 * Own school and next game (`close`) cover a printed name before they give up.
 * Null where the picture is too full for a slip or its place is out of view: the page then says it in its list instead.
 */
export function pinSlips(board: Pinboard): (PinnedSlip | null)[] {
  const { pins, lens, view, slips } = board, { cols, rows, full, block } = cover(board), print = pins.names.filter((n) => n.prints.includes(board.mode)), near = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
  return slips.map((slip) => {
    const place = pins.places.find((p) => p.id === slip.at);
    if (!place) return null;
    const own = boxThrough(lens, place.box); if (own[2] < view[0] + 8 || own[0] > view[2] - 8 || own[3] < view[1] + 8 || own[1] > view[3] - 8) return null;
    const sum = new Int32Array((cols + 1) * (rows + 1)), line = cols + 1;
    const w = Math.ceil(slip.wide / CELL), h = Math.ceil(slip.high / CELL), mx = (own[0] + own[2]) / 2, my = (own[1] + own[3]) / 2;
    const joined = (x: number, y: number): [Pt, Pt] => { const p = { x: near(mx, x + 6, x + slip.wide - 6), y: near(my, y + 6, y + slip.high - 6) }, q = { x: near(p.x, own[0], own[2]), y: near(p.y, own[1], own[3]) }; return [q, { x: near(q.x, x, x + slip.wide), y: near(q.y, y, y + slip.high) }]; };
    const clear = ([q, p]: [Pt, Pt], bar: number): boolean => { const n = Math.ceil(far(q, p) / CELL); for (let t = 1; t < n; t++) { const x = q.x + ((p.x - q.x) * t) / n, y = q.y + ((p.y - q.y) * t) / n; if (x > own[0] - 7 && x < own[2] + 7 && y > own[1] - 7 && y < own[3] + 7) continue; const c = Math.floor((x - view[0]) / CELL), r = Math.floor((y - view[1]) / CELL); if (c >= 0 && r >= 0 && c < cols && r < rows && full[r * cols + c] & bar) return false; } return true; };
    let least = Infinity, found: { x: number; y: number; over?: boolean } | null = null;
    const mine = new Uint8Array(slip.close ? cols * rows : 0);
    if (slip.close) for (const n of print) if (n.text.de === (place.call ?? place.name).de) for (const b of nameBoxes(n)) mark(mine, cols, rows, view, boxThrough(lens, b), 2);
    for (const { mask, reach, own: over, loose } of slip.close ? FIRST : TRIES) {
      const most = slip.high * reach, bar = mask & FIRM ? FIRM : HARD;
      for (let y = 0; y < rows; y++) for (let x = 0, run = 0; x < cols; x++) { const at = y * cols + x; run += full[at] & mask && !(over && mine[at] && !(full[at] & FIRM)) ? 1 : 0; sum[(y + 1) * line + x + 1] = sum[y * line + x + 1] + run; }
      for (let r = 0; r + h <= rows; r++) for (let c = 0; c + w <= cols; c++) {
        const x = view[0] + c * CELL, y = view[1] + r * CELL, gx = Math.max(0, own[0] - x - slip.wide, x - own[2]), gy = Math.max(0, own[1] - y - slip.high, y - own[3]), cost = gx + gy * 1.1 + (Math.abs(x + slip.wide / 2 - mx) + Math.abs(y + slip.high / 2 - my)) * 0.12 - (y >= own[3] ? 3 : 0);
        if (cost >= least || gx * gx + gy * gy > most * most || sum[(r + h) * line + c + w] - sum[r * line + c + w] - sum[(r + h) * line + c] + sum[r * line + c] !== 0 || !(loose || clear(joined(x, y), bar))) continue;
        least = cost; found = loose ? { x, y, over: true } : { x, y };
      }
      if (found) break;
    }
    if (!found) return null;
    const { x, y } = found, thread = joined(x, y), [q, p] = thread, n = Math.ceil(far(q, p) / CELL);
    block([x, y, x + slip.wide, y + slip.high], 3, HARD | SOFT | FIRM); for (let t = 1; t < n; t++) { const u = q.x + ((p.x - q.x) * t) / n, v = q.y + ((p.y - q.y) * t) / n; block([u, v, u, v], 3, HARD | SOFT | FIRM); }
    return { id: slip.id, x, y, away: Math.round(far(q, p)), thread, ...(found.over ? { over: true } : {}) };
  });
}
const far = (a: Pt, b: Pt): number => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

function mark(cells: Uint8Array, cols: number, rows: number, view: Box, b: Box, grow: number, bit = 1): void {
  const x0 = Math.max(0, Math.floor((b[0] - grow - view[0]) / CELL)), y0 = Math.max(0, Math.floor((b[1] - grow - view[1]) / CELL)), x1 = Math.min(cols, Math.ceil((b[2] + grow - view[0]) / CELL)), y1 = Math.min(rows, Math.ceil((b[3] + grow - view[1]) / CELL));
  for (let y = y0; y < y1; y++) for (let i = y * cols + x0; i < y * cols + x1; i++) cells[i] |= bit;
}

/** What already lies on the picture, as a lattice of small cells. */
function cover({ pins, mode, lens, view, pennants, kept, ways, rope = 7 }: Pinboard): { cols: number; rows: number; full: Uint8Array; block: (b: Box, grow?: number, bit?: number) => void } {
  const cols = Math.max(1, Math.ceil((view[2] - view[0]) / CELL)), rows = Math.max(1, Math.ceil((view[3] - view[1]) / CELL)), full = new Uint8Array(cols * rows);
  const block = (b: Box, grow = 2, bit = HARD | FIRM): void => mark(full, cols, rows, view, b, grow, bit);
  for (const p of pins.places) { block(boxThrough(lens, p.box), 2, p.pitch ? HARD | FIRM : SOFT); if (p.pitch) block(boxThrough(lens, p.pitch)); if (p.pennant && (!pennants || pennants.includes(p.id))) block(boxThrough(lens, p.pennant)); }
  for (const n of pins.names) if (n.prints.includes(mode)) for (const b of nameBoxes(n)) block(boxThrough(lens, b), 1, HARD);
  for (const m of pins.margins) if (m.prints.includes(mode)) block(boxThrough(lens, marginBox(m)), 1, HARD);
  pins.kept.forEach((b, i) => block(boxThrough(lens, b), 2, i ? SOFT : HARD | FIRM));
  for (const b of kept ?? []) block(b, 0);
  for (const way of ways ?? []) { const line = way.map(lens); for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)) / CELL)); for (let t = 0; t <= n; t++) { const x = a.x + ((b.x - a.x) * t) / n, y = a.y + ((b.y - a.y) * t) / n; block([x - rope, y - rope, x + rope, y + rope], 0); } } }
  return { cols, rows, full, block };
}

/**
 * Where a small title may lie on the phone, in picture pixels: as far up and out as possible, over no way, name, slip or thread.
 * Null if the large title of the sheet is in view anyway, or if there is no room: then the page says the name in its own head.
 */
export function plaqueSpot(board: Pinboard, pinned: readonly (PinnedSlip | null)[], wide: number, high: number): Box | null {
  const { view, lens, pins, slips } = board, big = boxThrough(lens, pins.title.box); if (big[0] < view[2] && big[2] > view[0] && big[1] < view[3] && big[3] > view[1]) return null;
  const { cols, rows, full, block } = cover(board), w = Math.ceil(wide / CELL), h = Math.ceil(high / CELL);
  pinned.forEach((s, i) => { if (!s) return; block([s.x, s.y, s.x + slips[i].wide, s.y + slips[i].high], 4); const [q, p] = s.thread, n = Math.ceil(far(q, p) / CELL); for (let t = 0; t <= n; t++) { const x = q.x + ((p.x - q.x) * t) / Math.max(1, n), y = q.y + ((p.y - q.y) * t) / Math.max(1, n); block([x, y, x, y], 4); } });
  const sum = new Int32Array((cols + 1) * (rows + 1)), line = cols + 1; for (let y = 0; y < rows; y++) for (let x = 0, run = 0; x < cols; x++) { run += full[y * cols + x] ? 1 : 0; sum[(y + 1) * line + x + 1] = sum[y * line + x + 1] + run; }
  let least = Infinity, found: Box | null = null;
  for (let r = 2; r + h + 2 <= rows; r++) for (let c = 2; c + w + 2 <= cols; c++) { const cost = Math.min(r, rows - r - h) * 1.3 + Math.min(c, cols - c - w) + (r > rows / 2 ? 14 : 0); if (cost < least && sum[(r + h) * line + c + w] - sum[r * line + c + w] - sum[(r + h) * line + c] + sum[r * line + c] === 0) { least = cost; found = [view[0] + c * CELL, view[1] + r * CELL, view[0] + (c + w) * CELL, view[1] + (r + h) * CELL]; } }
  return found;
}
