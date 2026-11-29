import { MathUtils, Vector3 } from 'three';
import { GarmentMesh, stitch } from './player-garments';

interface ArmOptions {
  width: number;
  compact: boolean;
  longSleeve: boolean;
  band: 'none' | 'tape' | 'glove';
  bandLength: number;
  handScale: number;
}

/** The forearm, cuff and palm share cross-sections, including the faces assigned a different color. */
export function createLimbSurface(
  start: Vector3, elbow: Vector3, wrist: Vector3,
  bones: { arm: number; forearm: number; hand: number }, options: ArmOptions,
) {
  const { width, compact, longSleeve, band, bandLength, handScale } = options;
  const mesh = new GarmentMesh();
  const arm: number[] = [], cuff: number[] = [], wristband: number[] = [], palm: number[] = [];
  const radial = compact ? 6 : 12;
  const forearm = wrist.clone().sub(elbow).normalize();
  const upper = elbow.clone().sub(start).normalize().add(forearm).normalize();
  const wristAxis = new Vector3(0, -1, 0);
  const ring = (centre: Vector3, axis: Vector3, halfWidth: number, depth: number, a: number, b: number, w: number) => {
    const u = new Vector3(axis.y, -axis.x, 0);
    return Array.from({ length: radial }, (_, i) => {
      const theta = i * Math.PI * 2 / radial;
      const x = halfWidth * Math.cos(theta), z = depth * -Math.sin(theta);
      return mesh.point([centre.x + u.x * x, centre.y + u.y * x, centre.z + z], { a, b, w });
    });
  };
  const upperLength = start.distanceTo(elbow), forearmLength = elbow.distanceTo(wrist);
  const elbowBlend = Math.min(0.082, upperLength * 0.67);
  const fit = MathUtils.lerp(1, width, 0.55);
  let previous: number[];
  const append = (faces: number[], next: number[]) => {
    if (previous) stitch(faces, previous, next);
    previous = next;
  };
  for (const t of compact ? [0, 0.55, 1] : [0, 0.34, 0.67, 1]) {
    const radius = MathUtils.lerp(0.073, 0.061, t) * width;
    const w = MathUtils.smoothstep(-(1 - t) * upperLength, -elbowBlend, elbowBlend);
    append(arm, ring(start.clone().lerp(elbow, t), upper, radius, radius, bones.arm, bones.forearm, w));
  }
  for (const t of compact ? [0.29, 0.62] : [0.18, 0.36, 0.53, 0.68]) {
    // Retain the muscle belly through the elbow blend, then taper gradually toward the hand.
    const taper = MathUtils.smoothstep(t, 0.14, 1);
    const radius = MathUtils.lerp(0.064 * width, (longSleeve ? 0.042 : 0.037) * fit, taper);
    const depth = MathUtils.lerp(0.062 * width, (longSleeve ? 0.035 : 0.030) * fit, taper);
    const w = MathUtils.smoothstep(t * forearmLength, -elbowBlend, elbowBlend);
    append(arm, ring(elbow.clone().lerp(wrist, t), forearm, radius, depth, bones.arm, bones.forearm, w));
  }
  const wristRing = (faces: number[], offset: number, halfWidth: number, depth: number) => {
    const direction = offset < 0 ? forearm : wristAxis;
    const axis = forearm.clone().lerp(wristAxis, MathUtils.smoothstep(offset, -0.055, 0.006)).normalize();
    const centre = wrist.clone().addScaledVector(direction, offset);
    const w = MathUtils.smoothstep(offset, -0.047, 0.02);
    append(faces, ring(centre, axis, halfWidth, depth, bones.forearm, bones.hand, w));
  };
  const cuffStart = band === 'glove' ? -0.022 - bandLength * 0.45 : -0.044;
  if (longSleeve) {
    wristRing(arm, cuffStart, 0.046 * fit, 0.037 * fit);
    if (band !== 'glove') {
      wristRing(cuff, -0.025, 0.041 * fit, 0.034 * fit);
      wristRing(cuff, -0.018, 0.035 * fit, 0.029 * fit);
    }
  } else {
    wristRing(arm, -0.039, 0.041 * fit, 0.034 * fit);
    wristRing(arm, -0.018, 0.036 * fit, 0.030 * fit);
  }
  if (band !== 'none') {
    const bulk = band === 'glove' ? handScale : fit;
    const start = band === 'glove' ? cuffStart : -0.018;
    const end = start + bandLength;
    wristRing(wristband, start + 0.006, 0.041 * bulk, 0.030 * bulk);
    wristRing(wristband, end - 0.005, 0.039 * bulk, 0.029 * bulk);
    wristRing(wristband, end, 0.034 * bulk, 0.025 * bulk);
  }
  const palmBase = band === 'glove' ? Math.max(0.025, cuffStart + bandLength + 0.006) : band === 'tape' ? 0.024 : 0.008;
  wristRing(palm, palmBase, 0.034 * handScale, 0.028 * handScale);
  for (const [offset, halfWidth, depth] of [[0.045, 0.038, 0.026], [0.073, 0.032, 0.023], [0.093, 0.019, 0.014]]) {
    const centre = wrist.clone().add(new Vector3(0, -offset * handScale, 0.004));
    append(palm, ring(centre, wristAxis, halfWidth * handScale, depth * handScale, bones.hand, bones.hand, 0));
  }
  const tip = mesh.point([wrist.x, wrist.y - 0.101 * handScale, wrist.z + 0.006], { a: bones.hand });
  for (let i = 0; i < radial; i++) palm.push(previous![i], previous![(i + 1) % radial], tip);

  const [armGeometry, palmGeometry, ...trim] = mesh.finish([arm, palm, ...[cuff, wristband].filter(panel => panel.length)]);
  return { arm: armGeometry, palm: palmGeometry, cuff: cuff.length ? trim[0] : undefined, band: wristband.length ? trim[trim.length - 1] : undefined };
}
