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
