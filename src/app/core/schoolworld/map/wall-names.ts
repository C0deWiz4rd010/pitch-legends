import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import { Grid, rough } from './field';
import { textWidth } from './glyphs';
import { HOUSE, KEEP, NAME, PENNANT, PLACE, RAIL, ROAD, Room, SHADE, STEEP, TITLE, WATER } from './room';
import { Box, Pt, beside as aside, boxOf, boxesMeet, dist, mix } from './shapes';
import type { BothWords } from './sheet';
import { r1, round } from './town';
import { PrintMode, RemarkTag, WALL_H, WALL_W, WallHouse, WallMargin, WallName, nameBoxes } from './wall';

/** Everything that no name may lie on. */
export const TAKEN = WATER | ROAD | RAIL | PLACE | NAME | STEEP | PENNANT | TITLE | KEEP;
export const ROSE = 84;
export const TITLE_SIZE: readonly [number, number] = [584, 352];
const BOTH: readonly PrintMode[] = ['room', 'near'];

export function best<T>(list: readonly T[], value: (item: T) => number | null): T | null {
  let found: T | null = null, most = -Infinity;
  for (const item of list) { const v = value(item); if (v !== null && v > most) { most = v; found = item; } }
  return found;
}
const wet = (ground: Grid, box: Box): number => { let n = 0, all = 0; for (let y = box[1]; y <= box[3]; y += 30) for (let x = box[0]; x <= box[2]; x += 30) { all++; if (ground.at(x, y) < 0) n++; } return n / all; };

/** Title and compass go where least is lost: into the water or to the rim. Each word has its own favourite corner, so that no two sheets look alike from the door. */
export function titleSpot(ground: Grid, hub: Pt, seed: number, avoid: Box | null = null): Box {
  const [w, h] = TITLE_SIZE, xs = [130, 700, 1210, 1720, 2290], ys = [182, 640, 1110, 1548], spots: Box[] = [];
  for (const x of xs) for (const y of ys) if (x === xs[0] || x === xs[4] || y === ys[0] || y === ys[3]) spots.push([x, y, x + w, y + h]);
  return best(spots, (b) => avoid && boxesMeet([b[0] - 60, b[1] - 60, b[2] + 60, b[3] + 60], avoid) ? null : wet(ground, b) * 1.5 + ((hash32(`${seed}|title|${b[0]}|${b[1]}`) % 1000) / 1000) * 1.3 - Math.max(0, 1 - dist({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }, hub) / 1000) * 4)!;
}
export function roseSpot(ground: Grid, hub: Pt, title: Box, seed: number, avoid: Box | null = null): Box {
  const spots: Box[] = [], tx = (title[0] + title[2]) / 2, ty = (title[1] + title[3]) / 2;
  for (let y = 190; y < 1600; y += 40) for (let x = 110; x < 2660; x += 40) spots.push([x, y, x + 224, y + 262]);
  return best(spots, (b) => (boxesMeet([b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], title) || (avoid && boxesMeet(b, avoid)) ? null : wet(ground, b) * 3 + (Math.abs((b[0] + b[2]) / 2 - WALL_W / 2) / 1500) * 0.9 + (Math.abs(b[1] - 750) / 750) * 0.5 + Math.min(1, dist({ x: b[0] + 112, y: b[1] + 130 }, { x: tx, y: ty }) / 1600) * 0.6 + ((hash32(`${seed}|rose|${b[0] >> 9}|${b[1] >> 9}`) % 1000) / 1000) * 0.9 - Math.max(0, 1 - dist({ x: b[0] + 112, y: b[1] + 130 }, hub) / 700) * 2))!;
}

/** Width of a name in the wider of both languages, as the painter spaces it. */
export function nameWidth(text: BothWords, look: WallName['look'], size: number, big = false): number {
  return Math.max(...[text.de, text.en].map((t) => (look === 'note' ? textWidth(t, 'read', size, 0.6) : look === 'town' && !big ? textWidth(t, 'bold', size) : textWidth(t.toUpperCase(), 'sign', size, size * (look === 'water' ? (big ? 0.24 : 0.32) : look === 'state' ? 0.5 : big ? 0.1 : 0.15)))));
}

/** Finds a place for every name, so that none lies on anything. */
export class Lettering {
  readonly names: WallName[] = [];
  constructor(private readonly room: Room, private readonly ground: Grid) {}

  label(text: BothWords, look: WallName['look'], sizes: readonly number[], near: Pt, reach: number, on: 'land' | 'water', more: { mask?: number; step?: number; value?: (x: number, y: number, box: Box) => number | null } = {}): WallName | null {
    const { room, ground, names } = this, water = on === 'water' || look === 'water';
    for (const size of sizes) {
      const long = nameWidth(text, look, size) + 18, tall = size * 1.02;
      const box = room.find(long, tall, more.mask ?? (water ? TAKEN & ~WATER : TAKEN), [Math.max(80, near.x - reach - long / 2), Math.max(look === 'note' ? 80 : 168, near.y - reach), Math.min(WALL_W - 80, near.x + reach + long / 2), Math.min(WALL_H - 84, near.y + reach)], more.step ?? 20, (x, y, b) => {
        if (look === 'water' && names.some((n) => n.look === 'water' && dist({ x, y }, { x: n.x, y: n.y }) < 360)) return null;
        if (look !== 'town' && names.some((n) => nameBoxes(n).some((o) => Math.abs((o[1] + o[3]) / 2 - y) < 62 && o[0] < b[2] + 24 && o[2] > b[0] - 24))) return null;
        if (water) { for (let u = b[0]; u <= b[2] + 1; u += (b[2] - b[0]) / 6) if (ground.at(u, y) > -size * 0.55) return null; }
        const extra = more.value ? more.value(x, y, b) : 0;
        return extra === null ? null : extra - Math.sqrt((x - near.x) * (x - near.x) + (y - near.y) * (y - near.y) * 1.6);
      });
      if (!box) continue;
      const name: WallName = { text, look, x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.84), size, on: water ? 'water' : 'land', box: box.map(r1) as Box, prints: BOTH };
      room.box(NAME, [box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4]); names.push(name);
      return name;
    }
    return null;
  }

  /**
   * The name of a river swims along with it. `t` says where it would like to stand, from 0 at the source to 1 at the mouth.
   * With `shore`, half the width of a small river, it walks beside it on the bank instead.
   */
  along(text: BothWords, course: readonly Pt[], sizes: readonly number[], t: number, shore = 0): WallName | null {
    // On the bank of a mountain river the slope has to do, if there is nothing else.
    if (shore) { for (const mask of [TAKEN, TAKEN & ~STEEP]) for (const size of sizes) for (const side of [1, -1]) { const name = this.along1(text, aside(course, side * (shore + size * 0.72)), [size], t, mask, 'land'); if (name) return name; } return null; }
    return this.along1(text, course, sizes, t, TAKEN & ~WATER, 'water');
  }
  private along1(text: BothWords, line: readonly Pt[], sizes: readonly number[], t: number, mask: number, on: 'land' | 'water'): WallName | null {
    const { room, ground, names } = this, fine: Pt[] = [], step = 12;
    for (let i = 1, rest = 0; i < line.length; i++) { const a = line[i - 1], b = line[i], d = dist(a, b); for (; rest < d; rest += step) fine.push(mix(a, b, rest / d)); rest -= d; }
    for (const size of sizes) {
      const long = nameWidth(text, 'water', size) + 16, n = Math.ceil(long / step); let most = -Infinity, found: { path: Pt[]; boxes: Box[] } | null = null;
      for (let from = 0; from + n < fine.length; from += 3) {
        // A gentle bow through start, middle and end: letters do not follow every ripple.
        const a = fine[from], m = fine[from + (n >> 1)], c = fine[from + n], chord = dist(a, c); if (chord < long * 0.9) continue;
        const pull = { x: 2 * m.x - (a.x + c.x) / 2, y: 2 * m.y - (a.y + c.y) / 2 }; let path = Array.from({ length: 13 }, (_, i) => { const k = i / 12; return mix(mix(a, pull, k), mix(pull, c, k), k); });
        if (c.x - a.x < 0 && !(Math.abs(c.x - a.x) < long * 0.12 && c.y < a.y) || (Math.abs(c.x - a.x) < long * 0.12 && c.y > a.y)) path = path.reverse();
        const pieces = Math.ceil(long / (size * 1.1)), boxes = Array.from({ length: pieces }, (_, i): Box => { const k = ((i + 0.5) / pieces) * 12, p = mix(path[Math.floor(k)], path[Math.min(12, Math.floor(k) + 1)], k % 1), r = size * 0.62; return [p.x - r, p.y - r, p.x + r, p.y + r]; });
        if (!boxes.every((b) => b[0] > 84 && b[1] > 170 && b[2] < WALL_W - 84 && b[3] < WALL_H - 88 && room.free(b, mask) && (on === 'land' || ground.at((b[0] + b[2]) / 2, (b[1] + b[3]) / 2) < -size * 0.5))) continue;
        if (names.some((o) => nameBoxes(o).some((q) => boxes.some((b) => boxesMeet([b[0] - 30, b[1] - 30, b[2] + 30, b[3] + 30], q))))) continue;
        const lean = Math.abs(exact.atan2(path[12].y - path[0].y, path[12].x - path[0].x)), v = -Math.abs((from + n / 2) / fine.length - t) * 1.6 - lean * 0.5 + chord / long;
        if (v > most) { most = v; found = { path, boxes }; }
      }
      if (!found) continue;
      const { path, boxes } = found, box = boxOf(boxes.flatMap(([a, b, c, d]) => [{ x: a, y: b }, { x: c, y: d }])).map(r1) as Box, name: WallName = { text, look: 'water', x: r1(path[6].x), y: r1(path[6].y), size, on, box, path: path.map(round), boxes: boxes.map((b) => b.map(r1) as Box), prints: BOTH };
      for (const b of boxes) room.box(NAME, b);
      names.push(name);
      return name;
    }
    return null;
  }

  /** The phone shows a part of the sheet only, so it gets fewer names, twice as large, on the whole sheet. */
  phone(most = 12): void {
    const { room, ground, names } = this, taken: Box[] = [], sea = (n: WallName): number => Number(n.look === 'water' && n.size > 40);
    for (const name of names.filter((n) => n.look === 'quarter' || n.look === 'water' || n.look === 'town' || n.look === 'city').sort((a, b) => sea(b) - sea(a) || b.size - a.size)) {
      if (taken.length > most) break;
      const look: WallName['look'] = name.look === 'water' ? 'water' : 'quarter', mx = (name.box[0] + name.box[2]) / 2, my = (name.box[1] + name.box[3]) / 2;
      let size = 0, box: Box | null = null;
      for (size of [64, 54]) {
        const long = nameWidth(name.text, look, size, true) + 20;
        box = room.find(long, size * 1.04, PLACE | ROAD | RAIL | PENNANT | TITLE | (look === 'water' ? 0 : WATER), [Math.max(80, mx - 300 - long / 2), Math.max(190, my - 300), Math.min(WALL_W - 80, mx + 300 + long / 2), Math.min(1880, my + 300)], 10, (x, y, b) => (taken.some((o) => boxesMeet([o[0] - 16, o[1] - 16, o[2] + 16, o[3] + 16], b)) ? null : look === 'water' && [0, 0.5, 1].some((t) => ground.at(b[0] + (b[2] - b[0]) * t, y) > -36) ? null : -dist({ x, y }, { x: mx, y: my })));
        if (box) break;
      }
      if (!box) continue;
      taken.push(box);
      names.push({ text: name.text, look, x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.86), size, on: name.on, box: box.map(r1) as Box, prints: ['phone'] });
    }
  }

  /** Spots for the small remarks. The first `large` kinds are big enough for the room, all have one more for the near print. Nothing is built on them or right below. */
  remarks(kinds: readonly { about: RemarkTag; on: 'land' | 'water'; fits: (x: number, y: number) => boolean }[], rng: Rng, large = 2): WallMargin[] {
    const { room, ground } = this, out: WallMargin[] = [];
    kinds.forEach(({ about, on, fits }, i) => {
      for (const prints of i < large ? ([['room'], ['near']] as PrintMode[][]) : ([['near']] as PrintMode[][])) {
        const size = prints[0] === 'room' ? 36 : 26, wide = size * 13, noise = rough(rng.int(0, 1e9), 2);
        const box = room.find(wide, size * 1.15, (on === 'water' ? TAKEN & ~WATER : TAKEN & ~(about === 'height' ? STEEP : 0)) | HOUSE, [90, 180, 2910, 1900], 30, (x, y, b) => (on === 'water' ? ([0, 0.25, 0.5, 0.75, 1].every((t) => ground.at(b[0] + (b[2] - b[0]) * t, y) < -46 && ground.at(b[0] + (b[2] - b[0]) * t, b[3] + 90) < -4) ? noise(x / 260, y / 260) : null) : fits(x, y) ? noise(x / 260, y / 260) : null));
        if (!box) continue;
        room.box(NAME, box); room.box(SHADE, [box[0] - 8, box[3], box[2] + 8, box[3] + 46]);
        out.push({ x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.86), size, wide, on, about, prints });
      }
    });
    return out;
  }
}
/** What a printed remark covers. */
export const marginBox = (m: WallMargin): Box => [m.x - m.wide / 2, m.y - m.size * 0.86, m.x + m.wide / 2, m.y + m.size * 0.28];
/** The houses without the odd one that was put up on a remark after all, lowest last. */
export const sorted = (houses: readonly WallHouse[], margins: readonly WallMargin[]): WallHouse[] => { const boxes = margins.map(marginBox); return houses.filter(({ a }) => !boxes.some((b) => a.x > b[0] && a.x < b[2] && a.y > b[1] && a.y < b[3])).sort((a, b) => a.y - b.y); };
