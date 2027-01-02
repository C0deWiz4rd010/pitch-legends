import type { Rng } from '../../util';
import * as exact from '../exact';
import type { Grid } from './field';
import { Pt, area, boxOf, centre, dist, inside, mix } from './shapes';
import type { Paint, WallHouse, WallPatch, WallSign } from './wall';
import type { Grain } from './wall-words';

/** Collects what stands on a wall map. `gap` is the distance to the nearest spot that is taken. */
export class Site {
  readonly houses: WallHouse[] = [];
  readonly signs: WallSign[] = [];
  readonly patches: WallPatch[] = [];
  private count = 1;
  constructor(readonly rng: Rng, public gap: Grid, private readonly seed: number) {}

  next(): number { return (Math.imul(this.count++, 2654435761) ^ this.seed) >>> 0; }
  sign(sign: string, x: number, y: number, size = 1, more: Partial<WallSign> = {}): void { this.signs.push({ sign, x: r1(x), y: r1(y), size: r2(size), seed: this.next(), ...more }); }
  patch(look: WallPatch['look'], ring: readonly Pt[], color: string, more: Partial<WallPatch> = {}): void { this.patches.push({ look, ring: ring.map(round), color, seed: this.next(), ...more }); }
  clear(p: Pt, pad: number): boolean { return this.gap.at(p.x, p.y) > pad; }
}
export const r1 = (v: number): number => Math.round(v * 10) / 10;
export const r2 = (v: number): number => Math.round(v * 100) / 100;
export const round = (p: Pt): Pt => ({ x: r1(p.x), y: r1(p.y) });

const ROOFS: Record<string, readonly Paint[]> = { dense: ['red', 'red', 'brick', 'red', 'slate', 'ochre'], old: ['red', 'red', 'brick', 'rose', 'slate'], rows: ['red', 'brick', 'slate', 'red'], villa: ['slate', 'red', 'green'], ware: ['slate', 'red', 'slate', 'ochre'], works: ['slate', 'coal', 'brick'], fisher: ['red', 'blue', 'slate', 'green', 'ochre'], chalet: ['wood', 'brick', 'slate', 'wood'], miner: ['slate', 'brick', 'slate'] };
const WALLS: Record<string, readonly Paint[]> = { dense: ['cream', 'cream', 'stone', 'ochre', 'rose', 'white', 'brick'], old: ['cream', 'stone', 'rose', 'ochre', 'cream', 'white'], rows: ['cream', 'cream', 'stone', 'brick', 'white'], villa: ['white', 'cream', 'rose', 'stone'], ware: ['brick', 'stone', 'cream', 'brick'], works: ['brick', 'stone', 'brick'], fisher: ['white', 'blue', 'ochre', 'rose', 'cream'], chalet: ['wood', 'cream', 'white'], miner: ['brick', 'brick', 'stone'] };
/** Ground under a quarter and under its blocks. */
export const TINTS: Record<Grain, { ground: string; block: readonly string[] }> = {
  old: { ground: '#f0d3a8', block: ['#e6cf9f', '#e2cb9c'] }, dense: { ground: '#f1d9b0', block: ['#e6cf9f', '#e2cb9c', '#dcd09c'] }, rows: { ground: '#e4dbac', block: ['#cdd596', '#d6d99f', '#c5d08c'] }, villa: { ground: '#dadaa3', block: ['#cdd596', '#c5d08c'] },
  ware: { ground: '#e5cfa6', block: ['#dcc79d'] }, works: { ground: '#dfcba4', block: ['#d3c098'] }, tower: { ground: '#e0dcaa', block: ['#cdd596'] }, garden: { ground: '#d5d79c', block: ['#cdd596'] }, fisher: { ground: '#eddcb2', block: ['#e4d2a4'] }, chalet: { ground: '#d3d698', block: ['#c5d08c'] },
  miner: { ground: '#dccdab', block: ['#cfcf9c', '#d6cfa2'] }, field: { ground: '#e6d9a4', block: [] }, orchard: { ground: '#d3d794', block: [] }, vine: { ground: '#dfd79c', block: [] }, wood: { ground: '#c6cf8d', block: [] }, meadow: { ground: '#d0d792', block: [] }, park: { ground: '#b9cc84', block: [] }, marsh: { ground: '#cdd3a0', block: [] },
};

interface Look { high: number; rise: number; wall: Paint; roof: Paint; gable?: boolean; step?: boolean; hip?: number; every?: number; floor?: number; flat?: boolean }
/** The front runs from a to b; the house stands behind it, to the right of that direction. */
export function house(site: Site, a: Pt, b: Pt, deep: number, look: Look): void {
  const l = dist(a, b) || 1, nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l, y = Math.max(a.y, b.y, a.y + ny * deep * 0.9, b.y + ny * deep * 0.9);
  const h: WallHouse = { a: round(a), b: round(b), deep: r1(deep), high: r1(look.high), rise: r1(look.rise), wall: look.wall, roof: look.roof, y: r1(y), seed: site.next() };
  if (nx || ny) { if (look.gable) h.gable = true; if (look.step) h.step = true; if (look.hip) h.hip = look.hip; if (look.every) h.every = look.every; if (look.floor) h.floor = look.floor; if (look.flat) h.flat = true; }
  site.houses.push(h);
}

const TREES: Partial<Record<Grain, readonly string[]>> = { chalet: ['fir', 'fir', 'tree'], wood: ['tree'] };

/** One block of houses. q: four corners, clockwise. */
function block(site: Site, q: readonly Pt[], grain: Grain): void {
  const rng = site.rng, mid = centre(q), tints = TINTS[grain].block;
  site.patch('block', q, rng.pick(tints), { edge: 0.9, tufts: grain === 'ware' || grain === 'works' ? 0 : 12 });
  const tree = (p: Pt, size: number): void => site.sign(rng.pick(TREES[grain] ?? ['tree']), p.x, p.y, size);
  if (grain === 'ware' || grain === 'works') {
    const n = rng.bool(0.5) ? 2 : 1, works = grain === 'works';
    for (let i = 0; i < n; i++) {
      const a = mix(q[0], q[1], i / n + 0.03), b = mix(q[0], q[1], (i + 1) / n - 0.03);
      if (works && rng.bool(0.3)) { const c = mix(mix(a, b, 0.5), mid, 0.9); site.sign(rng.pick(['tank', 'coal', 'pipes', 'tank']), c.x, c.y + 14, 1); continue; }
      house(site, mix(a, mid, 0.05), mix(b, mid, 0.05), dist(q[0], q[3]) * 0.78, { high: rng.float(works ? 20 : 17, works ? 30 : 26), rise: rng.float(8, 13), wall: rng.pick(WALLS[grain]), roof: rng.pick(ROOFS[grain]), every: 13, floor: 20, gable: !works && rng.bool(0.3) });
    }
    if (works && rng.bool(0.34)) site.sign('chimney', mid.x, mid.y, rng.float(0.8, 1.1), { more: rng.bool(0.6) ? 1 : 0 });
    return;
  }
  if (grain === 'dense' || grain === 'old') {
    const old = grain === 'old', deep = Math.min(25, dist(q[0], q[3]) * 0.34);
    for (let e = 0; e < 4; e++) {
      const a = q[e], b = q[(e + 1) % 4], l = dist(a, b), inset = e % 2 ? (deep * 1.02) / l : 0;
      let s = inset;
      while (s < 1 - inset - 0.05) {
        let w = rng.float(old ? 15 : 19, old ? 27 : 34) / l;
        if (s + w > 1 - inset - 12 / l) w = 1 - inset - s;
        if (w * l > 9 && !rng.bool(0.05)) { const front = old && rng.bool(0.6); house(site, mix(a, b, s + 0.002), mix(a, b, s + w - 0.002), deep * rng.float(0.9, 1.05), { high: old ? rng.float(18, 31) : rng.float(22, 36), rise: front ? rng.float(13, 18) : rng.float(8, 13), gable: front, step: old && rng.bool(0.5), wall: rng.pick(WALLS[grain]), roof: rng.pick(ROOFS[grain]) }); }
        s += w;
      }
    }
    const room = Math.min(dist(q[0], q[1]), dist(q[1], q[2])) - deep * 2;
    if (room > 12) for (let i = 0; i < 3; i++) if (rng.bool(0.7)) tree({ x: mid.x + rng.float(-0.2, 0.2) * dist(q[0], q[1]), y: mid.y + rng.float(-5, 8) }, rng.float(6.5, 9.5));
    return;
  }
  const villa = grain === 'villa' || grain === 'chalet', long = grain === 'miner', small = grain === 'fisher';
  for (const e of [0, 2]) {
    const a = q[e], b = q[(e + 1) % 4], l = dist(a, b), n = Math.max(1, Math.round(l / (villa ? 52 : small ? 27 : long ? 24 : 40))), d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
    for (let i = 0; i < n; i++) {
      const c = mix(mix(a, b, (i + 0.5) / n), mid, villa ? 0.24 : 0.17), w = villa ? rng.float(26, 34) : small ? rng.float(15, 20) : long ? l / n + 0.4 : rng.float(20, 27);
      house(site, { x: c.x - (d.x * w) / 2, y: c.y - (d.y * w) / 2 }, { x: c.x + (d.x * w) / 2, y: c.y + (d.y * w) / 2 }, villa ? 21 : small ? 19 : 17, {
        high: villa ? rng.float(18, 24) : small ? rng.float(11, 15) : long ? 15 : rng.float(13, 18), rise: small ? rng.float(11, 15) : rng.float(9, 13), hip: grain === 'villa' ? 0.24 : 0, gable: small || (grain === 'chalet' ? rng.bool(0.6) : grain === 'rows' && rng.bool(0.35)), wall: rng.pick(WALLS[grain]), roof: long ? ROOFS['miner'][e ? 1 : 0] : rng.pick(ROOFS[grain]),
      });
      const t = mix(mix(a, b, (i + rng.float(0.9, 1.1)) / n), mid, rng.float(0.1, 0.55));
      if (rng.bool(small ? 0.12 : long ? 0.28 : 0.7)) { if (rng.bool(0.1)) site.sign('poplar', t.x, t.y, 30); else tree(t, rng.float(5.5, 9)); }
      else if (long && rng.bool(0.3)) site.sign('washing', t.x, t.y, 1);
    }
  }
}

const SIZES: Partial<Record<Grain, readonly [number, number, number]>> = { old: [108, 78, 12], dense: [122, 88, 15], rows: [148, 82, 13], villa: [118, 82, 14], ware: [104, 64, 18], works: [136, 84, 18], fisher: [92, 62, 11], chalet: [112, 84, 20], miner: [176, 78, 13] };
const FIELD = ['#dcc077', '#c5cc86', '#d9bd90', '#e7d695', '#b9c87c', '#cfd58b'];

/** Fills a quarter in the manner of its grain. `angle` is the direction of its longest street. */
export function fill(site: Site, ring: readonly Pt[], grain: Grain, angle: number, land: { fir: number }): void {
  const rng = site.rng, box = boxOf(ring), o = { x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2 }, far = Math.sqrt((box[2] - o.x) * (box[2] - o.x) + (box[3] - o.y) * (box[3] - o.y)) + 60, cos = exact.cos(angle), sin = exact.sin(angle), wave = rng.float(0, 6);
  const at = (u: number, v: number): Pt => { const x = o.x + u * cos - v * sin, y = o.y + u * sin + v * cos; return { x: x + 11 * exact.sin(y / 130 + wave) + 5 * exact.sin(y / 47), y: y + 9 * exact.sin(x / 160 + wave) + 4 * exact.sin(x / 61 + 2) }; };
  const good = (q: readonly Pt[], pad: number): boolean => q.every((p, i) => inside(ring, p.x, p.y) && site.clear(p, pad) && site.clear(mix(p, q[(i + 1) % q.length], 0.5), pad)) && site.clear(mix(q[0], q[2], 0.5), pad);
  const size = SIZES[grain];
  if (size) {
    const [bw, bh, street] = size, g = street / 2;
    const tryOne = (u0: number, v0: number, u1: number, v1: number, deep: number): void => {
      const q = [at(u0 + g, v0 + g), at(u1 - g, v0 + g), at(u1 - g, v1 - g), at(u0 + g, v1 - g)];
      if (good(q, 8)) return block(site, q, grain);
      if (!deep) return;
      if (u1 - u0 > 64) { const m = (u0 + u1) / 2, e = g - 2; tryOne(u0, v0, m + e, v1, deep - 1); tryOne(m - e, v0, u1, v1, deep - 1); } else if (v1 - v0 > 62) { const m = (v0 + v1) / 2; tryOne(u0, v0, u1, m + 4, deep - 1); tryOne(u0, m - 4, u1, v1, deep - 1); }
    };
    for (let v = -far; v < far; v += bh) for (let u = -far; u < far; u += bw) tryOne(u, v, u + bw, v + bh, 3);
    scatter(site, ring, Math.round(Math.abs(area(ring)) / 9000), (p) => site.sign('tree', p.x, p.y, rng.float(6, 9)), 13, 20);
    return;
  }
  if (grain === 'tower') {
    for (let v = -far; v < far; v += 128) for (let u = -far; u < far; u += 96) {
      const p = at(u + rng.float(-10, 10), v + rng.float(-8, 8)), wide = rng.pick([44, 52, 96]), q = [at(u - wide / 2, v - 16), at(u + wide / 2, v - 16), at(u + wide / 2, v + 16), at(u - wide / 2, v + 16)];
      if (!good(q, 12)) continue;
      site.sign('tower', p.x, p.y + 12, rng.float(0.82, 1.15) * (wide > 60 ? 0.62 : 1), { more: wide, paint: rng.pick(['white', 'slate', 'white', 'rose', 'blue']) });
    }
    scatter(site, ring, Math.round(Math.abs(area(ring)) / 5200), (p) => site.sign(rng.bool(0.15) ? 'car' : 'tree', p.x, p.y, rng.float(7, 10)), 12, 30);
    return;
  }
  if (grain === 'garden') {
    for (let v = -far; v < far; v += 31) for (let u = -far; u < far; u += 46) { const p = { x: o.x + u * cos - v * sin, y: o.y + u * sin + v * cos }; if (inside(ring, p.x, p.y) && site.clear(p, 27)) site.sign('allotment', p.x, p.y + 12, 1); }
    return;
  }
  if (grain === 'field' || grain === 'orchard' || grain === 'vine' || grain === 'marsh') {
    const [w0, h0] = grain === 'vine' ? [96, 54] : grain === 'orchard' ? [120, 84] : [128, 62];
    for (let v = -far; v < far; v += h0) for (let u = -far; u < far;) {
      const w = rng.float(w0 * 0.6, w0 * 1.3), q = [at(u + 2, v + 2), at(u + w - 2, v + 2), at(u + w - 2, v + h0 - 2), at(u + 2, v + h0 - 2)];
      u += w;
      if (!good(q, 7)) continue;
      const kind = rng.next(), color = grain === 'marsh' ? rng.pick(['#c3cf9c', '#b9ccA0'.toLowerCase(), '#d3d5a0']) : grain === 'vine' ? rng.pick(['#cfd28c', '#d8cf8e']) : rng.pick(FIELD);
      site.patch('field', q, color, { edge: 1, turn: r2(grain === 'vine' ? angle + Math.PI / 2 : rng.bool(0.5) ? angle : angle + 1.35), gap: grain === 'vine' ? 7 : kind < 0.5 ? 4.2 : 6, stroke: grain === 'vine' || kind >= 0.5 ? '#6f8f55' : '#b98534', tufts: grain === 'marsh' || kind > 0.8 ? 24 : 0 });
      if (grain === 'orchard') { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const p = mix(mix(q[0], q[1], (i + 0.5) / 4), mix(q[3], q[2], (i + 0.5) / 4), (k + 0.6) / 3); site.sign('blossom', p.x, p.y, 8); } }
      else if (grain === 'marsh') { if (rng.bool(0.5)) { const c = mix(q[0], q[2], 0.5); site.sign('reeds', c.x, c.y, 1); } }
      else if (grain === 'field' && rng.bool(0.34)) for (let i = 0; i < 6; i++) { const p = mix(q[0], q[1], (i + 0.5) / 6); site.sign('tree', p.x, p.y, rng.float(4, 6)); }
      else if (grain === 'field' && rng.bool(0.16)) { const c = mix(q[0], q[2], 0.5); site.sign(rng.pick(['scarecrow', 'hay', 'hay', 'tractor', 'sheep']), c.x, c.y + 6, 1); }
    }
    return;
  }
  if (grain === 'wood') {
    scatter(site, ring, Math.round(Math.abs(area(ring)) / 640), (p) => (rng.bool(land.fir) ? site.sign('fir', p.x, p.y, rng.float(20, 33)) : site.sign('tree', p.x, p.y, rng.float(7, 11))), 9, 15);
    return;
  }
  // Meadow: grass with a few things that graze on it.
  scatter(site, ring, Math.round(Math.abs(area(ring)) / 5200), (p) => (rng.bool(land.fir * 0.6) ? site.sign('fir', p.x, p.y, rng.float(18, 28)) : site.sign('tree', p.x, p.y, rng.float(7, 11))), 12, 26);
  scatter(site, ring, 2 + Math.round(Math.abs(area(ring)) / 42000), (p) => site.sign(rng.pick(['sheep', 'cows', 'sheep', 'hay', 'kite']), p.x, p.y, 1), 36, 90);
  scatter(site, ring, Math.round(Math.abs(area(ring)) / 2600), (p) => site.sign('grass', p.x, p.y, 1), 8, 20);
}

/** Things strewn over a ring, never closer together than `apart` and `pad` away from what is taken. */
export function scatter(site: Site, ring: readonly Pt[], count: number, put: (p: Pt) => void, pad: number, apart: number): void {
  const rng = site.rng, box = boxOf(ring), done = new Map<string, Pt[]>();
  const cells = (p: Pt): [number, number] => [Math.floor(p.x / apart), Math.floor(p.y / apart)];
  for (let i = 0, guard = count * 7; i < count && guard > 0; guard--) {
    const p = { x: rng.float(box[0], box[2]), y: rng.float(box[1], box[3]) };
    if (!site.clear(p, pad) || !inside(ring, p.x, p.y)) continue;
    const [c, r] = cells(p);
    let near = false;
    for (let y = r - 1; y <= r + 1 && !near; y++) for (let x = c - 1; x <= c + 1 && !near; x++) for (const q of done.get(`${x}/${y}`) ?? []) if (dist(p, q) < apart) { near = true; break; }
    if (near) continue;
    const key = `${c}/${r}`;
    done.set(key, [...(done.get(key) ?? []), p]);
    put(p); i++;
  }
}
