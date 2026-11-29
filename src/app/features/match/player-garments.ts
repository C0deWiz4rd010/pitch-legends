import * as THREE from 'three';
import type { KitDesign } from '../../models/visual.model';

const TAU = 2 * Math.PI;

/** A horizontal section in bind-pose coordinates, weighted to one or two bones. */
export interface StackRing {
  x?: number; y: number; z?: number;
  hw: number; front: number; back: number;
  a: number; b?: number; w?: number;
}

type Skin = Pick<StackRing, 'a' | 'b' | 'w'>;

export function ringPoint(ring: StackRing, angle: number, power: number): [number, number, number] {
  const shape = (value: number) => Math.sign(value) * Math.pow(Math.abs(value), 2 / power);
  const cos = shape(Math.cos(angle)), sin = shape(Math.sin(angle));
  return [(ring.x ?? 0) + cos * ring.hw, ring.y, (ring.z ?? 0) + sin * (sin > 0 ? ring.front : ring.back)];
}

/** Keeps branched cloth indexed until normals and skin weights are shared across all color panels. */
export class GarmentMesh {
  private readonly positions: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];

  point(position: [number, number, number], { a, b = a, w = 0 }: Skin): number {
    const vertex = this.positions.length / 3;
    this.positions.push(...position);
    this.bones.push(a, b, 0, 0);
    this.weights.push(1 - w, w, 0, 0);
    return vertex;
  }

  ring(profile: StackRing, count: number, power: number, phase = 0): number[] {
    return Array.from({ length: count }, (_, i) => this.point(ringPoint(profile, phase + i * TAU / count, power), profile));
  }

  interpolateRing(from: number[], to: number[], t: number, skin: Skin): number[] {
    return from.map((vertex, i) => {
      const start = vertex * 3, end = to[i] * 3;
      const mix = (axis: number) => THREE.MathUtils.lerp(this.positions[start + axis], this.positions[end + axis], t);
      return this.point([mix(0), mix(1), mix(2)], skin);
    });
  }

  finish(panels: number[][]): THREE.BufferGeometry[] {
    const shared = new THREE.BufferGeometry();
    shared.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    shared.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bones, 4));
    shared.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4));
    shared.setIndex(panels.flat());
    shared.computeVertexNormals();
    // The color panels share position, normal and skin data in bind space.
    const geometries = panels.map((panel) => {
      const geometry = new THREE.BufferGeometry();
      for (const [name, attribute] of Object.entries(shared.attributes)) geometry.setAttribute(name, attribute);
      geometry.setIndex(panel);
      return geometry;
    });
    shared.dispose();
    return geometries;
  }
}

export function stitch(faces: number[], from: number[], to: number[], skip?: (segment: number) => boolean): void {
  for (let i = 0; i < from.length; i++) {
    if (skip?.(i)) continue;
    const next = (i + 1) % from.length;
    faces.push(from[i], from[next], to[i], from[next], to[next], to[i]);
  }
}

interface Neckline {
  shape: KitDesign['collar'];
  headY: number;
  chest: number;
  head: number;
  snood: boolean;
}

interface ShortsProfile {
  pelvis: StackRing[];
  legs: readonly [ShortsLegProfile, ShortsLegProfile];
  crotchDepth: number;
  waistband: boolean;
}

export interface ShortsLegProfile {
  shorts: StackRing[];
  leg: StackRing[];
  compressionEnd: number;
}

/** The armholes, neckline and waist share edges with their neighboring panels. */
export function buildKitPanels(
  torso: StackRing[], sleeveProfiles: readonly [StackRing[], StackRing[]], armhole: number, radial: number,
  neckline: Neckline, shortsProfile: ShortsProfile,
): {
  shirt: THREE.BufferGeometry; sleeves: THREE.BufferGeometry; collar: THREE.BufferGeometry;
  neck: THREE.BufferGeometry; snood?: THREE.BufferGeometry; shorts: THREE.BufferGeometry; waistband?: THREE.BufferGeometry;
  legs: THREE.BufferGeometry; compression?: THREE.BufferGeometry;
} {
  const mesh = new GarmentMesh(), shirt: number[] = [], sleeves: number[] = [];
  const collar: number[] = [], neck: number[] = [], snood: number[] = [];
  const rim = torso[torso.length - 1];
  const necklineRing = (profile: StackRing, warp: number): number[] => Array.from({ length: radial }, (_, i) => {
    const angle = TAU * i / radial, front = Math.max(0, Math.sin(angle)), back = Math.max(0, -Math.sin(angle));
    const vPoint = Math.max(0, 1 - Math.abs(Math.cos(angle))) * front;
    const poloPoint = 4 * front * (1 - front);
    const shape = neckline.shape === 'v' ? 0.035 * vPoint + 0.009 * front
      : neckline.shape === 'polo' ? 0.026 * poloPoint + 0.021 * front : 0.018 * front;
    const point = ringPoint(profile, angle, 2);
    point[1] += warp * (0.008 * back - shape);
    return mesh.point(point, profile);
  });
  const rings = torso.slice(0, -1).map(ring => mesh.ring(ring, radial, 2.25));
  rings.push(necklineRing(rim, 1));
  const neckWeight = (w: number) => ({ a: neckline.head, b: neckline.chest, w: 1 - w });
  const band = necklineRing({ y: rim.y + 0.012, z: -0.003, hw: 0.068, front: 0.064, back: 0.064, ...neckWeight(0.08) }, 0.82);
  const opening = necklineRing({ y: rim.y + 0.012, z: -0.004, hw: 0.056, front: 0.054, back: 0.054, ...neckWeight(0.12) }, 0.7);
  const lowNeck = necklineRing({ y: neckline.headY - 0.107, z: -0.004, hw: 0.050, front: 0.048, back: 0.050, ...neckWeight(0.55) }, 0.12);
  const upperNeck = necklineRing({ y: neckline.headY - 0.065, z: -0.004, hw: 0.044, front: 0.044, back: 0.046, ...neckWeight(1) }, 0);
  stitch(collar, band, rings[rings.length - 1]);
  stitch(collar, opening, band);
  stitch(neckline.snood ? snood : neck, lowNeck, opening);
  stitch(neck, upperNeck, lowNeck);
  const shoulders = [0, radial / 2];
  for (let row = 0; row < rings.length - 1; row++) {
    const opening = row === armhole || row === armhole + 1;
    stitch(shirt, rings[row + 1], rings[row], opening
      ? segment => shoulders.some(column => segment === column || (segment + 1) % radial === column)
      : undefined);
  }
  for (let side = 0; side < shoulders.length; side++) {
    const column = shoulders[side];
    const rim = (row: number, offset: number) => rings[armhole + row][(column + offset + radial) % radial];
    const opening = [rim(0, -1), rim(1, -1), rim(2, -1), rim(2, 0), rim(2, 1), rim(1, 1), rim(0, 1), rim(0, 0)];
    const profiles = sleeveProfiles[side];
    const phase = side === 0 ? 5 * Math.PI / 4 : Math.PI / 4;
    const sign = side === 0 ? 1 : -1;
    const upper = torso[armhole + 2], chest = upper.b ?? upper.a, arm = profiles[0].a;
    const root = Array.from({ length: opening.length }, (_, i) => {
      const angle = phase + i * TAU / opening.length;
      // The fabric under the arm follows the chest farther down than the outside of the sleeve.
      const w = THREE.MathUtils.lerp(0.58, 1, THREE.MathUtils.smoothstep(sign * Math.cos(angle), -1, -0.2));
      return mesh.point(ringPoint(profiles[0], angle, 2), { a: arm, b: chest, w: 1 - w });
    });
    const shoulder = mesh.interpolateRing(opening, root, 0.55, { a: arm, b: chest, w: 0.42 });
    stitch(sleeves, opening, shoulder);
    stitch(sleeves, shoulder, root);
    let previous = root;
    for (const profile of profiles.slice(1)) {
      const next = mesh.ring(profile, opening.length, 2, phase);
      stitch(sleeves, previous, next);
      previous = next;
    }
  }
  const { shorts, waistband, legs, compression } = buildShorts(mesh, rings[0], shortsProfile, radial);
  const [body, arms, collarGeometry, skin, pants, legGeometry, ...optional] = mesh.finish(
    [shirt, sleeves, collar, neck, shorts, legs, ...[waistband, snood, compression].filter(panel => panel.length)],
  );
  return {
    shirt: body, sleeves: arms, collar: collarGeometry, neck: skin, shorts: pants, legs: legGeometry,
    waistband: waistband.length ? optional[0] : undefined,
    snood: snood.length ? optional[Number(!!waistband.length)] : undefined,
    compression: compression.length ? optional.at(-1) : undefined,
  };
}

/** Both legs share the same front-to-back crotch seam and the same pelvis. */
function buildShorts(mesh: GarmentMesh, waist: number[], { pelvis, legs, crotchDepth, waistband }: ShortsProfile, radial: number) {
  const shorts: number[] = [], trim: number[] = [], skin: number[] = [], compression: number[] = [];
  let bottom = waist;
  for (let i = 0; i < pelvis.length; i++) {
    const next = mesh.ring(pelvis[i], radial, 2.25);
    stitch(waistband && i === 0 ? trim : shorts, bottom, next);
    bottom = next;
  }
  const base = pelvis[pelvis.length - 1];
  const front = radial / 4, back = 3 * front;
  const seam = [
    mesh.point([0, base.y - crotchDepth * 0.76, base.front * 0.53], base),
    mesh.point([0, base.y - crotchDepth, 0], base),
    mesh.point([0, base.y - crotchDepth * 0.8, -base.back * 0.54], base),
  ];
  for (let side = 0; side < legs.length; side++) {
    const arc = Array.from({ length: radial / 2 + 1 }, (_, i) => bottom[((side === 0 ? back : front) + i) % radial]);
    let opening = arc.concat(side === 0 ? seam : [...seam].reverse());
    const phase = side * Math.PI - TAU * front / opening.length;
    const profiles = legs[side];
    for (const profile of profiles.shorts) {
      const ring = Array.from({ length: opening.length }, (_, i) => {
        const point = ringPoint(profile, phase + i * TAU / opening.length, 2);
        // Close to the shared crotch, the uppermost leg ring must still mostly follow the pelvis.
        const w = profile.w === undefined ? undefined
          : profile.w * THREE.MathUtils.lerp(0.42, 1, THREE.MathUtils.smoothstep(Math.abs(point[0]), 0.015, 0.15));
        return mesh.point(point, { ...profile, w });
      });
      stitch(shorts, opening, ring);
      opening = ring;
    }
    // A small bevel leads from the outer fabric directly into a fitted leg. All material edges use the same ring.
    for (let row = 0; row < profiles.leg.length; row++) {
      const ring = mesh.ring(profiles.leg[row], opening.length, 2, phase);
      stitch(row === 0 ? shorts : row <= profiles.compressionEnd ? compression : skin, opening, ring);
      opening = ring;
    }
  }
  return { shorts, waistband: trim, legs: skin, compression };
}
