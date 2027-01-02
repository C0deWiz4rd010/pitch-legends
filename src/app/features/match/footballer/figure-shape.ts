import * as THREE from 'three';
import type { PlayerStyle } from '../../../core/player-style';
import type { PlayerLook } from '../../../models/visual.model';
import { AS_MEN, BANDED, BeardId, FaceId, TacheId } from '../../../core/player-casting';
import { applyWarps, Warp } from './warp';
import type { FootballerDetail } from '../three-player.factory';
import { beardWarp, Expression, eyeShape, FaceBones, faceFeatures, FaceMeasures, fromHead, HEAD, measuresOf, mouthShape, moodWarp, Outline, Seams, SkinFront, tacheWarp, toHead } from './face-features';
import type { FigureAssets, FigureLevel } from './figure-assets';
import { bandWarp, BANDS, bendWarp, carryWarp, sideburnWarp, earsFlat, pressWarp, STRAIGHT } from './head-fit';
import type { Build, ComicMan } from './men';
import { ArmWear, cutOpening, dressArms, Window } from './opening';

const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2));
const ARMBAND = new THREE.Color('#ffd23f'), SKIN = 0, SHORTS = 2, TRIM = 4;
const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;

/** Hair is modelled on one skull and stretched onto the skull of this man. */
function hairWarp(man: ComicMan): Warp {
  const f = measuresOf(man.face), [cx, cy, cz] = HEAD.skull, [rx, ry, rz] = HEAD.skullR;
  return (p) => {
    const [x, y, z] = toHead(p), at = fromHead([cx + (x - cx) * f.skull[0] / rx, f.skullY + (y - cy) * f.skull[1] / ry, cz + (z - cz) * f.skull[2] / rz]);
    p[0] = at[0]; p[1] = at[1]; p[2] = at[2];
  };
}

/** Circle, block or wedge: bends trunk, arms and legs around the joints, which stay where they are. */
export function bodyWarp(b: Build): Warp {
  return (p) => {
    const [x, y, z] = p, side = Math.abs(x), sign = x < 0 ? -1 : 1;
    if (y > 1.50 || y < 0.13) return;
    // Fingertips hang a finger's breadth beside the shorts; they belong to the arm.
    const hanging = smooth(side, 0.206, 0.213) * (1 - smooth(y, 0.96, 1.02)) * smooth(y, 0.70, 0.73);
    const axis = y > 1.178 ? 0.185 + (1.448 - y) * 0.233 : 0.248 + (1.178 - y) * 0.151;
    const arm = smooth(side, axis - 0.085, axis - 0.005) * smooth(y, 0.94, 1.00) * (1 - smooth(y, 1.34, 1.45));
    const leg = (1 - smooth(y, 0.80, 0.92)) * smooth(side, 0.01, 0.05) * (1 - hanging);
    const grow = (b.thigh * bell(y - 0.70, 0.13) + b.calf * bell(y - 0.385, 0.10)) * leg;
    p[0] += sign * (side - 0.108) * grow; p[2] += z * grow;
    const flesh = (b.arm * bell(y - 1.30, 0.11) + b.fore * bell(y - 1.09, 0.075)) * arm;
    p[0] += sign * (side - axis) * flesh; p[2] += (z + 0.006) * flesh;
    const on = (1 - arm) * (1 - hanging) * smooth(y, 0.66, 0.90), front = smooth(z, -0.02, 0.06);
    const round = b.waist * bell(y - 1.08, 0.13) + b.hip * bell(y - 0.90, 0.10) + b.chest * bell(y - 1.33, 0.10) + b.belly * 0.45 * bell(y - 1.03, 0.15);
    const fade = 1 - 0.75 * smooth(side, 0.12, 0.20) * smooth(y, 1.22, 1.36);
    p[0] += x * round * on * fade * 0.85; p[2] += z * (round + b.belly * 0.75 * front * bell(y - 1.04, 0.14)) * on;
  };
}

/** The collar is cut for a middling neck; on a thin one it is drawn in, together with the neck that fills it. */
function collarWarp(man: ComicMan): Warp | null {
  const tight = THREE.MathUtils.clamp((1 - measuresOf(man.face).neck.r * (man.nape ?? 1)) * 0.72, 0, 0.2);
  if (tight < 0.03) return null;
  return (p) => {
    const share = tight * smooth(p[1], 1.41, 1.47) * (1 - smooth(p[1], 1.545, 1.575)) * (1 - smooth(Math.hypot(p[0], p[2]), 0.088, 0.120));
    p[0] *= 1 - share; p[2] *= 1 - share;
  };
}

/** His own neck: thinner on a boy, thicker on a grown man. A thick one stays inside the collar: its root at the nape, which would come through the cloth, is drawn in. */
function neckWarp(man: ComicMan): Warp {
  const wide = (man.nape ?? 1) - 1, much = 0.085 * smooth(measuresOf(man.face).neck.r * (1 + wide), 1.02, 1.12);
  return (p) => {
    // Under the chin it goes over into the jaw, which keeps its size.
    const own = wide * smooth(p[1], 1.43, 1.48) * (1 - smooth(p[1], 1.530, 1.600 - 0.045 * smooth(p[2], 0, 0.06))) * (1 - smooth(Math.hypot(p[0], p[2]), 0.085, 0.125));
    const share = (1 + own) * (1 - much * smooth(p[1], 1.44, 1.48) * (1 - smooth(p[1], 1.535, 1.605)) * (1 - smooth(p[2], -0.01, 0.035)));
    p[0] *= share; p[2] *= share;
  };
}

/** The neck warmer is sewn for a slender neck. On a thicker one it is let out all round as far as that neck needs, and stays one cloth thick. */
function snoodWarp(piece: FigureLevel, skin: FigureLevel, warps: readonly Warp[]): Warp {
  const AROUND = 32, ROWS = 12, LOW = 1.435, STEP = 0.011, back = -0.008, most = new Float32Array(AROUND * ROWS), least = new Float32Array(AROUND * ROWS).fill(9);
  const sample = (position: Float32Array, index: ArrayLike<number>, take: (k: number, r: number) => void, keep: (x: number, y: number, z: number) => boolean) => {
    for (let t = 0; t < index.length; t += 3) for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) {
      const at = [0, 1, 2].map((e) => (a * position[index[t] * 3 + e] + b * position[index[t + 1] * 3 + e] + (6 - a - b) * position[index[t + 2] * 3 + e]) / 6), [x, y, z] = at, row = Math.round((y - LOW) / STEP);
      if (row >= 0 && row < ROWS && keep(x, y, z)) take(row * AROUND + Math.round((Math.atan2(x, z - back) / Math.PI + 1) * AROUND / 2) % AROUND, Math.hypot(x, z - back));
    }
  };
  // The jaw hangs over the cloth and is no neck.
  sample(skin.position, skin.index, (k, r) => { most[k] = Math.max(most[k], r); }, (x, y, z) => Math.hypot(x, z - back) < 0.092 && !(y > 1.512 && z > 0.02));
  const laid = piece.position.slice(), normal = piece.normal.slice(); applyWarps(laid, normal, warps as Warp[]);
  sample(laid, piece.index, (k, r) => { least[k] = Math.min(least[k], r); }, () => true);
  let more = new Float32Array(AROUND * ROWS);
  for (let k = 0; k < more.length; k++) more[k] = least[k] < 9 && most[k] ? Math.max(0, most[k] + 0.0035 - least[k]) : 0;
  const cell = (from: Float32Array, u: number, v: number) => from[Math.min(ROWS - 1, Math.max(0, v)) * AROUND + (u + AROUND) % AROUND];
  for (const reach of [1, 0, 0]) more = more.map((_, k) => { const u = k % AROUND, v = Math.floor(k / AROUND), near = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => cell(more, u + a, v + b))); return reach ? Math.max(...near) : near.reduce((a, b) => a + b) / 9; });
  return (p) => {
    const z = p[2] - back, r = Math.hypot(p[0], z); if (r < 0.01) return;
    const u = (Math.atan2(p[0], z) / Math.PI + 1) * AROUND / 2, v = THREE.MathUtils.clamp((p[1] - LOW) / STEP, 0, ROWS - 1.001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j;
    const out = THREE.MathUtils.lerp(THREE.MathUtils.lerp(cell(more, i, j), cell(more, i + 1, j), s), THREE.MathUtils.lerp(cell(more, i, j + 1), cell(more, i + 1, j + 1), s), t);
    p[0] *= 1 + out / r; p[2] = back + z * (1 + out / r);
  };
}

/** A long sleeve is no short one with an arm in it: its hem closes around the arm and runs on. */
const longSleeve: Warp = (p) => {
  const side = Math.abs(p[0]), sign = p[0] < 0 ? -1 : 1, axis = 0.185 + (1.448 - p[1]) * 0.233;
  // Above the elbow its end lies inside the arm, which has the colour of the cloth: no edge that could stand off when he bends it.
  const low = (1 - smooth(p[1], 1.190, 1.330)) * smooth(p[1], 1.15, 1.19) * smooth(side, axis - 0.075, axis - 0.055);
  p[0] = sign * (axis + (side - axis) * (1 - 0.46 * low)); p[2] = -0.006 + (p[2] + 0.006) * (1 - 0.46 * low);
};

const armShare = (piece: FigureLevel, i: number, arm: ReadonlySet<number>): number => { let on = 0; for (let e = 0; e < 4; e++) if (arm.has(piece.skinIndex[i * 4 + e])) on += piece.skinWeight[i * 4 + e]; return smooth(on, 0.35, 0.85); };
/** What hangs on the arm goes with the sleeve; the flank beside it stays where it is, or its cloth would fold over itself in the armpit. */
function armOnly(bent: FigureLevel, plain: FigureLevel, arm: ReadonlySet<number>): FigureLevel {
  for (let i = 0; i < plain.slot.length; i++) {
    const much = armShare(plain, i, arm); if (much === 1) continue;
    for (let e = i * 3; e < i * 3 + 3; e++) { bent.position[e] = lerp(plain.position[e], bent.position[e], much); bent.normal[e] = lerp(plain.normal[e], bent.normal[e], much); }
  }
  return bent;
}

/** Its light goes on as if sleeve and arm were one piece, so nobody sees where they meet. */
function evenSleeve(shirt: FigureLevel, piece: FigureLevel, normal: Float32Array, arm: ReadonlySet<number>): void {
  for (let i = 0; i < piece.slot.length; i++) {
    const side = Math.abs(piece.position[i * 3]), y = piece.position[i * 3 + 1], z = piece.position[i * 3 + 2], axis = 0.185 + (1.448 - y) * 0.233, much = (1 - smooth(y, 1.30, 1.36)) * smooth(side, axis - 0.075, axis - 0.055) * armShare(piece, i, arm);
    if (much <= 0) continue;
    const far = Math.hypot(side - axis, z + 0.006) || 1, round = [Math.sign(piece.position[i * 3]) * (side - axis) / far, 0.12, (z + 0.006) / far], n = [0, 1, 2].map((e) => lerp(normal[i * 3 + e], round[e], much)), length = Math.hypot(...n) || 1;
    for (let e = 0; e < 3; e++) shirt.normal[i * 3 + e] = n[e] / length;
    shirt.shade[i] = lerp(shirt.shade[i], 1, much * 0.7);
  }
}

/** The arm in it starts thin: its upper end stays inside the sleeve. */
const tuckedArm: Warp = (p) => {
  const side = Math.abs(p[0]), axis = 0.185 + (1.448 - p[1]) * 0.233;
  if (side < axis - 0.075 || p[1] < 1.265) return;
  const thin = 1 - 0.42 * smooth(p[1], 1.265, 1.300); p[0] = Math.sign(p[0]) * (axis + (side - axis) * thin); p[2] = -0.006 + (p[2] + 0.006) * thin;
};

/** The soft shade of a piece of cloth without single dark corners, which would look like tears at a hem. */
function calmShade(piece: FigureLevel, rounds = 3): FigureLevel {
  let shade = piece.shade;
  for (let round = 0; round < rounds; round++) {
    const sum = new Float32Array(shade.length), count = new Uint16Array(shade.length);
    for (let t = 0; t < piece.index.length; t += 3) for (let e = 0; e < 3; e++) { const i = piece.index[t + e], j = piece.index[t + (e + 1) % 3]; sum[i] += shade[j]; sum[j] += shade[i]; count[i]++; count[j]++; }
    shade = shade.map((value, i) => count[i] ? 0.4 * value + 0.6 * sum[i] / count[i] : value);
  }
  return { ...piece, shade };
}

/** Cheeks, jaw and temples without the small creases between two planes of the sculpture, which bending turns into scratches; eyes, nose, lips and ears keep every edge. */
const calmed = new WeakMap<FigureLevel, FigureLevel>();
function calmPlanes(face: FigureLevel, f: FaceMeasures): FigureLevel {
  const known = calmed.get(face); if (known) return known;
  const { position, index } = face, count = face.slot.length, free = new Float32Array(count), same = new Map<string, number>(), twin = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const [x, y, z] = toHead([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]), side = Math.abs(x), key = [0, 1, 2].map((e) => Math.round(position[i * 3 + e] * 2e4)).join();
    if (!same.has(key)) same.set(key, i); twin[i] = same.get(key)!;
    const ear = z < 0.032 && Math.abs(y - f.ear.y) < f.ear.h * 1.3 && side > f.skull[0] * 0.90 ? 0 : 1;
    free[i] = y < 1.555 ? 0 : ear * smooth(Math.hypot((side - f.eye.at[0]) / 0.030, (y - f.eye.at[1] - 0.004) / 0.030), 0.85, 1.25) * smooth(Math.hypot(side / (f.nose.wing[0] + 0.012), (y - f.nose.wing[1] - 0.010) / 0.034), 0.9, 1.3) * smooth(Math.hypot(side / (f.mouth.w + 0.014), (y - f.mouth.y) / 0.019), 0.9, 1.3);
  }
  let normal = face.normal.slice(), shade = face.shade;
  for (let round = 0; round < 5; round++) {
    const sum = new Float32Array(count * 3), light = new Float32Array(count), times = new Uint16Array(count);
    for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) { const a = index[t + e], b = index[t + (e + 1) % 3]; for (const [i, j] of [[a, b], [b, a]]) { const k = twin[i]; for (let n = 0; n < 3; n++) sum[k * 3 + n] += normal[j * 3 + n]; light[k] += shade[j]; times[k]++; } }
    const next = normal.slice();
    shade = shade.map((value, i) => times[twin[i]] ? lerp(value, light[twin[i]] / times[twin[i]], 0.6 * free[i]) : value);
    for (let i = 0; i < count; i++) { const k = twin[i], n = [0, 1, 2].map((e) => lerp(normal[i * 3 + e], sum[k * 3 + e] / Math.max(1, times[k]), 0.65 * free[i])), length = Math.hypot(...n) || 1; for (let e = 0; e < 3; e++) next[i * 3 + e] = n[e] / length; }
    normal = next;
  }
  const calm = { ...face, normal, shade }; calmed.set(face, calm); return calm;
}

/** A beard that came to a shorter chin with its folds pressed together: what is left of them is rubbed out, and it stays as high over the skin as it was. */
function soothed(piece: FigureLevel, weight: (x: number, y: number, z: number) => number, rounds: number): FigureLevel {
  const { index } = piece, count = piece.slot.length, same = new Map<string, number>(), twin = new Uint32Array(count), position = piece.position.slice(), normal = piece.normal.slice(), much = new Float32Array(count);
  for (let i = 0; i < count; i++) { const at = [0, 1, 2].map((e) => position[i * 3 + e]), key = at.map((value) => Math.round(value * 2e4)).join(); if (!same.has(key)) same.set(key, i); twin[i] = same.get(key)!; much[i] = weight(...toHead(at as [number, number, number]) as [number, number, number]); }
  for (let round = 0; round < rounds; round++) for (const [field, share] of [[position, 0.5], [normal, 0.7]] as const) {
    const sum = new Float32Array(count * 3), times = new Uint16Array(count), from = field.slice();
    for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) { const a = index[t + e], b = index[t + (e + 1) % 3]; for (const [i, j] of [[a, b], [b, a]]) { for (let n = 0; n < 3; n++) sum[twin[i] * 3 + n] += from[j * 3 + n]; times[twin[i]]++; } }
    for (let i = 0; i < count; i++) for (let e = 0; e < 3; e++) field[i * 3 + e] = lerp(from[i * 3 + e], sum[twin[i] * 3 + e] / Math.max(1, times[twin[i]]), share * much[i]);
  }
  for (let i = 0; i < count; i++) { const length = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1; for (let e = 0; e < 3; e++) { normal[i * 3 + e] /= length; position[i * 3 + e] += normal[i * 3 + e] * 0.0016 * much[i]; } }
  return { ...piece, position, normal };
}

/** A piece with these triangles only, and without the corners none of them uses. */
function compacted(piece: FigureLevel, kept: readonly number[]): FigureLevel {
  const at = new Int32Array(piece.slot.length).fill(-1), list: number[] = [], index = new Uint16Array(kept.length);
  for (let t = 0; t < kept.length; t++) { const i = kept[t]; if (at[i] < 0) { at[i] = list.length; list.push(i); } index[t] = at[i]; }
  const n = list.length, take = <T extends Float32Array | Uint8Array>(to: T, from: ArrayLike<number>, size: number): T => { for (let c = 0; c < n; c++) for (let e = 0; e < size; e++) to[c * size + e] = from[list[c] * size + e]; return to; };
  return { ...piece, position: take(new Float32Array(n * 3), piece.position, 3), normal: take(new Float32Array(n * 3), piece.normal, 3), skinIndex: take(new Uint8Array(n * 4), piece.skinIndex, 4), skinWeight: take(new Float32Array(n * 4), piece.skinWeight, 4),
    slot: take(new Uint8Array(n), piece.slot, 1), shade: take(new Float32Array(n), piece.shade, 1), index };
}

/** Leaves out skin nobody can see: under the hair and deep inside the beard. Directions from the middle of the skull, 48 by 24 fields. */
function uncovered(skin: FigureLevel, man: ComicMan, cover: FigureLevel, hair: boolean, hole: Outline): FigureLevel {
  const COLUMNS = 48, ROWS = 24, outer = new Float32Array(COLUMNS * ROWS), f = measuresOf(man.face), [cx, cy, cz] = fromHead([0, f.skullY - 0.02, HEAD.skull[2]]);
  /** Field of a direction; its distance from the middle is left in `away`. */
  let away = 0;
  const field = (x: number, y: number, z: number): number => { const dx = x - cx, dy = y - cy, dz = z - cz; away = Math.hypot(dx, dy, dz) || 1; return Math.min(ROWS - 1, Math.floor(Math.acos(dy / away) / Math.PI * ROWS)) * COLUMNS + Math.floor((Math.atan2(dx, dz) / Math.PI + 1) * COLUMNS / 2) % COLUMNS; };
  const from = cover.position;
  for (let t = 0; t < cover.index.length; t += 3) {
    const p = cover.index[t] * 3, q = cover.index[t + 1] * 3, r = cover.index[t + 2] * 3;
    for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) {
      const c = 6 - a - b, k = field((a * from[p] + b * from[q] + c * from[r]) / 6, (a * from[p + 1] + b * from[q + 1] + c * from[r + 1]) / 6, (a * from[p + 2] + b * from[q + 2] + c * from[r + 2]) / 6);
      if (away > outer[k]) outer[k] = away;
    }
  }
  const hidden = new Uint8Array(skin.slot.length), lowest = fromHead([0, 1.585, 0])[1];
  for (let i = 0; i < hidden.length; i++) {
    const x = skin.position[i * 3], y = skin.position[i * 3 + 1], z = skin.position[i * 3 + 2];
    if (!(y > lowest)) continue;
    const k = field(x, y, z), u = k % COLUMNS, v = (k - u) / COLUMNS, d = away;
    let under = true;
    for (let j = -1; j <= 1 && under; j++) for (let e = -1; e <= 1 && under; e++) under = outer[THREE.MathUtils.clamp(v + j, 0, ROWS - 1) * COLUMNS + (u + e + COLUMNS) % COLUMNS] > d + 0.002;
    if (!under) continue;
    // The fringe hangs over the forehead and tufts over the ears without touching them: there the skin stays.
    const [hx, hy, hz] = toHead([x, y, z]), crown = hy > lerp(1.700, 1.772, smooth(hz, -0.02, 0.03)) && Math.abs(hx) < 0.2;
    // Between lip and beard one looks past the edge of the beard: the skin there stays.
    hidden[i] = (crown || !hair) && !(!hair && hz > 0.03 && hole.inside(hx, hy) > -0.0090) ? 1 : 0;
  }
  const kept: number[] = [];
  for (let t = 0; t < skin.index.length; t += 3) if (!(hidden[skin.index[t]] && hidden[skin.index[t + 1]] && hidden[skin.index[t + 2]])) kept.push(skin.index[t], skin.index[t + 1], skin.index[t + 2]);
  return compacted(skin, kept);
}

/** Where the lobe of the plain face lies, for which the earrings are modelled. */
const PLAIN_LOBE = { near: [0.1281, 1.6513, -0.0187], medium: [0.1252, 1.6513, -0.0107], far: [0.1039, 1.6513, -0.0123] } as const;
/** The lobe of the left ear: the outermost place of the skin at its height. */
function lobeOf(face: FigureLevel, id: string): [number, number, number] {
  const f = measuresOf(id), y = fromHead([0, f.ear.y - f.ear.h * 0.72, 0])[1]; let best: [number, number, number] = [0, y, 0];
  for (let i = 0; i < face.slot.length; i++) { const x = face.position[i * 3]; if (Math.abs(face.position[i * 3 + 1] - y) < 0.006 && Math.abs(face.position[i * 3 + 2] + 0.018) < 0.020 && x > best[0]) best = [x, y, face.position[i * 3 + 2]]; }
  return best;
}

/** The face every beard was carved on. */
const CARVED_ON: Record<BeardId | TacheId, FaceId> = { 'beard-full': 'keeper', 'beard-short': 'veteran', goatee: 'model', 'tache-full': 'keeper', 'tache-short': 'veteran', 'tache-curl': 'model', 'tache-trim': 'model' };

/** Shortens or lengthens a beard below the chin and thins it out on the jaw. */
function lengthWarp(long: number, face: FaceId): Warp | null {
  if (Math.abs(long - 1) < 0.02) return null;
  const f = measuresOf(face), low = f.rows[0][0];
  return (p) => { const [x, y, z] = toHead(p), under = smooth(low + 0.016 - y, 0, 0.030), at = fromHead([x, y + (long - 1) * (y - low - 0.016) * under, z]); p[1] = at[1]; };
}

/** The part that is drawn for his hairstyle; null for bald heads and for hair that is only painted. */
export const styleOf = (man: ComicMan): string | null => man.style === 'buzz' ? null : man.style && (AS_MEN[man.style] ?? man.style);

/** Triangles one man may have, how many of them the code adds for eyes, mouth and cut edges at most, and what gloves save because they take the place of the hands. */
const MOST = { near: [29000, 3450, 1900], medium: [10500, 1480, 700], far: [3800, 420, 180] } as const;
/** Things a figure can wear in the version of the next distance without anybody noticing, the least noticeable first. */
const SPARE = ['under-shorts', 'snood', 'ankle-tape', 'boot-collar', 'boot-stripes', 'cap-strap', 'headband', 'hair-band', 'glove-slim', 'glove-wide', 'glove-long', 'goggles', 'beard-full', 'beard-short', 'armband', 'hair-tie', 'braid-ties', 'tache-full', 'tache-short', 'tache-curl', 'tache-trim'];
/** What is left out from afar when it gets too much. */
const SMALL = ['earring', 'hair-tie', 'braid-ties', 'ankle-tape', 'boot-stripes', 'snood', 'boot-collar', 'collar-polo', 'under-shorts', 'armband'];
/** Who wears everything at once gets some of it lighter, so that no man costs more than the limit. */
function spared(assets: FigureAssets, detail: FootballerDetail, man: ComicMan, gear: readonly string[], bald: boolean): ReadonlySet<string> {
  const light = new Set<string>(), own = assets.parts[detail], next = detail === 'near' ? assets.parts.medium : detail === 'medium' ? assets.parts.far : new Map<string, FigureLevel>();
  if (!own || !next) return light;
  const size = (from: ReadonlyMap<string, FigureLevel>, name: string) => (from.get(name)?.index.length ?? 0) / 3, head = man.worn?.head, shown = styleOf(man), tail = shown === 'twin-braids' ? 'braid-ties' : shown?.endsWith('ponytail') ? 'hair-tie' : '', [most, drawn, hands] = MOST[detail];
  const worn = [...gear, `face-${man.face}`, ...(bald ? [] : [head === 'protective-cap' ? 'cap-strap' : shown ?? '', tail, man.whiskers?.beard ?? '', man.whiskers?.tache ?? '']), head ?? '', man.worn?.face ?? ''];
  let sum = assets.levels[detail]!.index.length / 3 + drawn + worn.reduce((total, name) => total + size(own, name), 0) - (gear.some((name) => name.startsWith('glove-')) ? hands : 0);
  for (const name of detail === 'far' ? SMALL : SPARE) { if (sum <= most) break; if (worn.includes(name) && own.has(name) && (detail === 'far' || next.has(name))) { light.add(name); sum -= size(own, name) - size(next, name); } }
  return light;
}

/** The same hair combed to the other side. */
function flipped(piece: FigureLevel): FigureLevel {
  const position = piece.position.slice(), normal = piece.normal.slice(), index = piece.index.slice() as Uint16Array;
  for (let i = 0; i < position.length; i += 3) { position[i] = -position[i]; normal[i] = -normal[i]; }
  for (let t = 0; t < index.length; t += 3) { const second = index[t + 1]; index[t + 1] = index[t + 2]; index[t + 2] = second; }
  return { ...piece, position, normal, index };
}
/** Hair that stands higher or lower than it was modelled; its edge and the sides stay. */
const tallWarp = (tall: number): Warp | null => Math.abs(tall - 1) < 0.01 ? null : (p) => { const [x, y, z] = toHead(p), up = y - 1.778; if (up > 0) p[1] = fromHead([x, y + (tall - 1) * up * smooth(up, 0, 0.03), z])[1]; };

/** On a short chin the underside of a beard would lie on the throat like a bib: behind the chin it ends no lower than the chin. */
const throatWarp = (f: FaceMeasures): Warp => (p) => { const [, y, z] = toHead(p), low = f.rows[0][0] - 0.002; if (y < low) p[1] += 0.94 * (low - y) * (1 - smooth(z, 0.048, 0.062)) * HEAD.size; };

/** A piece without the triangles whose corners all lie in `gone`. */
function without(piece: FigureLevel, gone: (corner: number) => boolean): FigureLevel {
  const kept: number[] = [];
  for (let t = 0; t < piece.index.length; t += 3) { const [a, b, c] = [piece.index[t], piece.index[t + 1], piece.index[t + 2]]; if (!(gone(a) && gone(b) && gone(c))) kept.push(a, b, c); }
  return { ...piece, index: Uint16Array.from(kept) };
}

/** The parts of the gear file: how he wears the kit, his boots and, for keepers, the gloves. */
export function gearPartsOf(style: PlayerStyle, look: PlayerLook, goalkeeper: boolean): string[] {
  const parts = [`shirt-${style.shirt}`, `socks-${style.socks}`];
  if (style.underShorts) parts.push('under-shorts');
  // Sock boots have no laces; the neon sole is only a colour.
  if (style.boots !== 'collar') parts.push('boot-laces');
  if (style.ankleTape && style.boots !== 'collar') parts.push('ankle-tape');
  // The second colour of a two-tone boot is painted (see player-material).
  if (style.boots === 'stripes' || style.boots === 'collar') parts.push(`boot-${style.boots}`);
  if (goalkeeper) parts.push(['glove-slim', 'glove-wide', 'glove-long'][look.gear.gloves % 3]);
  if (style.snood) parts.push('snood');
  if (style.earring) parts.push('earring');
  return parts;
}

/** Body, face, hair, gear and the drawn features of one man as a single mesh (one draw call). */
export function composeComic(assets: FigureAssets, detail: FootballerDetail, man: ComicMan, gear: readonly string[], mood: Expression, colors: { skin: THREE.Color; brow: THREE.Color; lip: THREE.Color; around?: THREE.Color }, options: { bald?: boolean; face?: string; ids?: boolean; sleeved?: boolean; arms?: readonly ArmWear[] } = {}): FigureLevel {
  const own = (piece: FigureLevel, warps: (Warp | null)[]): FigureLevel => {
    const copy = { ...piece, position: piece.position.slice(), normal: piece.normal.slice() };
    applyWarps(copy.position, copy.normal, warps.filter((warp) => !!warp) as Warp[]);
    return copy;
  };
  const parts = assets.parts[detail]!, lighter = spared(assets, detail, man, gear, !!options.bald), part = (name: string) => lighter.has(name) ? detail === 'far' ? undefined : assets.parts[detail === 'near' ? 'medium' : 'far']!.get(name) : parts.get(name), carved = (id: FaceId) => part(`face-${id}`)!, measures = measuresOf(man.face);
  const trunk = bodyWarp(man.build), tight = collarWarp(man), body: Warp = tight ? (p) => { tight(p); trunk(p); } : trunk, mooded = moodWarp(man, mood), face = carved(man.face);
  const capped = man.worn?.head === 'protective-cap', flat = capped ? earsFlat(measures) : null, calm = own(calmShade(calmPlanes(face, measures), 2), [flat, neckWarp(man), body]), skin = mooded ? own(calmPlanes(face, measures), [flat, mooded as Warp, neckWarp(man), body]) : calm;
  const index = (name: string) => assets.bones.findIndex((bone) => bone.name === name);
  const bones: FaceBones = { head: index('head'), jaw: index('jaw'), eyes: [index('leftEye'), index('rightEye')] };
  const arm = new Set(assets.bones.flatMap((bone, i) => /Arm|Forearm/.test(bone.name) ? [i] : []));
  // Everything of the head is made on the head as it was carved and bent together at the end.
  const sleeved = options.sleeved ?? !!man.gear.keeper, heads: FigureLevel[] = [skin], pieces = [own(options.arms && detail !== 'far' ? dressArms(assets.levels[detail]!, options.arms) : assets.levels[detail]!, [sleeved ? tuckedArm : null, body])];
  for (const name of gear) {
    const piece = part(name);
    if (!piece) continue;
    if (name === 'armband') pieces.push({ ...own(piece, [body]), tint: Float32Array.from({ length: piece.slot.length * 3 }, (_, i) => ARMBAND.toArray()[i % 3]) });
    else if (name.startsWith('shirt-')) { const plain = own(piece, [body]), shirt = calmShade(sleeved ? armOnly(own(piece, [longSleeve, body]), plain, arm) : plain); if (sleeved) evenSleeve(shirt, piece, plain.normal, arm); pieces.push(gear.includes('trousers') ? without(shirt, (i) => shirt.slot[i] === SHORTS) : shirt); }
    // Over the trousers nothing of the leg is left, so nothing can come through; the same under tights.
    else if (name.startsWith('socks-')) { const leg = own(piece, [body]), high = gear.includes('trousers') ? 2 : gear.includes('under-shorts') ? 0.610 : 0; pieces.push(high ? without(leg, (i) => high === 2 ? leg.position[i * 3 + 1] > 0.17 : leg.slot[i] === SKIN && piece.position[i * 3 + 1] > high) : leg); }
    else if (name === 'snood') pieces.push(calmShade(own(piece, [body, snoodWarp(piece, skin, [body])])));
    // Single dark corners on white cloth would be specks.
    else if (name !== 'earring') pieces.push(calmShade(own(piece, [body])));
    else if (!capped) { const from = PLAIN_LOBE[detail], to = lobeOf(face, man.face); heads.push(own(piece, [(p) => { p[0] += Math.sign(p[0]) * (to[0] - from[0] + 0.0025); p[1] += to[1] - from[1]; p[2] += to[2] - from[2]; }])); }
  }
  if (sleeved) { const b = pieces[0], kept: number[] = []; for (let t = 0; t < b.index.length; t += 3) { const i = b.index[t]; if (!(b.slot[i] === TRIM && Math.abs(b.position[i * 3]) > 0.15)) kept.push(i, b.index[t + 1], b.index[t + 2]); } pieces[0] = { ...b, index: Uint16Array.from(kept) }; }

  const style = !options.bald && !capped ? styleOf(man) : null, fit = hairWarp(man), band = style === 'band' ? 'hair-band' : man.worn?.head === 'headband' && (options.bald || BANDED.has(man.style ?? 'bald')) ? 'headband' : null, covers: FigureLevel[] = [];
  const pressed = [...(band ? [band] : []), ...(man.worn?.face === 'goggles' ? ['goggles' as const] : [])].map((name) => pressWarp(BANDS[name as keyof typeof BANDS], man.face, carved));
  if (style) { const hair = own(man.flip ? flipped(part(style)!) : part(style)!, [fit, tallWarp(man.tall ?? 1), ...pressed]); heads.push(hair); covers.push(hair); if (style === 'spikes' && man.hook) { const hook = part('spikes-hook'); if (hook) heads.push(own(hook, [fit])); } }
  const wear = (name: string, warps: (Warp | null)[] = [fit]) => { const piece = part(name); if (piece) heads.push(own(piece, warps)); };
  if (band) wear(band, [fit, bandWarp(BANDS[band], man.face, [face, ...covers])]);
  if (style === 'ponytail' || style === 'braided-ponytail') wear('hair-tie');
  if (style === 'twin-braids') wear('braid-ties');
  if (capped) { const cap = own(part('protective-cap')!, [fit]); heads.push(cap); covers.push(cap); wear('cap-strap', [carryWarp('model', man.face, carved), mooded as Warp | null]); }
  if (man.worn?.face === 'goggles') wear('goggles', [fit, gogglesWarp(man)]);

  // Openings are cut into the whole face; what fills them is sewn to their rims.
  const front = new SkinFront(skin.position, skin.index), plain = options.bald ? { ...man, whiskers: undefined } : man, hole = mouthShape(plain, mood);
  let seams: Seams | null = null;
  if (detail !== 'far') {
    const fieldOf = ({ outer }: Outline, x: number, y: number, free: number, mirrored = false): Window => {
      const rim = Array.from({ length: 65 }, (_, i) => [outer(i / 32 - 1, true), outer(i / 32 - 1, false)]).flat(), xs = rim.map((p) => mirrored ? -p[0] : p[0]), ys = rim.map((p) => p[1]), low = fromHead([x + Math.min(...xs) - free, y + Math.min(...ys) - free, 0]), high = fromHead([x + Math.max(...xs) + free, y + Math.max(...ys) + free, 0]);
      return { x0: low[0], x1: high[0], y0: low[1], y1: high[1] };
    };
    const cut = (inside: (x: number, y: number) => number, halvings: number, field: Window) => {
      const at = (X: number, Y: number, Z: number) => { const [x, y, z] = toHead([X, Y, Z]); return z < 0.02 ? -1 : inside(x, y); };
      const made = cutOpening(heads[0], at, (X, Y, Z) => Math.abs(at(X, Y, Z)) < 0.0022, halvings, field); heads[0] = made.level; return made.seam;
    };
    const [ex, ey] = measures.eye.at, eye = (sign: 1 | -1) => { const shape = eyeShape(plain, mood, detail, sign); return cut((x, y) => shape.inside(x * sign - ex, y - ey), detail === 'near' ? 1 : 0, fieldOf(shape, sign * ex, ey, 0.001, sign < 0)); };
    // Lips run out to a point, narrower than a triangle of the skin, which would then lie across the corner of the mouth: there the hole keeps a least width up to a round end, and the seam closes the rest.
    const line = [-1, -0.82, -0.64, -0.46, 0.46, 0.64, 0.82, 1].map((u) => { const [x, up] = hole.outer(u, true); return [x, (up + hole.outer(u, false)[1]) / 2]; }), blunt = detail === 'near' ? 0.0030 : 0.0064;
    const ends = (x: number, y: number) => { let near = Infinity; for (let i = 0; i < 7; i++) { if (i === 3) continue; const [ax, ay] = line[i], dx = line[i + 1][0] - ax, dy = line[i + 1][1] - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); near = Math.min(near, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return blunt - near; };
    seams = { mouth: cut((x, y) => Math.max(hole.inside(x, y), ends(x, y)), 1, fieldOf(hole, 0, 0, blunt + 0.001)), left: eye(1), right: eye(-1) };
  }
  const { beard: beardId, tache, long = 1 } = plain.whiskers ?? {};
  if (beardId) { const low = measures.mouth.y - 0.010, laid = own(part(beardId)!, [lengthWarp(long, CARVED_ON[beardId]), carryWarp(CARVED_ON[beardId], man.face, carved), sideburnWarp(man.face, carved), throatWarp(measures)]), end = fromHead([0, measures.ear.y - measures.ear.h * 0.62, 0])[1], beard = own(beardId === 'beard-short' ? laid : soothed(laid, (x, y, z) => smooth(z, 0.02, 0.05) * (1 - smooth(y, low - 0.010, low)), detail === 'near' ? 6 : 2), [beardWarp(man, mood, front) as Warp, body]); const short = without(beard, (i) => beard.position[i * 3 + 1] > end && beard.position[i * 3 + 2] < 0.05);
    // A goatee is only a little volume on the chin: the same brush that paints the skin under it paints it, so its edge is as soft as a pencil and never a step.
    heads.push(beardId === 'goatee' ? { ...short, slot: new Uint8Array(short.slot.length).fill(SKIN) } : short); covers.push(short); }
  // A moustache lies on the lip: under a long nose it does not run out to the tip with it.
  const underNose: Warp = (p) => { const lip = front.at(p[0], fromHead([0, measures.mouth.y + 0.007, 0])[1]), most = lip + 0.0125 * HEAD.size; if (lip > -0.5 && p[2] > most) p[2] = most + (p[2] - most) * 0.15; };
  if (tache) { const piece = own(part(tache)!, [carryWarp(CARVED_ON[tache], man.face, carved), tacheWarp(man, mood) as Warp | null, underNose, body]); heads.push(options.ids ? { ...piece, slot: new Uint8Array(piece.slot.length).fill(7) } : piece); }
  for (const cover of covers) heads[0] = uncovered(heads[0], man, cover, cover === covers[0] && (!!style || capped), hole);
  // A neck warmer lies over the collar, and a folded collar takes the place of the round one: what is under them is left away, or it would come through.
  if (gear.includes('snood') && part('snood') || gear.includes('collar-polo') && part('collar-polo')) pieces.forEach((piece, k) => { if (k < 2) pieces[k] = without(piece, (i) => piece.slot[i] === TRIM && Math.abs(piece.position[i * 3]) < 0.13 && piece.position[i * 3 + 1] > 1.38); });
  // Gloves hide the hands.
  if (gear.some((name) => name.startsWith('glove-'))) { const b = pieces[0], kept: number[] = []; for (let t = 0; t < b.index.length; t += 3) { const c = [b.index[t], b.index[t + 1], b.index[t + 2]]; if (!c.every((i) => b.position[i * 3 + 1] < 0.965 && Math.abs(b.position[i * 3]) > 0.215 && b.position[i * 3 + 1] > 0.6)) kept.push(...c); } pieces[0] = { ...b, index: Uint16Array.from(kept) }; }
  heads.push(faceFeatures(plain, front, seams, detail, mood, bones, colors));
  const bent = bendWarp(man.bend ?? STRAIGHT, measures);
  for (const piece of heads) pieces.push(bent ? { ...own(piece, [bent]), paint: piece.position } : piece);
  const count = pieces.reduce((sum, piece) => sum + piece.slot.length, 0);
  const level = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), skinIndex: new Uint8Array(count * 4), skinWeight: new Float32Array(count * 4), paint: new Float32Array(count * 3),
    slot: new Uint8Array(count), shade: new Float32Array(count), tint: new Float32Array(count * 3).fill(-1), index: new Uint16Array(pieces.reduce((sum, piece) => sum + piece.index.length, 0)) };
  let corner = 0, at = 0;
  for (const piece of pieces) {
    level.position.set(piece.position, corner * 3); level.normal.set(piece.normal, corner * 3); level.skinIndex.set(piece.skinIndex, corner * 4); level.skinWeight.set(piece.skinWeight, corner * 4);
    level.paint.set(piece.paint ?? piece.position, corner * 3);
    level.slot.set(piece.slot, corner); level.shade.set(piece.shade, corner); if (piece.tint) level.tint.set(piece.tint, corner * 3);
    for (const value of piece.index) level.index[at++] = value + corner;
    corner += piece.slot.length;
  }
  return level;
}

/** Goggles are modelled for the plain face: their lenses go in front of his eyes, whatever his brows and nose do. */
function gogglesWarp(man: ComicMan): Warp {
  const a = measuresOf('default'), b = measuresOf(man.face), dx = b.eye.at[0] / a.eye.at[0], dy = b.eye.at[1] - a.eye.at[1], dz = Math.max(b.ridge.z - a.ridge.z, b.eye.at[2] - a.eye.at[2], 0);
  return (p) => { const [x, y, z] = toHead(p), share = smooth(z, 0.030, 0.062), at = fromHead([x * lerp(1, dx, share), y + dy * share, z + dz * share]); p[0] = at[0]; p[1] = at[1]; p[2] = at[2]; };
}
