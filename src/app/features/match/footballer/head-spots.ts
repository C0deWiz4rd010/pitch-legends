import * as THREE from 'three';
import { measuresOf, toHead } from './face-features';
import type { FaceId } from '../../../core/player-casting';
import type { FigureAssets, FigureLevel } from './figure-assets';
import type { ComicMan } from './men';

/** Places on a head that hands, balls, bottles, cameras and breath look for, measured on the carved face. Unscaled model, rest pose. */
interface CarvedSpots { forehead: THREE.Vector3; crown: THREE.Vector3; back: THREE.Vector3; mouth: THREE.Vector3; chin: THREE.Vector3; ear: THREE.Vector3; temple: THREE.Vector3 }
export type HeadSpot = keyof CarvedSpots;
const known = new WeakMap<FigureLevel, CarvedSpots>();

function carvedSpots(level: FigureLevel, face: FaceId): CarvedSpots {
  let spots = known.get(level);
  if (spots) return spots;
  const f = measuresOf(face), { position } = level, count = position.length / 3;
  /** The corner that lies furthest out in a direction among those near a place of the head. */
  const furthest = (score: (x: number, y: number, z: number) => number) => { let best = -Infinity; const at = new THREE.Vector3(); for (let i = 0; i < count; i++) { const p: [number, number, number] = [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]], value = score(...toHead(p)); if (value > best) { best = value; at.set(...p); } } return at; };
  const off = (value: number, free: number) => Math.max(0, Math.abs(value) - free) * 20;
  const middle = (spot: THREE.Vector3) => { spot.x = 0; return spot; };
  spots = {
    forehead: middle(furthest((x, y, z) => z - off(x, 0.008) - off(y - f.ridge.y - 0.036, 0.004))), crown: middle(furthest((x, y) => y - off(x, 0.010))), back: middle(furthest((x, y, z) => -z - off(x, 0.010) - off(y - f.ridge.y, 0.010))),
    mouth: middle(furthest((x, y, z) => z - off(x, 0.006) - off(y - f.mouth.y, 0.004))), chin: middle(furthest((x, y, z) => z - off(x, 0.008) - off(y - f.rows[0][0] - 0.010, 0.004))),
    ear: furthest((x, y) => x - off(y - f.ear.y, 0.012)), temple: furthest((x, y, z) => x - off(y - f.eye.at[1] - 0.030, 0.006) - off(z - 0.020, 0.010)),
  };
  known.set(level, spots);
  return spots;
}

/** Such a place on this man in metres, in the axes of his head joint. `left` counts for ear and temple only. */
export function headSpot(assets: FigureAssets, man: ComicMan, spot: HeadSpot, left = true, out = new THREE.Vector3()): THREE.Vector3 {
  const joint = assets.bones.find((bone) => bone.name === 'head')!.rest, scale = man.heightCm / 182, level = assets.parts.near ?? assets.parts.medium ?? assets.parts.far;
  out.copy(carvedSpots(level!.get(`face-${man.face}`)!, man.face)[spot]).sub(joint).multiplyScalar(scale * man.head);
  if (!left) out.x *= -1;
  out.y += (man.neck ?? 0) * scale;
  return out;
}

/**
 * The head of one man as hands, balls and bottles see it. The clips were written for the one head of before 4.0; `on` moves a place
 * beside that head to the same place beside his: as far from the skin, on the same side, at the same feature.
 */
export interface HeadForm {
  mouth: THREE.Vector3;
  /** The middle of the forehead and the mouth of the standing man over the turf. */
  foreheadHeight: number; mouthHeight: number;
  /** `x`, `y`, `z` in metres on the head of before, 1.82 m tall; the result in the axes of his head joint. */
  on(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3;
}
/** The head of before by height over its joint: half width, front and back. */
const BEFORE = { y: [-0.035, 0.03, 0.10, 0.15, 0.27], wide: [0.078, 0.082, 0.102, 0.095, 0.045], front: [0.065, 0.100, 0.122, 0.103, 0.03], back: [0.082, 0.085, 0.110, 0.123, 0.06] } as const;
const along = (at: readonly number[], values: readonly number[], x: number): number => {
  let i = 1;
  while (i < at.length - 1 && x > at[i]) i++;
  return THREE.MathUtils.lerp(values[i - 1], values[i], THREE.MathUtils.clamp((x - at[i - 1]) / (at[i] - at[i - 1]), 0, 1));
};
export function headForm(assets: FigureAssets, man: ComicMan, jointHeight: number): HeadForm {
  const spot = (name: HeadSpot) => headSpot(assets, man, name), chin = spot('chin'), mouth = spot('mouth'), ear = spot('ear'), forehead = spot('forehead'), temple = spot('temple'), crown = spot('crown'), back = spot('back'), size = man.heightCm / 182;
  // The ear itself gives way to a hand; the skull behind it does not.
  const skull = ear.x - 0.022 * size, now = { y: [chin.y, mouth.y, ear.y, forehead.y, crown.y], wide: [temple.x * 0.86, temple.x * 0.96, skull, temple.x, temple.x * 0.5], front: [chin.z, mouth.z, forehead.z + 0.012 * size, forehead.z, forehead.z * 0.35], back: [-back.z * 0.66, -back.z * 0.74, -back.z * 0.94, -back.z, -back.z * 0.5] };
  const before = { y: BEFORE.y.map((v) => v * size), wide: BEFORE.wide.map((v) => v * size), front: BEFORE.front.map((v) => v * size), back: BEFORE.back.map((v) => v * size) };
  return {
    mouth, foreheadHeight: jointHeight + forehead.y - 0.04 * size, mouthHeight: jointHeight + mouth.y,
    on(x, y, z, out) {
      x *= size; y *= size; z *= size;
      const last = before.y.length - 1, high = y < before.y[0] ? now.y[0] + y - before.y[0] : y > before.y[last] ? now.y[last] + y - before.y[last] : along(before.y, now.y, y);
      const round = Math.hypot(x, z);
      if (round < 1e-4) return out.set(x, high, z);
      const sin = x / round, cos = z / round, radius = (form: typeof before, at: number) => 1 / Math.hypot(sin / along(form.y, form.wide, at), cos / along(form.y, cos > 0 ? form.front : form.back, at));
      const more = Math.max(0.2, (round + radius(now, high) - radius(before, y)) / round);
      return out.set(x * more, high, z * more);
    },
  };
}
