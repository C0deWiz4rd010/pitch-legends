import { Rng } from '../../util';
import { Grid, rough } from './field';
import { textWidth } from './glyphs';
import { HOUSE, NAME, PENNANT, PLACE, RAIL, ROAD, Room, STEEP, TITLE, WATER } from './room';
import { Box, Pt, boxesMeet, dist } from './shapes';
import type { BothWords } from './sheet';
import { r1 } from './town';
import { PrintMode, RemarkTag, WALL_H, WALL_W, WallMargin, WallName } from './wall';

/** How much of the sheet the phone shows at first, in full height: the middle, moved just as far as the own school needs. */
const PHONE_WIDE = 1620;
export const phoneView = (home: Box): [number, number] => { const from = Math.round(Math.max(60, Math.min(WALL_W - 60 - PHONE_WIDE, Math.max(home[2] + 36 - PHONE_WIDE, Math.min(home[0] - 36, (WALL_W - PHONE_WIDE) / 2))))); return [from, from + PHONE_WIDE]; };
/** Everything that no name may lie on. */
export const TAKEN = WATER | ROAD | RAIL | PLACE | NAME | STEEP | PENNANT | TITLE;
export const ROSE = 84;
const TITLE_SIZE: readonly [number, number] = [564, 326], BOTH: readonly PrintMode[] = ['room', 'near'];

export function best<T>(list: readonly T[], value: (item: T) => number | null): T | null {
  let found: T | null = null, most = -Infinity;
  for (const item of list) { const v = value(item); if (v !== null && v > most) { most = v; found = item; } }
  return found;
}
const wet = (ground: Grid, box: Box): number => { let n = 0, all = 0; for (let y = box[1]; y <= box[3]; y += 30) for (let x = box[0]; x <= box[2]; x += 30) { all++; if (ground.at(x, y) < 0) n++; } return n / all; };

/** Title and compass go where least is lost: into the water, or into a corner. */
export function titleSpot(ground: Grid, hub: Pt): Box {
  const corner = (x: number, y: number): Box => [x, y, x + TITLE_SIZE[0], y + TITLE_SIZE[1]];
  return best([corner(2300, 1566), corner(130, 1566), corner(130, 176), corner(2300, 200), corner(2300, 1000), corner(130, 900), corner(1260, 1566), corner(1800, 1566)], (b) => wet(ground, b) * 3 + (b[1] > 1500 && b[0] > 2000 ? 0.45 : b[0] === 130 || b[0] === 2300 ? 0.2 : 0) - Math.max(0, 1 - dist({ x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 }, hub) / 900) * 3)!;
}
export function roseSpot(ground: Grid, hub: Pt, title: Box): Box {
  const spots: Box[] = [];
  for (let y = 190; y < 1600; y += 40) for (let x = 110; x < 2660; x += 40) spots.push([x, y, x + 224, y + 262]);
  return best(spots, (b) => (boxesMeet(b, title) ? null : wet(ground, b) * 4 + (Math.abs((b[0] + b[2]) / 2 - WALL_W / 2) / 1500) * 0.9 + (Math.abs(b[1] - 750) / 750) * 0.5 - Math.max(0, 1 - dist({ x: b[0] + 112, y: b[1] + 130 }, hub) / 700) * 2))!;
}

/** Width of a name in the wider of both languages, as the painter spaces it. */
export function nameWidth(text: BothWords, look: WallName['look'], size: number): number {
  return Math.max(...[text.de, text.en].map((t) => (look === 'note' ? textWidth(t, 'read', size, 0.6) : look === 'town' ? textWidth(t, 'bold', size) : textWidth(t.toUpperCase(), 'sign', size, size * (look === 'water' ? 0.32 : look === 'state' ? 0.5 : 0.15)))));
}

/** Finds a place for every name, so that none lies on anything. */
export class Lettering {
  readonly names: WallName[] = [];
  constructor(private readonly room: Room, private readonly ground: Grid) {}

  label(text: BothWords, look: WallName['look'], sizes: readonly number[], near: Pt, reach: number, on: 'land' | 'water', more: { mask?: number; step?: number; value?: (x: number, y: number) => number } = {}): WallName | null {
    const { room, ground, names } = this, water = on === 'water' || look === 'water';
    for (const size of sizes) {
      const long = nameWidth(text, look, size) + 18, tall = size * 1.02;
      const box = room.find(long, tall, more.mask ?? (water ? TAKEN & ~WATER : TAKEN), [Math.max(80, near.x - reach - long / 2), Math.max(look === 'note' ? 80 : 168, near.y - reach), Math.min(WALL_W - 80, near.x + reach + long / 2), Math.min(WALL_H - 84, near.y + reach)], more.step ?? 20, (x, y, b) => {
        if (look === 'water' && names.some((n) => n.look === 'water' && dist({ x, y }, { x: n.x, y: n.y }) < 360)) return null;
        if (look !== 'town' && names.some((n) => Math.abs(n.y - y) < 76 && n.box[0] < b[2] + 24 && n.box[2] > b[0] - 24)) return null;
        if (water) { for (let u = b[0]; u <= b[2] + 1; u += (b[2] - b[0]) / 6) if (ground.at(u, y) > -size * 0.55) return null; }
        return (more.value?.(x, y) ?? 0) - Math.sqrt((x - near.x) * (x - near.x) + (y - near.y) * (y - near.y) * 1.6);
      });
      if (!box) continue;
      const name: WallName = { text, look, x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.84), size, on: water ? 'water' : 'land', box: box.map(r1) as Box, prints: BOTH };
      room.box(NAME, [box[0] - 4, box[1] - 4, box[2] + 4, box[3] + 4]); names.push(name);
      return name;
    }
    return null;
  }

  /** The phone shows a part of the sheet only, with a small plaque and few names of its own, twice as large. Returns the plaque. */
  phone([from, to]: readonly [number, number]): Box | null {
    const { room, ground, names } = this, around = (x: number, y: number): Box => [x - 220, y - 92, x + 220, y + 92];
    const plaque = room.find(440, 184, PLACE | ROAD | PENNANT | TITLE, [from + 16, 300, to - 16, 1700], 20, (x, y) => wet(ground, around(x, y)) * 3 - Math.abs(x - (from + to) / 2) / 3000 - room.count(around(x, y), NAME | RAIL) / 200) ?? room.find(440, 184, PLACE | PENNANT | TITLE, [from, 170, to, 1900], 20, (x, y) => -room.count(around(x, y), ROAD));
    if (!plaque) return null;
    const taken: Box[] = [plaque], sea = (n: WallName): number => Number(n.look === 'water' && n.size > 40);
    for (const name of names.filter((n) => n.look === 'quarter' || n.look === 'water' || n.look === 'town' || n.look === 'city').sort((a, b) => sea(b) - sea(a) || b.size - a.size)) {
      if (taken.length > 6) break;
      const look: WallName['look'] = name.look === 'water' ? 'water' : 'quarter', mx = (name.box[0] + name.box[2]) / 2, my = (name.box[1] + name.box[3]) / 2;
      let size = 0, box: Box | null = null;
      for (size of [64, 54]) {
        const long = Math.max(...[name.text.de, name.text.en].map((t) => textWidth(t.toUpperCase(), 'sign', size, size * (look === 'water' ? 0.24 : 0.1)))) + 20;
        box = room.find(long, size * 1.04, PLACE | ROAD | RAIL | PENNANT | TITLE | (look === 'water' ? 0 : WATER), [Math.max(from, mx - 300 - long / 2), Math.max(190, my - 300), Math.min(to, mx + 300 + long / 2), Math.min(1880, my + 300)], 10, (x, y, b) => (taken.some((o) => boxesMeet(o, b)) ? null : look === 'water' && [0, 0.5, 1].some((t) => ground.at(b[0] + (b[2] - b[0]) * t, y) > -36) ? null : -dist({ x, y }, { x: mx, y: my })));
        if (box) break;
      }
      if (!box) continue;
      taken.push(box);
      names.push({ text: name.text, look, x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.86), size, on: name.on, box: box.map(r1) as Box, prints: ['phone'] });
    }
    return plaque;
  }

  /** Spots for the small remarks. The first two kinds are large enough for the room, all have one more for the near print. */
  remarks(kinds: readonly { about: RemarkTag; on: 'land' | 'water'; fits: (x: number, y: number) => boolean }[], rng: Rng, large = 2): WallMargin[] {
    const { room, ground } = this, out: WallMargin[] = [];
    kinds.forEach(({ about, on, fits }, i) => {
      for (const prints of i < large ? ([['room'], ['near']] as PrintMode[][]) : ([['near']] as PrintMode[][])) {
        const size = prints[0] === 'room' ? 36 : 26, wide = size * 13, noise = rough(rng.int(0, 1e9), 2);
        const box = room.find(wide, size * 1.15, (on === 'water' ? TAKEN & ~WATER : TAKEN & ~(about === 'height' ? STEEP : 0)) | HOUSE, [90, 180, 2910, 1900], 30, (x, y, b) => (on === 'water' ? ([0, 0.25, 0.5, 0.75, 1].every((t) => ground.at(b[0] + (b[2] - b[0]) * t, y) < -46 && ground.at(b[0] + (b[2] - b[0]) * t, b[3] + 90) < -4) ? noise(x / 260, y / 260) : null) : fits(x, y) ? noise(x / 260, y / 260) : null));
        if (!box) continue;
        room.box(NAME, box);
        out.push({ x: r1((box[0] + box[2]) / 2), y: r1(box[1] + size * 0.86), size, wide, on, about, prints });
      }
    });
    return out;
  }
}
