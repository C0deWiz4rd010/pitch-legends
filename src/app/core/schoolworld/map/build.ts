import { Rng } from '../../util';
import { noise } from './field';
import { Pt, area, boxOf, centre, dist, mix, slab } from './shapes';
import { AreaLook, LineLook, Area, Line, Thing } from './sheet';

export interface HouseKind {
  high: [number, number];
  rise: [number, number];
  roofs: readonly NonNullable<Thing['roof']>[];
  tints: readonly number[];
  walls: readonly number[];
}

/**
 * Collects what is printed on a sheet. Plans are drawn in a plain world of straight cuts; `warp` bends them, so that streets and
 * rows of houses curve together and nothing lies on a ruler.
 */
export class Draft {
  readonly areas: Area[] = [];
  readonly lines: Line[] = [];
  readonly things: Thing[] = [];
  private count = 0;
  private readonly nx: (x: number, y: number) => number;
  private readonly ny: (x: number, y: number) => number;

  constructor(readonly seed: number, readonly rng: Rng, private readonly bend = 62, private readonly wave = 820) {
    this.nx = noise(seed + 11);
    this.ny = noise(seed + 29);
  }

  warp = (p: Pt): Pt => ({
    x: p.x + this.nx(p.x / this.wave, p.y / this.wave) * this.bend + this.nx(p.y / 260 + 40, p.x / 260) * this.bend * 0.13,
    y: p.y + this.ny(p.x / this.wave, p.y / this.wave) * this.bend + this.ny(p.y / 260 + 40, p.x / 260) * this.bend * 0.13,
  });

  /** A straight ring with points every few units, bent. */
  bent(ring: readonly Pt[], step = 46, closed = true): Pt[] {
    const out: Pt[] = [];
    const last = closed ? ring.length : ring.length - 1;
    for (let i = 0; i < last; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], n = Math.max(1, Math.round(dist(a, b) / step));
      for (let k = 0; k < n; k++) out.push(this.warp(mix(a, b, k / n)));
    }
    if (!closed) out.push(this.warp(ring[ring.length - 1]));
    return out;
  }

  /** Puts a ready ring on the sheet. */
  area(look: AreaLook, rings: Pt[][], edge = 0): void { this.areas.push({ look, rings, edge, box: boxOf(rings[0], 4) }); }
  line(look: LineLook, line: Pt[], width: number): void { if (line.length > 1) this.lines.push({ look, line, width, box: boxOf(line, width + 6) }); }

  /** A house on a straight footprint, its front on the first edge. */
  house(footprint: readonly Pt[], kind: HouseKind, over: Partial<Thing> = {}): Thing {
    return this.houseOn(footprint.map(this.warp), kind, over);
  }

  houseOn(ring: Pt[], kind: HouseKind, over: Partial<Thing> = {}): Thing {
    const rng = this.rng, high = rng.float(kind.high[0], kind.high[1]), rise = rng.float(kind.rise[0], kind.rise[1]);
    const base = area(ring) < 0 ? [ring[1], ring[0], ring[3], ring[2]] : ring, c = centre(base);
    const thing: Thing = { look: 'house', x: c.x, y: c.y, seed: this.count++, ring: base, high, rise, roof: rng.pick([...kind.roofs]), tint: rng.pick([...kind.tints]), wall: rng.pick([...kind.walls]), box: [0, 0, 0, 0], ...over };
    const box = boxOf(base, 3);
    thing.box = [box[0], box[1] - thing.high! - thing.rise! - 8, box[2] + thing.high! * 0.6, box[3] + 4];
    this.things.push(thing);
    return thing;
  }

  sprite(sprite: string, p: Pt, size: number, over: Partial<Thing> = {}): Thing {
    const thing: Thing = { look: 'sprite', x: p.x, y: p.y, seed: this.count++, sprite, size, box: [p.x - size * 1.2, p.y - size * 2.4, p.x + size * 1.5, p.y + size * 0.6], ...over };
    this.things.push(thing);
    return thing;
  }

  other(look: Thing['look'], p: Pt, size: number, high: number, over: Partial<Thing> = {}): Thing {
    const thing: Thing = { look, x: p.x, y: p.y, seed: this.count++, size, high, box: [p.x - size * 1.4 - high * 0.2, p.y - high - size * 1.2, p.x + size * 1.4 + high * 0.7, p.y + size], ...over };
    this.things.push(thing);
    return thing;
  }

  slab(c: Pt, angle: number, long: number, wide: number, kind: HouseKind, over: Partial<Thing> = {}): Thing {
    return this.house(slab(c, angle, long, wide), kind, over);
  }

  /** Everything standing, from back to front. */
  sorted(): Thing[] { return this.things.sort((a, b) => a.y - b.y || a.x - b.x || a.seed - b.seed); }
}
