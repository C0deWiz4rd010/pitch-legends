import * as THREE from 'three';
import type { TitleFigure } from './title-figure';

/** A boot as it really is, in the space of its ankle: where the studs are, how long it is, and where a ball comes to rest. */
export interface Boot {
  /** Points of the sole that can touch the ground, whichever way the foot is turned. */
  studs: THREE.Vector3[];
  /** Middle line: across, lowest height, heel and tip. */
  x: number; low: number; heel: number; tip: number;
  /** Middle of a ball that lies on the instep, and of one the sole rests on. */
  above(radius: number): THREE.Vector3; below(radius: number): THREE.Vector3;
}
/** Outline of the sleeve where the armband sits, in the space of the upper arm. */
export interface Sleeve { at: THREE.Vector3; low: number; high: number; length: number }

const point = new THREE.Vector3();

/** Corners of the skin whose strongest bone is one of these, in the space of `of`. */
function corners({ mesh }: TitleFigure, bones: RegExp, of: THREE.Object3D): THREE.Vector3[] {
  const index = mesh.geometry.getAttribute('skinIndex'), weight = mesh.geometry.getAttribute('skinWeight'), wanted = mesh.skeleton.bones.map((bone) => bones.test(bone.name)), out: THREE.Vector3[] = [];
  for (let i = 0; i < index.count; i++) {
    let best = 0; for (let k = 1; k < 4; k++) if (weight.getComponent(i, k) > weight.getComponent(i, best)) best = k;
    if (wanted[index.getComponent(i, best)]) out.push(of.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i, point))).clone());
  }
  return out;
}

const middle = (values: number[]): number => [...values].sort((a, b) => a - b)[values.length >> 1] ?? 0;

/** Measured once, in the posture the model was built in. Nothing about a man's boots or arms is written down anywhere. */
export class TitleBody {
  readonly left: Boot; readonly right: Boot; readonly sleeve: Sleeve;

  constructor(private readonly figure: TitleFigure) {
    figure.mesh.skeleton.pose(); figure.mesh.updateMatrixWorld(true);
    this.left = this.boot('left'); this.right = this.boot('right'); this.sleeve = this.measureSleeve();
  }

  private boot(side: 'left' | 'right'): Boot {
    const { figure } = this, all = corners(figure, new RegExp(`^${side}(Foot|Toes)$`), figure.joints[`${side}Foot`]), shin = corners(figure, new RegExp(`^${side}Shin$`), figure.joints[`${side}Foot`]).filter((p) => p.y < .16);
    const low = Math.min(...all.map((p) => p.y)), sole = all.filter((p) => p.y < low + .03), heel = Math.min(...sole.map((p) => p.z)), tip = Math.max(...all.map((p) => p.z)), x = middle(sole.map((p) => p.x));
    // The outermost point in every direction that can become "down" is enough to stand on.
    const studs = new Set<THREE.Vector3>();
    for (let a = -1.5; a <= 1.5; a += .1) for (let b = -.6; b <= .6; b += .2) { const down = point.set(Math.sin(b), -Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b)); let best = all[0], far = -9; for (const p of all) { const d = p.dot(down); if (d > far) { far = d; best = p; } } studs.add(best); }
    const rest = (z: number, radius: number, sign: 1 | -1): THREE.Vector3 => {
      let y = sign > 0 ? -9 : 9;
      for (const p of sign > 0 ? [...all, ...shin] : sole) { const d = radius * radius - (p.x - x) ** 2 - (p.z - z) ** 2; if (d > 0) y = sign > 0 ? Math.max(y, p.y + Math.sqrt(d)) : Math.min(y, p.y - Math.sqrt(d)); }
      return new THREE.Vector3(x, y, z);
    };
    return {
      studs: [...studs], x, low, heel, tip,
      // It lies in the corner between tongue and toe: as far back as the shin lets it.
      above: (radius) => { const front = Math.max(0, ...shin.filter((p) => p.y > .05).map((p) => p.z)); return rest(Math.min(tip * .82, Math.max(tip * .55, front + radius * .8)), radius, 1); },
      below: (radius) => rest(tip * .45, radius, -1),
    };
  }

  private measureSleeve(): Sleeve {
    const { joints } = this.figure, along = joints.leftForearm.position.clone(), length = along.length(); along.normalize();
    const arm = corners(this.figure, /^left(Arm|ForearmTwist|Clavicle)$/, joints.leftArm), ring = (share: number) => arm.filter((p) => Math.abs(p.dot(along) - share * length) < length * .07);
    const at = (share: number): { at: THREE.Vector3; wide: number } => { const list = ring(share), box = new THREE.Box3().setFromPoints(list.map((p) => p.clone().addScaledVector(along, -p.dot(along)))), centre = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()); return { at: centre, wide: Math.max(size.x, size.z) / 2 }; };
    const high = at(.50), low = at(.72);
    return { at: high.at.clone().lerp(low.at, .5).addScaledVector(along, .61 * length), low: low.wide, high: high.wide, length };
  }

  /** How far the ankle is above the ground when the foot is turned like this and its lowest stud touches it. */
  ankle(side: 'left' | 'right', turn: THREE.Quaternion): number {
    let low = 9; for (const stud of this[side].studs) low = Math.min(low, point.copy(stud).applyQuaternion(turn).y);
    return -low;
  }

  /** Trunk and thighs as they are posed now, in the man's own space. */
  trunk(): THREE.Vector3[] { return corners(this.figure, /^(hips|spine|upperSpine|chest|leftThigh|rightThigh)$/, this.figure.mesh); }
}
