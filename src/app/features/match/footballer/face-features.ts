import * as THREE from 'three';
import type { FootballerDetail } from '../three-player.factory';
import type { FigureLevel } from './figure-assets';
import type { ComicMan } from './men';
import { SeamCorner, sew } from './opening';
import faces from '../../../../../tools/blender/figure_faces.json';

/**
 * Eyes, lids, brows, mouth and beard of one comic man, made in code on the skin of his face: clean, equal on both sides and
 * free in shape. Blender only makes the skin.
 */
export type Expression = 'calm' | 'effort' | 'joy' | 'sly';
type Vec3 = [number, number, number];
const SLOT = { skin: 0, hair: 7, white: 8, lip: 11, mouth: 14, brow: 15, beard: 16 } as const;

/** Same numbers as in figure_style.py. */
export const HEAD = { size: 1.30, base: 1.560, drop: 0.026, back: 0.006, skull: [0, 1.722, -0.016] as Vec3, skullR: [0.0835, 0.096, 0.101] as Vec3 };
export const toHead = (p: Vec3): Vec3 => [p[0] / HEAD.size, HEAD.base + (p[1] + HEAD.drop - HEAD.base) / HEAD.size, (p[2] + HEAD.back) / HEAD.size];
export const fromHead = (p: Vec3): Vec3 => [p[0] * HEAD.size, HEAD.base + (p[1] - HEAD.base) * HEAD.size - HEAD.drop, p[2] * HEAD.size - HEAD.back];

const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));

export interface FaceMeasures {
  skull: Vec3; skullY: number; eye: { at: Vec3; r: number }; mouth: { y: number; w: number }; rows: [y: number, half: number, front: number, corner: number][]; ridge: { y: number; z: number }; nose: { tip: [number, number]; wing: Vec3 }; cheek: { at: Vec3 }; ear: { y: number; h: number }; neck: { r: number };
}
export function measuresOf(id: string): FaceMeasures {
  const all = faces as unknown as Record<string, Record<string, unknown>>, base = all['default'], own = all[id] ?? {};
  return Object.fromEntries(Object.keys(base).map((key) => [key, typeof base[key] === 'object' && !Array.isArray(base[key]) ? { ...(base[key] as object), ...(own[key] as object) } : own[key] ?? base[key]])) as unknown as FaceMeasures;
}

/** What an expression does to the parts of a face: brows, lids, cheeks, jaw and mouth move together. Factors, or metres of the unscaled head. */
export interface Mood {
  browIn: number; browOut: number;
  /** Brings the brows together; lifts only the left one. */
  squeeze: number; cock: number;
  /** Opening of the lids; `arch` bends the lower one upwards, `shut` closes both into a laughing bow by this share, `wink` the right one. */
  top: number; low: number; arch: number; shut: number; wink: number;
  cheek: number;
  /** How far the chin goes down. */
  drop: number;
  /** Mouth: corners up or down, the left one alone, breadth, opening, and towards which corner it opens (1 is his left). */
  corner: number; smirk: number; wide: number; open: number; lean: number;
  teeth: 'none' | 'upper' | 'row' | 'both' | 'bite'; tongue: boolean;
  /** How far the moustache rises. */
  tache: number;
}
const CALM: Mood = { browIn: 0, browOut: 0, squeeze: 0, cock: 0, top: 1, low: 1, arch: 0, shut: 0, wink: 0, cheek: 0, drop: 0, corner: 0, smirk: 0, wide: 1, open: 0, lean: 0, teeth: 'none', tongue: false, tache: 0 };
const MOODS: Record<Expression, Mood> = {
  calm: CALM,
  effort: { ...CALM, browIn: -0.0120, browOut: 0.0020, squeeze: 0.0050, top: 0.62, low: 0.42, cheek: 0.7, drop: 0.0050, corner: -0.0020, wide: 1.15, open: 0.0130, teeth: 'both', tache: 0.0030 },
  joy: { ...CALM, browIn: 0.0070, browOut: 0.0050, top: 1.05, low: 0.45, arch: 0.0026, cheek: 1, drop: 0.0150, corner: 0.0090, wide: 1.28, open: 0.0230, teeth: 'upper', tongue: true, tache: 0.0060 },
  sly: { ...CALM, browIn: -0.0020, cock: 0.0080, top: 0.85, low: 0.75, smirk: 0.0080, corner: 0.0020, cheek: 0.6, wide: 1.08 },
};
export const moodOf = (man: ComicMan, mood: Expression): Mood => {
  const shape = man.mouth, base = mood === 'calm' ? { ...CALM, open: shape.grin ?? 0, teeth: shape.grin ? 'row' as const : 'none' as const, lean: shape.lean ?? 0 } : MOODS[mood];
  return { ...base, ...man.moods?.[mood] };
};

/** Bends the skin into an expression: cheeks rise, the chin goes down, the lips give way to the open mouth. */
export function moodWarp(man: ComicMan, mood: Expression): ((p: Vec3) => void) | null {
  const m = moodOf(man, mood), f = measuresOf(man.face);
  if (mood === 'calm') return null;
  return (p) => {
    const [x, y, z] = toHead(p), side = Math.abs(x), front = smooth(z, 0.02, 0.06);
    if (y < 1.47 || z < -0.01) return;
    let px = x, py = y, pz = z;
    const cheek = bell(side - 0.042, 0.018) * bell(y - f.mouth.y - 0.028, 0.018) * front * m.cheek;
    py += 0.0120 * cheek; pz += 0.0085 * cheek; px += Math.sign(x) * 0.0050 * cheek;
    // Under the risen cheek a fold runs from the wing of the nose to the corner of the mouth.
    pz -= 0.0035 * m.cheek * front * bell(side - f.mouth.w * 1.18 - (f.mouth.y - y) * 0.25, 0.0060) * bell(y - f.mouth.y - 0.010, 0.014);
    // The jaw turns about the ear: the chin goes down and a little back, the corner of the jaw hardly moves.
    const low = (1 - smooth(y, f.mouth.y - 0.014, f.mouth.y + 0.002)) * smooth(z, -0.01, 0.06) * smooth(y, 1.47, 1.53);
    py -= m.drop * low; pz -= 0.25 * m.drop * low;
    // The corners of the mouth are pulled apart.
    px += Math.sign(x) * (m.wide - 1) * f.mouth.w * bell(side - f.mouth.w * 1.1, 0.014) * bell(y - f.mouth.y, 0.016) * front; py += m.corner * 0.7 * bell(side - f.mouth.w * 1.1, 0.014) * bell(y - f.mouth.y, 0.016) * front;
    // A laugh runs round the cheek: its corners lie further back, so that it is seen from the side as well.
    if (mood === 'joy' && !man.whiskers?.beard) pz -= 0.0125 * smooth(side, f.mouth.w * 0.55, f.mouth.w * 1.45) * (1 - smooth(side, 0.056, 0.072)) * bell(y - f.mouth.y - 0.004, 0.022) * front;
    const between = bell(x, 0.022) * bell(y - f.ridge.y, 0.014) * front;
    if (m.browIn < 0) { py -= 0.0045 * between; pz += 0.0030 * between; }
    const wing = bell(side - f.nose.wing[0], 0.010) * bell(y - f.nose.wing[1], 0.010) * smooth(z, 0.07, 0.09);
    px += Math.sign(x) * 0.0018 * wing * m.cheek; py += 0.0018 * wing * m.cheek;
    const at = fromHead([px, py, pz]);
    p[0] = at[0]; p[1] = at[1]; p[2] = at[2];
  };
}

/** The moustache moves with the upper lip: up, and apart at its ends. */
export function tacheWarp(man: ComicMan, mood: Expression): ((p: Vec3) => void) | null {
  const m = moodOf(man, mood);
  if (!m.tache && m.wide === 1) return null;
  return (p) => {
    const [x, y, z] = toHead(p), side = smooth(Math.abs(x), 0.004, 0.045), at = fromHead([x * (1 + (m.wide - 1) * 0.6), y + m.tache * (0.75 + 0.9 * side) + m.smirk * 0.5 * side * Math.sign(x), z + m.tache * 0.25]);
    p[0] = at[0]; p[1] = at[1]; p[2] = at[2];
  };
}

/** The line between the lips and how far they are apart, `u` from -1 (his right corner) to 1. */
interface MouthLines { half: number; y0: number; open: number; corner(u: number): number; upper(u: number): number; lower(u: number): number }
function mouthLines(man: ComicMan, f: FaceMeasures, m: Mood, mood: Expression): MouthLines {
  const shape = man.mouth, half = f.mouth.w * m.wide, y0 = f.mouth.y + (mood === 'joy' ? 0.0015 : 0), open = m.open;
  const corner = (u: number) => (shape.curve + m.corner) * u * u + ((shape.smirk ?? 0) + m.smirk) * u * Math.abs(u) - shape.curve * 0.35;
  // `lean` opens the mouth towards one corner: the other one stays shut.
  const gape = (u: number) => { const at = clamp(u - m.lean * 0.35 * (1 - u * u), -1, 1); return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(at), m.teeth === 'both' ? 4 : 2.3)), 0.72) * Math.max(0, 1 + m.lean * u); };
  return { half, y0, open, corner, upper: (u) => y0 + corner(u) + (m.teeth === 'both' ? open * 0.35 * gape(u) : 0) - 0.0010 * bell(u, 0.16) * (open ? 0.5 : 1), lower: (u) => y0 + corner(u) - open * gape(u) * (m.teeth === 'both' ? 0.65 : 1) };
}

/** What is cut out of the skin and what is sewn in: the inner edge (where one looks in) and the outer one (where the skin begins). `u` runs from -1 to 1 along it, `up` is its upper half. Unscaled head. */
export interface Outline { inner(u: number, up: boolean): [number, number]; outer(u: number, up: boolean): [number, number]; /** Positive in the hole of the skin. */ inside(x: number, y: number): number }
/** `across` is the x of the outer edge alone: it is asked twenty times for every point. */
const outlineOf = (inner: Outline['inner'], outer: Outline['outer'], across: (u: number) => number): Outline => {
  const reach = across(1), from = across(-1); let most = -Infinity, least = Infinity;
  for (let i = 0; i <= 64; i++) { most = Math.max(most, outer(i / 32 - 1, true)[1] + 0.001); least = Math.min(least, outer(i / 32 - 1, false)[1] - 0.001); }
  return { inner, outer, inside: (x, y) => {
    if (x >= reach || x <= from) return Math.min(reach - x, x - from) - 1e-6;
    // Far above or below nobody asks how far it is, only that it is far.
    if (y > most + 0.03 || y < least - 0.03) return Math.min(most - y, y - least);
    let low = -1, high = 1;
    for (let i = 0; i < 20; i++) { const u = (low + high) / 2; if (across(u) < x) low = u; else high = u; }
    return Math.min(outer(low, true)[1] - y, y - outer(low, false)[1]) + 1e-7;
  } };
};

export interface MouthShape extends Outline { lines: MouthLines; mood: Mood; lip(u: number, up: boolean): number }
/** The mouth with its lips as one closed ring; a shut one is open by the thickness of its line. */
export function mouthShape(man: ComicMan, mood: Expression): MouthShape {
  const f = measuresOf(man.face), m = moodOf(man, mood), lines = mouthLines(man, f, m, mood), shape = man.mouth, open = lines.open > 0, { half } = lines;
  const slit = (u: number) => (open ? 0 : shape.line * 0.5) * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 3)), round = (u: number) => Math.sqrt(Math.max(0, 1 - u ** 10));
  const lip = (u: number, up: boolean) => { const least = up ? open ? 0.45 : 0.30 : open ? 0.40 : 0.28; return (up ? shape.upper : shape.lower) * 1.9 * (least + (1 - least) * Math.cos(Math.PI / 2 * u)); };
  const inner = (u: number, up: boolean): [number, number] => [half * u, up ? lines.upper(u) + slit(u) : lines.lower(u) - slit(u)];
  const outer = (u: number, up: boolean): [number, number] => { const [x, y] = inner(u, up); return [x + Math.sign(u) * 0.0048 * Math.abs(u) ** 3, y + (up ? 1 : -1) * (1.25 * lip(u, up) + 0.0016) * round(u)]; };
  return { ...outlineOf(inner, outer, (u) => half * u + Math.sign(u) * 0.0048 * Math.abs(u) ** 3), lines, mood: m, lip };
}

export interface EyeShape extends Outline { upper(u: number): number; lower(u: number): number; band(u: number): number; shut: number; wide: number }
/** One eye, seen from its middle, `u` and x run outwards on both sides. The upper lid is a flap of its own; the lower one is the skin of the cheek, which runs up to the ball. */
export function eyeShape(man: ComicMan, mood: Expression, detail: FootballerDetail, sign: 1 | -1): EyeShape {
  const eyes = man.eyes, m = moodOf(man, mood), near = detail === 'near', far = detail === 'far';
  // Further away the eye opens a little wider, so that its white still counts.
  const grow = near ? 1 : far ? 1.18 : 1.14, wide = eyes.wide * (near ? 1 : 1.07), top = eyes.top * m.top * grow, low = eyes.low * m.low * grow, shut = clamp(m.shut + (sign < 0 ? m.wink : 0), 0, 1);
  // A laughing eye is a bow, not a slit.
  const bow = (u: number) => 0.0062 * (1 - u * u) - 0.0040;
  const upper = (u: number) => lerp(top * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.66) + ((eyes.tilt ?? 0) * (1 - u * u * u * u) + eyes.slant) * u, bow(u), shut);
  // Smiling eyes: the lower lid becomes an arch.
  const lower = (u: number) => lerp(-low * Math.pow(1 - Math.pow(Math.abs(u), 2.5), 0.8) + eyes.slant * u + m.arch * (1 - u * u), bow(u) - 0.0002, shut);
  const over = (u: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 4)), 0.6), lash = eyes.lash * (1 + 0.35 * shut) * (far ? 1.5 : near ? 1 : 1.2), band = (u: number) => lash * over(u) * (0.62 + 0.38 * smooth(u, -0.6, 0.5));
  const high = Math.max(top, eyes.top * grow) + 0.0066, deep = Math.max(low, eyes.low * grow) + 0.0036, end = lerp(eyes.slant, -0.0040, shut);
  const outer = (u: number, up: boolean): [number, number] => [(wide + 0.0026 * Math.abs(u) ** 3) * u, (shut ? lerp(eyes.slant * u, end, Math.abs(u) ** 3) : eyes.slant * u) + (up ? high * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.6), 0.6) : -deep * Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.6), 0.66))];
  return { ...outlineOf((u, up) => [wide * u, up ? upper(u) : lower(u)], outer, (u) => (wide + 0.0026 * Math.abs(u) ** 3) * u), upper, lower, band, shut, wide };
}

/** Front of the skin as heights over (x, y), so that brows and mouth can lie on any face. */
export class SkinFront {
  private readonly cell = 0.0022; private readonly nx = 128; private readonly ny = 190; private readonly x0 = -0.14; private readonly y0 = 1.50;
  private readonly z = new Float32Array(this.nx * this.ny).fill(-1);
  constructor(position: Float32Array, index: ArrayLike<number>) {
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t] * 3, index[t + 1] * 3, index[t + 2] * 3];
      const ax = (position[a] - this.x0) / this.cell, ay = (position[a + 1] - this.y0) / this.cell, bx = (position[b] - this.x0) / this.cell, by = (position[b + 1] - this.y0) / this.cell;
      const cx = (position[c] - this.x0) / this.cell, cy = (position[c + 1] - this.y0) / this.cell, area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (area <= 1e-9) continue;
      for (let j = Math.max(0, Math.ceil(Math.min(ay, by, cy))); j <= Math.min(this.ny - 1, Math.max(ay, by, cy)); j++)
        for (let i = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); i <= Math.min(this.nx - 1, Math.max(ax, bx, cx)); i++) {
          const u = ((bx - i) * (cy - j) - (cx - i) * (by - j)) / area, v = ((cx - i) * (ay - j) - (ax - i) * (cy - j)) / area, w = 1 - u - v;
          if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
          const z = u * position[a + 2] + v * position[b + 2] + w * position[c + 2], k = j * this.nx + i;
          if (z > this.z[k]) this.z[k] = z;
        }
    }
  }
  at(x: number, y: number): number {
    const u = clamp((x - this.x0) / this.cell, 0, this.nx - 1.001), v = clamp((y - this.y0) / this.cell, 0, this.ny - 1.001), i = Math.floor(u), j = Math.floor(v);
    const k = j * this.nx + i, a = this.z[k], b = this.z[k + 1], c = this.z[k + this.nx], d = this.z[k + this.nx + 1], p = u - i, q = v - j;
    return Math.min(a, b, c, d) < -0.5 ? Math.max(a, b, c, d) : lerp(lerp(a, b, p), lerp(c, d, p), q);
  }
}

/** Collects corners and triangles of one feature and takes the normals from the triangles. */
class Sheet {
  readonly p: number[] = []; readonly slot: number[] = []; readonly shade: number[] = []; readonly tint: number[] = []; readonly weight: number[] = []; readonly bone: number[] = []; readonly index: number[] = [];
  private normals: number[] = [];
  corner(at: Vec3, slot: number, bones: readonly [number, number, number?], shade = 1, tint?: THREE.Color): number {
    this.p.push(...at); this.slot.push(slot); this.shade.push(shade);
    this.tint.push(...(tint ? [tint.r, tint.g, tint.b] : [-1, -1, -1]));
    // bones: first, second, share of the second
    this.bone.push(bones[0], bones[1], 0, 0); const share = bones[2] ?? 0; this.weight.push(1 - share, share, 0, 0);
    return this.slot.length - 1;
  }
  /** Takes over a corner from the rim of a hole. */
  take({ at, bone, weight, shade }: SeamCorner): number {
    this.p.push(...at); this.slot.push(SLOT.skin); this.shade.push(shade); this.tint.push(-1, -1, -1); this.bone.push(...bone); this.weight.push(...weight);
    return this.slot.length - 1;
  }
  /** A grid of corners, `columns` wide; faces look forwards (+z) when rows go up and columns to the wearer's left. */
  grid(first: number, columns: number, rows: number, closed = false): void {
    for (let j = 0; j + 1 < rows; j++) for (let i = 0; i < (closed ? columns : columns - 1); i++) {
      const a = first + j * columns + i, b = first + j * columns + (i + 1) % columns, c = a + columns, d = b + columns;
      this.index.push(a, b, d, a, d, c);
    }
  }
  /** Finishes what was added since `from`: every triangle is turned to look away from `inside`; without it they are right already. */
  finish(from: number, fromIndex: number, inside?: (x: number, y: number) => Vec3): void {
    const n = new Float64Array(this.p.length - from * 3);
    for (let t = fromIndex; t < this.index.length; t += 3) {
      const [a, b, c] = [this.index[t], this.index[t + 1], this.index[t + 2]], at = (i: number): Vec3 => [this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]];
      const A = at(a), B = at(b), C = at(c), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let f = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const middle: Vec3 = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, (A[2] + B[2] + C[2]) / 3], core = inside?.(middle[0], middle[1]);
      if (core && f[0] * (middle[0] - core[0]) + f[1] * (middle[1] - core[1]) + f[2] * (middle[2] - core[2]) < 0) { f = f.map((value) => -value); this.index[t + 1] = c; this.index[t + 2] = b; }
      for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[(i - from) * 3 + k] += f[k];
    }
    for (let i = 0; i < n.length; i += 3) { const length = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; this.normals.push(n[i] / length, n[i + 1] / length, n[i + 2] / length); }
  }
  /** Gives a corner the light of the skin it is sewn to, by this share. */
  lean(corner: number, normal: readonly number[], share = 1): void {
    const at = corner * 3, n = [0, 1, 2].map((e) => this.normals[at + e] * (1 - share) + normal[e] * share), long = Math.hypot(...n) || 1;
    for (let e = 0; e < 3; e++) this.normals[at + e] = n[e] / long;
  }
  level(): FigureLevel {
    // Where the colour changes, two rings lie on each other; the strip between them has no area.
    const same = (a: number, b: number) => Math.abs(this.p[a * 3] - this.p[b * 3]) + Math.abs(this.p[a * 3 + 1] - this.p[b * 3 + 1]) + Math.abs(this.p[a * 3 + 2] - this.p[b * 3 + 2]) < 1e-6;
    const index: number[] = [];
    for (let t = 0; t < this.index.length; t += 3) { const [a, b, c] = [this.index[t], this.index[t + 1], this.index[t + 2]]; if (!same(a, b) && !same(b, c) && !same(c, a)) index.push(a, b, c); }
    return { position: Float32Array.from(this.p), normal: Float32Array.from(this.normals), skinIndex: Uint8Array.from(this.bone), skinWeight: Float32Array.from(this.weight), index: Uint16Array.from(index),
      slot: Uint8Array.from(this.slot), shade: Float32Array.from(this.shade), tint: Float32Array.from(this.tint) };
  }
}

/** A curve through three points, the middle one at `t` = .5. */
const through = (a: readonly number[], b: readonly number[], c: readonly number[], t: number): [number, number] =>
  [0, 1].map((k) => a[k] * (1 - t) * (1 - 2 * t) + 4 * b[k] * t * (1 - t) + c[k] * t * (2 * t - 1)) as [number, number];
const pass = (a: number, b: number, c: number, t: number) => a * (1 - t) * (1 - 2 * t) + 4 * b * t * (1 - t) + c * t * (2 * t - 1);

export interface FaceBones { head: number; jaw: number; eyes: readonly [left: number, right: number] }

export interface Seams { mouth: readonly SeamCorner[]; left: readonly SeamCorner[]; right: readonly SeamCorner[] }

/** `front` is the whole face before its openings were cut, `seams` their rims; from afar nothing is cut. */
export function faceFeatures(man: ComicMan, front: SkinFront, seams: Seams | null, detail: FootballerDetail, mood: Expression, bones: FaceBones, colors: { skin: THREE.Color; brow: THREE.Color; lip: THREE.Color; around?: THREE.Color }): FigureLevel {
  const f = measuresOf(man.face), m = moodOf(man, mood), S = HEAD.size, sheet = new Sheet();
  const near = detail === 'near', far = detail === 'far', headOnly = [bones.head, bones.head] as const;
  const place = (x: number, y: number): [number, number] => { const q = fromHead([x, y, 0]); return [q[0], q[1]]; };
  const lift = near ? 0 : far ? 0.0046 : 0.0012, bold = near ? 1 : far ? 1.55 : 1.22;

  const E = fromHead(f.eye.at), R = f.eye.r * S, eyes = man.eyes;
  /** Skin or, where it swells over the eye, the lid. */
  const ground = (X: number, Y: number): number => {
    const r = R + (eyes.lid * 1.1 + 0.0030) * S, dx = Math.abs(X) - E[0], dy = Y - E[1], d = r * r - dx * dx - dy * dy;
    return Math.max(front.at(X, Y), front.at(X - 0.003, Y), front.at(X + 0.003, Y), front.at(X, Y - 0.003), front.at(X, Y + 0.003), d > 0 ? E[2] + Math.sqrt(d) : -1);
  };

  /** A raised stroke on the skin: brows, lips, moustache. */
  const stroke = (path: (t: number) => [number, number], half: (t: number) => number, out: (t: number) => number, steps: number, slot: number, bonesAt: readonly [number, number, number?] | ((t: number) => readonly [number, number, number?]), tint?: THREE.Color, sink = 0.0016, lean = 0) => {
    const from = sheet.slot.length, fromIndex = sheet.index.length, across = far ? [-1, 0, 1] : near ? [-1, -0.8, -0.35, 0.1, 0.55, 0.9, 1] : [-1, -0.6, 0.2, 0.8, 1];
    const line: Vec3[] = [];
    for (let i = 0; i <= steps; i++) {
      // Corners gather at the ends, which are round.
      const t = 0.5 - 0.5 * Math.cos(Math.PI * i / steps), [x, y] = path(t), before = path(Math.max(0, t - 0.02)), after = path(Math.min(1, t + 0.02));
      const dx = after[0] - before[0], dy = after[1] - before[1], length = Math.hypot(dx, dy) || 1, end = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), 7)));
      for (const v of across) {
        const h = half(t) * Math.max(0.10, end) * v, [X, Y] = place(x - dy / length * h, y + dx / length * h);
        const rise = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(v), 2.6))) * end;
        sheet.corner([X, Y + lean * rise * S, (slot === SLOT.brow ? ground(X, Y) : front.at(X, Y)) + lift + (rise * (out(t) + sink) - sink) * S], slot, typeof bonesAt === 'function' ? bonesAt(t) : bonesAt, 0.80 + 0.20 * (v * 0.5 + 0.5), tint);
      }
      const [X, Y] = place(x, y); line.push([X, Y, front.at(X, Y) - 0.02]);
    }
    sheet.grid(from, across.length, steps + 1);
    sheet.finish(from, fromIndex, (x, y) => { let best = line[0], d = 9; for (const p of line) { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = p; } } return best; });
  };

  /** A brow is carved like the hair: two planes that meet in one ridge, square at the nose, running out to a point, let into the skin. */
  const browStroke = (inner: [number, number], peak: [number, number], outer: [number, number], b: ComicMan['brows'], sign: number) => {
    const from = sheet.slot.length, fromIndex = sheet.index.length, steps = near ? 16 : far ? 5 : 9, lanes: readonly (readonly [v: number, rise: number])[] = far ? [[-1, 0.02], [0.1, 1], [1, 0.02]] : near ? [[-1, -0.5], [-0.94, 0.30], [-0.5, 0.66], [0.06, 1], [0.16, 1], [0.55, 0.62], [0.95, 0.20], [1, -0.5]] : [[-1, -0.3], [-0.5, 0.66], [0.1, 1], [0.6, 0.5], [1, -0.3]];
    const at: { X: number; Y: number; g: number; rise: number; t: number }[][] = [], line: Vec3[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = far ? i / steps : i === 0 ? 0 : (i - 0.9) / (steps - 0.9), [x, y] = through(inner, peak, outer, t), before = through(inner, peak, outer, Math.max(0, t - 0.02)), after = through(inner, peak, outer, Math.min(1, t + 0.02));
      const dx = (after[0] - before[0]) * sign, dy = after[1] - before[1], length = Math.hypot(dx, dy) || 1, blunt = 0.80 + 0.20 * Math.sqrt(Math.min(1, t / 0.10)), thin = 1 - 0.86 * Math.pow(smooth(t, 0.45, 1), 1.2);
      const half = pass(b.thick[0], b.thick[1], b.thick[2], t) * bold * blunt * (far ? 0.62 * Math.sqrt(thin) : thin), high = Math.min(1, 0.35 + t / 0.08) * (1 - 0.75 * smooth(t, 0.55, 1));
      // Its inner end is cut aslant.
      at.push(lanes.map(([v, rise]) => { const slant = (1 - Math.min(1, t / 0.18)) * 0.0022 * v, [X, Y] = place(x + (-dy / length * half * v + slant) * sign, y + dx / length * half * v); return { X, Y, g: ground(X, Y), rise: rise * (rise > 0 ? high : 1), t }; }));
      const [X, Y] = place(x, y); line.push([X, Y, front.at(X, Y) - 0.02]);
    }
    // The ground under it is smoothed along the brow: no dent where the lid begins.
    for (let round = 0; round < (far ? 0 : 4); round++) for (let k = 0; k < lanes.length; k++) { const g = at.map((row) => row[k].g); for (let i = 0; i <= steps; i++) at[i][k].g = Math.max(g[i] - 0.0012, (g[Math.max(0, i - 1)] + 2 * g[i] + g[Math.min(steps, i + 1)]) / 4); }
    for (const [i, row] of at.entries()) { const middle = row[Math.floor(lanes.length / 2)].g, edge = i === 0 || i === steps; for (const { X, Y, g, rise } of row) sheet.corner([X, Y, edge || rise < 0 ? front.at(X, Y) - (far ? 0.0008 : 0.0035) : lerp(g, Math.max(g, middle - 0.002), 0.5) + lift + rise * b.out * S], SLOT.brow, headOnly, rise > 0.9 ? 1 : 0.86, colors.brow.clone().multiplyScalar(rise > 0.8 ? 1.18 : 1)); }
    sheet.grid(from, lanes.length, steps + 1);
    sheet.finish(from, fromIndex, (x, y) => { let best = line[0], d = 9; for (const p of line) { const e = Math.hypot(p[0] - x, p[1] - y); if (e < d) { d = e; best = p; } } return best; });
  };

  /** One corner of a ring that is sewn into the skin. */
  interface Stitch { at: Vec3; slot: number; bones: readonly [number, number, number?]; tint?: THREE.Color; shade?: number }
  /** Fills a hole: rings from its rim inwards, counterclockwise. The first one takes half of its light from the skin, so no edge shows where they meet. */
  const fill = (seam: readonly SeamCorner[], columns: number, rings: readonly ((i: number) => Stitch)[]) => {
    const rim = sheet.slot.length, fromIndex = sheet.index.length;
    for (const one of seam) sheet.take(one);
    const first = sheet.slot.length, places = rings.map((ring) => Array.from({ length: columns }, (_, i) => ring(i)));
    for (const ring of places) for (const { at, slot, bones: to, tint, shade } of ring) sheet.corner(at, slot, to, shade ?? 1, tint);
    sheet.grid(first, columns, rings.length, true);
    for (const corner of sew(seam.map((one) => one.at), places[0].map((one) => one.at))) sheet.index.push(...corner.map((i) => rim + i));
    sheet.finish(rim, fromIndex);
    seam.forEach((one, i) => sheet.lean(rim + i, one.normal));
    // ... and all of its shade: a ring that is brighter than the skin round it would look like the rim of a sticker.
    for (let i = 0; i < columns; i++) { const at = places[0][i].at; let best = Infinity, near = seam[0]; for (const one of seam) { const d = Math.hypot(one.at[0] - at[0], one.at[1] - at[1], one.at[2] - at[2]); if (d < best) { best = d; near = one; } } if (!near) continue; sheet.lean(first + i, near.normal, 0.9); if (!places[0][i].tint) sheet.shade[first + i] = near.shade; else for (let ring = 0; ring < 2 && ring < rings.length; ring++) sheet.shade[first + ring * columns + i] = lerp(near.shade, 1, ring / 2); }
  };
  /** Heights along a closed ring, without the corners of the mesh under it. */
  const calmed = (z: number[], rounds = 3): number[] => { for (let k = 0; k < rounds; k++) z = z.map((value, i) => (z[(i + z.length - 1) % z.length] + 2 * value + z[(i + 1) % z.length]) / 4); return z; };

  // ------------------------------------------------ eyes
  const iris = new THREE.Color(eyes.iris), dark = new THREE.Color('#0a0808');
  for (const sign of [1, -1] as const) {
    const shape = eyeShape(man, mood, detail, sign), { upper: upperEdge, lower: lowerEdge, wide, shut: sh } = shape, eyeBone = bones.eyes[sign > 0 ? 0 : 1], centre: Vec3 = [E[0] * sign, E[1], E[2]], turning = [eyeBone, eyeBone] as const;
    const onBall = (x: number, y: number, r: number): Vec3 => [centre[0] + x, centre[1] + y, centre[2] + Math.sqrt(Math.max(0, r * r - x * x - y * y))];
    const sectors = near ? 26 : far ? 8 : 15;
    // Ball: pupil, iris and white are rings of one mesh, so nothing flickers between them.
    const irisR = R * 0.60 * (eyes.size ?? 1), pupilR = irisR * 0.50 * (eyes.pupil ?? 1);
    const rings: [radius: number, color: (up: number) => THREE.Color][] = [[0, () => dark], [pupilR, () => dark],
      [pupilR, (up) => iris.clone().multiplyScalar(0.75 - 0.35 * up)], [irisR * 0.80, (up) => iris.clone().multiplyScalar(1.25 - 0.75 * up)], [irisR * 0.84, () => iris.clone().multiplyScalar(0.25)], [irisR, () => iris.clone().multiplyScalar(0.16)],
      [irisR, (up) => new THREE.Color('#f4f0e8').multiplyScalar(1 - 0.20 * Math.max(0, up))], [R * 0.80, (up) => new THREE.Color('#f0ebe2').multiplyScalar(0.92 - 0.34 * Math.max(0, up))], [R * 0.985, () => new THREE.Color('#d8cfc4').multiplyScalar(0.7)]];
    let from = sheet.slot.length, fromIndex = sheet.index.length;
    if (sh < 1) {
      for (const [radius, color] of rings) for (let i = 0; i < sectors; i++) {
        const a = i / sectors * 2 * Math.PI, x = Math.cos(a) * radius, round = Math.sin(a) * radius;
        // From afar nothing but the painted lid lies over the ball: what is higher or lower than that would stand out of the skin.
        const u = THREE.MathUtils.clamp(x * sign / (wide * S), -1, 1), y = far ? THREE.MathUtils.clamp(round, (lowerEdge(u) - 0.003) * S, (upperEdge(u) + 0.004) * S) : round;
        sheet.corner(onBall(x, y, R * (1 - 0.05 * sh)), SLOT.white, turning, 1, color(Math.sin(a)));
      }
      sheet.grid(from, sectors, rings.length, true); sheet.finish(from, fromIndex, () => centre);
    }
    // The upper lid is a thick flap whose edge is a dark band, with one crease above it. The lower one is the cheek itself: same colour, same light, no rim.
    const upTone = colors.skin.clone().multiply(new THREE.Color().setRGB(0.66, 0.56, 0.54, THREE.LinearSRGBColorSpace)), foldTone = upTone.clone().multiplyScalar(0.72), wet = colors.skin.clone().multiply(new THREE.Color().setRGB(0.66, 0.46, 0.44, THREE.LinearSRGBColorSpace)), ink = dark.clone().lerp(colors.brow, man.eyes.ink ?? 0.15);
    const seam = seams?.[sign > 0 ? 'left' : 'right'];
    if (seam?.length) {
      const columns = near ? 32 : 18, ring = Array.from({ length: columns }, (_, i) => { const a = i / columns * 2 * Math.PI, c = Math.cos(a) * sign, u = Math.sign(c) * Math.pow(Math.abs(c), 0.85), up = Math.sin(a) >= -1e-9; return { u, up, over: up ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 4)), 0.6) : 0, band: up ? shape.band(u) : 0 }; });
      /** Height of a shell of this thickness over the ball. */
      const shell = (x: number, y: number, thick: number) => { const r = R + thick * S, d = r * r - x * x - y * y; return d > 0 ? centre[2] + Math.sqrt(d) : -1; };
      /** The same for the edge of the lid, which may reach beyond the ball in the corner of the eye: there it goes a little way into the skin. */
      const edgeOn = (thick: number) => (skin: number, x: number, y: number) => { const z = shell(x, y, thick); return z < 0 ? skin - 0.004 * S : z; };
      const ringOf = (s: number, high: (skin: number, x: number, y: number) => number, low: (skin: number, x: number, y: number) => number, upper: THREE.Color | undefined, lower: THREE.Color | undefined, inked = false, lift = 1, sunk = 0) => {
        const spots = ring.map(({ u, up, band }) => { const [x0, y0] = shape.inner(u, up), [x1, y1] = shape.outer(u, up), edge = y0 + band * lift - (up ? sunk : -sunk); return [lerp(x0, x1, s) * S * sign, lerp(edge, y1, s) * S]; });
        const ground = calmed(spots.map(([x, y]) => front.at(centre[0] + x, centre[1] + y)), s > 0.5 ? 2 : 4);
        const heights = calmed(spots.map(([x, y], i) => lerp(low(ground[i], x, y), high(ground[i], x, y), ring[i].over)), s > 0 ? 1 : 0);
        return (i: number): Stitch => { const over = ring[i].over, tinted = over > 0.02 ? upper : lower; return { at: [centre[0] + spots[i][0], centre[1] + spots[i][1], heights[i]], slot: inked && over > 0.02 ? SLOT.brow : SLOT.skin, bones: headOnly, tint: tinted && (inked || !upper || over > 0.6 ? tinted : colors.skin.clone().lerp(tinted, over / 0.6)) }; };
      };
      const lid = eyes.lid, onLid = (thick: number) => (skin: number, x: number, y: number) => Math.max(shell(x, y, thick), skin - 0.0004), down = (share: number) => (skin: number, x: number, y: number) => { const ball = shell(x, y, 0.0014); return ball < 0 ? skin : Math.max(lerp(skin, ball, share), ball); };
      const all: [fine: boolean, ring: () => (i: number) => Stitch][] = [
        [true, () => ringOf(0.88, (skin) => skin, down(0.1), undefined, undefined)],
        [false, () => ringOf(0.70, (skin, x, y) => Math.max(Math.min(skin, edgeOn(lid * 0.8)(skin, x, y)) - 0.0012, shell(x, y, 0.0006)), down(0.4), foldTone, undefined)],
        [false, () => ringOf(0.56, onLid(lid), down(0.7), upTone, undefined)],
        [true, () => ringOf(0.25, onLid(lid * 1.06), down(1), upTone, undefined)],
        [false, () => ringOf(0, onLid(lid), down(1), upTone, undefined)],
        [false, () => ringOf(0, onLid(lid * 0.98), down(1), ink, undefined, true)],
        [false, () => ringOf(0, onLid(lid * 0.72), edgeOn(0.0009), ink, wet, true, 0)],
        // The edge runs on into the ball, or one looks past it into the head from the side.
        [false, () => ringOf(0, edgeOn(-0.0012), edgeOn(-0.0010), ink, wet, true, 0, 0.0006)],
      ];
      fill(seam, columns, all.filter(([fine]) => near || !fine).map(([, make]) => make()));
    } else {
      // From afar the lids are painted over the eye.
      const steps = 12; from = sheet.slot.length; fromIndex = sheet.index.length;
      const ring = Array.from({ length: steps }, (_, i) => { const a = i / steps * 2 * Math.PI, u = Math.cos(a), up = Math.sin(a) >= -1e-9; return { u, up, band: up ? shape.band(u) : -0.0011, over: up ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 4)), 0.6) : 0 }; });
      for (const [off, out, inked] of [[0, 1, true], [1, 1, true], [1, 1, false], [2.8, 0.6, false], [5.2, -0.6, false], [6.0, -3, false]] as const) for (const { u, up, band, over } of ring) {
        const [x, y] = shape.inner(u, up), fat = lerp(0.0016, eyes.lid, over) * S + lift * 0.4;
        sheet.corner(onBall(x * S * sign * (1 + Math.max(0, off - 1) * 0.06), (y + band * Math.min(off, 1) + Math.max(0, off - 1) * 0.0022 * (up ? 1 : -1)) * S, R * 1.003 + fat * out), inked && over > 0.02 ? SLOT.brow : SLOT.skin, headOnly, 1, inked ? over > 0.02 ? ink : wet : over > 0.02 ? upTone : colors.skin);
      }
      sheet.grid(from, steps, 6, true); sheet.finish(from, fromIndex, () => centre);
    }
    // A light in the eye, on the same side of both.
    if (!far && sh < 1) {
      const [lx, ly, ls] = eyes.light ?? [0.36, 0.40, 0.25], round = near ? 18 : 9, size = irisR * ls, hx = irisR * lx, hy = Math.min(irisR * ly, (upperEdge(hx * sign / (wide * S)) * S) - size * 1.1);
      if (hy > -irisR * 0.3 && hy - size > lowerEdge(hx * sign / (wide * S)) * S) {
        from = sheet.slot.length; fromIndex = sheet.index.length;
        // Its border goes down to the ball, so that from the side it is no loose leaf.
        for (const [r, up] of [[0, near ? 0.0006 : 0.0005], [size, near ? 0.0006 : 0.0004], [size * 1.06, -0.0010]]) for (let i = 0; i < round; i++) { const a = i / round * 2 * Math.PI; sheet.corner(onBall(hx + Math.cos(a) * r, hy + Math.sin(a) * r, R + up), SLOT.white, headOnly, 1, new THREE.Color('#ffffff')); }
        sheet.grid(from, round, 3, true); sheet.finish(from, fromIndex, () => centre);
      }
    }
    // ---------------------------------------------- brow
    const b = man.brows, ex = f.eye.at[0], ey = f.eye.at[1], cock = sign > 0 ? (b.cock ?? 0) + m.cock : 0;
    const point = (i: 0 | 1 | 2): [number, number] => {
      const rise = lerp(m.browIn, m.browOut, i / 2), [x, y] = b.line[i];
      return [(ex + x - m.squeeze * (1 - i / 2)) * sign, ey + y + rise + cock * [0.5, 1, 0.8][i]];
    };
    browStroke(point(0), point(1), point(2), b, sign);
  }

  if (man.freckles && near) for (const sign of [1, -1]) for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.0135 * Math.sqrt((i + 0.5) / 11), [X, Y] = place((f.cheek.at[0] - 0.012 + Math.cos(a) * r * 1.3) * sign, f.cheek.at[1] - 0.002 + Math.sin(a) * r * 0.72), size = (0.0011 + 0.0005 * (i % 3) / 2) * S;
    const from = sheet.slot.length, fromIndex = sheet.index.length, tone = colors.skin.clone().multiplyScalar(0.62).lerp(new THREE.Color('#a24a1c'), 0.35);
    for (const q of [0, size]) for (let k = 0; k < 7; k++) { const x = X + Math.cos(k / 7 * 2 * Math.PI) * q, y = Y + Math.sin(k / 7 * 2 * Math.PI) * q; sheet.corner([x, y, front.at(x, y) + 0.0009], SLOT.skin, headOnly, 1, tone); }
    sheet.grid(from, 7, 2, true); sheet.finish(from, fromIndex, (x, y) => [x, y, -1]);
  }

  // ------------------------------------------------ mouth
  const shape = man.mouth, hole = mouthShape(man, mood), { lines } = hole, { half, y0, open, corner } = lines, upperLip = lines.upper, lowerLip = lines.lower, biting = m.teeth === 'bite', shut = open === 0;
  const lipX = (u: number) => half * u;
  const inside = new THREE.Color('#2c0c0e'), deep = new THREE.Color('#1c0709'), teeth = new THREE.Color('#fff4df'), tongue = new THREE.Color('#c25a55');
  if (seams?.mouth.length) {
    // One closed ring: it grows out of the skin, turns over the lips into the mouth and closes behind it. Teeth and tongue lie inside this bag and end behind the lips.
    const columns = near ? 40 : 22, tone = colors.lip, ring = Array.from({ length: columns }, (_, i) => { const a = i / columns * 2 * Math.PI, c = Math.cos(a); return { u: Math.abs(c) < 1e-9 ? 0 : c, up: Math.sin(a) >= -1e-9 }; });
    const ringOf = (s: number, out: number, tint: (up: boolean) => THREE.Color | undefined, back = 0, slot: number = SLOT.skin, shrink = 1) => {
      const spots = ring.map(({ u, up }) => { const [x0, y0] = hole.inner(u, up), [x1, y1] = hole.outer(u, up), x = lerp(x0, x1, s), y = lerp(y0, y1, s), middle = (hole.inner(u, true)[1] + hole.inner(u, false)[1]) / 2; return place(x * (shrink < 1 ? 0.5 + 0.5 * shrink : 1), lerp(middle, y, shrink)); });
      const ground = calmed(spots.map(([X, Y]) => front.at(X, Y)), 3);
      return (i: number): Stitch => {
        const { u, up } = ring[i], round = 1 - 0.72 * Math.abs(u) ** 5, turned = 0.5 * Math.abs(u) ** 3;
        return { at: [spots[i][0], spots[i][1], ground[i] + (out * (up ? 0.0026 + shape.upper * 0.55 : 0.0030 + shape.lower * 0.50) * round - back) * S], slot, bones: [bones.head, bones.jaw, up ? turned : 1 - turned], tint: tint(up) };
      };
    };
    const lipTone = (up: boolean) => tone.clone().multiplyScalar(up ? 0.84 : 1), none = () => undefined, half0 = (up: boolean) => (colors.around ?? colors.skin).clone().lerp(lipTone(up), colors.around ? 0.12 : 0.45), wall = (color: THREE.Color) => () => color;
    const lips = near ? [ringOf(0.90, 0.10, none), ringOf(0.66, 0.70, half0, 0, SLOT.lip), ringOf(0.42, 1, lipTone, 0, SLOT.lip), ringOf(0.17, 0.92, lipTone, 0, SLOT.lip), ringOf(0, 0.45, (up) => lipTone(up).multiplyScalar(0.80), 0, SLOT.lip)] : [ringOf(0.78, 0.30, none), ringOf(0.36, 1, lipTone, 0, SLOT.lip), ringOf(0, 0.45, (up) => lipTone(up).multiplyScalar(0.80), 0, SLOT.lip)];
    const bag = shut ? [ringOf(0.05, 0, wall(inside), 0.0040, SLOT.mouth), ringOf(0, 0, wall(deep), 0.0060, SLOT.mouth, 0)] : [ringOf(0.14, 0, wall(inside), 0.0030, SLOT.mouth), ringOf(0.30, 0, wall(deep), 0.0115, SLOT.mouth), ...(near ? [ringOf(0, 0, wall(deep), 0.0175, SLOT.mouth, 0.55)] : []), ringOf(0, 0, wall(deep), 0.0190, SLOT.mouth, 0)];
    fill(seams.mouth, columns, [...lips, ...bag]);
    if (!shut) {
      const count = near ? 23 : 13, rimOf = (up: boolean) => { const z = calmed(ring.map((one) => { const [X, Y] = place(...hole.inner(one.u, one.up)); return front.at(X, Y); }), 3); return (u: number) => { const a = Math.acos(clamp(u, -1, 1)) / (2 * Math.PI) * columns, at = up ? a : columns - a, i = Math.floor(at), t = at - i; return lerp(z[i % columns], z[(i + 1) % columns], t); }; }, rimTop = rimOf(true), rimLow = rimOf(false);
      const gap = (u: number) => Math.max(0, upperLip(u) - lowerLip(u));
      const sheetOf = (rows: readonly ((u: number) => { y: number; deep: number; jaw: number; color: THREE.Color })[], reach: number, both = false) => {
        const from = sheet.slot.length, fromIndex = sheet.index.length;
        for (const row of rows) for (let i = 0; i < count; i++) {
          // Corners gather towards the ends, where the row runs out between the lips.
          const u = Math.sin((-1 + 2 * i / (count - 1)) * Math.PI / 2) * reach, { y, deep: back, jaw, color } = row(u), v = clamp((upperLip(u) - y) / Math.max(1e-5, gap(u)), 0, 1), [X, Y] = place(lipX(u), y);
          sheet.corner([X, Y, lerp(rimTop(u), rimLow(u), v) - back * S], SLOT.mouth, [bones.head, bones.jaw, jaw], 1, color);
        }
        sheet.grid(from, count, rows.length); sheet.finish(from, fromIndex, (x, y) => [x, y, -1]);
        // Seen from the side one looks at the back of the far half.
        if (both) for (let t = fromIndex, end = sheet.index.length; t < end; t += 3) sheet.index.push(sheet.index[t], sheet.index[t + 2], sheet.index[t + 1]);
      };
      const white = (u: number, low = 0) => teeth.clone().multiplyScalar(1 - 0.34 * smooth(Math.abs(u), 0.60, 1) - low);
      // The rows follow the arch of the jaw: towards the corners they lie deeper, and they run on behind the lips.
      const arch = (u: number) => 0.0030 + 0.0042 * u * u;
      if (m.teeth !== 'none') {
        const end = (u: number) => m.teeth === 'row' ? lowerLip(u) - 0.0028 : m.teeth === 'both' ? upperLip(u) - gap(u) * 0.50 + 0.0004 : biting ? lowerLip(u) + 0.0012 : upperLip(u) - Math.min(0.0125, gap(u) * 0.56);
        const upper = (v: number, back: number, low = 0) => (u: number) => ({ y: lerp(upperLip(u) + 0.0030, end(u), v), deep: arch(u) + back, jaw: 0, color: white(u, low) });
        sheetOf([upper(0, 0.0016, 0.25), upper(0.45, 0), upper(0.94, 0.0003), upper(1, 0.0014, 0.12), upper(1, 0.0050, 0.78)], 1, near);
        if (m.teeth === 'both') { const lower = (v: number, back: number, low = 0) => (u: number) => ({ y: lerp(upperLip(u) - gap(u) * 0.50 - 0.0008, lowerLip(u) - 0.0030, v), deep: arch(u) + 0.0012 + back, jaw: 1, color: white(u, 0.06 + low) }); sheetOf([lower(0, 0.0050, 0.78), lower(0, 0.0012, 0.12), lower(0.10, 0), lower(1, 0.0012, 0.2)], 1, near); }
      }
      if (m.tongue) {
        const lick = (v: number, back: number, low = 0) => (u: number) => ({ y: lowerLip(u) - 0.0030 + (gap(u) * 0.46 + 0.0030) * v * (1 - 0.10 * bell(u, 0.10) - 0.45 * smooth(Math.abs(u), 0.45, 0.86)), deep: back + 0.0040 * u * u, jaw: 1, color: tongue.clone().multiplyScalar(1 - low) });
        sheetOf([lick(0, 0.0052), lick(0.45, 0.0048), lick(0.85, 0.0065), lick(1, 0.0110, 0.3)], 0.86);
      }
    } else if (m.tongue) stroke((t) => [half * (0.46 + 0.16 * t), lerp(y0 + corner(0.50) + 0.0012, y0 + corner(0.50) - 0.0150, t)], (t) => 0.0074 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, t - 0.45) / 0.55, 2))), (t) => 0.0084 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.max(0, t - 0.4) / 0.6, 2))), near ? 14 : 7, SLOT.lip, [bones.head, bones.jaw, 0.6], tongue);
  } else {
    // From afar the mouth is one painted patch, because a grin must not get lost.
    const from = sheet.slot.length, fromIndex = sheet.index.length, columns = 7, bare = m.teeth === 'none';
    const rows: [share: number, color: THREE.Color][] = shut ? [[0, inside], [1, inside]] : [[0, bare ? inside : teeth], [0.62, bare ? inside : teeth], [0.62, deep], [1, m.tongue ? tongue : deep]];
    for (const [v, color] of rows) for (let i = 0; i < columns; i++) {
      const u = -1 + 2 * i / (columns - 1), line = (shut ? shape.line * 1.9 : 0.0014) * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - u * u)) - 0.35 * smooth(Math.abs(u), 0.9, 1));
      const yTop = upperLip(u) + line * 0.5 + (open ? 0.0006 : 0), yLow = lowerLip(u) - line * 0.5 - (open ? 0.0006 : 0), dim = color === teeth && (Math.abs(u) > 0.86 || yTop - yLow < 0.0022);
      const [X, Y] = place(lipX(u), lerp(yTop, yLow, v));
      sheet.corner([X, Y, front.at(X, Y) + 0.0050 + (open ? 0.0016 * (1 - u * u) : 0)], SLOT.mouth, [bones.head, bones.jaw, v * (1 - Math.pow(Math.abs(u), 3)) + 0.5 * Math.pow(Math.abs(u), 3)], 1, dim ? deep : color);
    }
    sheet.grid(from, columns, rows.length); sheet.finish(from, fromIndex, (x, y) => [x, y, -1]);
  }
  // ------------------------------------------------ what is stuck on the skin; what the years have drawn is painted (face-paint.ts)
  const line = (points: readonly [readonly [number, number], readonly [number, number], readonly [number, number]], half: number, out: number, slot: number, tint: THREE.Color, steps = near ? 10 : 5) => stroke((t) => through(...points, t), (t) => half * (slot === SLOT.skin ? 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.08)) : 1), () => out, steps, slot, headOnly, tint, slot === SLOT.skin ? 0.0006 : 0.0010);
  const worn = man.worn?.face;
  if (worn === 'nose-strip' && !far) { const y = lerp(f.nose.tip[0], f.ridge.y, 0.42), wide = f.nose.wing[0] + 0.0050; line([[-wide, y - 0.0045], [0, y + 0.0015], [wide, y - 0.0045]], 0.0056, 0.0016, SLOT.white, new THREE.Color('#fffaf0'), near ? 22 : 12); }
  if (worn === 'eye-black' && !far) for (const sign of [1, -1]) { const [ex, ey] = f.eye.at, y = ey - eyes.low - 0.0120; line([[(ex - 0.0135) * sign, y + 0.0010], [ex * sign, y - 0.0012], [(ex + 0.0155) * sign, y + 0.0026]], 0.0040, 0.0005, SLOT.brow, new THREE.Color('#15161a')); }
  return sheet.level();
}

/** How far the rim of a beard has to go so that it frames this mouth: the hole in it is an ellipse round the calm one. */
export const BEARD_HOLE = { wide: 0.0375, high: 0.0112, down: 0.0026 } as const;
export function beardWarp(man: ComicMan, mood: Expression, front: SkinFront): (p: Vec3) => void {
  const f = measuresOf(man.face), hole = mouthShape(man, mood), moved = moodWarp(man, mood), cy = f.mouth.y - BEARD_HOLE.down;
  const before = (p: Vec3): Vec3 => { const q = fromHead(p); moved?.(q); return toHead(q); };
  return (p) => {
    // Above the corners there is no rim, only the beard's way up to the ear: it follows the corner as one piece and cannot crumple.
    const [x, y, z] = toHead(p), a = Math.atan2(Math.min(0, (y - cy) / BEARD_HOLE.high), x / BEARD_HOLE.wide), far = Math.hypot(x / BEARD_HOLE.wide, (y - cy) / BEARD_HOLE.high);
    moved?.(p);
    // What lies further out than a finger's breadth stays where the jaw has taken it.
    const share = (1 - smooth(Math.hypot(x, y - cy) * (1 - 1 / Math.max(far, 1)), 0, 0.026)) * smooth(z, 0.02, 0.05);
    if (share <= 0) return;
    const rim = before([BEARD_HOLE.wide * Math.cos(a), cy + BEARD_HOLE.high * Math.sin(a), z]), u = Math.cos(a), up = Math.sin(a) >= 0, goal = hole.outer(u, up), wide = 0.0010;
    const [X, Y] = [p[0], p[1]], here = front.at(X, Y);
    p[0] += (goal[0] + u * wide - rim[0]) * HEAD.size * share; p[1] += (goal[1] + (up ? wide : -wide) * Math.sqrt(Math.max(0, 1 - u ** 6)) - rim[1]) * HEAD.size * share;
    const there = front.at(p[0], p[1]);
    if (here > 0 && there > 0) p[2] += Math.max(-0.005, Math.min(0.005, there - here)) * (1 - smooth(Math.hypot(x, y - cy) * (1 - 1 / Math.max(far, 1)), 0.002, 0.014));
  };
}
