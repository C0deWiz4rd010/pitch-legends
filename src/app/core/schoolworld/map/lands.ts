import { Rng } from '../../util';
import { hash32 } from '../../visual-identity';
import * as exact from '../exact';
import { Grid, rough } from './field';
import { PLANS } from './plans';
import { Box, Pt, dist, mix } from './shapes';
import { LAND_KINDS, LandKind, WALL_H, WALL_W } from './wall';
import { Shape, Stream, blobAt, boxAt, smoothstep, stream, streamAt } from './waters';

export type Side = 'n' | 'e' | 's' | 'w';
/** How the streets run: along the river, across it, around the hill, straight, in a fan behind the quay, askew, or as they came. */
export type Weave = 'ribbon' | 'rings' | 'grid' | 'fan' | 'tilt' | 'loose';

/** The lie of the land before anybody built on it. */
export interface Land {
  kind: LandKind;
  /** Which of the basic plans of its kind it follows. */
  plan: number;
  /** Where the sea lies or the river leaves. All four sheets agree on it. */
  side: Side;
  /** Where the country ends, if it ends here. */
  frontier: Side;
  weave: Weave;
  /** Units to the nearest shore: above zero on land, below zero in the water. */
  ground: Grid;
  /** Ground that is too steep for streets, from 0 to 1. */
  steep: (x: number, y: number) => number;
  /** The first one gives the world its river. */
  streams: Stream[];
  lakes: { c: Pt; rx: number; ry: number }[];
  /** There is open sea on this sheet. */
  sea: boolean;
  /** Middle of every built-up waterfront. */
  docks: Pt[];
  /** Where the oldest houses stand. */
  hub: Pt;
  /** Land that sticks out into the water on purpose: a pier with room for a light. */
  pier: { from: Pt; to: Pt } | null;
  /** A walled island of warehouses. */
  depot: { c: Pt; long: number; wide: number } | null;
  /** The mouths of small harbour basins, for boats. */
  basins: Pt[];
  /** A walled pier, wide enough for a school and its pitch. */
  mole: Box | null;
  /** What the ground is made of: waters, and the land that rises out of them. */
  water: readonly Layer[];
  isles: readonly Layer[];
}

/** What country a word lies in. District, city, region and country ask the same question and get the same answer. */
export const landOf = (seed: number): LandKind => LAND_KINDS[hash32(`${seed}|land`) % LAND_KINDS.length];
export const STEP = 10;
export interface Layer { shape: Shape; /** Height of its own ripples: a canal is straight, a lake is not. */ sway: number; /** Something men cut or heaped up: too small for the larger sheets. */ cut?: boolean; /** A river: the larger sheets draw it anew from its line. */ flow?: boolean }

/** What a basic plan draws with. Fractions of the sheet where it says so, otherwise its units. */
export class Draft {
  readonly W = WALL_W;
  readonly H = WALL_H;
  readonly water: Layer[] = [];
  readonly isles: Layer[] = [];
  /** Where men built the shore, it is straight: so far around every dock. */
  calm = 300;
  constructor(readonly land: Land, readonly rng: Rng, readonly ridge: (x: number, y: number) => number, private readonly turned: boolean) {}

  get upright(): boolean { return this.land.side === 'n' || this.land.side === 's'; }
  /** Length of the sheet from deep inland out to the sea. */
  get L(): number { return this.upright ? this.H : this.W; }
  /** u runs from deep inland (0) out to the sea (1), v along the coast. */
  at(u: number, v: number): Pt { const k = this.turned ? 1 - v : v, { W, H } = this; switch (this.land.side) { case 'e': return { x: u * W, y: k * H }; case 'w': return { x: (1 - u) * W, y: k * H }; case 's': return { x: k * W, y: u * H }; default: return { x: k * W, y: (1 - u) * H }; } }
  private outward(x: number, y: number): number { const { W, H } = this; switch (this.land.side) { case 'e': return x; case 'w': return W - x; case 's': return y; default: return H - y; } }
  /** A spot just outside the sheet. */
  rim(side: Side, t: number): Pt { const { W, H } = this; return side === 'n' ? { x: t * W, y: -120 } : side === 's' ? { x: t * W, y: H + 120 } : side === 'w' ? { x: -120, y: t * H } : { x: W + 120, y: t * H }; }

  sea(u: number, sway: number): void { const edge = u * this.L; this.land.sea = true; this.water.push({ shape: (x, y) => edge - this.outward(x, y), sway }); }
  /** A second coast along v = 1: the land becomes a corner. */
  flank(v: number, sway: number): void { const far = this.at(0.5, 1), edge = (1 - v) * (this.upright ? this.W : this.H), up = this.upright; this.water.push({ shape: (x, y) => { const d = up ? Math.abs(x - far.x) : Math.abs(y - far.y); return d - edge; }, sway }); }
  lake(c: Pt, rx: number, ry: number, angle: number, sway: number): void { this.water.push({ shape: blobAt(c, rx, ry, angle), sway }); this.land.lakes.push({ c, rx, ry }); }
  flow(points: readonly Pt[], wide: readonly number[], sway: number): Stream { const s = stream(points, wide); this.land.streams.push(s); this.water.push({ shape: streamAt(s), sway, flow: true }); return s; }
  isle(c: Pt, rx: number, ry: number, angle = 0, sway = 16): void { this.isles.push({ shape: blobAt(c, rx, ry, angle), sway }); }

  /** A free line from a to b that swings `bends` times, each time somewhere else and as far as it likes. */
  wander(a: Pt, b: Pt, bends: number, far: number): Pt[] {
    const { rng } = this, long = dist(a, b) || 1, nx = -(b.y - a.y) / long, ny = (b.x - a.x) / long, out = [a]; let way = rng.bool(0.5) ? 1 : -1;
    for (let i = 0; i < bends; i++) { const p = mix(a, b, (i + 0.5 + rng.float(-0.26, 0.26)) / bends), by = far * rng.float(0.55, 1) * way; out.push({ x: p.x + nx * by, y: p.y + ny * by }); way = -way; }
    return [...out, b];
  }
  /** The widths of a river that has `n` points, a little wider towards its mouth. */
  widths(n: number, from: number, to: number): number[] { return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1) + this.rng.float(-7, 7)); }
  /** A point beside a stream, `off` units from its middle, on the side that lies nearer to the middle of the sheet (or on the other). */
  beside(s: Stream, t: number, off: number, far = false): { p: Pt; angle: number } {
    const k = Math.max(0, Math.min(s.line.length - 2, Math.round(t * (s.line.length - 1)))), p = s.line[k], q = s.line[k + 1], angle = exact.atan2(q.y - p.y, q.x - p.x), two = [1, -1].map((f) => ({ x: p.x - exact.sin(angle) * off * f, y: p.y + exact.cos(angle) * off * f })), mid = { x: this.W / 2, y: this.H / 2 };
    return { p: (dist(two[0], mid) < dist(two[1], mid)) !== far ? two[0] : two[1], angle };
  }
  /** A harbour basin cut into the bank. Lengthwise it lies along the river. */
  basin(s: Stream, t: number, long: number, deep: number, far = false, across = false): void { const k = Math.round(t * (s.line.length - 1)), { p, angle } = this.beside(s, t, (s.wide[k] ?? 80) / 2 + (across ? long : deep) * 0.34, far); this.water.push({ shape: boxAt(p, long, deep, across ? angle + Math.PI / 2 : angle), sway: 0, cut: true }); this.land.basins.push(p); }
  pier(a: Pt, b: Pt): void { this.land.pier = { from: a, to: b }; this.isles.push({ shape: boxAt(mix(a, b, 0.5), dist(a, b), 32, exact.atan2(b.y - a.y, b.x - a.x)), sway: 0, cut: true }); }
  depot(c: Pt): void { const turn = this.upright ? Math.PI / 2 : 0; this.land.depot = { c, long: 330, wide: 74 }; this.isles.push({ shape: boxAt(c, 340, 84, turn), sway: 0, cut: true }); }
  /** A mountain shoulder: steep where `rise` is above zero. */
  massif(rise: (x: number, y: number) => number): void { const before = this.land.steep; this.land.steep = (x, y) => Math.max(before(x, y), smoothstep(rise(x, y) / 110 + 0.5)); }
  /** Town and quay by the river: the middle of it all. */
  settle(s: Stream, t: number, off: number): void { this.land.docks.push(this.beside(s, t, 0).p); this.land.hub = this.beside(s, t, off).p; }
}

/** Lays out coast, rivers, lakes and mountains of a district. `attempt` changes the details, never the basic plan. */
export function makeLand(seed: number, attempt: number): Land {
  const kind = landOf(seed), rng = new Rng(hash32(`${seed}|land-v4|${attempt}`)), plans = PLANS[kind], plan = (hash32(`${seed}|plan`) + (attempt > 23 ? 1 : 0)) % plans.length, side = (['e', 'w', 's', 'e', 'w', 'n'] as const)[hash32(`${seed}|side`) % 6];
  const big = rough(hash32(`${seed}|big|${attempt}`), 3), small = rough(hash32(`${seed}|small|${attempt}`), 3);
  const land: Land = { kind, plan, side, frontier: ({ n: 's', s: 'n', e: 'w', w: 'e' } as const)[side], weave: 'loose', ground: new Grid(1, 1, STEP), steep: () => 0, streams: [], lakes: [], sea: false, docks: [], hub: { x: WALL_W / 2, y: WALL_H / 2 }, pier: null, depot: null, basins: [], mole: null, water: [], isles: [] };
  const d = new Draft(land, rng, rough(hash32(`${seed}|ridge|${attempt}`), 3), rng.bool(0.5));
  plans[plan](d);
  // The town keeps away from the rim of the sheet.
  land.hub = { x: Math.max(620, Math.min(WALL_W - 620, land.hub.x)), y: Math.max(560, Math.min(WALL_H - 520, land.hub.y)) };

  const { water, isles, calm } = d; land.water = water; land.isles = isles;
  land.ground = new Grid(Math.round(WALL_W / STEP) + 1, Math.round(WALL_H / STEP) + 1, STEP).fill((x, y) => {
    let tame = 1;
    for (const p of land.docks) { const dx = x - p.x, dy = y - p.y; tame = Math.min(tame, 0.05 + 0.95 * smoothstep((Math.sqrt(dx * dx + dy * dy) - calm * 0.72) / (calm * 0.7))); }
    const wave = big(x / 330, y / 330) * 0.85 + small(x / 84, y / 84) * 0.28;
    let value = 4000;
    for (const w of water) value = Math.min(value, w.shape(x, y) + wave * w.sway * tame);
    for (const i of isles) value = Math.max(value, -i.shape(x, y) + wave * i.sway * (i.sway ? tame : 0));
    return value;
  });
  land.mole = mole(land, rng);
  return land;
}

/** How many separate waters one meets on a walk around a box. */
function waters(ground: Grid, [x0, y0, x1, y1]: Box): number {
  const walk: Pt[] = []; for (let x = x0; x < x1; x += STEP) walk.push({ x, y: y0 }); for (let y = y0; y < y1; y += STEP) walk.push({ x: x1, y }); for (let x = x1; x > x0; x -= STEP) walk.push({ x, y: y1 }); for (let y = y1; y > y0; y -= STEP) walk.push({ x: x0, y });
  const wet = walk.map((p) => ground.at(p.x, p.y) < 0); return wet.filter((v, i) => v && !wet[(i + wet.length - 1) % wet.length]).length;
}

/** Room for a school on a pier of its own, where the water is wide enough to leave ships a way past it. */
function mole(land: Land, rng: Rng): Box | null {
  const { ground } = land, w = 290, h = 312; let found: Box | null = null, most = -Infinity;
  for (let y = 190; y + h < 1790; y += 20) for (let x = 110; x + w < 2890; x += 20) {
    const c = { x: x + w / 2, y: y + h / 2 }; if (ground.at(c.x, c.y) > -30) continue;
    const far = (p: Pt): number => ground.at(p.x, p.y), side = [{ x: x + w / 2, y: y - 60 }, { x: x + w / 2, y: y + h + 60 }, { x: x - 60, y: y + h / 2 }, { x: x + w + 60, y: y + h / 2 }], over = [{ x: x + w / 2, y: y + h + 110 }, { x: x + w / 2, y: y - 110 }, { x: x + w + 110, y: y + h / 2 }, { x: x - 110, y: y + h / 2 }], k = side.findIndex((p, i) => far(p) > 44 && far(over[i]) < -60);
    if (k < 0) continue;
    let wet = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if (ground.at(x + (w * i) / 5, y + (h * j) / 5) < -4) wet++;
    if (wet < 27) continue;
    // A river that runs in above and out below would be cut in two: around the pier there must be one water only.
    if (waters(ground, [x - 70, y - 70, x + w + 70, y + h + 70]) !== 1) continue;
    const v = wet / 36 - Math.abs(dist(c, land.hub) - 800) / 900 + rng.float(0, 0.3);
    if (v > most) { most = v; found = [x, y, x + w, y + h]; }
  }
  if (!found) return null;
  // The pier grows out of the land behind it.
  const spot = found, ties = ([[0, -90, 0, 0], [0, 0, 0, 90], [-90, 0, 0, 0], [0, 0, 90, 0]] as const).map(([a, b, c, d]): Box => [spot[0] + a, spot[1] + b, spot[2] + c, spot[3] + d]), dry = (b: Box): number => ground.at(b[0] === spot[0] ? (b[2] === spot[2] ? (b[0] + b[2]) / 2 : b[2]) : b[0], b[1] === spot[1] ? (b[3] === spot[3] ? (b[1] + b[3]) / 2 : b[3]) : b[1]);
  const [x0, y0, x1, y1] = ties.reduce((a, b) => (dry(b) > dry(a) ? b : a)); for (let r = Math.floor(y0 / STEP) - 6; r <= y1 / STEP + 6; r++) for (let c = Math.floor(x0 / STEP) - 6; c <= x1 / STEP + 6; c++) { if (c < 0 || r < 0 || c >= ground.cols || r >= ground.rows) continue; const x = c * STEP, y = r * STEP, i = r * ground.cols + c; ground.data[i] = Math.max(ground.data[i], Math.min(x - x0, x1 - x, y - y0, y1 - y)); }
  return found;
}
