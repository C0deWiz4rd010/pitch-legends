import * as THREE from 'three';
import type { Warp } from './warp';
import { fromHead, HEAD, measuresOf, FaceMeasures, toHead } from './face-features';
import type { FaceId } from '../../../core/player-casting';
import type { FigureLevel } from './figure-assets';

const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
type Vec3 = [number, number, number];

/** Middle of the distances below: inside the head at the height of the upper lip, so that every ray meets the skin once. */
const CORE: Vec3 = [0, 1.648, 0.006], COLUMNS = 128, ROWS = 96;

/** How far the skin of a face lies from the middle of the head, in every direction; the ears are left out. Unscaled head. */
class SkinShell {
  private readonly reach = new Float32Array(COLUMNS * ROWS);
  constructor(face: FigureLevel, f: FaceMeasures) {
    const { position, index } = face, width = curve(f, 1), count = position.length / 3, p = new Float32Array(position.length), ear = new Uint8Array(count);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = toHead([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]);
      ear[i] = z < 0.030 && Math.abs(y - f.ear.y) < f.ear.h * 1.25 && Math.abs(x) > Math.max(width(y), f.skull[0] * 0.94) + 0.001 ? 1 : 0;
      p[i * 3] = x - CORE[0]; p[i * 3 + 1] = y - CORE[1]; p[i * 3 + 2] = z - CORE[2];
    }
    const spot = (i: number): [number, number] => { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; return [(Math.atan2(x, z) / Math.PI + 1) * COLUMNS / 2, Math.acos(y / Math.hypot(x, y, z)) / Math.PI * ROWS]; };
    for (let t = 0; t < index.length; t += 3) {
      const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
      if (ear[a] || ear[b] || ear[c]) continue;
      const at = [spot(a), spot(b), spot(c)], us = at.map((one) => one[0]), vs = at.map((one) => one[1]);
      if (Math.max(...us) - Math.min(...us) > COLUMNS / 2) continue;
      const [A, B, C] = [a, b, c].map((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]), e1 = sub(B, A), e2 = sub(C, A), normal = cross(e1, e2), plane = dot(normal, A);
      for (let v = Math.max(0, Math.ceil(Math.min(...vs) - 0.5)); v <= Math.min(ROWS - 1, Math.max(...vs) + 0.5); v++) for (let u = Math.max(0, Math.ceil(Math.min(...us) - 0.5)); u <= Math.min(COLUMNS - 1, Math.max(...us) + 0.5); u++) {
        const way = direction(u, v), along = dot(normal, way);
        if (Math.abs(along) < 1e-12) continue;
        const r = plane / along, hit = [way[0] * r, way[1] * r, way[2] * r];
        if (r <= 0 || !within(hit, A, B, C, normal)) continue;
        this.reach[v * COLUMNS + u] = Math.max(this.reach[v * COLUMNS + u], r);
      }
    }
    // Where the ears were, the surface is closed from its edges.
    for (let round = 0; round < 40; round++) {
      const before = this.reach.slice(); let open = false;
      for (let v = 0; v < ROWS; v++) for (let u = 0; u < COLUMNS; u++) {
        if (before[v * COLUMNS + u]) continue;
        let sum = 0, n = 0;
        for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const w = v + dv, value = w < 0 || w >= ROWS ? 0 : before[w * COLUMNS + (u + du + COLUMNS) % COLUMNS]; if (value) { sum += value; n++; } }
        if (n) this.reach[v * COLUMNS + u] = sum / n; else open = true;
      }
      if (!open) break;
    }
  }
  /** Distance of the skin in the direction of a point that is given from the middle. */
  at(x: number, y: number, z: number): number {
    const u = (Math.atan2(x, z) / Math.PI + 1) * COLUMNS / 2, v = clamp(Math.acos(y / (Math.hypot(x, y, z) || 1)) / Math.PI * ROWS, 0, ROWS - 1.001);
    const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, cell = (c: number, r: number) => this.reach[r * COLUMNS + (c + COLUMNS) % COLUMNS];
    return lerp(lerp(cell(i, j), cell(i + 1, j), s), lerp(cell(i, j + 1), cell(i + 1, j + 1), s), t);
  }
}
const direction = (u: number, v: number): number[] => { const a = (u * 2 / COLUMNS - 1) * Math.PI, b = v / ROWS * Math.PI; return [Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)]; };
const sub = (a: number[], b: number[]) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const within = (p: number[], a: number[], b: number[], c: number[], n: number[]) => { const big = dot(n, n) * -1e-4; return dot(cross(sub(b, a), sub(p, a)), n) >= big && dot(cross(sub(c, b), sub(p, b)), n) >= big && dot(cross(sub(a, c), sub(p, c)), n) >= big; };

export const halfWidth = (f: FaceMeasures, y: number): number => curve(f, 1)(y);
/** Half width (1) or reach to the front (2) of a face at a height, between the rows of its numbers. */
function curve(f: FaceMeasures, column: 1 | 2): (y: number) => number {
  const { rows } = f;
  return (y) => { let i = 0; while (i < rows.length - 2 && y > rows[i + 1][0]) i++; const t = clamp((y - rows[i][0]) / (rows[i + 1][0] - rows[i][0]), 0, 1); return lerp(rows[i][column], rows[i + 1][column], t); };
}

const shells = new WeakMap<FigureLevel, SkinShell>();
const shellOf = (face: FigureLevel, f: FaceMeasures): SkinShell => { let shell = shells.get(face); if (!shell) shells.set(face, shell = new SkinShell(face, f)); return shell; };

/**
 * Carries what was modelled on one face to another: beards and the strap of the cap. Chin, mouth and jaw go to their places
 * first, then every point gets the same height over the new skin that it had over the old one.
 */
export function carryWarp(from: FaceId, to: FaceId, faceOf: (id: FaceId) => FigureLevel): Warp | null {
  if (from === to) return null;
  const a = measuresOf(from), b = measuresOf(to), old = shellOf(faceOf(from), a), fresh = shellOf(faceOf(to), b);
  const lowA = a.rows[0][0], lowB = b.rows[0][0], anchors = [[lowA, lowB], [a.mouth.y - 0.015, b.mouth.y - 0.015], [a.mouth.y + 0.016, b.mouth.y + 0.016], [a.eye.at[1] + 0.022, b.eye.at[1] + 0.022]];
  const wideA = curve(a, 1), wideB = curve(b, 1), aheadA = curve(a, 2), aheadB = curve(b, 2);
  return (p) => {
    const [x, y, z] = toHead(p);
    let i = 0; while (i < anchors.length - 2 && y > anchors[i + 1][0]) i++;
    const [[y0, t0], [y1, t1]] = [anchors[i], anchors[i + 1]];
    const Y = y <= y0 ? t0 + y - y0 : y >= anchors[anchors.length - 1][0] ? anchors[anchors.length - 1][1] + y - anchors[anchors.length - 1][0] : lerp(t0, t1, (y - y0) / (y1 - y0));
    const size = wideB(Math.max(Y, lowB + 0.012)) / wideA(Math.max(y, lowA + 0.012)), X = x * (1 + (size - 1) * smooth(Math.abs(x), 0.018, 0.056)), Z = z + (aheadB(Y) - aheadA(y)) * smooth(z, 0.02, 0.07);
    // Below the chin nothing lies on the skin: what hangs there follows the chin.
    const on = smooth(y, lowA - 0.004, lowA + 0.020), dx = X - CORE[0], dy = Y - CORE[1], dz = Z - CORE[2], far = Math.hypot(dx, dy, dz);
    const high = Math.hypot(x - CORE[0], y - CORE[1], z - CORE[2]) - old.at(x - CORE[0], y - CORE[1], z - CORE[2]), goal = (fresh.at(dx, dy, dz) + high) / far, s = lerp(1, goal, on);
    const at = fromHead([CORE[0] + dx * s, CORE[1] + dy * s, CORE[2] + dz * s]);
    p[0] = at[0]; p[1] = at[1]; p[2] = at[2];
  };
}

/** At its upper end, before the ear, a beard sinks into the cheek: there the painted sideburn goes on. On the jaw it stays thin, or a wide face would wear it like a collar. */
export function sideburnWarp(to: FaceId, faceOf: (id: FaceId) => FigureLevel): Warp {
  const f = measuresOf(to), shell = shellOf(faceOf(to), f);
  return (p) => {
    const [x, y, z] = toHead(p), sink = smooth(y, f.ear.y - f.ear.h * 1.05, f.ear.y - f.ear.h * 0.35) * (1 - smooth(z, 0.030, 0.050));
    const jaw = (1 - smooth(z, 0.034, 0.062)) * smooth(y, f.rows[0][0] + 0.004, f.rows[0][0] + 0.022);
    if (sink <= 0 && jaw <= 0) return;
    const d: Vec3 = [x - CORE[0], y - CORE[1], z - CORE[2]], far = Math.hypot(...d), raw = far - shell.at(...d), high = raw > 0.0035 ? lerp(raw, 0.0035 + 0.0060 * (1 - Math.exp(-(raw - 0.0035) / 0.0060)), jaw) : raw, now = lerp(high, Math.min(high, -0.0020), sink), s = (far - raw + now) / far;
    [p[0], p[1], p[2]] = fromHead([CORE[0] + d[0] * s, CORE[1] + d[1] * s, CORE[2] + d[2] * s]);
  };
}
/** Where a band runs round the skull all hair is modelled on: height, slant and half its height. */
export interface Press { y: number; tilt: number; half: number; loose?: boolean }
export const BANDS: Record<'headband' | 'hair-band' | 'goggles', Press> = { headband: { y: 1.752, tilt: -0.08, half: 0.0118 }, 'hair-band': { y: 1.768, tilt: -0.11, half: 0.0090, loose: true }, goggles: { y: 1.694, tilt: 0, half: 0.0065 } };
/** Distance of a point from the middle line of a band, on a head whose skull is not the plain one. */
function offBand(band: Press, f: FaceMeasures): (y: number, z: number) => number {
  const [, cy, cz] = HEAD.skull, [, ry, rz] = HEAD.skullR;
  return (y, z) => cy + (y - f.skullY) * ry / f.skull[1] - band.y + (z - cz) * rz / f.skull[2] * band.tilt;
}
/** How far everything reaches from the axis of the head, round it and up and down from the middle line of a band: what a tape measure would find. */
class Girth {
  private readonly reach: Float32Array;
  constructor(pieces: readonly FigureLevel[], f: FaceMeasures, private readonly off: (y: number, z: number) => number, private readonly range: number, private readonly rows: number, private readonly around = 96) {
    this.reach = new Float32Array(around * rows);
    const ears = f.ear.y + f.ear.h * 1.15, [, , cz] = HEAD.skull;
    for (const { position, index } of pieces) for (let t = 0; t < index.length; t += 3) {
      const p = [0, 1, 2].map((e) => toHead([position[index[t + e] * 3], position[index[t + e] * 3 + 1], position[index[t + e] * 3 + 2]])), offs = p.map((one) => off(one[1], one[2]));
      if (Math.min(...offs) > range || Math.max(...offs) < -range || pieces[0].position === position && p.some((one) => one[1] < ears && one[2] < 0.03 && Math.abs(one[0]) > f.skull[0] * 0.95)) continue;
      const steps = Math.min(16, Math.ceil(Math.max(Math.hypot(...sub(p[0], p[1])), Math.hypot(...sub(p[1], p[2])), Math.hypot(...sub(p[2], p[0]))) / 0.0018));
      for (let a = 0; a <= steps; a++) for (let b = 0; a + b <= steps; b++) {
        const c = steps - a - b, [x, , z] = [0, 1, 2].map((e) => (a * p[0][e] + b * p[1][e] + c * p[2][e]) / steps), o = (a * offs[0] + b * offs[1] + c * offs[2]) / steps, row = Math.round((o / range + 1) / 2 * (rows - 1));
        if (row < 0 || row >= rows) continue;
        const k = row * around + (Math.round((Math.atan2(x, z - cz) / Math.PI + 1) * around / 2) % around); this.reach[k] = Math.max(this.reach[k], Math.hypot(x, z - cz));
      }
    }
    for (let round = 0; round < 60; round++) {
      const before = this.reach.slice(); let open = false;
      for (let v = 0; v < rows; v++) for (let u = 0; u < around; u++) {
        if (before[v * around + u]) continue;
        const near = [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]].map(([x, y]) => y < 0 || y >= rows ? 0 : before[y * around + (x + around) % around]).filter((value) => value > 0);
        if (near.length) this.reach[v * around + u] = near.reduce((a, b) => a + b) / near.length; else open = true;
      }
      if (!open) break;
    }
  }
  /** Drawn tight: dents are bridged, knobs stay inside. */
  stretched(): this {
    const { around, rows, reach } = this, tight = reach.slice();
    for (let v = 0; v < rows; v++) for (let u = 0; u < around; u++) { let most = 0; for (let w = Math.max(0, v - 1); w <= Math.min(rows - 1, v + 1); w++) for (let k = -2; k <= 2; k++) most = Math.max(most, reach[w * around + (u + k + around) % around]); tight[v * around + u] = most; }
    for (let round = 0; round < 6; round++) { const before = tight.slice(); for (let v = 0; v < rows; v++) for (let u = 0; u < around; u++) tight[v * around + u] = (before[v * around + (u + 1) % around] + before[v * around + (u + around - 1) % around] + 2 * before[v * around + u]) / 4; }
    reach.set(tight); return this;
  }
  at(x: number, off: number, z: number): number {
    const u = (Math.atan2(x, z - HEAD.skull[2]) / Math.PI + 1) * this.around / 2, v = clamp((off / this.range + 1) / 2 * (this.rows - 1), 0, this.rows - 1.001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, cell = (a: number, b: number) => this.reach[b * this.around + a % this.around];
    return lerp(lerp(cell(i, j), cell(i + 1, j), s), lerp(cell(i, j + 1), cell(i + 1, j + 1), s), t);
  }
}
/** What moves a point to another distance from the axis of the head, without changing its height. */
const pulled = (x: number, y: number, z: number, share: number): Vec3 => fromHead([x * share, y, HEAD.skull[2] + (z - HEAD.skull[2]) * share]) as Vec3;
/**
 * Hair under a band: pressed flat on his own skin there, and swelling over both edges of it like dough over a string. Comes after
 * the hair has been put on his skull.
 */
export function pressWarp(band: Press, to: FaceId, faceOf: (id: FaceId) => FigureLevel): Warp {
  const f = measuresOf(to), away = offBand(band, f), skin = new Girth([faceOf(to)], f, away, 0.066, 34), FLAT = 0.0050, ROUND = band.loose ? 0.050 : 0.030, edge = band.half + (band.loose ? 0.0090 : 0.0045);
  return (p) => {
    const [x, y, z] = toHead(p), o = away(y, z), off = Math.max(0, Math.abs(o) - edge);
    if (off > ROUND * 1.7) return;
    const r = Math.hypot(x, z - HEAD.skull[2]), ground = skin.at(x, o, z), high = r - ground;
    if (r < 0.02 || high <= 0.0015) return;
    const swell = off < ROUND ? Math.sqrt(2 * ROUND * off - off * off) * 1.2 : ROUND * 1.2 + (off - ROUND) * 3, room = FLAT + swell, now = 0.0015 + room * (1 - Math.exp(-(high - 0.0015) / room));
    // Further up nothing presses any more: on the crown, where the head closes, it would fold the locks over. Below the band it keeps what hangs out of it flat.
    const free = o > 0 ? smooth(off, 0.012, 0.036) : band.loose ? smooth(off, 0.020, 0.050) : 0;
    if (now < high) [p[0], p[1], p[2]] = pulled(x, y, z, (ground + lerp(now, high, free)) / r);
  };
}
/** Lays a band round skin and pressed hair together, like a tape measure: nothing can look out of it, and it is never wider than what it holds. Comes after `fit`. */
export function bandWarp(band: Press, to: FaceId, covers: readonly FigureLevel[]): Warp {
  const f = measuresOf(to), [cx, , cz] = HEAD.skull, [rx, ry, rz] = f.skull, size = Math.min(rx, ry, rz), away = offBand(band, f), girth = new Girth(covers, f, away, band.half + 0.0020, 7).stretched();
  return (p) => {
    const [x, y, z] = toHead(p), high = (Math.hypot((x - cx) / rx, (y - f.skullY) / ry, (z - cz) / rz) - 1) * size, r = Math.hypot(x, z - cz);
    // The section was modelled from 1.5 mm in the skull to 10.5 mm over it.
    [p[0], p[1], p[2]] = pulled(x, y, z, (girth.at(x, away(y, z), z) + (band.loose ? 0.0062 : 0.0036) + (high - 0.0105) * 0.9) / r);
  };
}

/** Under a cap the ears are pressed to the head. */
export function earsFlat(f: FaceMeasures): Warp {
  const width = curve(f, 1);
  return (p) => {
    const [x, y, z] = toHead(p), side = Math.abs(x), edge = Math.max(width(y), f.skull[0] * 0.95);
    if (side < edge || z > 0.03 || Math.abs(y - f.ear.y) > f.ear.h * 1.3) return;
    const at = fromHead([Math.sign(x) * (edge + (side - edge) * 0.22), y, z]); p[0] = at[0];
  };
}

/** Mild bending of a head, -1 to 1 each: endless men out of thirteen heads. 0 everywhere is the head as it was carved. */
export interface Bend { long: number; jaw: number; cheek: number; nose: number; tip: number; ears: number; crown: number; lean: number; /** -1 is a boy of sixteen, 1 a man of forty: chin, jaw, cheeks, nose and ears follow together. */ age: number }
export const STRAIGHT: Bend = { long: 0, jaw: 0, cheek: 0, nose: 0, tip: 0, ears: 0, crown: 0, lean: 0, age: 0 };
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
/** Goes last over everything that belongs to the head, so skin, hair, beard, lids and teeth stay together. Around the eyes it does next to nothing. */
export function bendWarp(bend: Bend, f: FaceMeasures): Warp | null {
  if (Object.values(bend).every((value) => Math.abs(value) < 0.01)) return null;
  const low = f.rows[0][0], eye = f.eye.at[1], [tipY, tipZ] = f.nose.tip, rootZ = 0.078, young = Math.max(0, -bend.age), old = Math.max(0, bend.age);
  return (p) => {
    const [x, y, z] = toHead(p);
    if (y < 1.478) return;
    const side = Math.abs(x), sign = x < 0 ? -1 : 1, neck = smooth(y, 1.480, low + 0.004), front = smooth(z, 0.0, 0.05);
    let X = x, Y = y, Z = z;
    // Longer or shorter between nose and chin; the neck takes it up.
    const below = Math.max(0, f.nose.wing[1] - y), chin = Math.min(below, f.nose.wing[1] - low);
    Y -= (0.11 * bend.long - 0.20 * young + 0.045 * old) * chin * neck;
    X += x * ((0.11 * bend.jaw - 0.125 * young) * bell(y - (low + 0.030), 0.034) * neck + (0.060 * bend.cheek + 0.070 * young) * bell(y - 1.648, 0.024) * front);
    Z += 0.0030 * (bend.cheek + 1.2 * young) * bell(side - 0.050, 0.024) * bell(y - 1.650, 0.022) * front;
    // The years take flesh from under the cheekbone and hang it on the jaw.
    X += x * old * (0.095 * bell(y - (low + 0.030), 0.020) * neck * smooth(side, 0.030, 0.055) - 0.040 * bell(y - 1.640, 0.016) * front);
    Z -= 0.0032 * old * bell(side - 0.050, 0.016) * bell(y - 1.640, 0.016) * front;
    // The nose grows out of its root, and its tip goes up or down.
    const nose = bell(side, 0.022) * smooth(z, rootZ - 0.002, rootZ + 0.016) * smooth(y, tipY - 0.026, tipY - 0.010) * (1 - smooth(y, tipY + 0.012, eye + 0.012));
    Z += (0.22 * bend.nose - 0.24 * young + 0.12 * old) * Math.max(0, z - rootZ) * nose; Y -= (0.0055 * bend.tip - 0.0024 * young + 0.0022 * old) * nose * smooth(z, rootZ + 0.004, tipZ); X += x * (0.10 * bend.nose - 0.06 * young + 0.06 * old) * nose;
    // Ears turn about the line where they grow.
    const ear = smooth(side, f.skull[0] * 0.97, f.skull[0] + 0.012) * bell(y - f.ear.y, f.ear.h * 1.5) * (1 - smooth(z, 0.014, 0.030));
    X += sign * ear * 0.30 * bend.ears * Math.max(0, side - f.skull[0] * 0.97); Y += ear * (0.16 * bend.ears + 0.12 * old) * (y - f.ear.y);
    const top = smooth(y, 1.735, 1.800);
    Y += 0.085 * bend.crown * Math.max(0, y - 1.735); X -= x * 0.022 * bend.crown * top;
    // Nobody is the same on both sides: mouth and nose sit a little to one side.
    X += 0.0026 * bend.lean * bell(y - (f.mouth.y + 0.010), 0.030) * front * bell(side, 0.06);
    const at = fromHead([X, Y, Z]); p[0] = at[0]; p[1] = at[1]; p[2] = at[2];
  };
}
