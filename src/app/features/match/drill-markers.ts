import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { DrillMarker } from '../../core/football/drill';
import { FIELD_LENGTH, FIELD_WIDTH } from '../../core/football/match-types';

type Kind = NonNullable<DrillMarker['kind']>;

const NEXT = '#c8fc67', DONE = '#3ad27a', CONE = '#ff8a1f', GOAL_HEIGHT = 2.44;

/** Gives a part its share of opacity, so that ring, floor and wall of light are one mesh. */
function fade(geometry: THREE.BufferGeometry, alpha: (height: number) => number): THREE.BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry, position = plain.getAttribute('position');
  if (plain !== geometry) geometry.dispose();
  const colors = new Float32Array(position.count * 4);
  for (let index = 0; index < position.count; index++) colors.set([1, 1, 1, alpha(position.getY(index))], index * 4);
  plain.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  plain.deleteAttribute('uv');
  plain.deleteAttribute('normal');
  return plain;
}

function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const shape = mergeGeometries(parts)!;
  for (const part of parts) part.dispose();
  return shape;
}

const flat = (geometry: THREE.BufferGeometry) => geometry.rotateX(-Math.PI / 2);

const SHAPES: Record<Kind, () => THREE.BufferGeometry> = {
  cone: () => new THREE.ConeGeometry(0.28, 0.75, 12).translate(0, 0.375, 0),
  // A circle on the grass with a low wall of light, which is still seen when the camera is flat.
  zone: () => merged([
    fade(flat(new THREE.RingGeometry(0.93, 1, 48)), () => 0.95),
    fade(flat(new THREE.CircleGeometry(0.93, 32)), () => 0.2),
    fade(new THREE.CylinderGeometry(1, 1, 0.9, 40, 1, true).translate(0, 0.45, 0), (height) => height > 0.45 ? 0 : 0.42),
  ]),
  // A ring round the man and an arrow over his head.
  man: () => merged([
    fade(flat(new THREE.RingGeometry(0.82, 1, 40)), () => 0.95),
    fade(new THREE.ConeGeometry(0.2, 0.42, 4).rotateX(Math.PI).translate(0, 2.5, 0), () => 0.95),
  ]),
  // The marked part of the goal mouth, one metre wide until it is stretched.
  goal: () => merged([
    fade(new THREE.PlaneGeometry(2, GOAL_HEIGHT).rotateY(Math.PI / 2).translate(0, GOAL_HEIGHT / 2, 0), () => 0.34),
    fade(new THREE.BoxGeometry(0.08, 0.1, 2).translate(0, 0.05, 0), () => 1),
  ]),
};

/** What a drill marks on the pitch: cones to go round, circles to reach, a man to look for, a corner to hit. */
export class DrillMarkers {
  private readonly pools: Partial<Record<Kind, THREE.Mesh[]>> = {};
  /** Rings that go with a player. */
  private readonly rings: { mesh: THREE.Mesh; id: string }[] = [];
  private readonly shapes: Partial<Record<Kind, THREE.BufferGeometry>> = {};

  constructor(private readonly scene: THREE.Scene) {}

  /** `direction` mirrors the pitch as the renderer does. */
  update(markers: readonly DrillMarker[], direction: number): void {
    const used: Partial<Record<Kind, number>> = {};
    let next = true;
    this.rings.length = 0;
    for (const marker of markers) {
      const kind = marker.kind ?? 'cone', at = used[kind] ?? 0, mesh = this.mesh(kind, at);
      used[kind] = at + 1;
      const radius = marker.radius ?? 1;
      mesh.position.set((marker.x - FIELD_LENGTH / 2) * direction, kind === 'cone' ? 0 : 0.035, marker.y - FIELD_WIDTH / 2);
      if (kind !== 'cone') mesh.scale.set(kind === 'goal' ? 1 : radius, 1, radius);
      if (marker.id) this.rings.push({ mesh, id: marker.id });
      const material = mesh.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
      material.color.set(marker.done ? DONE : kind === 'cone' ? CONE : NEXT);
      // Of several circles the next one shines and the others wait.
      if (kind === 'zone') {
        material.opacity = marker.done ? 0.5 : next ? 1 : 0.45;
        if (!marker.done) next = false;
      }
    }
    for (const kind of Object.keys(this.pools) as Kind[]) this.pools[kind]!.forEach((mesh, index) => { mesh.visible = index < (used[kind] ?? 0); });
  }

  /** Markers are as old as the last step of the match; the figure is drawn somewhere between two steps, and its ring with it. */
  follow(feet: (id: string) => THREE.Vector3 | undefined): void {
    for (const { mesh, id } of this.rings) {
      const at = feet(id);
      if (at) mesh.position.set(at.x, mesh.position.y, at.z);
    }
  }

  private mesh(kind: Kind, index: number): THREE.Mesh {
    const pool = this.pools[kind] ??= [];
    if (pool[index]) return pool[index];
    const shape = this.shapes[kind] ??= SHAPES[kind]();
    const mesh = new THREE.Mesh(shape, kind === 'cone' ? new THREE.MeshStandardMaterial({ roughness: 0.6 })
      : new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    if (kind === 'cone') mesh.castShadow = true;
    else mesh.renderOrder = 3;
    this.scene.add(mesh);
    return pool[index] = mesh;
  }
}
