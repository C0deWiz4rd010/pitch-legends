import * as THREE from 'three';
import type { MatchWeather } from '../../models/match.model';
import type { BodyImpact } from './impact-watch';

const CLODS = 72, PUFFS = 36, STRIDE = 11;
const FORWARD = new THREE.Vector3(0, 0, 1);
/** Grass with earth under it, lighter and darker than the pitch so that it stands out from it; wet ground throws mud and water, a white pitch snow. */
const COLORS: Record<'dry' | 'wet' | 'snow', { clods: readonly string[]; puff: string }> = {
  dry: { clods: ['#7a5230', '#8fd05c', '#5e3d22', '#2f6f33'], puff: '#f3ead0' },
  wet: { clods: ['#4f3520', '#63a548', '#3d2817', '#2b5c2d'], puff: '#d8ebf2' },
  snow: { clods: ['#f4f9ff', '#dfeaf5', '#4f8a45', '#ffffff'], puff: '#ffffff' },
};

export interface Burst {
  x: number; z: number;
  /** Unit direction the pieces fly in, in the space of the scene; 0, 0 sends them everywhere. */
  dirX: number; dirZ: number;
  clods: number; puffs: number;
  /** m/s of the fastest piece, and how large the pieces are (1 as usual). */
  speed: number; size: number;
}

/** At the lowest step; the harder the hit, the more. A shoulder meets a shoulder and raises no dust. */
const AMOUNT: Record<BodyImpact['kind'], readonly [clods: number, puffs: number]> = { tackle: [4, 1], slide: [6, 1], shoulder: [3, 0], fall: [5, 3] };

/** What a hit between bodies throws up; `mirror` is the side from which the camera sees the pitch. */
export function burstOf(hit: BodyImpact, x: number, z: number, mirror: number): Burst {
  const [clods, puffs] = AMOUNT[hit.kind];
  return { x, z, dirX: hit.dirX * mirror, dirZ: hit.dirY, clods: clods * hit.step, puffs: puffs && puffs + hit.step - 1, speed: 1.8 + hit.step * 0.7, size: 0.85 + hit.step * 0.15 };
}

/**
 * Bits of turf and comic puffs of dust where somebody slides, lands or is run over. Both pools are fixed: a burst overwrites the
 * oldest pieces, nothing is allocated while the match runs, and with nothing in the air nothing is drawn. Two draw calls at most.
 */
export class TurfSpray {
  private readonly clods: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private readonly puffs: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** x, y, z, vx, vy, vz, age, life (0 is free), size, turn, turn speed. */
  private readonly clod = new Float32Array(CLODS * STRIDE);
  private readonly puff = new Float32Array(PUFFS * STRIDE);
  private nextClod = 0;
  private nextPuff = 0;
  private alive = false;
  private seed = 1;
  private weather: MatchWeather | null = null;
  /** With less motion a few bits of turf are left, and no dust. */
  calm = false;
  private readonly puffMap = createPuff();
  private readonly dummy = new THREE.Object3D();
  private readonly roll = new THREE.Quaternion();
  private readonly tint = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.5, 0).scale(1, 0.62, 0.8), new THREE.MeshLambertMaterial({ flatShading: true }), CLODS);
    this.puffs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.puffMap, transparent: true, opacity: 0.86, alphaTest: 0.05, depthWrite: false }), PUFFS);
    for (const mesh of [this.clods, this.puffs]) {
      mesh.frustumCulled = false; mesh.visible = false; mesh.castShadow = mesh.receiveShadow = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
    }
    this.puffs.renderOrder = 3;
    this.setWeather('clear');
  }

  setWeather(weather: MatchWeather): void {
    if (weather === this.weather) return;
    this.weather = weather;
    const { clods, puff } = COLORS[weather === 'snow' ? 'snow' : weather === 'clear' ? 'dry' : 'wet'];
    for (let index = 0; index < CLODS; index++) this.clods.setColorAt(index, this.tint.set(clods[index % clods.length]));
    this.clods.instanceColor!.needsUpdate = true;
    this.puffs.material.color.set(puff);
  }

  burst({ x, z, dirX, dirZ, clods, puffs, speed, size }: Burst): void {
    const aimed = dirX || dirZ ? 1 : 0;
    if (this.calm) { clods = Math.ceil(clods / 3); puffs = 0; }
    for (let n = 0; n < clods; n++) {
      const at = (this.nextClod = (this.nextClod + 1) % CLODS) * STRIDE, angle = this.random() * Math.PI * 2, push = speed * (0.35 + this.random() * 0.65);
      this.write(this.clod, at, x + Math.cos(angle) * 0.15, 0.06, z + Math.sin(angle) * 0.15,
        (dirX * 0.7 + Math.cos(angle) * (aimed ? 0.45 : 0.8)) * push, push * (0.5 + this.random() * 0.45), (dirZ * 0.7 + Math.sin(angle) * (aimed ? 0.45 : 0.8)) * push,
        0.75 + this.random() * 0.45, size * (0.1 + this.random() * 0.13), this.random() * 6, 6 + this.random() * 14);
    }
    // The dust stays behind the hit: in front of it lies the ball, and that has to be seen.
    for (let n = 0; n < puffs; n++) {
      const at = (this.nextPuff = (this.nextPuff + 1) % PUFFS) * STRIDE, angle = (n + this.random() * 0.6) / puffs * Math.PI * 2, push = speed * (0.2 + this.random() * 0.2);
      this.write(this.puff, at, x - dirX * 0.4 + Math.cos(angle) * 0.25, 0.14, z - dirZ * 0.4 + Math.sin(angle) * 0.25,
        (Math.cos(angle) * 0.8 - dirX * 0.25) * push, 0.3 + this.random() * 0.4, (Math.sin(angle) * 0.5 - dirZ * 0.25) * push,
        0.3 + this.random() * 0.22, size * (0.42 + this.random() * 0.3), this.random() * 6, (this.random() - 0.5) * 2);
    }
    if (clods || puffs) this.alive = true;
  }

  /** `facing` is the turn of the camera: puffs are flat and always look at it. */
  update(dt: number, facing: THREE.Quaternion): void {
    if (!this.alive) return;
    const { dummy } = this;
    let clods = 0, puffs = 0;
    for (let at = 0; at < this.clod.length; at += STRIDE) {
      const p = this.clod;
      if (!this.step(p, at, dt, 11)) continue;
      // One small hop, then it lies there until it shrinks away.
      if (p[at + 1] < 0.03 && p[at + 4] < 0) { p[at + 1] = 0.03; p[at + 4] *= p[at + 4] < -1.2 ? -0.3 : 0; p[at + 3] *= 0.45; p[at + 5] *= 0.45; p[at + 10] *= 0.3; }
      dummy.position.set(p[at], p[at + 1], p[at + 2]);
      dummy.rotation.set(p[at + 9], p[at + 9] * 0.7, p[at + 9] * 0.4);
      dummy.scale.setScalar(p[at + 8] * Math.min(1, (p[at + 7] - p[at + 6]) * 6));
      dummy.updateMatrix();
      this.clods.setMatrixAt(clods++, dummy.matrix);
    }
    for (let at = 0; at < this.puff.length; at += STRIDE) {
      const p = this.puff;
      if (!this.step(p, at, dt, 0)) continue;
      const slow = Math.exp(-4 * dt), share = p[at + 6] / p[at + 7];
      p[at + 3] *= slow; p[at + 4] *= slow; p[at + 5] *= slow;
      // Drawn dust does not fade: it pops up and shrinks to nothing. It stands on the turf, which would cut it off flat.
      const size = p[at + 8] * (share < 0.25 ? 0.45 + share * 2.2 : Math.sqrt(1 - (share - 0.25) / 0.75));
      dummy.position.set(p[at], Math.max(p[at + 1], size * 0.46), p[at + 2]);
      dummy.quaternion.copy(facing).multiply(this.roll.setFromAxisAngle(FORWARD, p[at + 9]));
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      this.puffs.setMatrixAt(puffs++, dummy.matrix);
    }
    this.show(this.clods, clods);
    this.show(this.puffs, puffs);
    this.alive = clods + puffs > 0;
  }

  clear(): void {
    this.clod.fill(0);
    this.puff.fill(0);
    this.alive = this.clods.visible = this.puffs.visible = false;
  }

  /** Geometry and materials go with the scene; the picture of the puff is its own. */
  dispose(): void {
    this.puffMap.dispose();
    this.clods.dispose();
    this.puffs.dispose();
  }

  private show(mesh: THREE.InstancedMesh, count: number): void {
    mesh.visible = count > 0;
    mesh.count = count;
    if (count) mesh.instanceMatrix.needsUpdate = true;
  }

  private step(p: Float32Array, at: number, dt: number, gravity: number): boolean {
    if (p[at + 7] <= 0) return false;
    p[at + 6] += dt;
    if (p[at + 6] >= p[at + 7]) { p[at + 7] = 0; return false; }
    p[at + 4] -= gravity * dt;
    p[at] += p[at + 3] * dt; p[at + 1] += p[at + 4] * dt; p[at + 2] += p[at + 5] * dt;
    p[at + 9] += p[at + 10] * dt;
    return true;
  }

  private write(p: Float32Array, at: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, turn: number, turning: number): void {
    p[at] = x; p[at + 1] = y; p[at + 2] = z; p[at + 3] = vx; p[at + 4] = vy; p[at + 5] = vz;
    p[at + 6] = 0; p[at + 7] = life; p[at + 8] = size; p[at + 9] = turn; p[at + 10] = turning;
  }

  /** Its own little generator: the dice of the match are not for drawing. */
  private random(): number {
    this.seed = Math.imul(this.seed, 48271) % 2147483647 || 1;
    return (this.seed < 0 ? this.seed + 2147483647 : this.seed) / 2147483647;
  }
}

/** A round cloud of three lobes with a darker belly and a clear edge, like an inked one. */
function createPuff(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const lobes = [[24, 36, 17], [40, 37, 16], [32, 25, 17]] as const;
    const fill = (color: string, grow: number, dx: number, dy: number) => {
      ctx.fillStyle = color;
      for (const [x, y, r] of lobes) { ctx.beginPath(); ctx.arc(x + dx, y + dy, r + grow, 0, Math.PI * 2); ctx.fill(); }
    };
    fill('rgba(120,108,88,0.55)', 2.5, 0, 0);
    fill('#cfc7ba', 0, 0, 0);
    ctx.globalCompositeOperation = 'source-atop';
    fill('#ffffff', -2, -2.5, -4);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
