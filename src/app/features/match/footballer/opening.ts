import type { FigureLevel } from './figure-assets';

export type Vec3 = [number, number, number];
/** A corner on the rim of a hole in the skin: what is sewn into the hole takes over place, light and bones from it. */
export interface SeamCorner { at: Vec3; normal: Vec3; bone: number[]; weight: number[]; shade: number }

/** A mesh with room to grow, so that edges can be halved and triangles clipped. */
class Growing {
  position: Float64Array; normal: Float64Array; skinIndex: Uint8Array; skinWeight: Float64Array; slot: Uint8Array; shade: Float64Array; count: number;
  constructor(level: FigureLevel) {
    const room = Math.ceil(level.slot.length * 1.25) + 256, take = <T extends Float64Array | Uint8Array>(list: T, from: ArrayLike<number>): T => { list.set(from); return list; };
    this.count = level.slot.length;
    this.position = take(new Float64Array(room * 3), level.position); this.normal = take(new Float64Array(room * 3), level.normal); this.skinIndex = take(new Uint8Array(room * 4), level.skinIndex);
    this.skinWeight = take(new Float64Array(room * 4), level.skinWeight); this.slot = take(new Uint8Array(room), level.slot); this.shade = take(new Float64Array(room), level.shade);
  }
  private grow(): void {
    const more = <T extends Float64Array | Uint8Array>(list: T): T => { const next = new (list.constructor as new (length: number) => T)(list.length * 2); next.set(list); return next; };
    this.position = more(this.position); this.normal = more(this.normal); this.skinIndex = more(this.skinIndex); this.skinWeight = more(this.skinWeight); this.slot = more(this.slot); this.shade = more(this.shade);
  }
  /** A new corner between two others. */
  between(a: number, b: number, t: number): number {
    const i = this.count++;
    if (i >= this.slot.length) this.grow();
    const { position, normal, skinIndex, skinWeight } = this;
    for (let k = 0; k < 3; k++) { position[i * 3 + k] = position[a * 3 + k] * (1 - t) + position[b * 3 + k] * t; normal[i * 3 + k] = normal[a * 3 + k] * (1 - t) + normal[b * 3 + k] * t; }
    const long = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1;
    for (let k = 0; k < 3; k++) normal[i * 3 + k] /= long;
    const bones: number[] = [], bulk: number[] = [];
    for (let n = 0; n < 8; n++) {
      const from = (n < 4 ? a : b) * 4 + n % 4, weight = skinWeight[from] * (n < 4 ? 1 - t : t); if (!(weight > 0)) continue;
      const known = bones.indexOf(skinIndex[from]); if (known < 0) { bones.push(skinIndex[from]); bulk.push(weight); } else bulk[known] += weight;
    }
    const strong = bones.map((_, n) => n).sort((p, q) => bulk[q] - bulk[p]).slice(0, 4), sum = strong.reduce((total, n) => total + bulk[n], 0) || 1;
    for (let k = 0; k < 4; k++) { skinIndex[i * 4 + k] = k < strong.length ? bones[strong[k]] : 0; skinWeight[i * 4 + k] = k < strong.length ? bulk[strong[k]] / sum : 0; }
    this.slot[i] = this.slot[a]; this.shade[i] = this.shade[a] * (1 - t) + this.shade[b] * t;
    return i;
  }
  /** What the triangles still use, as a level of its own. */
  level(kept: readonly number[]): FigureLevel {
    const at = new Int32Array(this.count).fill(-1), list: number[] = [], index = new Uint16Array(kept.length);
    for (let t = 0; t < kept.length; t++) { const i = kept[t]; if (at[i] < 0) { at[i] = list.length; list.push(i); } index[t] = at[i]; }
    const take = <T extends Float32Array | Uint8Array>(to: T, from: ArrayLike<number>, size: number): T => { for (let n = 0; n < list.length; n++) for (let k = 0; k < size; k++) to[n * size + k] = from[list[n] * size + k]; return to; }, n = list.length;
    return { position: take(new Float32Array(n * 3), this.position, 3), normal: take(new Float32Array(n * 3), this.normal, 3), skinIndex: take(new Uint8Array(n * 4), this.skinIndex, 4), skinWeight: take(new Float32Array(n * 4), this.skinWeight, 4), slot: take(new Uint8Array(n), this.slot, 1), shade: take(new Float32Array(n), this.shade, 1), index };
  }
}
/** One number for an edge, whichever end comes first. */
const edgeKey = (a: number, b: number): number => a < b ? a * 65536 + b : b * 65536 + a;
/** Where an opening can be at all, seen from the front. Most of a head lies outside it and needs no second look. */
export interface Window { x0: number; x1: number; y0: number; y1: number }

/**
 * Cuts a hole into a skin and hands back its rim, counterclockwise as seen from the front. `inside` is positive in the opening.
 * Edges for which `box` is true are halved first, so that the rim follows the outline and not the corners the mesh happens to have.
 * `field` holds the whole opening.
 */
export function cutOpening(skin: FigureLevel, inside: (x: number, y: number, z: number) => number, box: (x: number, y: number, z: number) => boolean, halvings: number, field: Window): { level: FigureLevel; seam: SeamCorner[] } {
  const mesh = new Growing(skin), at = (i: number): Vec3 => [mesh.position[i * 3], mesh.position[i * 3 + 1], mesh.position[i * 3 + 2]];
  let index = Array.from(skin.index);
  const near = (i: number, margin: number) => { const x = mesh.position[i * 3], y = mesh.position[i * 3 + 1]; return (x < field.x0 - margin ? 1 : x > field.x1 + margin ? 2 : 0) | (y < field.y0 - margin ? 4 : y > field.y1 + margin ? 8 : 0); };
  // Where the opening is narrower than a triangle both ends of an edge lie outside and its middle inside: two more rounds split such edges there, or the hole would fall into pieces.
  const across = (p: Vec3, q: Vec3): number => {
    if (inside(...p) > 0 || inside(...q) > 0) return -1;
    let best = 0, at = -1;
    for (let i = 1; i < 12; i++) { const t = i / 12, depth = inside(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); if (depth > best) { best = depth; at = t; } }
    return at;
  };
  for (let pass = 0; pass < halvings + 2; pass++) {
    const middles = new Map<number, number>(), next: number[] = [], margin = pass < halvings ? HALVED : 0;
    const middle = (a: number, b: number): number => {
      const key = edgeKey(a, b), known = middles.get(key);
      if (known !== undefined) return known;
      const p = at(a), q = at(b), t = pass >= halvings ? across(p, q) : box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2) ? 0.5 : -1, made = t < 0 ? -1 : mesh.between(a, b, t);
      middles.set(key, made); return made;
    };
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t], b = index[t + 1], c = index[t + 2];
      // All three corners beyond the same side: no part of the triangle can lie in the opening.
      if (near(a, margin) & near(b, margin) & near(c, margin)) { next.push(a, b, c); continue; }
      const cuts = [middle(a, b), middle(b, c), middle(c, a)], n = cuts.filter((cut) => cut >= 0).length;
      if (!n) { next.push(a, b, c); continue; }
      if (n === 3) { next.push(a, cuts[0], cuts[2], cuts[0], b, cuts[1], cuts[2], cuts[1], c, cuts[0], cuts[1], cuts[2]); continue; }
      const turn = n === 1 ? cuts.findIndex((cut) => cut >= 0) : cuts[2] < 0 ? 0 : cuts[0] < 0 ? 1 : 2, corner = [a, b, c], [i, j, k] = [corner[turn], corner[(turn + 1) % 3], corner[(turn + 2) % 3]], ij = cuts[turn];
      if (n === 1) next.push(i, ij, k, ij, j, k); else { const jk = cuts[(turn + 1) % 3]; next.push(ij, j, jk, i, ij, jk, i, jk, k); }
    }
    index = next;
  }
  const depth = Float64Array.from({ length: mesh.count }, (_, i) => near(i, 0) ? -1 : inside(mesh.position[i * 3], mesh.position[i * 3 + 1], mesh.position[i * 3 + 2])), kept: number[] = [], made = new Map<number, number>(), rim = new Set<number>();
  const edge = (a: number, b: number): number => {
    const key = edgeKey(a, b), known = made.get(key);
    if (known !== undefined) return known;
    // The outline is bent: where it meets the edge is found by halving, not by rule of three.
    const p = at(a), q = at(b), open = depth[a] > 0; let low = 0, high = 1;
    for (let i = 0; i < 14; i++) { const t = (low + high) / 2; if (inside(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t) > 0 === open) low = t; else high = t; }
    const corner = mesh.between(a, b, (low + high) / 2); made.set(key, corner); rim.add(corner);
    return corner;
  };
  for (let t = 0; t < index.length; t += 3) {
    if (!(depth[index[t]] > 0 || depth[index[t + 1]] > 0 || depth[index[t + 2]] > 0)) { kept.push(index[t], index[t + 1], index[t + 2]); continue; }
    const corner = [index[t], index[t + 1], index[t + 2]], open = corner.map((i) => depth[i] > 0), n = open.filter(Boolean).length;
    if (n === 3) continue;
    const turn = n === 1 ? open.indexOf(true) : open.indexOf(false), [a, b, c] = [corner[turn], corner[(turn + 1) % 3], corner[(turn + 2) % 3]], ab = edge(a, b), ca = edge(c, a);
    if (n === 1) kept.push(ab, b, c, ab, c, ca); else kept.push(a, ab, ca);
  }
  // The rim: edges between new corners that only one triangle has. The longest ring is the opening, a small one beside it is closed again.
  const edges = new Map<number, number>(), taken = new Set<number>();
  for (let t = 0; t < kept.length; t += 3) for (let e = 0; e < 3; e++) { const a = kept[t + e], b = kept[t + (e + 1) % 3]; if (rim.has(a) && rim.has(b)) taken.add(a * 65536 + b); }
  for (const key of taken) { const a = Math.floor(key / 65536), b = key % 65536; if (!taken.has(b * 65536 + a)) edges.set(a, b); }
  const rings: number[][] = [], seen = new Set<number>();
  for (const start of edges.keys()) {
    if (seen.has(start)) continue;
    const ring: number[] = []; let i: number | undefined = start;
    while (i !== undefined && !seen.has(i)) { seen.add(i); ring.push(i); i = edges.get(i); }
    rings.push(ring);
  }
  rings.sort((a, b) => b.length - a.length);
  for (const ring of rings.slice(1)) for (let i = 1; i + 1 < ring.length; i++) kept.push(ring[i + 1], ring[i], ring[0]);
  const seam = (rings[0] ?? []).reverse().map((i): SeamCorner => ({ at: at(i), normal: [mesh.normal[i * 3], mesh.normal[i * 3 + 1], mesh.normal[i * 3 + 2]], bone: [...mesh.skinIndex.subarray(i * 4, i * 4 + 4)], weight: [...mesh.skinWeight.subarray(i * 4, i * 4 + 4)], shade: mesh.shade[i] }));
  return { seam, level: mesh.level(kept) };
}
/** Edges this close to the outline are halved (metres). */
const HALVED = 0.003;

/** What an arm wears between two heights: how thick it is there, in metres. Sorted from the hand up; the last one fades out in the sleeve of the shirt. */
export interface ArmWear { from: number; thick: number }
/**
 * Cuts both arms at the edges of sleeve, band and glove, so that colours meet in a clean line, and lets the cloth stand off by its
 * thickness. Corners on an edge exist twice; `paint` tells on which side each of them lies.
 */
export function dressArms(skin: FigureLevel, wear: readonly ArmWear[]): FigureLevel {
  const mesh = new Growing(skin), side: number[] = new Array(mesh.count).fill(0), walls: [number, number, number, number, number][] = [];
  const arm = (i: number) => mesh.slot[i] === 0 && Math.abs(mesh.position[i * 3]) > 0.18 && mesh.position[i * 3 + 1] < 1.32 && mesh.position[i * 3 + 1] > 0.69;
  let index = Array.from(skin.index);
  for (let zone = 1; zone < wear.length; zone++) {
    const height = wear[zone].from, next: number[] = [], made = new Map<number, [number, number]>(), y = (i: number) => mesh.position[i * 3 + 1] + side[i];
    const cut = (a: number, b: number): [number, number] => {
      const key = edgeKey(a, b), known = made.get(key);
      if (known) return known;
      const t = (height - mesh.position[a * 3 + 1]) / (mesh.position[b * 3 + 1] - mesh.position[a * 3 + 1] || 1e-9), pair: [number, number] = [mesh.between(a, b, t), mesh.between(a, b, t)];
      side.push(-0.0004, 0.0004); made.set(key, pair);
      return pair;
    };
    for (let t = 0; t < index.length; t += 3) {
      const over = y(index[t]) > height, same = over === y(index[t + 1]) > height && over === y(index[t + 2]) > height;
      if (same || !arm(index[t]) || !arm(index[t + 1]) || !arm(index[t + 2])) { next.push(index[t], index[t + 1], index[t + 2]); continue; }
      const corner = [index[t], index[t + 1], index[t + 2]], up = corner.map((i) => y(i) > height), n = up.filter(Boolean).length, alone = n === 1, turn = up.indexOf(alone), [a, b, c] = [corner[turn], corner[(turn + 1) % 3], corner[(turn + 2) % 3]], ab = cut(a, b), ca = cut(c, a), own = alone ? 1 : 0, other = 1 - own;
      next.push(a, ab[own], ca[own], ab[other], b, c, ab[other], c, ca[other]);
      walls.push([ab[0], ca[0], ab[1], ca[1], wear[zone].thick - wear[zone - 1].thick]);
    }
    index = next;
  }
  const paint = Float32Array.from(mesh.position.subarray(0, mesh.count * 3));
  for (let i = 0; i < mesh.count; i++) {
    paint[i * 3 + 1] += side[i];
    if (!arm(i)) continue;
    const y = paint[i * 3 + 1], zone = wear.reduce((best, one, k) => y > one.from ? k : best, 0), top = Math.min(1, Math.max(0, (1.26 - y) / 0.10)), thick = wear[zone].thick * (zone === wear.length - 1 ? top : 1);
    for (const k of [0, 2]) mesh.position[i * 3 + k] += mesh.normal[i * 3 + k] * thick;
  }
  for (const [a, b, c, d, step] of walls) {
    if (Math.abs(step) < 1e-5) continue;
    // The edge of the thicker cloth looks towards the thinner one.
    for (const [i, j, k] of [[a, b, c], [b, d, c]]) {
      const p = (n: number, e: number) => mesh.position[n * 3 + e], ny = (p(j, 2) - p(i, 2)) * (p(k, 0) - p(i, 0)) - (p(j, 0) - p(i, 0)) * (p(k, 2) - p(i, 2));
      if (ny * step < 0) index.push(i, j, k); else index.push(i, k, j);
    }
  }
  const n = mesh.count;
  return { ...skin, position: Float32Array.from(mesh.position.subarray(0, n * 3)), normal: Float32Array.from(mesh.normal.subarray(0, n * 3)), skinIndex: mesh.skinIndex.slice(0, n * 4), skinWeight: Float32Array.from(mesh.skinWeight.subarray(0, n * 4)), slot: mesh.slot.slice(0, n), shade: Float32Array.from(mesh.shade.subarray(0, n)), paint, index: Uint16Array.from(index) };
}

/**
 * Sews the rim of a hole to the first ring of what fills it. Both run counterclockwise; the corners of the rim are told where
 * they lie along the ring, and the triangles go round both at the same pace, so there is neither gap nor overlap.
 */
export function sew(rim: readonly Vec3[], ring: readonly Vec3[]): [a: number, b: number, c: number][] {
  const n = ring.length, m = rim.length, far = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), along = [0];
  for (let i = 0; i < n; i++) along.push(along[i] + far(ring[i], ring[(i + 1) % n]));
  const whole = along[n], spot = (p: Vec3): number => {
    let best = Infinity, at = 0;
    for (let i = 0; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n], s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], long = s[0] * s[0] + s[1] * s[1] + s[2] * s[2] || 1e-12;
      const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * s[0] + (p[1] - a[1]) * s[1] + (p[2] - a[2]) * s[2]) / long)), d = far(p, [a[0] + s[0] * t, a[1] + s[1] * t, a[2] + s[2] * t]);
      if (d < best) { best = d; at = along[i] + (along[i + 1] - along[i]) * t; }
    }
    return at;
  };
  const spots = rim.map(spot), first = spots.indexOf(Math.min(...spots)), turned = Array.from({ length: m + 1 }, (_, i) => spots[(first + i) % m] + (i === m ? whole : 0));
  for (let i = 1; i <= m; i++) {
    // Round a tight bend the nearest place may jump over the end of the ring or a little back.
    if (i < m && turned[i] - turned[i - 1] > whole * 0.6) turned[i] -= whole;
    turned[i] = Math.max(turned[i], turned[i - 1]);
  }
  const triangles: [number, number, number][] = [];
  let i = 0, j = 0; const way = (k: number) => along[k % n] + Math.floor(k / n) * whole;
  while (i < m || j < n) {
    // A corner of the ring gives the lead to the rim when that one lies closer to the middle of the step.
    const stepRim = i < m ? (turned[i] + turned[i + 1]) / 2 : Infinity, stepRing = j < n ? (way(j) + way(j + 1)) / 2 : Infinity;
    if (stepRim <= stepRing) { triangles.push([(first + i) % m, (first + i + 1) % m, m + j % n]); i++; } else { triangles.push([(first + i) % m, m + (j + 1) % n, m + j % n]); j++; }
  }
  return triangles;
}
